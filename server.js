
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const multer = require('multer');
const multerS3 = require('multer-s3');
const { S3Client, GetObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const crypto = require('crypto');
const axios = require('axios');


const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Environment Variables
const PORT = process.env.PORT || 5000;
const MONGODB_URI = process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET;
const AWS_REGION = process.env.AWS_REGION;
const AWS_ACCESS_KEY_ID = process.env.AWS_ACCESS_KEY_ID;
const AWS_SECRET_ACCESS_KEY = process.env.AWS_SECRET_ACCESS_KEY;
const S3_BUCKET_NAME = process.env.S3_BUCKET_NAME;
const CANVAS_DOMAIN = process.env.CANVAS_DOMAIN || 'canvas.instructure.com';

// AWS S3 Configuration
const s3Client = new S3Client({
    region: AWS_REGION,
    credentials: {
        accessKeyId: AWS_ACCESS_KEY_ID,
        secretAccessKey: AWS_SECRET_ACCESS_KEY
    }
});

// Connect to MongoDB
mongoose.connect(MONGODB_URI)
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => console.error('❌ MongoDB connection error:', err));

// ===================================================================
// SCHEMAS
// ===================================================================

// User Schema
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    canvasToken: { type: String },
    createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

// Progress Schema
const progressSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pdfHash: { type: String, required: true },
    pdfName: { type: String, required: true },
    cards: { type: Array, default: [] },
    currentIndex: { type: Number, default: 0 },
    score: { type: Number, default: 0 },
    totalQuestions: { type: Number, default: 0 },
    pdfText: { type: String },
    currentChunk: { type: Number, default: 0 },
    totalPages: { type: Number, default: 0 },
    lastExtractedPage: { type: Number, default: 0 },
    pdfS3Key: { type: String },
    lastUpdated: { type: Date, default: Date.now }
});

progressSchema.index({ userId: 1, pdfHash: 1 });
const Progress = mongoose.model('Progress', progressSchema);

// ===================================================================
// MIDDLEWARE
// ===================================================================

const requireAuth = (req, res, next) => {
    try {
        const token = req.headers.authorization?.split(' ')[1];
        if (!token) {
            return res.status(401).json({ error: 'No token provided' });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        res.status(401).json({ error: 'Invalid token' });
    }
};

// Multer S3 Configuration for PDF uploads
const upload = multer({
    storage: multerS3({
        s3: s3Client,
        bucket: S3_BUCKET_NAME,
        metadata: (req, file, cb) => {
            cb(null, { fieldName: file.fieldname });
        },
        key: (req, file, cb) => {
            const userId = req.user.userId;
            const fileHash = crypto.randomBytes(16).toString('hex');
            cb(null, `pdfs/${userId}/${fileHash}.pdf`);
        }
    }),
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed'));
        }
    }
});

// ===================================================================
// AUTH ROUTES
// ===================================================================

app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        const existingUser = await User.findOne({ $or: [{ username }, { email }] });
        if (existingUser) {
            return res.status(400).json({ error: 'Username or email already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = new User({
            username,
            email,
            password: hashedPassword
        });

        await user.save();

        const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

        res.json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email
            }
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ error: 'Failed to register user' });
    }
});

app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        const user = await User.findOne({ username });
        if (!user) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign({ userId: user._id, username: user.username }, JWT_SECRET, { expiresIn: '7d' });

        res.json({
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Failed to login' });
    }
});

// ===================================================================
// PROGRESS ROUTES
// ===================================================================

app.post('/api/progress/save', requireAuth, async (req, res) => {
    try {
        const { pdfName, cards, currentIndex, score, totalQuestions, pdfText, currentChunk, totalPages, lastExtractedPage, pdfS3Key } = req.body;

        const pdfHash = crypto.createHash('md5').update(pdfText.substring(0, 1000)).digest('hex');

        const progress = await Progress.findOneAndUpdate(
            { userId: req.user.userId, pdfHash },
            {
                pdfName,
                cards,
                currentIndex,
                score,
                totalQuestions,
                pdfText,
                currentChunk,
                totalPages,
                lastExtractedPage,
                pdfS3Key,
                lastUpdated: new Date()
            },
            { upsert: true, new: true }
        );

        res.json({ success: true, progress });
    } catch (error) {
        console.error('Save progress error:', error);
        res.status(500).json({ error: 'Failed to save progress' });
    }
});

app.get('/api/progress/load/:pdfHash', requireAuth, async (req, res) => {
    try {
        const progress = await Progress.findOne({
            userId: req.user.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress) {
            return res.status(404).json({ error: 'Progress not found' });
        }

        res.json(progress);
    } catch (error) {
        console.error('Load progress error:', error);
        res.status(500).json({ error: 'Failed to load progress' });
    }
});

app.post('/api/progress/check', requireAuth, async (req, res) => {
    try {
        const { text } = req.body;
        const pdfHash = crypto.createHash('md5').update(text.substring(0, 1000)).digest('hex');

        const progress = await Progress.findOne({
            userId: req.user.userId,
            pdfHash
        });

        res.json({
            exists: !!progress,
            pdfHash,
            progress: progress ? {
                pdfName: progress.pdfName,
                currentIndex: progress.currentIndex,
                totalCards: progress.cards.length,
                score: progress.score,
                totalQuestions: progress.totalQuestions
            } : null
        });
    } catch (error) {
        console.error('Check progress error:', error);
        res.status(500).json({ error: 'Failed to check progress' });
    }
});

// ===================================================================
// PDF ROUTES
// ===================================================================

app.post('/api/pdf/upload', requireAuth, upload.single('pdf'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        res.json({
            success: true,
            pdfS3Key: req.file.key,
            pdfUrl: req.file.location
        });
    } catch (error) {
        console.error('PDF upload error:', error);
        res.status(500).json({ error: 'Failed to upload PDF' });
    }
});

app.get('/api/pdf/url/:pdfHash', requireAuth, async (req, res) => {
    try {
        const progress = await Progress.findOne({
            userId: req.user.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress || !progress.pdfS3Key) {
            return res.status(404).json({ error: 'PDF not found' });
        }

        const command = new GetObjectCommand({
            Bucket: S3_BUCKET_NAME,
            Key: progress.pdfS3Key
        });

        const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });

        res.json({ url: signedUrl });
    } catch (error) {
        console.error('Get PDF URL error:', error);
        res.status(500).json({ error: 'Failed to get PDF URL' });
    }
});

app.get('/api/pdf/list', requireAuth, async (req, res) => {
    try {
        const pdfs = await Progress.find({ userId: req.user.userId })
            .select('pdfHash pdfName lastUpdated currentIndex cards score totalQuestions totalPages')
            .sort({ lastUpdated: -1 });

        const pdfList = pdfs.map(pdf => ({
            pdfHash: pdf.pdfHash,
            pdfName: pdf.pdfName,
            lastUpdated: pdf.lastUpdated,
            progress: {
                currentIndex: pdf.currentIndex,
                totalCards: pdf.cards.length,
                score: pdf.score,
                totalQuestions: pdf.totalQuestions,
                totalPages: pdf.totalPages
            }
        }));

        res.json(pdfList);
    } catch (error) {
        console.error('List PDFs error:', error);
        res.status(500).json({ error: 'Failed to list PDFs' });
    }
});

app.delete('/api/pdf/delete/:pdfHash', requireAuth, async (req, res) => {
    try {
        const result = await Progress.findOneAndDelete({
            userId: req.user.userId,
            pdfHash: req.params.pdfHash
        });

        if (!result) {
            return res.status(404).json({ error: 'PDF not found' });
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Delete PDF error:', error);
        res.status(500).json({ error: 'Failed to delete PDF' });
    }
});

// ===================================================================
// CANVAS LMS INTEGRATION - Display PDF Names Only
// ===================================================================

app.post('/api/canvas/token', requireAuth, async (req, res) => {
    try {
        const { token } = req.body;
        console.log('🔍 Debug - User ID from token:', req.user.userId);
        if (!token || token.length < 20) {
            return res.status(400).json({ error: 'Invalid token' });
        }

        const user = await User.findById(req.user.userId);
        console.log('🔍 Debug - User found:', user ? 'YES' : 'NO'); // ADD THIS LINE
        console.log('🔍 Debug - User object:', user); // ADD THIS LINE
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        const testResponse = await axios.get(`https://${CANVAS_DOMAIN}/api/v1/users/self`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        await User.findByIdAndUpdate(req.user.userId, { canvasToken: token });

        console.log('✅ Canvas token saved');
        res.json({ success: true, user: testResponse.data.name });
    } catch (error) {
        console.error('Canvas token error:', error.response?.data || error);
        res.status(400).json({ error: 'Invalid Canvas token' });
    }
});

app.get('/api/canvas/courses', requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (!user.canvasToken) {
            return res.status(401).json({ error: 'Canvas not connected' });
        }

        const response = await axios.get(`https://${CANVAS_DOMAIN}/api/v1/courses`, {
            headers: { 'Authorization': `Bearer ${user.canvasToken}` },
            params: {
                enrollment_state: 'active',
                enrollment_type: 'student',
                include: ['term'],
                per_page: 100
            }
        });

        console.log('🔍 Debug - Total courses from Canvas:', response.data.length); // ADD THIS
        console.log('🔍 Debug - All courses:', JSON.stringify(response.data, null, 2));

        const activeCourses = response.data.filter(c =>
            c.workflow_state === 'available' && !c.access_restricted_by_date
        );

        console.log('🔍 Debug - After filtering:', activeCourses.length); // ADD THIS
        console.log('✅ Fetched ${activeCourses.length} courses');
        res.json(activeCourses);
    } catch (error) {
        console.error('Canvas courses error:', error.response?.data || error);
        res.status(500).json({ error: 'Failed to fetch courses' });
    }
});

app.get('/api/canvas/courses/:courseId/modules', requireAuth, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId);

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (!user.canvasToken) {
            return res.status(401).json({ error: 'Canvas not connected' });
        }

        const { courseId } = req.params;

        const modulesResponse = await axios.get(
            `https://${CANVAS_DOMAIN}/api/v1/courses/${courseId}/modules`,
            {
                headers: { 'Authorization': `Bearer ${user.canvasToken}` },
                params: { include: ['items'], per_page: 100 }
            }
        );

        const modules = modulesResponse.data;
        const fileData = [];

        for (const module of modules) {
            const moduleItems = await axios.get(
                `https://${CANVAS_DOMAIN}/api/v1/courses/${courseId}/modules/${module.id}/items`,
                {
                    headers: { 'Authorization': `Bearer ${user.canvasToken}` },
                    params: { per_page: 100 }
                }
            );

            // Get ALL files, not just PDFs
            const fileItems = moduleItems.data.filter(item => item.type === 'File');

            for (const item of fileItems) {
                fileData.push({
                    moduleName: module.name,
                    modulePosition: module.position,
                    fileName: item.title || item.content_details?.filename,
                    fileId: item.content_id,
                    fileType: item.content_details?.filename?.split('.').pop() || 'unknown'
                });
            }
        }

        console.log(`✅ Found ${fileData.length} files in ${modules.length} modules`);
        res.json({ modules: modules.length, files: fileData });
    } catch (error) {
        console.error('Canvas modules error:', error.response?.data || error);
        res.status(500).json({ error: 'Failed to fetch modules' });
    }
});
app.delete('/api/canvas/disconnect', requireAuth, async (req, res) => {
    try {
        await User.findByIdAndUpdate(req.user.userId, { canvasToken: null });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});



// ===================================================================
// START SERVER
// ===================================================================


// ===================================================================
// GROQ API PROXY - Secure API Key on Backend
// ===================================================================

app.post('/api/groq/generate', requireAuth, async (req, res) => {



    try {
        const { prompt, maxTokens = 2000 } = req.body;

        const GROQ_API_KEY = process.env.GROQ_API_KEY;

        if (!GROQ_API_KEY) {
            return res.status(500).json({ error: 'Groq API key not configured' });
        }

        const response = await axios.post(
            'https://api.groq.com/openai/v1/chat/completions',
            {
                model: 'llama-3.3-70b-versatile',
                max_tokens: maxTokens,
                temperature: 0.7,
                messages: [
                    {
                        role: 'system',
                        content: 'You are an expert educator creating learning materials.'
                    },
                    {
                        role: 'user',
                        content: prompt
                    }
                ]
            },
            {
                headers: {
                    'Authorization': `Bearer ${GROQ_API_KEY}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        res.json(response.data);

    } catch (error) {
        console.error('Groq API error:', error.response?.data || error.message);

        if (error.response?.status === 429) {
            return res.status(429).json({
                error: 'Rate limit exceeded. Please wait a moment and try again.'
            });
        }

        res.status(500).json({
            error: 'Failed to generate content',
            details: error.response?.data?.error || error.message
        });
    }
});

// ===================================================================
// START SERVER
// ===================================================================

app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📊 MongoDB: ${MONGODB_URI ? 'Connected' : 'Not configured'}`);
    console.log(`🎨 Canvas: ${CANVAS_DOMAIN}`);
});
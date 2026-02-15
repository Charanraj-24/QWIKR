const express = require('express');
const router = express.Router();
const multer = require('multer');
const crypto = require('crypto');
const { s3Client, BUCKET_NAME } = require('../config/s3');
const { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = require('@aws-sdk/client-s3');
const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');
const { auth } = require('../middleware/auth');
const Progress = require('../models/Progress');

// Use memory storage (don't save to disk)
const storage = multer.memoryStorage();
const upload = multer({
    storage,
    limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
    fileFilter: (req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files are allowed'), false);
        }
    }
});

// Helper: Generate S3 key (path in bucket)
const generateS3Key = (userId, pdfHash) => {
    return `pdfs/${userId}/${pdfHash}.pdf`;
};

// Helper: Generate a signed URL for secure PDF access
const generateSignedUrl = async (s3Key) => {
    const command = new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: s3Key,
    });
    return await getSignedUrl(s3Client, command, { expiresIn: 3600 });
};

// @route   POST /api/pdf/upload
router.post('/upload', auth, upload.single('pdf'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No PDF file provided' });
        }

        console.log(`📄 Uploading: ${req.file.originalname} for user ${req.user.username}`);

        // Generate hash to uniquely identify PDF
        const pdfHash = crypto
            .createHash('md5')
            .update(req.file.buffer)
            .digest('hex');

        // Check if already uploaded
        const existingProgress = await Progress.findOne({
            userId: req.userId,
            pdfHash: pdfHash
        });

        if (existingProgress && existingProgress.pdfS3Key) {
            console.log('✅ PDF already exists in S3');
            const signedUrl = await generateSignedUrl(existingProgress.pdfS3Key);
            return res.json({
                message: 'PDF already uploaded',
                pdfUrl: signedUrl,
                pdfS3Key: existingProgress.pdfS3Key,
                pdfHash: pdfHash,
                alreadyExists: true
            });
        }

        // Upload to S3
        const s3Key = generateS3Key(req.userId, pdfHash);

        await s3Client.send(new PutObjectCommand({
            Bucket: BUCKET_NAME,
            Key: s3Key,
            Body: req.file.buffer,
            ContentType: 'application/pdf',
            Metadata: {
                userId: req.userId.toString(),
                username: req.user.username,
                originalName: req.file.originalname,
            }
        }));

        console.log(`✅ Uploaded to S3: ${s3Key}`);

        const signedUrl = await generateSignedUrl(s3Key);

        res.status(201).json({
            message: 'PDF uploaded successfully',
            pdfUrl: signedUrl,
            pdfS3Key: s3Key,
            pdfHash: pdfHash,
            pdfName: req.file.originalname,
            alreadyExists: false
        });

    } catch (error) {
        console.error('Upload error:', error);
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'PDF too large. Max 50MB.' });
        }
        res.status(500).json({ error: 'Failed to upload PDF' });
    }
});

// @route   GET /api/pdf/url/:pdfHash - Get fresh signed URL
router.get('/url/:pdfHash', auth, async (req, res) => {
    try {
        const progress = await Progress.findOne({
            userId: req.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress || !progress.pdfS3Key) {
            return res.status(404).json({ error: 'PDF not found' });
        }

        const signedUrl = await generateSignedUrl(progress.pdfS3Key);

        res.json({
            pdfUrl: signedUrl,
            pdfName: progress.pdfName,
            expiresIn: 3600
        });

    } catch (error) {
        console.error('Get URL error:', error);
        res.status(500).json({ error: 'Failed to get PDF URL' });
    }
});

// @route   GET /api/pdf/list - Get all user PDFs
router.get('/list', auth, async (req, res) => {
    try {
        const progresses = await Progress.find({
            userId: req.userId,
            pdfS3Key: { $exists: true, $ne: '' }
        })
            .select('pdfName pdfHash pdfS3Key currentIndex totalPages score totalQuestions lastUpdated')
            .sort({ lastUpdated: -1 });

        const pdfsWithUrls = await Promise.all(
            progresses.map(async (p) => {
                try {
                    const signedUrl = await generateSignedUrl(p.pdfS3Key);
                    return {
                        pdfName: p.pdfName,
                        pdfHash: p.pdfHash,
                        pdfUrl: signedUrl,
                        progress: {
                            currentIndex: p.currentIndex,
                            totalPages: p.totalPages,
                            score: p.score,
                            totalQuestions: p.totalQuestions,
                        },
                        lastUpdated: p.lastUpdated
                    };
                } catch (err) {
                    return null;
                }
            })
        );

        res.json({
            count: pdfsWithUrls.filter(Boolean).length,
            pdfs: pdfsWithUrls.filter(Boolean)
        });

    } catch (error) {
        console.error('List error:', error);
        res.status(500).json({ error: 'Failed to get PDF list' });
    }
});

// @route   DELETE /api/pdf/:pdfHash - Delete PDF and progress
router.delete('/:pdfHash', auth, async (req, res) => {
    try {
        const progress = await Progress.findOne({
            userId: req.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress) {
            return res.status(404).json({ error: 'PDF not found' });
        }

        if (progress.pdfS3Key) {
            await s3Client.send(new DeleteObjectCommand({
                Bucket: BUCKET_NAME,
                Key: progress.pdfS3Key,
            }));
            console.log(`✅ Deleted from S3: ${progress.pdfS3Key}`);
        }

        await Progress.findOneAndDelete({ userId: req.userId, pdfHash: req.params.pdfHash });

        res.json({ message: 'PDF and progress deleted successfully' });

    } catch (error) {
        console.error('Delete error:', error);
        res.status(500).json({ error: 'Failed to delete PDF' });
    }
});

module.exports = router;
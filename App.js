import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Upload, CheckCircle, XCircle, ArrowRight, Brain, Zap, Trophy, LogOut, Sparkles, Target, Award, Star, Crown, Rocket } from 'lucide-react';
import { authAPI, progressAPI, pdfAPI, canvasAPI, groqAPI } from './api';

// PDF.js library for PDF processing
const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/tesseract.min.js';

// Add CSS animation for card transitions
const cardStyles = `
  @keyframes fadeIn {
    from {
      opacity: 0;
      transform: scale(0.95);
    }
    to {
      opacity: 1;
      transform: scale(1);
    }
  }
  .animate-fadeIn {
    animation: fadeIn 0.3s ease-out;
  }
  .perspective-1000 {
    perspective: 1000px;
  }
  @keyframes gradient-shift {
    0% { background-position: 0% 50%; }
    50% { background-position: 100% 50%; }
    100% { background-position: 0% 50%; }
  }

  @keyframes floatUp {
    0%, 100% { transform: translateY(0px) rotate(0deg); }
    50% { transform: translateY(-20px) rotate(5deg); }
  }

  @keyframes bounce {
    0%, 100% { transform: translateY(0); }
    50% { transform: translateY(-10px); }
  }

  @keyframes wiggle {
    0%, 100% { transform: rotate(0deg); }
    25% { transform: rotate(-5deg); }
    75% { transform: rotate(5deg); }
  }

  @keyframes spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }

  .animated-bg-1 { background: linear-gradient(-45deg, #ee7752, #e73c7e, #23a6d5, #23d5ab); background-size: 400% 400%; animation: gradient-shift 15s ease infinite; }
  .animated-bg-2 { background: linear-gradient(-45deg, #667eea, #764ba2, #f093fb, #4facfe); background-size: 400% 400%; animation: gradient-shift 12s ease infinite; }
  .animated-bg-3 { background: linear-gradient(-45deg, #fa709a, #fee140, #30cfd0, #330867); background-size: 400% 400%; animation: gradient-shift 18s ease infinite; }
  .animated-bg-4 { background: linear-gradient(-45deg, #a8edea, #fed6e3, #ffecd2, #fcb69f); background-size: 400% 400%; animation: gradient-shift 10s ease infinite; }
  .animated-bg-5 { background: linear-gradient(-45deg, #ff9a56, #ff6a88, #ff99c8, #fcf6f5); background-size: 400% 400%; animation: gradient-shift 14s ease infinite; }
  .animated-bg-6 { background: linear-gradient(-45deg, #0f2027, #203a43, #2c5364, #4ca1af); background-size: 400% 400%; animation: gradient-shift 16s ease infinite; }
  .animated-bg-7 { background: linear-gradient(-45deg, #fc466b, #3f5efb, #a044ff, #e056fd); background-size: 400% 400%; animation: gradient-shift 13s ease infinite; }
  .animated-bg-8 { background: linear-gradient(-45deg, #11998e, #38ef7d, #f5af19, #f12711); background-size: 400% 400%; animation: gradient-shift 17s ease infinite; }
  .animated-bg-9 { background: linear-gradient(-45deg, #834d9b, #d04ed6, #f093fb, #4facfe); background-size: 400% 400%; animation: gradient-shift 11s ease infinite; }
  .animated-bg-10 { background: linear-gradient(-45deg, #ff6a00, #ee0979, #b06ab3, #4568dc); background-size: 400% 400%; animation: gradient-shift 19s ease infinite; }

  .animated-bg-quiz-1 { background: linear-gradient(-45deg, #f093fb, #f5576c, #4facfe, #00f2fe); background-size: 400% 400%; animation: gradient-shift 8s ease infinite; }
  .animated-bg-quiz-2 { background: linear-gradient(-45deg, #ffd89b, #19547b, #667eea, #764ba2); background-size: 400% 400%; animation: gradient-shift 9s ease infinite; }
  .animated-bg-quiz-3 { background: linear-gradient(-45deg, #ff0844, #ffb199, #ff6a00, #ee0979); background-size: 400% 400%; animation: gradient-shift 7s ease infinite; }

  .particle { position: absolute; width: 4px; height: 4px; background: white; border-radius: 50%; animation: particleFloat 3s infinite ease-in-out; }
  @keyframes particleFloat { 0%, 100% { transform: translateY(0) translateX(0); } 50% { transform: translateY(-40px) translateX(-10px); } }

  .floating-icon { animation: floatUp 3s ease-in-out infinite; }
  .bouncing-icon { animation: bounce 2s ease-in-out infinite; }
  .wiggling-icon { animation: wiggle 1s ease-in-out infinite; }
  .spinning-icon { animation: spin 4s linear infinite; }

  .glow-effect { position: absolute; inset: -2px; background: linear-gradient(45deg, transparent 30%, rgba(255,255,255,0.3) 50%, transparent 70%); border-radius: 1.5rem; animation: shimmer 3s infinite; pointer-events: none; }
  @keyframes shimmer { 0% { background-position: -1000px 0; } 100% { background-position: 1000px 0; } }

  .glass-morphism { background: rgba(255, 255, 255, 0.1); backdrop-filter: blur(10px); border: 1px solid rgba(255, 255, 255, 0.2); }
  .glass-morphism-dark { background: rgba(0, 0, 0, 0.2); backdrop-filter: blur(10px); border: 1px solid rgba(255, 255, 255, 0.1); }

  @keyframes confettiFall { 0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; } 100% { transform: translateY(100vh) rotate(720deg); opacity: 0; } }
  .confetti { position: absolute; width: 10px; height: 10px; animation: confettiFall 3s linear infinite; }

`;

// Inject styles
if (typeof document !== 'undefined') {
    const styleId = 'card-flip-styles';
    if (!document.getElementById(styleId)) {
        const style = document.createElement('style');
        style.id = styleId;
        style.textContent = cardStyles;
        document.head.appendChild(style);
    }
}

export default function AILearningApp() {
    const [user, setUser] = useState(null);
    const [pdfFile, setPdfFile] = useState(null);
    const [pdfText, setPdfText] = useState('');
    const [cards, setCards] = useState([]);
    const [currentIndex, setCurrentIndex] = useState(0);
    const [loading, setLoading] = useState(false);
    // quizMode removed - not needed with card-flip interface
    const [selectedAnswer, setSelectedAnswer] = useState(null);
    const [showResult, setShowResult] = useState(false);
    const [score, setScore] = useState(0);
    const [totalQuestions, setTotalQuestions] = useState(0);
    const scrollContainerRef = useRef(null);
    const [isGenerating, setIsGenerating] = useState(false);
    const [pdfLoaded, setPdfLoaded] = useState(false);
    const [currentChunk, setCurrentChunk] = useState(0);
    const [ocrProgress, setOcrProgress] = useState(0);
    const [ocrStatus, setOcrStatus] = useState('');
    const [pdfHash, setPdfHash] = useState('');
    const pdfTextRef = useRef('');

    // New state for auth UI
    const [isRegistering, setIsRegistering] = useState(false);
    const [loginError, setLoginError] = useState('');
    const [loginLoading, setLoginLoading] = useState(false);
    const [pdfS3Key, setPdfS3Key] = useState('');
    const [showLibrary, setShowLibrary] = useState(false);
    const [userPDFs, setUserPDFs] = useState([]);

    // Canvas Integration State
    const [showCanvasSetup, setShowCanvasSetup] = useState(false);
    const [canvasToken, setCanvasToken] = useState('');
    const [canvasConnected, setCanvasConnected] = useState(false);
    const [showCanvasPDFList, setShowCanvasPDFList] = useState(false);
    const [canvasCourses, setCanvasCourses] = useState([]);
    const [selectedCourse, setSelectedCourse] = useState(null);
    const [canvasPDFs, setCanvasPDFs] = useState([]);
    const [canvasLoading, setCanvasLoading] = useState(false);

    // Enhanced helper functions with randomization
    const getCardBackground = (index) => {
        const backgrounds = ['animated-bg-1', 'animated-bg-2', 'animated-bg-3', 'animated-bg-4', 'animated-bg-5', 'animated-bg-6', 'animated-bg-7', 'animated-bg-8', 'animated-bg-9', 'animated-bg-10'];
        return backgrounds[index % backgrounds.length];
    };

    const getQuizBackground = (index) => {
        const quizBackgrounds = ['animated-bg-quiz-1', 'animated-bg-quiz-2', 'animated-bg-quiz-3'];
        return quizBackgrounds[index % quizBackgrounds.length];
    };

    const getRandomIconAnimation = () => {
        const animations = ['floating-icon', 'bouncing-icon', 'wiggling-icon'];
        return animations[Math.floor(Math.random() * animations.length)];
    };

    const ParticleBackground = ({ count = 20 }) => (
        <div className="absolute inset-0 overflow-hidden rounded-3xl opacity-30 pointer-events-none">
            {Array.from({ length: count }).map((_, i) => (
                <div key={i} className="particle" style={{ left: `${Math.random() * 100}%`, top: `${Math.random() * 100}%`, animationDelay: `${Math.random() * 3}s`, animationDuration: `${2 + Math.random() * 2}s` }} />
            ))}
        </div>
    );

    const ConfettiEffect = ({ show }) => {
        if (!show) return null;
        const colors = ['#ff6b6b', '#4ecdc4', '#45b7d1', '#f7b731', '#5f27cd'];
        return (
            <div className="fixed inset-0 pointer-events-none z-50">
                {Array.from({ length: 50 }).map((_, i) => (
                    <div key={i} className="confetti" style={{ left: `${Math.random() * 100}%`, background: colors[Math.floor(Math.random() * colors.length)], animationDelay: `${Math.random() * 2}s` }} />
                ))}
            </div>
        );
    };

    const [libraryLoading, setLibraryLoading] = useState(false);
    const [isPreGenerating, setIsPreGenerating] = useState(false);
    const [pdfProgress, setPdfProgress] = useState({ current: 0, total: 0 });
    const [useOCRForAll, setUseOCRForAll] = useState(false);
    const [ocrDecisionMade, setOcrDecisionMade] = useState(false);
    const lastGenerationTrigger = useRef(0);
    const pageRangeByChunk = useRef({});  // Maps chunk index to page range

    // Login with MongoDB
    const handleLogin = async (e) => {
        e.preventDefault();
        setLoginError('');
        setLoginLoading(true);
        const username = e.target.username.value.trim();
        const password = e.target.password.value;
        try {
            const data = await authAPI.login(username, password);
            setUser(data.user);
            console.log('✅ Login successful:', data.user.username);
        } catch (error) {
            setLoginError(error.message);
        } finally {
            setLoginLoading(false);
        }
    };

    // Register with MongoDB
    const handleRegister = async (e) => {
        e.preventDefault();
        setLoginError('');
        setLoginLoading(true);
        const username = e.target.username.value.trim();
        const email = e.target.email.value.trim();
        const password = e.target.password.value;
        const confirmPassword = e.target.confirmPassword.value;
        if (password.length < 6) { setLoginError('Password must be at least 6 characters'); setLoginLoading(false); return; }
        if (password !== confirmPassword) { setLoginError('Passwords do not match'); setLoginLoading(false); return; }
        try {
            const data = await authAPI.register(username, email, password);
            setUser(data.user);
            console.log('✅ Registration successful:', data.user.username);
        } catch (error) {
            setLoginError(error.message);
        } finally {
            setLoginLoading(false);
        }
    };

    // Logout
    const handleLogout = () => {
        authAPI.logout();
        setUser(null); setPdfFile(null); setCards([]); setCurrentIndex(0);
        setPdfText(''); setPdfLoaded(false); setPdfHash(''); setPdfS3Key('');
        setShowLibrary(false); setUserPDFs([]);
    };

    // Load user's PDF library

    // ===================================================================
    // CANVAS INTEGRATION FUNCTIONS
    // ===================================================================

    const connectCanvas = () => {
        setShowCanvasSetup(true);
    };

    const saveCanvasToken = async () => {
        if (!canvasToken.trim()) {
            alert('Please enter your Canvas access token');
            return;
        }

        setCanvasLoading(true);
        try {
            const result = await canvasAPI.saveToken(canvasToken);
            setCanvasConnected(true);
            setShowCanvasSetup(false);
            setCanvasToken('');
            alert(`✅ Canvas connected! Welcome, ${result.user}`);
        } catch (error) {
            alert(error.message);
        } finally {
            setCanvasLoading(false);
        }
    };

    const showCanvasPDFs = async () => {
        if (!canvasConnected) {
            connectCanvas();
            return;
        }

        setCanvasLoading(true);
        try {
            const courses = await canvasAPI.getCourses();
            setCanvasCourses(courses);
            setShowCanvasPDFList(true);
        } catch (error) {
            alert('Failed to load courses: ' + error.message);
        } finally {
            setCanvasLoading(false);
        }
    };

    const loadCoursePDFs = async (courseId, courseName) => {
        setCanvasLoading(true);
        try {
            const data = await canvasAPI.getModulePDFs(courseId);
            setCanvasPDFs(data.pdfs);
            setSelectedCourse({ id: courseId, name: courseName });
        } catch (error) {
            alert('Failed to load PDFs: ' + error.message);
        } finally {
            setCanvasLoading(false);
        }
    };

    const loadUserPDFs = async () => {
        setLibraryLoading(true);
        try {
            const pdfs = await pdfAPI.list();
            setUserPDFs(pdfs);
            setShowLibrary(true);
            console.log('✅ Loaded PDF library:', pdfs.length, 'PDFs');
        } catch (error) {
            console.error('Failed to load PDFs:', error);
            alert('Failed to load your PDFs: ' + error.message);
        } finally {
            setLibraryLoading(false);
        }
    };

    // Load a PDF from library
    const loadPDFFromLibrary = async (pdfData) => {
        setLoading(true);
        setShowLibrary(false);
        try {
            console.log('Loading PDF from library:', pdfData.pdfName);

            // Load progress
            const progress = await progressAPI.load(pdfData.pdfHash);

            if (progress) {
                // Ask if user wants to resume or start fresh
                const resume = window.confirm(
                    `📚 "${pdfData.pdfName}"\n\n` +
                    `Previous Progress:\n` +
                    `• Cards completed: ${progress.currentIndex + 1}/${progress.cards.length}\n` +
                    `• Score: ${progress.score}/${progress.totalQuestions}\n\n` +
                    `Resume from where you left off?\n` +
                    `(Cancel to start from beginning)`
                );

                if (resume) {
                    // Resume existing progress
                    setCards(progress.cards);
                    setCurrentIndex(progress.currentIndex);
                    setScore(progress.score);
                    setTotalQuestions(progress.totalQuestions);
                } else {
                    // Start fresh - keep cards but reset progress
                    setCards(progress.cards);
                    setCurrentIndex(0);
                    setScore(0);
                    setTotalQuestions(0);
                }

                pdfTextRef.current = progress.pdfText;
                setPdfText(progress.pdfText);
                setCurrentChunk(progress.currentChunk || 0);
                setPdfHash(pdfData.pdfHash);
                setPdfS3Key(progress.pdfS3Key || '');
                setPdfFile({ name: pdfData.pdfName });

                // Images will be re-extracted from PDF automatically

                // Load PDF object from S3 URL and re-extract images
                if (pdfData.pdfUrl) {
                    try {
                        const response = await fetch(pdfData.pdfUrl);
                        const blob = await response.blob();
                        const file = new File([blob], pdfData.pdfName, { type: 'application/pdf' });
                        const { pdf, totalPages } = await extractPDFText(file);

                        window.currentPDF = {
                            pdf,
                            totalPages: progress.totalPages || totalPages,
                            lastExtractedPage: progress.lastExtractedPage || 10
                        };
                    } catch (err) {
                        console.error('Failed to load PDF from S3:', err);
                    }
                }

                setPdfLoaded(true);
                console.log('✅ PDF loaded from library');
            } else {
                alert('No progress found for this PDF');
            }
        } catch (error) {
            console.error('Failed to load PDF:', error);
            alert('Failed to load PDF: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    // Delete a PDF from library
    const deletePDFFromLibrary = async (pdfHash, pdfName) => {
        const confirm = window.confirm(`Delete "${pdfName}" and all progress?\n\nThis cannot be undone.`);
        if (!confirm) return;

        try {
            await pdfAPI.delete(pdfHash);
            console.log('✅ PDF deleted:', pdfName);
            // Refresh library
            await loadUserPDFs();
        } catch (error) {
            console.error('Failed to delete PDF:', error);
            alert('Failed to delete PDF: ' + error.message);
        }
    };

    // Save progress to MongoDB
    const saveProgress = async () => {
        if (!user || cards.length === 0) return;
        try {
            await progressAPI.save({
                pdfName: pdfFile?.name || 'Untitled PDF',
                cards,
                currentIndex,
                score,
                totalQuestions,
                pdfText: pdfTextRef.current,
                currentChunk,
                totalPages: window.currentPDF?.totalPages || 0,
                lastExtractedPage: window.currentPDF?.lastExtractedPage || 3,
                pdfS3Key: pdfS3Key || ''
                // Note: Images not stored - will be re-extracted from PDF on resume
            });
            console.log('✅ Progress saved to MongoDB');
        } catch (error) {
            console.error('Failed to save progress:', error);
        }
    };

    // Restore user session on page load
    useEffect(() => {
        const storedUser = authAPI.getCurrentUser();
        if (storedUser) {
            setUser(storedUser);
            console.log('✅ Session restored:', storedUser.username);
        }
    }, []);

    // Load PDF library when user logs in
    useEffect(() => {
        if (user && !pdfLoaded && cards.length === 0) {
            loadUserPDFs();
        }
    }, [user]);

    // Auto-save progress
    useEffect(() => {
        if (user && cards.length > 0) {
            saveProgress();
        }
    }, [cards, currentIndex, score, totalQuestions]);

    // Load PDF.js and Tesseract.js libraries
    useEffect(() => {
        // Load PDF.js
        const pdfScript = document.createElement('script');
        pdfScript.src = PDFJS_CDN;
        pdfScript.async = true;
        pdfScript.onload = () => {
            // Configure PDF.js worker
            if (window.pdfjsLib) {
                window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
                console.log('PDF.js loaded and worker configured');
            }
        };
        document.body.appendChild(pdfScript);

        // Load Tesseract.js for OCR
        const tesseractScript = document.createElement('script');
        tesseractScript.src = TESSERACT_CDN;
        tesseractScript.async = true;
        tesseractScript.onload = () => {
            console.log('Tesseract.js loaded for OCR support');
        };
        document.body.appendChild(tesseractScript);

        return () => {
            if (document.body.contains(pdfScript)) {
                document.body.removeChild(pdfScript);
            }
            if (document.body.contains(tesseractScript)) {
                document.body.removeChild(tesseractScript);
            }
        };
    }, []);

    // Extract text from PDF
    const extractPDFText = async (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = async (e) => {
                try {
                    const typedArray = new Uint8Array(e.target.result);
                    const pdf = await window.pdfjsLib.getDocument(typedArray).promise;

                    // Extract first 20 pages initially for better coverage
                    let text = '';
                    const pagesToExtract = Math.min(20, pdf.numPages);

                    for (let i = 1; i <= pagesToExtract; i++) {
                        const page = await pdf.getPage(i);
                        const content = await page.getTextContent();
                        const pageText = content.items.map(item => item.str).join(' ');
                        text += pageText + '\n\n';
                    }

                    resolve({ initialText: text, totalPages: pdf.numPages, pdf });
                } catch (error) {
                    reject(error);
                }
            };
            reader.readAsArrayBuffer(file);
        });
    };



    // OCR function to extract text from image-based PDFs
    const extractTextWithOCR = async (file) => {
        return new Promise(async (resolve, reject) => {
            try {
                setOcrStatus('Loading PDF...');
                const reader = new FileReader();

                reader.onload = async (e) => {
                    try {
                        const typedArray = new Uint8Array(e.target.result);
                        const pdf = await window.pdfjsLib.getDocument(typedArray).promise;

                        const pagesToProcess = Math.min(3, pdf.numPages); // Process first 3 pages
                        let fullText = '';

                        console.log(`Starting OCR on ${pagesToProcess} pages...`);

                        for (let pageNum = 1; pageNum <= pagesToProcess; pageNum++) {
                            setOcrStatus(`Processing page ${pageNum} of ${pagesToProcess}...`);
                            setOcrProgress(Math.round((pageNum / pagesToProcess) * 100));

                            const page = await pdf.getPage(pageNum);
                            const viewport = page.getViewport({ scale: 2.0 }); // Higher scale for better OCR

                            // Create canvas to render PDF page as image
                            const canvas = document.createElement('canvas');
                            const context = canvas.getContext('2d');
                            canvas.height = viewport.height;
                            canvas.width = viewport.width;

                            // Render PDF page to canvas
                            await page.render({
                                canvasContext: context,
                                viewport: viewport
                            }).promise;

                            // Convert canvas to image
                            const imageData = canvas.toDataURL('image/png');

                            // Perform OCR on the image
                            console.log(`Running OCR on page ${pageNum}...`);
                            const result = await window.Tesseract.recognize(
                                imageData,
                                'eng',
                                {
                                    logger: (m) => {
                                        if (m.status === 'recognizing text') {
                                            const progress = Math.round(m.progress * 100);
                                            setOcrStatus(`Page ${pageNum}: ${progress}% complete`);
                                        }
                                    }
                                }
                            );

                            fullText += result.data.text + '\n\n';
                            console.log(`Page ${pageNum} OCR complete. Extracted ${result.data.text.length} characters.`);
                        }

                        setOcrProgress(100);
                        setOcrStatus('OCR complete!');

                        resolve({ initialText: fullText, totalPages: pdf.numPages, pdf });
                    } catch (error) {
                        reject(error);
                    }
                };

                reader.readAsArrayBuffer(file);
            } catch (error) {
                reject(error);
            }
        });
    };

    // Handle PDF upload
    const handlePDFUpload = async (e) => {
        console.log('=== PDF UPLOAD STARTED ===');
        const file = e.target.files[0];

        if (!file) {
            alert('No file was selected. Please try again.');
            return;
        }

        if (file.type !== 'application/pdf') {
            alert('Please upload a valid PDF file');
            return;
        }

        console.log('✓ Valid PDF file detected:', file.name);
        setLoading(true);
        setPdfFile(file);

        try {
            // Step 1: Extract text first (to generate hash)
            if (!window.pdfjsLib) {
                await new Promise(resolve => setTimeout(resolve, 3000));
                if (!window.pdfjsLib) {
                    throw new Error('PDF.js failed to load. Please refresh the page.');
                }
            }

            console.log('Extracting text from PDF...');
            let { initialText, totalPages, pdf } = await extractPDFText(file);

            // Step 2: Handle image-based PDFs with OCR
            if (!initialText || initialText.trim().length < 20) {
                if (window.Tesseract) {
                    const useOCR = window.confirm(
                        `This PDF appears to be image-based.\n\nUse OCR to extract text? (30-60 seconds per page)`
                    );
                    if (useOCR) {
                        setOcrProgress(0);
                        setOcrStatus('Initializing OCR...');
                        const ocrResult = await extractTextWithOCR(file);
                        initialText = ocrResult.initialText;
                        pdf = ocrResult.pdf;
                        totalPages = ocrResult.totalPages;
                        setOcrProgress(0);
                        setOcrStatus('');
                    } else {
                        setLoading(false);
                        return;
                    }
                } else {
                    throw new Error('Could not extract text from PDF.');
                }
            }

            // Step 3: Check if this PDF was uploaded before (using text hash)
            console.log('Checking for existing progress...');
            const checkResult = await progressAPI.check(initialText);
            const currentPdfHash = checkResult.pdfHash;
            setPdfHash(currentPdfHash);

            // Step 4: Check if PDF URL already exists in database
            const existingPdf = await pdfAPI.getUrl(currentPdfHash);

            if (existingPdf && checkResult.exists) {
                // PDF was uploaded before AND progress exists
                const resume = window.confirm(
                    `📚 Found existing progress for "${file.name}"!\n\n` +
                    `Cards completed: ${checkResult.progress?.currentIndex || 0}\n` +
                    `Score: ${checkResult.progress?.score || 0}/${checkResult.progress?.totalQuestions || 0}\n\n` +
                    `Would you like to resume from where you left off?`
                );

                if (resume) {
                    // Load full progress from database
                    const progress = await progressAPI.load(currentPdfHash);
                    if (progress) {
                        setCards(progress.cards || []);
                        setCurrentIndex(progress.currentIndex || 0);
                        setScore(progress.score || 0);
                        setTotalQuestions(progress.totalQuestions || 0);
                        pdfTextRef.current = progress.pdfText || initialText;
                        setPdfText(pdfTextRef.current);
                        setCurrentChunk(progress.currentChunk || 0);
                        window.currentPDF = {
                            pdf,
                            totalPages: progress.totalPages || totalPages,
                            lastExtractedPage: progress.lastExtractedPage || 3
                        };
                        setPdfLoaded(true);
                        console.log('✅ Progress resumed from database!');
                        setLoading(false);
                        return;
                    }
                }
            }

            // Step 5: Upload PDF to AWS S3 (first time or user chose not to resume)
            if (!existingPdf) {
                console.log('Uploading PDF to AWS S3...');
                setOcrStatus('Uploading PDF to cloud storage...');
                setOcrProgress(30);
                try {
                    const uploadResult = await pdfAPI.upload(file);
                    setPdfS3Key(uploadResult.pdfS3Key);
                    setOcrProgress(70);
                    console.log('✅ PDF uploaded to S3:', uploadResult.pdfS3Key);
                } catch (uploadError) {
                    console.error('S3 upload failed:', uploadError);
                    // Continue without cloud storage if upload fails
                } finally {
                    setOcrProgress(0);
                    setOcrStatus('');
                }
            }

            // Step 6: Check if we have enough text, automatically use OCR if needed
            if (initialText.trim().length < 500) {
                console.log('⚠️ Image-based PDF detected, automatically using OCR...');

                if (window.Tesseract) {
                    setOcrStatus('Processing first 10 pages with OCR...');
                    setOcrProgress(0);
                    setUseOCRForAll(true);
                    setOcrDecisionMade(true);

                    // Extract first 10 pages with OCR automatically
                    let ocrText = '';
                    for (let pageNum = 1; pageNum <= Math.min(10, totalPages); pageNum++) {
                        setOcrStatus(`Processing page ${pageNum} of ${Math.min(10, totalPages)}...`);
                        setOcrProgress(Math.round((pageNum / Math.min(10, totalPages)) * 100));

                        const page = await pdf.getPage(pageNum);
                        const viewport = page.getViewport({ scale: 2.0 });

                        const canvas = document.createElement('canvas');
                        const context = canvas.getContext('2d');
                        canvas.height = viewport.height;
                        canvas.width = viewport.width;

                        await page.render({ canvasContext: context, viewport: viewport }).promise;
                        const imageData = canvas.toDataURL('image/png');

                        const result = await window.Tesseract.recognize(imageData, 'eng');
                        ocrText += result.data.text + '\n\n';

                        console.log(`Page ${pageNum} OCR complete: ${result.data.text.length} characters`);
                    }

                    initialText = ocrText;
                    setPdfText(ocrText);
                    pdfTextRef.current = ocrText;
                    window.currentPDF = { pdf, totalPages, lastExtractedPage: 20 };
                    setPdfProgress({ current: 10, total: totalPages });

                    setOcrProgress(0);
                    setOcrStatus('');
                    console.log(`✅ Initial OCR complete! Extracted ${ocrText.length} characters from first 10 pages`);
                } else {
                    alert('This PDF has very little text and OCR is not available. Please try a different PDF.');
                    setLoading(false);
                    return;
                }
            } else {
                // Regular PDF with text
                setPdfText(initialText);
                pdfTextRef.current = initialText;
                window.currentPDF = { pdf, totalPages, lastExtractedPage: 20 };
                setPdfProgress({ current: 10, total: totalPages });
            }


            // Step 7: Generate initial cards
            console.log('Generating learning cards from extracted text...');
            await generateCards(pdfTextRef.current, 0);

            setPdfLoaded(true);
            console.log('✅ PDF processing complete!');

        } catch (error) {
            console.error('❌ Error processing PDF:', error);
            alert(`Failed to process PDF: ${error.message}`);
        } finally {
            setLoading(false);
            setOcrProgress(0);
            setOcrStatus('');
            console.log('=== PDF UPLOAD ENDED ===');
        }
    };

    // Extract more text from PDF as needed
    const extractMorePDFText = async () => {
        console.log('extractMorePDFText called');

        if (!window.currentPDF) {
            console.error('❌ No PDF object found in extractMorePDFText');
            return '';
        }

        const { pdf, totalPages, lastExtractedPage } = window.currentPDF;

        console.log(`📄 extractMorePDFText called: ${lastExtractedPage}/${totalPages} pages extracted`);

        if (lastExtractedPage >= totalPages) {
            console.log(`✅ All ${totalPages} pages already extracted`);
            return '';
        }

        const startPage = lastExtractedPage + 1;
        // For OCR PDFs, only extract 5 pages at a time (faster feedback)
        // For regular PDFs, extract 20 pages
        const pagesToExtract = useOCRForAll ? 5 : 20;
        const endPage = Math.min(startPage + pagesToExtract - 1, totalPages);

        console.log(`📖 Extracting pages ${startPage} to ${endPage} (${endPage - startPage + 1} pages)${useOCRForAll ? ' with OCR' : ''}...`);

        let newText = '';
        let needsOCR = false;

        try {
            // Try regular text extraction first
            for (let i = startPage; i <= endPage; i++) {
                const page = await pdf.getPage(i);
                const content = await page.getTextContent();
                const pageText = content.items.map(item => item.str).join(' ');
                newText += pageText + '\n\n';
                console.log(`Page ${i} extracted: ${pageText.length} characters`);

                if (pageText.length < 10) {
                    needsOCR = true;
                }
            }

            // If very little text was extracted, use OCR
            if (needsOCR && newText.trim().length < 50) {
                console.log('Very little text extracted, checking if OCR is available...');

                if (window.Tesseract) {
                    // Only ask once for the entire PDF
                    let shouldUseOCR = useOCRForAll;

                    if (!ocrDecisionMade) {
                        shouldUseOCR = window.confirm(
                            `This PDF appears to be image-based (scanned).\n\n` +
                            `Use OCR to extract ALL remaining pages?\n` +
                            `(Takes 30-60 seconds per page)\n\n` +
                            `Click OK to use OCR for the entire PDF, or Cancel to skip.`
                        );
                        setOcrDecisionMade(true);
                        setUseOCRForAll(shouldUseOCR);
                    }

                    if (shouldUseOCR) {
                        console.log('Using OCR for first 5 pages, will extract more later...');
                        newText = ''; // Reset

                        // Only process first 5 pages, not all 20!
                        // The rest will be processed when more cards are needed
                        const ocrEndPage = Math.min(startPage + 4, endPage);
                        console.log(`📄 OCR: Processing pages ${startPage}-${ocrEndPage} (first batch only)`);

                        for (let i = startPage; i <= ocrEndPage; i++) {
                            setOcrStatus(`Processing page ${i} of ${ocrEndPage}...`);
                            setOcrProgress(Math.round(((i - startPage + 1) / (ocrEndPage - startPage + 1)) * 100));

                            const page = await pdf.getPage(i);
                            const viewport = page.getViewport({ scale: 2.0 });

                            const canvas = document.createElement('canvas');
                            const context = canvas.getContext('2d');
                            canvas.height = viewport.height;
                            canvas.width = viewport.width;

                            await page.render({
                                canvasContext: context,
                                viewport: viewport
                            }).promise;

                            const imageData = canvas.toDataURL('image/png');

                            console.log(`Running OCR on page ${i}...`);
                            const result = await window.Tesseract.recognize(imageData, 'eng');

                            newText += result.data.text + '\n\n';
                            console.log(`Page ${i} OCR complete: ${result.data.text.length} characters`);
                        }

                        // Update to the actual pages we processed
                        window.currentPDF.lastExtractedPage = ocrEndPage;

                        setOcrProgress(0);
                        setOcrStatus('');
                        console.log(`✅ OCR first batch complete (${startPage}-${ocrEndPage}), will do more later`);
                    }
                } else {
                    console.warn('OCR not available and pages have no text');
                }
            }

            window.currentPDF.lastExtractedPage = endPage;
            const oldLength = pdfTextRef.current.length;
            pdfTextRef.current += newText;
            setPdfText(pdfTextRef.current);
            const newLength = pdfTextRef.current.length;

            console.log(`✅ Added ${newText.length} chars (${oldLength} → ${newLength})`);

            // Update progress
            setPdfProgress({ current: endPage, total: totalPages });

            console.log(`📊 Total text: ${pdfTextRef.current.length} characters from ${endPage} pages`);

            return newText;
        } catch (error) {
            console.error('Error extracting more pages:', error);
            return '';
        }
    };

    // Generate learning cards using Llama AI (via Groq API - free tier)
    const generateCards = async (textContent) => {
        if (isGenerating) return;
        setIsGenerating(true);

        try {
            // Use currentChunk state, not a parameter
            const chunkIndex = currentChunk;

            // Log PDF coverage progress
            const totalChars = textContent.length;
            const chunkSize = 8000; // Larger chunks to cover more content
            const currentPos = chunkIndex * chunkSize;
            const percentCovered = (currentPos / totalChars * 100).toFixed(1);
            const pagesExtracted = window.currentPDF?.lastExtractedPage || 0;
            const totalPages = window.currentPDF?.totalPages || 0;

            console.log(`📊 PDF Coverage: ${percentCovered}% of extracted text | Pages: ${pagesExtracted}/${totalPages}`);
            console.log(`   Text length: ${totalChars} chars | Chunk ${chunkIndex} | Position: ${currentPos}`);

            // Split text into chunks - but handle when position exceeds text length
            const startPos = chunkIndex * chunkSize;

            // CRITICAL: Check if we need more pages BEFORE trying to slice
            const hasMorePages = window.currentPDF && window.currentPDF.lastExtractedPage < window.currentPDF.totalPages;

            // If chunk position is WAY past the text AND no more pages, we're done!
            if (startPos >= totalChars + 5000 && !hasMorePages) {
                const pagesExtracted = window.currentPDF?.lastExtractedPage || 0;
                const totalPages = window.currentPDF?.totalPages || 0;
                console.log(`✅ PDF Complete! All ${pagesExtracted}/${totalPages} pages extracted`);
                console.log(`   Total cards generated: ${cards.length + 5}`);
                console.log(`   User can continue learning existing cards`);
                setIsGenerating(false);
                // Don't alert - let user finish learning the cards
                return;
            }

            // If chunk position is past the current text, extract more pages!
            if (startPos >= totalChars && hasMorePages) {
                console.log(`⚠️ Chunk ${chunkIndex} position ${startPos} >= text length ${totalChars}`);
                console.log(`📄 Extracting more pages (currently at ${window.currentPDF.lastExtractedPage}/${window.currentPDF.totalPages})...`);

                // Extract one batch (5 pages for OCR, 20 for regular PDFs)
                await extractMorePDFText();

                console.log(`✅ Extracted more pages, text is now ${pdfTextRef.current.length} chars, retrying generation...`);
                // Reset trigger so it can fire again with new card count
                lastGenerationTrigger.current = 0;
                setIsGenerating(false);
                await generateCards(pdfTextRef.current);
                return;
            }

            // Now slice the chunk
            let actualStartPos = startPos;
            if (startPos >= totalChars) {
                // No more pages to extract, use what we have
                actualStartPos = Math.max(0, totalChars - 2000); // Get last 2000 chars
                console.log(`   ⚠️ Chunk position ${startPos} exceeds text length ${totalChars}, adjusting to ${actualStartPos}`);
            }

            const chunk = textContent.slice(actualStartPos, actualStartPos + chunkSize * 2);
            console.log(`   Chunk: ${actualStartPos} to ${actualStartPos + chunkSize * 2} (${chunk.length} chars)`);

            // Only stop if no more pages AND chunk is truly empty
            if (chunk.length < 500 && !hasMorePages) {
                const pagesExtracted = window.currentPDF?.lastExtractedPage || 0;
                const totalPages = window.currentPDF?.totalPages || 0;
                console.log(`✅ PDF Complete! Covered all ${pagesExtracted}/${totalPages} pages`);
                setIsGenerating(false);
                alert(`🎉 You've learned everything from this PDF!\n\nCovered all ${pagesExtracted} pages with ${cards.length + 10} cards.`);
                return;
            }

            // ✅ SECURE: Call backend proxy (API key hidden on server)
            const prompt = `Create educational content from this lecture text. Generate exactly 4 learning cards followed by 1 quiz question.

Text: ${chunk}

Return ONLY a valid JSON object with this exact structure (no markdown, no backticks, no extra text):
{
  "cards": [
    {"type": "learning", "title": "Concept Title", "content": "Clear explanation of the concept", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Another Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Third Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Fourth Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]}
  ],
  "quizzes": [
    {"type": "quiz", "question": "Question text?", "options": ["A. option1", "B. option2", "C. option3", "D. option4"], "correct": 0, "explanation": "Why this is correct"}
  ]
}`;

            const data = await groqAPI.generateCards(prompt, 2000);

            let content = data.choices[0].message.content.trim();

            // Clean up any markdown formatting
            content = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            // Additional cleaning for common LLM output issues
            if (content.startsWith('{') === false) {
                const jsonStart = content.indexOf('{');
                if (jsonStart !== -1) {
                    content = content.slice(jsonStart);
                }
            }
            if (content.endsWith('}') === false) {
                const jsonEnd = content.lastIndexOf('}');
                if (jsonEnd !== -1) {
                    content = content.slice(0, jsonEnd + 1);
                }
            }

            // Fix common JSON issues from LLM
            // Replace escaped backslashes that break JSON
            content = content.replace(/\\\\\\/g, '\\');  // Fix triple/quadruple backslashes
            content = content.replace(/\\\\"/g, '\\"');   // Fix double-escaped quotes
            content = content.replace(/\\\\'/g, "\\'");   // Fix double-escaped single quotes

            let parsed;
            try {
                parsed = JSON.parse(content);
            } catch (parseError) {
                console.error('JSON Parse Error:', parseError);
                console.error('Problematic content:', content.substring(0, 500));

                // Try more aggressive cleaning
                try {
                    // Remove any remaining invalid escape sequences
                    const cleaned = content.replace(/\\([^"'\\\/bfnrtu])/g, '$1');
                    parsed = JSON.parse(cleaned);
                    console.log('✅ Recovered with aggressive cleaning');
                } catch (secondError) {
                    console.error('Still failed after cleaning:', secondError);
                    throw new Error('Failed to parse AI response as JSON. The AI may have generated invalid content.');
                }
            }

            // Calculate which pages this chunk came from
            const totalExtracted = window.currentPDF?.lastExtractedPage || 0;

            // Use chunk index to determine page ranges (each chunk processes ~20 pages worth of content)
            const pagesPerChunk = 20;
            const chunkStartPage = (chunkIndex * pagesPerChunk) + 1;
            const chunkEndPage = (chunkIndex + 1) * pagesPerChunk;
            const estimatedStartPage = Math.max(1, Math.min(chunkStartPage, totalExtracted));
            const estimatedEndPage = Math.min(totalExtracted, chunkEndPage);

            // Store this mapping for reference
            const pagesUsed = `Pages ${estimatedStartPage}-${estimatedEndPage}`;
            pageRangeByChunk.current[chunkIndex] = pagesUsed;

            const cardsWithPages = parsed.cards.map(card => ({
                ...card,
                sourcePages: pagesUsed
            }));

            const quizzesWithPages = parsed.quizzes.map(quiz => ({
                ...quiz,
                sourcePages: pagesUsed
            }));

            const newCards = [...cardsWithPages, ...quizzesWithPages];

            console.log(`✅ Generated ${newCards.length} new cards from ${pagesUsed} (chunk ${chunkIndex})!`);

            setCards(prev => {
                const updated = [...prev, ...newCards];
                console.log(`📊 Total cards: ${prev.length} → ${updated.length}`);
                return updated;
            });
            setCurrentChunk(chunkIndex + 1);

            // Force Next button to become enabled
            setTimeout(() => {
                console.log('🔄 State updated, Next button should be enabled now');
            }, 100);
        } catch (error) {
            console.error('Error generating cards:', error);
            alert('Failed to generate cards. Please check your API key or try again.');
        } finally {
            setIsGenerating(false);
        }
    };

    // Auto-generate more cards when getting close to the end
    useEffect(() => {
        const cardsFromEnd = cards.length - currentIndex;

        // Only trigger if:
        // 1. Within 3 cards of end (user approaching the end)
        // 2. Not already generating
        // 3. Haven't triggered for this card count yet (prevent loops)
        if (cardsFromEnd <= 3 &&
            !isGenerating &&
            !isPreGenerating &&
            pdfTextRef.current &&
            cards.length > 0 &&
            lastGenerationTrigger.current !== cards.length) {

            const pagesLeft = window.currentPDF ? window.currentPDF.totalPages - window.currentPDF.lastExtractedPage : 0;
            console.log(`🔄 Pre-generating cards (at card ${currentIndex + 1}/${cards.length}, ${pagesLeft} pages remaining)...`);
            console.log(`   lastGenerationTrigger was: ${lastGenerationTrigger.current}, setting to: ${cards.length}`);
            lastGenerationTrigger.current = cards.length; // Mark this length as processed
            setIsPreGenerating(true);

            generateCards(pdfTextRef.current)
                .finally(() => {
                    console.log('✅ Generation complete!');
                    setIsPreGenerating(false);
                });
        }
    }, [currentIndex, cards.length]);

    // Navigation functions
    const handleNext = () => {
        if (currentIndex < cards.length - 1) {
            const newIndex = currentIndex + 1;
            setCurrentIndex(newIndex);
            setSelectedAnswer(null);
            setShowResult(false);
            // Quiz mode auto-detected by card type
            console.log(`➡️ Advanced to card ${newIndex + 1}/${cards.length}`);
        } else {
            // At last card - check if PDF is complete
            const hasMorePages = window.currentPDF && window.currentPDF.lastExtractedPage < window.currentPDF.totalPages;
            const isGenerating = isGenerating || isPreGenerating;

            if (!hasMorePages && !isGenerating) {
                // Truly finished - all pages extracted and user finished all cards
                const pagesExtracted = window.currentPDF?.lastExtractedPage || 0;
                const totalPages = window.currentPDF?.totalPages || 0;
                alert(`🎉 Congratulations!

✅ Completed all ${cards.length} learning cards
📚 Covered all ${pagesExtracted} pages

You've mastered this PDF! 🎓`);
            } else {
                console.log('⚠️ At last card, waiting for more cards to generate...');
            }
        }
    };

    const handlePrevious = () => {
        if (currentIndex > 0) {
            setCurrentIndex(prev => prev - 1);
            setSelectedAnswer(null);
            setShowResult(false);
            // Quiz mode auto-detected by card type
        }
    };

    // Manual generate more cards
    const generateMoreCards = async () => {
        if (isGenerating || !pdfTextRef.current) return;

        console.log('Manual card generation triggered');

        // Check if there are more pages to extract
        const hasMorePages = window.currentPDF &&
            window.currentPDF.lastExtractedPage < window.currentPDF.totalPages;

        if (hasMorePages) {
            console.log('Extracting more pages from PDF...');
            const moreText = await extractMorePDFText();

            if (moreText) {
                console.log('Extracted more PDF text:', moreText.length, 'characters');
            }
        } else {
            console.log('All PDF pages already extracted, generating from existing text');
        }

        // Check if we have more content to generate from
        const chunkSize = 4000; // Match generateCards chunk size
        const startPos = currentChunk * chunkSize;
        const remainingText = pdfTextRef.current.slice(startPos);

        if (remainingText.length < 500) { // Increased threshold
            alert('All content from your PDF has been used to generate learning cards! 🎉\n\nUpload a new PDF to continue learning.');
            return;
        }

        await generateCards(pdfTextRef.current, currentChunk);
    };

    // Handle quiz answer
    const handleAnswer = (index) => {
        if (showResult) return;
        setSelectedAnswer(index);
        setShowResult(true);
        setTotalQuestions(prev => prev + 1);
        if (index === cards[currentIndex].correct) {
            setScore(prev => prev + 1);
        }
    };

    // Login/Register screen
    if (!user) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
                <div className="max-w-md w-full bg-slate-800/50 backdrop-blur-xl p-8 rounded-2xl border border-purple-500/20 shadow-2xl">
                    <div className="text-center mb-8">
                        <div className="mx-auto w-16 h-16 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mb-4 shadow-lg shadow-purple-500/50">
                            <Brain className="w-8 h-8 text-white" />
                        </div>
                        <h2 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">
                            QWIKR
                        </h2>
                        <p className="mt-2 text-slate-400 font-medium">
                            {isRegistering ? 'Create Your Account' : 'Transform PDFs into Interactive Learning'}
                        </p>
                    </div>

                    {loginError && (
                        <div className="mb-4 bg-red-500/10 border border-red-500/50 rounded-xl p-3 text-red-400 text-sm text-center">
                            {loginError}
                        </div>
                    )}

                    <form onSubmit={isRegistering ? handleRegister : handleLogin} className="space-y-4">
                        <input
                            type="text"
                            name="username"
                            placeholder="Username"
                            className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                            required
                            disabled={loginLoading}
                        />
                        {isRegistering && (
                            <input
                                type="email"
                                name="email"
                                placeholder="Email"
                                className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                                required
                                disabled={loginLoading}
                            />
                        )}
                        <input
                            type="password"
                            name="password"
                            placeholder="Password (min 6 characters)"
                            className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                            required
                            disabled={loginLoading}
                        />
                        {isRegistering && (
                            <input
                                type="password"
                                name="confirmPassword"
                                placeholder="Confirm Password"
                                className="w-full px-4 py-3 bg-slate-900/50 border border-purple-500/30 rounded-xl text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all"
                                required
                                disabled={loginLoading}
                            />
                        )}
                        <button
                            type="submit"
                            disabled={loginLoading}
                            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white px-6 py-3 rounded-xl font-bold hover:from-purple-700 hover:to-pink-700 transform hover:scale-105 transition-all shadow-lg shadow-purple-500/50 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                        >
                            {loginLoading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                    {isRegistering ? 'Creating Account...' : 'Signing In...'}
                                </span>
                            ) : (
                                isRegistering ? 'Create Account' : 'Sign In'
                            )}
                        </button>
                    </form>

                    <div className="text-center mt-4">
                        <button
                            onClick={() => { setIsRegistering(!isRegistering); setLoginError(''); }}
                            className="text-purple-400 hover:text-purple-300 text-sm transition-colors"
                            disabled={loginLoading}
                        >
                            {isRegistering ? 'Already have an account? Sign In' : "Don't have an account? Register"}
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    // PDF Library Screen
    if (showLibrary) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900 p-8">
                <div className="max-w-6xl mx-auto">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 mb-2">
                                My PDF Library
                            </h1>
                            <p className="text-slate-400">Resume learning from any of your uploaded PDFs</p>
                        </div>
                        <button
                            onClick={() => setShowLibrary(false)}
                            className="px-6 py-3 bg-slate-700 hover:bg-slate-600 text-white rounded-xl transition-colors"
                        >
                            ← Back to Learning
                        </button>
                    </div>

                    {/* PDF Grid */}
                    {libraryLoading ? (
                        <div className="text-center py-20">
                            <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                            <p className="text-slate-400">Loading your PDFs...</p>
                        </div>
                    ) : userPDFs.length === 0 ? (
                        <div className="text-center py-20">
                            <BookOpen className="w-24 h-24 text-slate-600 mx-auto mb-4" />
                            <h3 className="text-2xl font-bold text-white mb-2">No PDFs Yet</h3>
                            <p className="text-slate-400 mb-6">Upload your first PDF to start learning!</p>
                            <button
                                onClick={() => setShowLibrary(false)}
                                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors"
                            >
                                Upload PDF
                            </button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {userPDFs.map((pdf) => (
                                <div
                                    key={pdf.pdfHash}
                                    className="bg-slate-800/50 backdrop-blur-xl rounded-2xl border border-indigo-500/20 p-6 hover:border-indigo-500/40 transition-all"
                                >
                                    {/* PDF Icon */}
                                    <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center mb-4 shadow-lg">
                                        <BookOpen className="w-8 h-8 text-white" />
                                    </div>

                                    {/* PDF Name */}
                                    <h3 className="text-lg font-bold text-white mb-2 truncate" title={pdf.pdfName}>
                                        {pdf.pdfName}
                                    </h3>

                                    {/* Progress Stats */}
                                    <div className="space-y-2 mb-4 text-sm">
                                        <div className="flex justify-between text-slate-400">
                                            <span>Progress:</span>
                                            <span className="text-white font-semibold">
                                                {pdf.progress?.currentIndex + 1 || 0}/{pdf.progress?.totalCards || 0} cards
                                            </span>
                                        </div>
                                        <div className="flex justify-between text-slate-400">
                                            <span>Score:</span>
                                            <span className="text-white font-semibold">
                                                {pdf.progress?.score || 0}/{pdf.progress?.totalQuestions || 0}
                                            </span>
                                        </div>
                                        <div className="text-slate-500 text-xs">
                                            Last studied: {new Date(pdf.lastUpdated).toLocaleDateString()}
                                        </div>
                                    </div>

                                    {/* Progress Bar */}
                                    <div className="w-full bg-slate-700 rounded-full h-2 mb-4">
                                        <div
                                            className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all"
                                            style={{
                                                width: `${((pdf.progress?.currentIndex + 1) / (pdf.progress?.totalCards || 1)) * 100}%`
                                            }}
                                        ></div>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => loadPDFFromLibrary(pdf)}
                                            className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors font-semibold"
                                        >
                                            Continue
                                        </button>
                                        <button
                                            onClick={() => deletePDFFromLibrary(pdf.pdfHash, pdf.pdfName)}
                                            className="px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-xl transition-colors"
                                            title="Delete PDF"
                                        >
                                            <XCircle className="w-5 h-5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        );
    }

    // Main app
    return (
        <>
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900">
            {/* Header */}
            <header className="bg-slate-800/80 backdrop-blur-md border-b border-indigo-500/20 sticky top-0 z-50">
                <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center shadow-lg">
                            <Brain className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">
                                QWIKR
                            </h1>
                            <p className="text-xs text-slate-400">Welcome, {user?.username || user}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        {score > 0 && (
                            <div className="flex items-center gap-2 bg-indigo-500/20 px-4 py-2 rounded-xl border border-indigo-500/30">
                                <Trophy className="w-5 h-5 text-yellow-400" />
                                <span className="text-white font-bold">{score}/{totalQuestions}</span>
                            </div>
                        )}
                        {pdfProgress.total > 0 && (
                            <div className="flex items-center gap-2 bg-purple-500/20 px-4 py-2 rounded-xl border border-purple-500/30">
                                <BookOpen className="w-5 h-5 text-purple-400" />
                                <span className="text-white font-bold">{pdfProgress.current}/{pdfProgress.total} pages</span>
                            </div>
                        )}
                        <button
                            onClick={loadUserPDFs}
                            disabled={libraryLoading}
                            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition-colors disabled:opacity-50"
                        >
                            <BookOpen className="w-4 h-4" />
                            My PDFs
                        </button>
                        <button
                            onClick={showCanvasPDFs}
                            disabled={canvasLoading}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-colors disabled:opacity-50"
                        >
                            <BookOpen className="w-4 h-4" />
                            Canvas PDFs
                        </button>
                        <button
                            onClick={handleLogout}
                            className="flex items-center gap-2 px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-xl transition-colors"
                        >
                            <LogOut className="w-4 h-4" />
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            {/* PDF Extraction Progress Bar (Fixed Bottom) */}
            {pdfLoaded && pdfProgress.total > 0 && pdfProgress.current < pdfProgress.total && (
                <div className="fixed bottom-0 left-0 right-0 bg-slate-900/95 backdrop-blur-md border-t border-purple-500/20 px-6 py-3 z-50">
                    <div className="max-w-7xl mx-auto">
                        <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                                <BookOpen className="w-4 h-4 text-purple-400" />
                                <span className="text-sm text-slate-300 font-medium">
                                    Extracting PDF: {pdfProgress.current} / {pdfProgress.total} pages
                                </span>
                            </div>
                            <span className="text-sm text-purple-400 font-bold">
                                {Math.round((pdfProgress.current / pdfProgress.total) * 100)}%
                            </span>
                        </div>
                        <div className="w-full bg-slate-700 rounded-full h-2">
                            <div
                                className="bg-gradient-to-r from-purple-500 to-pink-500 h-2 rounded-full transition-all duration-500"
                                style={{ width: `${(pdfProgress.current / pdfProgress.total) * 100}%` }}
                            ></div>
                        </div>
                    </div>
                </div>
            )}

                {/* Upload Section */}
                {!pdfLoaded && cards.length === 0 && (
                    <div className="max-w-4xl mx-auto px-4 py-16">
                        <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl border border-indigo-500/20 p-12 text-center shadow-2xl">
                            <div className="mx-auto w-24 h-24 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-indigo-500/50">
                                <Upload className="w-12 h-12 text-white" />
                            </div>
                            <h2 className="text-3xl font-black text-white mb-4">
                                Upload Your Lecture PDF
                            </h2>
                            <p className="text-slate-400 mb-8 max-w-md mx-auto">
                                AI will transform your lecture notes into an interactive learning experience
                            </p>

                            <label className="inline-block">
                                <input
                                    type="file"
                                    accept=".pdf"
                                    onChange={handlePDFUpload}
                                    className="hidden"
                                    disabled={loading}
                                />
                                <div className="cursor-pointer bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-8 py-4 rounded-2xl font-bold hover:from-indigo-700 hover:to-purple-700 transform hover:scale-105 transition-all shadow-lg shadow-indigo-500/50 inline-flex items-center gap-2">
                                    {loading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                            Processing...
                                        </>
                                    ) : (
                                        <>
                                            <BookOpen className="w-5 h-5" />
                                            Choose PDF File
                                        </>
                                    )}
                                </div>
                            </label>
                        </div>
                    </div>
                )}

                {/* Cards Section */}
                {cards.length > 0 && (
                    <div className="max-w-4xl mx-auto px-4 py-16">
                        <div className="w-full max-w-3xl mx-auto">

                            {/* Card Counter */}
                            <div className="mb-6 text-center">
                                <p className="text-slate-400 text-sm font-medium">
                                    Card {currentIndex + 1} of {cards.length}
                                </p>
                            </div>

                            {cards[currentIndex] && (
                                <div className="animate-fadeIn">

                                    {/* Learning Card */}
                                    {cards[currentIndex].type === 'learning' && (
                                        <div className={`relative overflow-hidden rounded-3xl p-8 ${getCardBackground(currentIndex)} shadow-2xl`}>
                                            <ParticleBackground count={20} />
                                            <div className="glow-effect" />
                                            <div className="relative z-10">

                                                {cards[currentIndex].sourcePages && (
                                                    <p className="text-slate-500 text-xs mb-2">
                                                        📄 {cards[currentIndex].sourcePages}
                                                    </p>
                                                )}

                                                <h3 className="text-2xl font-black text-white mb-4">
                                                    {cards[currentIndex].title}
                                                </h3>

                                                <p className="text-slate-200 mb-6">
                                                    {cards[currentIndex].content}
                                                </p>

                                                <div className="space-y-3">
                                                    {cards[currentIndex].keyPoints.map((point, i) => (
                                                        <div key={i} className="flex items-start gap-3">
                                                            <div className="w-2 h-2 bg-white rounded-full mt-2 flex-shrink-0" />
                                                            <p className="text-white">{point}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Quiz Card */}
                                    {cards[currentIndex].type === 'quiz' && (
                                        <div className="bg-gradient-to-br from-purple-900 to-pink-900 rounded-3xl p-8 shadow-2xl">
                                            <h3 className="text-2xl font-black text-white mb-4">
                                                Quiz Time!
                                            </h3>

                                            <p className="text-lg text-white mb-6">
                                                {cards[currentIndex].question}
                                            </p>

                                            <div className="space-y-3">
                                                {cards[currentIndex].options.map((option, i) => (
                                                    <button
                                                        key={i}
                                                        onClick={() => handleAnswer(i)}
                                                        disabled={showResult}
                                                        className="w-full text-left px-6 py-4 rounded-2xl bg-slate-800 text-white hover:bg-slate-700 transition-all"
                                                    >
                                                        {option}
                                                    </button>
                                                ))}
                                            </div>

                                            {showResult && (
                                                <div className="mt-6 bg-slate-800 rounded-2xl p-4">
                                                    <p className="text-slate-300">
                                                        {cards[currentIndex].explanation}
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                </div>
                            )}

                            {/* Navigation */}
                            <div className="mt-8 flex justify-center gap-4">
                                <button
                                    onClick={handlePrevious}
                                    disabled={currentIndex === 0}
                                    className="px-6 py-3 bg-slate-700 text-white rounded-xl disabled:opacity-30"
                                >
                                    Previous
                                </button>

                                <button
                                    onClick={handleNext}
                                    disabled={currentIndex >= cards.length - 1}
                                    className="px-6 py-3 bg-indigo-600 text-white rounded-xl disabled:opacity-30"
                                >
                                    Next
                                </button>
                            </div>

                        </div>
                    </div>
                )}

            </div>

            {/* Canvas Setup Modal */}
            {showCanvasSetup && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-slate-800 rounded-2xl max-w-lg w-full p-6">
                        <h2 className="text-2xl font-bold text-white mb-4">
                            Connect Canvas
                        </h2>
                    </div>
                </div>
            )}

            {/* Canvas PDF List Modal */}
            {showCanvasPDFList && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-slate-800 rounded-2xl max-w-4xl w-full p-6">
                        <h2 className="text-2xl font-bold text-white mb-4">
                            Canvas PDFs
                        </h2>
                    </div>
                </div>
            )}

        </>
    );
}


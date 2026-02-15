import React, { useState, useEffect, useRef } from 'react';
import { BookOpen, Upload, CheckCircle, XCircle, ArrowRight, Brain, Zap, Trophy, LogOut } from 'lucide-react';
import { authAPI, progressAPI, pdfAPI } from './api';

// PDF.js library for PDF processing
const PDFJS_CDN = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
const PDFJS_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
const TESSERACT_CDN = 'https://cdn.jsdelivr.net/npm/tesseract.js@4/dist/tesseract.min.js';

export default function AILearningApp() {
  const [user, setUser] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [pdfText, setPdfText] = useState('');
  const [cards, setCards] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const [quizMode, setQuizMode] = useState(false);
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
      });
      console.log('✅ Progress saved to MongoDB');
    } catch (error) {
      console.error('Failed to save progress:', error);
    }
  };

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
          
          // Extract first 3 pages initially for quick start
          let text = '';
          const pagesToExtract = Math.min(3, pdf.numPages);
          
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

      // Step 6: Store PDF object and text
      setPdfText(initialText);
      pdfTextRef.current = initialText;
      window.currentPDF = { pdf, totalPages, lastExtractedPage: 3 };

      // Step 7: Generate initial cards
      console.log('Generating learning cards...');
      await generateCards(initialText, 0);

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
      console.log('No PDF object found');
      return '';
    }
    
    const { pdf, totalPages, lastExtractedPage } = window.currentPDF;
    
    console.log('PDF status:', { totalPages, lastExtractedPage });
    
    if (lastExtractedPage >= totalPages) {
      console.log('All pages already extracted');
      return '';
    }
    
    const startPage = lastExtractedPage + 1;
    const endPage = Math.min(startPage + 2, totalPages); // Extract 3 more pages
    
    console.log(`Extracting pages ${startPage} to ${endPage}...`);
    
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
          const useOCR = window.confirm(
            `Pages ${startPage}-${endPage} appear to be images with little text.\n\n` +
            `Would you like to use OCR to extract text? This will take 30-60 seconds per page.`
          );
          
          if (useOCR) {
            console.log('Using OCR for pages with no text...');
            newText = ''; // Reset
            
            for (let i = startPage; i <= endPage; i++) {
              setOcrStatus(`Processing page ${i} of ${endPage}...`);
              setOcrProgress(Math.round(((i - startPage + 1) / (endPage - startPage + 1)) * 100));
              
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
            
            setOcrProgress(0);
            setOcrStatus('');
          }
        } else {
          console.warn('OCR not available and pages have no text');
        }
      }
      
      window.currentPDF.lastExtractedPage = endPage;
      pdfTextRef.current += newText;
      setPdfText(pdfTextRef.current);
      
      console.log(`Total extracted text now: ${pdfTextRef.current.length} characters`);
      
      return newText;
    } catch (error) {
      console.error('Error extracting more pages:', error);
      return '';
    }
  };

  // Generate learning cards using Llama AI (via Groq API - free tier)
  const generateCards = async (textContent, chunkIndex) => {
    if (isGenerating) return;
    setIsGenerating(true);

    try {
      // Split text into chunks (use portion based on chunk index)
      const chunkSize = 2000;
      const startPos = chunkIndex * chunkSize;
      const chunk = textContent.slice(startPos, startPos + chunkSize * 2);

      if (!chunk.trim()) {
        // Try to extract more from PDF
        const moreText = await extractMorePDFText();
        if (!moreText) {
          setIsGenerating(false);
          return;
        }
        await generateCards(pdfTextRef.current, chunkIndex);
        return;
      }

      // ⚠️ IMPORTANT: Replace this with your actual Groq API key from console.groq.com
      const apiKey = 'YOUR_GROQ_API_KEY_HERE';
      
      if (apiKey === 'YOUR_GROQ_API_KEY_HERE') {
        alert('⚠️ Developer: Please add your Groq API key in the code!\n\nOpen src/App.js and replace YOUR_GROQ_API_KEY_HERE with your actual key from console.groq.com');
        setIsGenerating(false);
        return;
      }

      // Call Groq API with Llama model
      const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile', // Free Llama 3.3 70B model
          messages: [{
            role: 'system',
            content: 'You are an expert educational content creator. Generate structured learning content in valid JSON format only.'
          }, {
            role: 'user',
            content: `Create educational content from this lecture text. Generate exactly 5 learning cards followed by 2 quiz questions.

Text: ${chunk}

Return ONLY a valid JSON object with this exact structure (no markdown, no backticks, no extra text):
{
  "cards": [
    {"type": "learning", "title": "Concept Title", "content": "Clear explanation of the concept", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Another Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Third Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Fourth Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]},
    {"type": "learning", "title": "Fifth Concept", "content": "Clear explanation", "keyPoints": ["point 1", "point 2", "point 3"]}
  ],
  "quizzes": [
    {"type": "quiz", "question": "Question text?", "options": ["A. option1", "B. option2", "C. option3", "D. option4"], "correct": 0, "explanation": "Why this is correct"},
    {"type": "quiz", "question": "Another question?", "options": ["A. option1", "B. option2", "C. option3", "D. option4"], "correct": 1, "explanation": "Why this is correct"}
  ]
}`
          }],
          temperature: 0.7,
          max_tokens: 2000,
          top_p: 1,
          stream: false
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        if (response.status === 401) {
          alert('⚠️ Invalid API key. Please check your API key in the code and make sure it\'s correct.');
          setIsGenerating(false);
          return;
        }
        throw new Error(errorData.error?.message || 'Failed to generate content');
      }

      const data = await response.json();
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
      
      const parsed = JSON.parse(content);
      const newCards = [...parsed.cards, ...parsed.quizzes];
      
      setCards(prev => [...prev, ...newCards]);
      setCurrentChunk(chunkIndex + 1);
    } catch (error) {
      console.error('Error generating cards:', error);
      alert('Failed to generate cards. Please check your API key or try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle scroll to load more cards
  const handleScroll = () => {
    if (!scrollContainerRef.current || isGenerating) return;
    
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const scrollPercentage = (scrollTop + clientHeight) / scrollHeight;
    
    console.log('Scroll event:', { scrollPercentage, currentIndex, cardsLength: cards.length, isGenerating });
    
    // When user scrolls to 70% and we're near the end of current cards
    if (scrollPercentage > 0.7 && currentIndex >= cards.length - 3 && pdfTextRef.current) {
      console.log('Triggering automatic card generation...');
      generateCards(pdfTextRef.current, currentChunk);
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
    const chunkSize = 2000;
    const startPos = currentChunk * chunkSize;
    const remainingText = pdfTextRef.current.slice(startPos);
    
    if (remainingText.length < 100) {
      alert('All content from your PDF has been used to generate learning cards! 🎉\n\nUpload a new PDF to continue learning.');
      return;
    }
    
    await generateCards(pdfTextRef.current, currentChunk);
  };

  // Handle card progression
  const handleNext = () => {
    if (currentIndex < cards.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedAnswer(null);
      setShowResult(false);
      setQuizMode(cards[currentIndex + 1].type === 'quiz');
    }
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
              LearnFlow AI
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

  // Main app
  return (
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
                LearnFlow AI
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

      {/* Upload Section */}
      {!pdfLoaded && cards.length === 0 && (
        <div className="max-w-4xl mx-auto px-4 py-16">
          <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl border border-indigo-500/20 p-12 text-center shadow-2xl">
            <div className="mx-auto w-24 h-24 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-indigo-500/50">
              <Upload className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-black text-white mb-4">Upload Your Lecture PDF</h2>
            <p className="text-slate-400 mb-8 max-w-md mx-auto">
              AI will transform your lecture notes into an interactive scrolling learning experience with quizzes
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

      {/* Processing/Generating Screen */}
      {!pdfLoaded && pdfText && cards.length === 0 && (
        <div className="max-w-4xl mx-auto px-4 py-16">
          <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl border border-indigo-500/20 p-12 text-center shadow-2xl">
            <div className="mx-auto w-24 h-24 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-indigo-500/50 animate-pulse">
              <Brain className="w-12 h-12 text-white" />
            </div>
            <h2 className="text-3xl font-black text-white mb-4">Generating Learning Cards...</h2>
            <p className="text-slate-400 mb-8 max-w-md mx-auto">
              AI is analyzing your lecture notes and creating personalized learning content
            </p>
            <div className="flex justify-center gap-2">
              <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce" style={{animationDelay: '0ms'}}></div>
              <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" style={{animationDelay: '150ms'}}></div>
              <div className="w-3 h-3 bg-pink-500 rounded-full animate-bounce" style={{animationDelay: '300ms'}}></div>
            </div>
          </div>
        </div>
      )}

      {/* OCR / Upload Processing Screen */}
      {ocrProgress > 0 && (
        <div className="max-w-4xl mx-auto px-4 py-16">
          <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl border border-indigo-500/20 p-12 text-center shadow-2xl">
            <div className="mx-auto w-24 h-24 bg-gradient-to-br from-green-500 to-emerald-500 rounded-3xl flex items-center justify-center mb-6 shadow-xl shadow-green-500/50">
              <BookOpen className="w-12 h-12 text-white animate-pulse" />
            </div>
            <h2 className="text-3xl font-black text-white mb-4">
              {ocrStatus.includes('cloud') || ocrStatus.includes('Uploading')
                ? '☁️ Uploading to Cloud...'
                : 'Reading Text with OCR...'}
            </h2>
            <p className="text-slate-400 mb-6 max-w-md mx-auto">
              {ocrStatus || 'Processing...'}
            </p>
            <div className="w-full bg-slate-700 rounded-full h-3 mb-4 overflow-hidden">
              <div
                className="bg-gradient-to-r from-green-500 to-emerald-500 h-3 rounded-full transition-all duration-300"
                style={{ width: `${ocrProgress}%` }}
              ></div>
            </div>
            <p className="text-indigo-400 font-bold">{ocrProgress}%</p>
            {ocrStatus.includes('Uploading') && (
              <p className="text-slate-400 text-sm mt-4">
                📦 Saving PDF to cloud so you never need to upload it again!
              </p>
            )}
            {!ocrStatus.includes('Uploading') && (
              <p className="text-slate-500 text-sm mt-4">
                This may take 30-60 seconds per page
              </p>
            )}
          </div>
        </div>
      )}

      {/* Learning Cards */}
      {cards.length > 0 && (
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="max-w-4xl mx-auto px-4 py-8 space-y-6 h-[calc(100vh-88px)] overflow-y-auto"
        >
          {cards.slice(0, currentIndex + 1).map((card, index) => (
            <div
              key={index}
              className={`transform transition-all duration-500 ${
                index === currentIndex ? 'scale-100 opacity-100' : 'scale-95 opacity-60'
              }`}
            >
              {card.type === 'learning' ? (
                <div className="bg-gradient-to-br from-slate-800/90 to-slate-900/90 backdrop-blur-xl rounded-3xl p-8 border border-indigo-500/30 shadow-2xl">
                  <div className="flex items-start gap-4 mb-6">
                    <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-2xl flex items-center justify-center flex-shrink-0 shadow-lg">
                      <Zap className="w-6 h-6 text-white" />
                    </div>
                    <div className="flex-1">
                      <h3 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400 mb-3">
                        {card.title}
                      </h3>
                      <p className="text-slate-300 text-lg leading-relaxed mb-6">{card.content}</p>
                      <div className="space-y-3">
                        <p className="text-indigo-400 font-bold text-sm uppercase tracking-wide">Key Points:</p>
                        {card.keyPoints.map((point, i) => (
                          <div key={i} className="flex items-start gap-3">
                            <div className="w-2 h-2 bg-indigo-400 rounded-full mt-2 flex-shrink-0" />
                            <p className="text-slate-300">{point}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-gradient-to-br from-purple-900/90 to-pink-900/90 backdrop-blur-xl rounded-3xl p-8 border border-purple-500/30 shadow-2xl">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-pink-500 rounded-2xl flex items-center justify-center shadow-lg">
                      <Brain className="w-6 h-6 text-white" />
                    </div>
                    <h3 className="text-2xl font-black text-white">Quiz Time!</h3>
                  </div>
                  <p className="text-xl text-white mb-6 font-semibold">{card.question}</p>
                  <div className="space-y-3 mb-6">
                    {card.options.map((option, i) => (
                      <button
                        key={i}
                        onClick={() => handleAnswer(i)}
                        disabled={showResult && index === currentIndex}
                        className={`w-full text-left px-6 py-4 rounded-2xl font-medium transition-all transform hover:scale-105 ${
                          showResult && index === currentIndex
                            ? i === card.correct
                              ? 'bg-green-500 text-white shadow-lg shadow-green-500/50'
                              : i === selectedAnswer
                              ? 'bg-red-500 text-white shadow-lg shadow-red-500/50'
                              : 'bg-slate-800/50 text-slate-400'
                            : selectedAnswer === i && !showResult
                            ? 'bg-purple-600 text-white shadow-lg'
                            : 'bg-slate-800/50 text-white hover:bg-slate-700/50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {showResult && index === currentIndex && i === card.correct && (
                            <CheckCircle className="w-5 h-5" />
                          )}
                          {showResult && index === currentIndex && i === selectedAnswer && i !== card.correct && (
                            <XCircle className="w-5 h-5" />
                          )}
                          <span>{option}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                  {showResult && index === currentIndex && (
                    <div className="bg-slate-800/50 rounded-2xl p-6 border border-purple-500/30">
                      <p className="text-slate-300 leading-relaxed">{card.explanation}</p>
                    </div>
                  )}
                </div>
              )}
              
              {index === currentIndex && currentIndex < cards.length - 1 && (
                <div className="flex justify-center mt-6">
                  <button
                    onClick={handleNext}
                    className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white px-8 py-3 rounded-2xl font-bold hover:from-indigo-700 hover:to-purple-700 transform hover:scale-105 transition-all shadow-lg shadow-indigo-500/50 flex items-center gap-2"
                  >
                    Continue Learning
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>
          ))}
          
          {isGenerating && (
            <div className="bg-slate-800/50 backdrop-blur-xl rounded-3xl p-12 text-center border border-indigo-500/20">
              <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-slate-300 font-medium">Generating more learning content...</p>
            </div>
          )}
          
          {!isGenerating && currentIndex === cards.length - 1 && cards.length > 0 && (
            <div className="bg-gradient-to-br from-green-900/90 to-emerald-900/90 backdrop-blur-xl rounded-3xl p-12 text-center border border-green-500/30 shadow-2xl">
              <Trophy className="w-16 h-16 text-yellow-400 mx-auto mb-4" />
              <h3 className="text-3xl font-black text-white mb-4">Great Job!</h3>
              <p className="text-slate-300 text-lg mb-6">
                You've completed this section. Your score: {score}/{totalQuestions}
              </p>
              <button
                onClick={generateMoreCards}
                disabled={isGenerating}
                className="bg-gradient-to-r from-green-600 to-emerald-600 text-white px-8 py-4 rounded-2xl font-bold hover:from-green-700 hover:to-emerald-700 transform hover:scale-105 transition-all shadow-lg shadow-green-500/50 inline-flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Brain className="w-5 h-5" />
                    Generate More Content
                  </>
                )}
              </button>
              <p className="text-slate-400 text-sm mt-4">Click to generate more learning cards from your PDF</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

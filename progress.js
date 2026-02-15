const express = require('express');
const router = express.Router();
const Progress = require('../models/Progress');
const { auth } = require('../middleware/auth');
const crypto = require('crypto');

// Helper function to generate PDF hash (for identifying unique PDFs)
const generatePDFHash = (pdfText) => {
    const textSample = pdfText.substring(0, 1000); // Use first 1000 chars
    return crypto.createHash('md5').update(textSample).digest('hex');
};

// @route   GET /api/progress
// @desc    Get all progress records for current user
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const progressList = await Progress.find({ userId: req.userId })
            .sort({ lastUpdated: -1 })
            .select('-pdfText -cards'); // Don't send full text and cards in list view

        res.json({
            count: progressList.length,
            progress: progressList
        });

    } catch (error) {
        console.error('Get progress list error:', error);
        res.status(500).json({ error: 'Server error fetching progress' });
    }
});

// @route   GET /api/progress/:pdfHash
// @desc    Get specific progress by PDF hash
// @access  Private
router.get('/:pdfHash', auth, async (req, res) => {
    try {
        const progress = await Progress.findOne({
            userId: req.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress) {
            return res.status(404).json({ error: 'Progress not found' });
        }

        res.json({ progress });

    } catch (error) {
        console.error('Get progress error:', error);
        res.status(500).json({ error: 'Server error fetching progress' });
    }
});

// @route   POST /api/progress/save
// @desc    Save or update progress
// @access  Private
router.post('/save', auth, async (req, res) => {
    try {
        const {
            pdfName,
            cards,
            currentIndex,
            score,
            totalQuestions,
            pdfText,
            currentChunk,
            totalPages,
            lastExtractedPage,
            pdfS3Key
        } = req.body;

        // Validation
        if (!pdfName || !Array.isArray(cards)) {
            return res.status(400).json({ error: 'Invalid progress data' });
        }

        // Generate hash to identify this PDF
        const pdfHash = generatePDFHash(pdfText || '');

        // Find existing progress or create new
        let progress = await Progress.findOne({
            userId: req.userId,
            pdfHash: pdfHash
        });

        if (progress) {
            // Update existing progress
            progress.pdfName = pdfName;
            progress.cards = cards;
            progress.currentIndex = currentIndex || 0;
            progress.score = score || 0;
            progress.totalQuestions = totalQuestions || 0;
            progress.pdfText = pdfText || '';
            progress.currentChunk = currentChunk || 0;
            progress.totalPages = totalPages || 0;
            progress.lastExtractedPage = lastExtractedPage || 3;
            if (pdfS3Key) progress.pdfS3Key = pdfS3Key;
            progress.lastUpdated = new Date();

            await progress.save();

            console.log(`✅ Progress updated for user ${req.user.username}: ${pdfName}`);

            res.json({
                message: 'Progress updated successfully',
                progress: progress.getSummary()
            });

        } else {
            // Create new progress
            progress = new Progress({
                userId: req.userId,
                pdfName,
                pdfHash,
                pdfS3Key: pdfS3Key || '',
                cards,
                currentIndex: currentIndex || 0,
                score: score || 0,
                totalQuestions: totalQuestions || 0,
                pdfText: pdfText || '',
                currentChunk: currentChunk || 0,
                totalPages: totalPages || 0,
                lastExtractedPage: lastExtractedPage || 3
            });

            await progress.save();

            console.log(`✅ New progress created for user ${req.user.username}: ${pdfName}`);

            res.status(201).json({
                message: 'Progress saved successfully',
                progress: progress.getSummary()
            });
        }

    } catch (error) {
        console.error('Save progress error:', error);
        res.status(500).json({ error: 'Server error saving progress' });
    }
});

// @route   GET /api/progress/load/:pdfHash
// @desc    Load full progress including cards and PDF text
// @access  Private
router.get('/load/:pdfHash', auth, async (req, res) => {
    try {
        const progress = await Progress.findOne({
            userId: req.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress) {
            return res.status(404).json({ error: 'No saved progress found for this PDF' });
        }

        console.log(`✅ Progress loaded for user ${req.user.username}: ${progress.pdfName}`);

        res.json({
            progress: {
                pdfName: progress.pdfName,
                pdfHash: progress.pdfHash,
                cards: progress.cards,
                currentIndex: progress.currentIndex,
                score: progress.score,
                totalQuestions: progress.totalQuestions,
                pdfText: progress.pdfText,
                currentChunk: progress.currentChunk,
                totalPages: progress.totalPages,
                lastExtractedPage: progress.lastExtractedPage,
                lastUpdated: progress.lastUpdated
            }
        });

    } catch (error) {
        console.error('Load progress error:', error);
        res.status(500).json({ error: 'Server error loading progress' });
    }
});

// @route   DELETE /api/progress/:pdfHash
// @desc    Delete a specific progress record
// @access  Private
router.delete('/:pdfHash', auth, async (req, res) => {
    try {
        const progress = await Progress.findOneAndDelete({
            userId: req.userId,
            pdfHash: req.params.pdfHash
        });

        if (!progress) {
            return res.status(404).json({ error: 'Progress not found' });
        }

        console.log(`✅ Progress deleted for user ${req.user.username}: ${progress.pdfName}`);

        res.json({ message: 'Progress deleted successfully' });

    } catch (error) {
        console.error('Delete progress error:', error);
        res.status(500).json({ error: 'Server error deleting progress' });
    }
});

// @route   POST /api/progress/check
// @desc    Check if progress exists for a PDF (by text hash)
// @access  Private
router.post('/check', auth, async (req, res) => {
    try {
        const { pdfText } = req.body;

        if (!pdfText) {
            return res.status(400).json({ error: 'PDF text required' });
        }

        const pdfHash = generatePDFHash(pdfText);

        const progress = await Progress.findOne({
            userId: req.userId,
            pdfHash: pdfHash
        }).select('-pdfText -cards');

        res.json({
            exists: !!progress,
            pdfHash,
            progress: progress ? progress.getSummary() : null
        });

    } catch (error) {
        console.error('Check progress error:', error);
        res.status(500).json({ error: 'Server error checking progress' });
    }
});

module.exports = router;
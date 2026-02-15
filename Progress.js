const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema({
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true
    },
    pdfName: {
        type: String,
        required: true,
        trim: true
    },
    pdfUrl: {
        type: String,
        default: ''
        // Cloudinary URL for the PDF
    },
    pdfPublicId: {
        type: String,
        default: ''
        // Cloudinary public ID for deletion
    },
    pdfHash: {
        type: String,
        // Hash of first 1000 chars to identify unique PDFs
        index: true
    },
    cards: {
        type: Array,
        default: [],
        // Array of learning cards and quizzes
    },
    currentIndex: {
        type: Number,
        default: 0
    },
    score: {
        type: Number,
        default: 0
    },
    totalQuestions: {
        type: Number,
        default: 0
    },
    pdfText: {
        type: String,
        default: ''
    },
    pdfUrl: {
        type: String,
        default: null
        // Cloudinary URL for the PDF
    },
    pdfPublicId: {
        type: String,
        default: null
        // Cloudinary public ID for deletion
    },
    currentChunk: {
        type: Number,
        default: 0
    },
    totalPages: {
        type: Number,
        default: 0
    },
    lastExtractedPage: {
        type: Number,
        default: 3
    },
    pdfS3Key: {
        type: String,
        default: ''
        // S3 object key (path in bucket) e.g. pdfs/userId/hash.pdf
    },
    pdfUrl: {
        type: String,
        default: ''
        // Temporary signed URL (regenerated on each request)
    },
    lastUpdated: {
        type: Date,
        default: Date.now
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Compound index for efficient queries
progressSchema.index({ userId: 1, pdfHash: 1 });
progressSchema.index({ userId: 1, lastUpdated: -1 });

// Update lastUpdated on save
progressSchema.pre('save', function (next) {
    this.lastUpdated = new Date();
    next();
});

// Method to get summary (without full PDF text and cards)
progressSchema.methods.getSummary = function () {
    return {
        _id: this._id,
        pdfName: this.pdfName,
        currentIndex: this.currentIndex,
        score: this.score,
        totalQuestions: this.totalQuestions,
        totalCards: this.cards ? this.cards.length : 0,
        totalPages: this.totalPages,
        lastExtractedPage: this.lastExtractedPage,
        lastUpdated: this.lastUpdated,
        createdAt: this.createdAt
    };
};

const Progress = mongoose.model('Progress', progressSchema);

module.exports = Progress;
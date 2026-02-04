/**
 * Main Application Entry Point
 */

require('dotenv').config();

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

const logger = require('./utils/logger');
const errorHandler = require('./middleware/error.middleware');
const extractRoute = require('./routes/extract.route');
const { cleanupOldFiles } = require('./utils/cleanup');

// Create Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Ensure required directories exist
const requiredDirs = ['uploads', 'logs', 'public', 'test-samples'];
requiredDirs.forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false, // Allow inline scripts for the UI
}));
app.use(cors());

// Serve static files
app.use(express.static(path.join(__dirname, '../public')));
app.use('/test-samples', express.static(path.join(__dirname, '../test-samples')));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
    message: {
        success: false,
        error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message: 'Too many requests, please try again later'
        }
    }
});

app.use('/extract', limiter);

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request ID middleware
app.use((req, res, next) => {
    req.requestId = uuidv4();
    res.setHeader('X-Request-ID', req.requestId);
    next();
});

// Request logging
app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path}`, {
        requestId: req.requestId,
        ip: req.ip,
        userAgent: req.get('user-agent')
    });
    next();
});

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        status: 'healthy',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        ocr: 'ready',
        pattern_matcher: 'ready',
        environment: process.env.NODE_ENV || 'development'
    });
});

// API routes
app.use('/extract', extractRoute);

// Root endpoint - serve UI
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: 'Endpoint not found',
            path: req.path
        }
    });
});

// Error handler (must be last)
app.use(errorHandler);

// Cleanup old files every hour
setInterval(() => {
    const uploadDir = process.env.UPLOAD_DIR || './uploads';
    cleanupOldFiles(uploadDir, 3600000); // 1 hour
}, 3600000);

// Start server
app.listen(PORT, () => {
    logger.info(`Asset Extraction Service started on port ${PORT}`);
    logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
    logger.info(`OCR Language: ${process.env.OCR_LANGUAGE || 'eng'}`);
    logger.info(`Confidence Threshold: ${process.env.CONFIDENCE_THRESHOLD || 0.5}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received, shutting down gracefully');
    process.exit(0);
});

module.exports = app;

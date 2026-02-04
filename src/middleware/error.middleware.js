/**
 * Global Error Handler Middleware
 */

const logger = require('../utils/logger');

function errorHandler(err, req, res, next) {
    logger.error('Error:', {
        message: err.message,
        stack: err.stack,
        requestId: req.requestId,
        path: req.path,
        method: req.method
    });

    // Multer errors
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'FILE_TOO_LARGE',
                message: 'File size exceeds maximum allowed size',
                details: err.message
            }
        });
    }

    if (err.code === 'LIMIT_FILE_COUNT') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'TOO_MANY_FILES',
                message: 'Too many files uploaded',
                details: err.message
            }
        });
    }

    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'UNEXPECTED_FILE',
                message: 'Unexpected file field',
                details: err.message
            }
        });
    }

    // Validation errors
    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid request data',
                details: err.message
            }
        });
    }

    // OCR errors
    if (err.message && err.message.includes('OCR')) {
        return res.status(500).json({
            success: false,
            error: {
                code: 'OCR_FAILED',
                message: 'OCR processing failed',
                details: err.message
            }
        });
    }

    // Pattern matching errors
    if (err.message && err.message.includes('extraction')) {
        return res.status(500).json({
            success: false,
            error: {
                code: 'EXTRACTION_FAILED',
                message: 'Field extraction failed',
                details: err.message
            }
        });
    }

    // Default error
    const statusCode = err.statusCode || 500;
    res.status(statusCode).json({
        success: false,
        error: {
            code: err.code || 'INTERNAL_ERROR',
            message: err.message || 'An unexpected error occurred',
            details: process.env.NODE_ENV === 'development' ? err.stack : undefined
        }
    });
}

module.exports = errorHandler;

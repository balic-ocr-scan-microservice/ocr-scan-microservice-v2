/**
 * Request Validation Middleware
 */

const Joi = require('joi');

/**
 * Validate extract request
 */
function validateExtractRequest(req, res, next) {
    // Check if files are uploaded
    if (!req.files || req.files.length === 0) {
        return res.status(400).json({
            success: false,
            error: {
                code: 'NO_FILES',
                message: 'No files uploaded',
                details: 'Please upload at least one file'
            }
        });
    }

    next();
}

module.exports = {
    validateExtractRequest
};

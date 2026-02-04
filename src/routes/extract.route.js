/**
 * Extract Route
 * Handles the /extract endpoint
 */

const express = require('express');
const router = express.Router();
const upload = require('../middleware/upload.middleware');
const { validateExtractRequest } = require('../middleware/validation.middleware');
const extractorService = require('../services/extractor.service');
const { deleteDirectory } = require('../utils/cleanup');
const logger = require('../utils/logger');

/**
 * POST /extract
 * Extract asset metadata from uploaded documents
 */
router.post('/', upload.array('files', 10), validateExtractRequest, async (req, res, next) => {
    const requestId = req.requestId;
    const uploadDir = req.uploadDir;

    try {
        logger.info(`Processing extraction request ${requestId} with ${req.files.length} files`);

        // Extract fields
        const result = await extractorService.extract(req.files);

        // Cleanup uploaded files
        if (uploadDir) {
            await deleteDirectory(uploadDir);
        }

        res.json(result);
    } catch (error) {
        // Cleanup on error
        if (uploadDir) {
            await deleteDirectory(uploadDir);
        }

        next(error);
    }
});

module.exports = router;

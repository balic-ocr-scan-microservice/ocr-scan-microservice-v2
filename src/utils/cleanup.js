/**
 * File Cleanup Utility
 * Removes temporary files after processing
 */

const fs = require('fs').promises;
const path = require('path');
const logger = require('./logger');

/**
 * Delete a single file
 */
async function deleteFile(filePath) {
    try {
        await fs.unlink(filePath);
        logger.debug(`Deleted file: ${filePath}`);
    } catch (error) {
        logger.warn(`Failed to delete file ${filePath}:`, error.message);
    }
}

/**
 * Delete multiple files
 */
async function deleteFiles(filePaths) {
    const promises = filePaths.map(fp => deleteFile(fp));
    await Promise.allSettled(promises);
}

/**
 * Delete directory and all contents
 */
async function deleteDirectory(dirPath) {
    try {
        await fs.rm(dirPath, { recursive: true, force: true });
        logger.debug(`Deleted directory: ${dirPath}`);
    } catch (error) {
        logger.warn(`Failed to delete directory ${dirPath}:`, error.message);
    }
}

/**
 * Clean up old files in upload directory (older than 1 hour)
 */
async function cleanupOldFiles(uploadDir, maxAgeMs = 3600000) {
    try {
        const files = await fs.readdir(uploadDir);
        const now = Date.now();

        for (const file of files) {
            const filePath = path.join(uploadDir, file);
            const stats = await fs.stat(filePath);

            if (now - stats.mtimeMs > maxAgeMs) {
                if (stats.isDirectory()) {
                    await deleteDirectory(filePath);
                } else {
                    await deleteFile(filePath);
                }
            }
        }
    } catch (error) {
        logger.error('Error cleaning up old files:', error);
    }
}

module.exports = {
    deleteFile,
    deleteFiles,
    deleteDirectory,
    cleanupOldFiles
};

/**
 * Multer Upload Middleware
 * Handles multipart file uploads
 */

const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');

// Ensure upload directory exists
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Create unique subdirectory for each request
        const requestId = req.requestId || uuidv4();
        const requestDir = path.join(uploadDir, requestId);

        if (!fs.existsSync(requestDir)) {
            fs.mkdirSync(requestDir, { recursive: true });
        }

        req.uploadDir = requestDir;
        cb(null, requestDir);
    },
    filename: (req, file, cb) => {
        // Preserve original filename with timestamp
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        const ext = path.extname(file.originalname);
        const basename = path.basename(file.originalname, ext);
        cb(null, `${basename}-${uniqueSuffix}${ext}`);
    }
});

// File filter
const fileFilter = (req, file, cb) => {
    const allowedExtensions = (process.env.ALLOWED_EXTENSIONS || 'pdf,png,jpg,jpeg,zip').split(',');
    const ext = path.extname(file.originalname).toLowerCase().slice(1);

    if (allowedExtensions.includes(ext)) {
        cb(null, true);
    } else {
        cb(new Error(`File type .${ext} is not allowed. Allowed types: ${allowedExtensions.join(', ')}`), false);
    }
};

// Configure multer
const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: parseInt(process.env.MAX_FILE_SIZE) || 52428800, // 50MB
        files: 10 // Maximum 10 files per request
    }
});

module.exports = upload;

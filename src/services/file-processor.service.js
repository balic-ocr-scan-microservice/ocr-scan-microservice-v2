/**
 * File Processor Service
 * Handles PDF, image, and ZIP file processing
 */

const fs = require('fs').promises;
const path = require('path');
const pdfParse = require('pdf-parse');
const sharp = require('sharp');
const AdmZip = require('adm-zip');
const logger = require('../utils/logger');

class FileProcessorService {
    constructor() {
        this.supportedImageFormats = ['png', 'jpg', 'jpeg'];
        this.supportedFormats = [...this.supportedImageFormats, 'pdf', 'zip'];
    }

    /**
     * Process uploaded files and extract images for OCR
     */
    async processFiles(files) {
        logger.info(`Processing ${files.length} uploaded files`);

        const allImages = [];
        const processedFiles = [];

        for (const file of files) {
            const ext = path.extname(file.originalname).toLowerCase().slice(1);

            if (!this.supportedFormats.includes(ext)) {
                throw new Error(`Unsupported file format: ${ext}`);
            }

            try {
                let images = [];

                if (ext === 'pdf') {
                    images = await this.processPDF(file.path);
                } else if (this.supportedImageFormats.includes(ext)) {
                    images = await this.processImage(file.path);
                } else if (ext === 'zip') {
                    images = await this.processZIP(file.path);
                }

                allImages.push(...images);
                processedFiles.push({
                    originalName: file.originalname,
                    type: ext,
                    imagesExtracted: images.length
                });
            } catch (error) {
                logger.error(`Error processing file ${file.originalname}:`, error);
                throw new Error(`Failed to process ${file.originalname}: ${error.message}`);
            }
        }

        logger.info(`Extracted ${allImages.length} images from ${files.length} files`);

        return {
            images: allImages,
            processedFiles
        };
    }

    /**
     * Process PDF file - extract pages as images
     */
    async processPDF(pdfPath) {
        logger.info(`Processing PDF: ${pdfPath}`);

        try {
            // For simplicity, we'll extract text directly from PDF
            // In production, you might want to render PDF pages as images
            const dataBuffer = await fs.readFile(pdfPath);
            const pdfData = await pdfParse(dataBuffer);

            // Create a temporary text file to process as "image"
            const textPath = pdfPath.replace('.pdf', '_text.txt');
            await fs.writeFile(textPath, pdfData.text);

            // For OCR, we need actual images. This is a simplified approach.
            // In production, use pdf2pic or similar to render PDF pages as images

            // For now, return the PDF path itself - Tesseract can handle PDFs
            return [pdfPath];
        } catch (error) {
            logger.error(`PDF processing error:`, error);
            throw new Error(`PDF processing failed: ${error.message}`);
        }
    }

    /**
     * Process image file - optimize for OCR with advanced preprocessing
     */
    async processImage(imagePath) {
        logger.info(`Processing image: ${imagePath}`);

        try {
            const enableEnhancement = process.env.ENABLE_IMAGE_ENHANCEMENT !== 'false';
            const targetDPI = parseInt(process.env.OCR_DPI_TARGET) || 300;

            if (!enableEnhancement) {
                return [imagePath];
            }

            // Get image metadata
            const metadata = await sharp(imagePath).metadata();
            logger.debug(`Image metadata: ${metadata.width}x${metadata.height}, format: ${metadata.format}, density: ${metadata.density}`);

            const optimizedPath = imagePath.replace(
                path.extname(imagePath),
                '_optimized.png'
            );

            // Calculate upscaling factor if needed
            const currentDPI = metadata.density || 72;
            const scaleFactor = currentDPI < targetDPI ? targetDPI / currentDPI : 1;

            // Advanced preprocessing pipeline
            let pipeline = sharp(imagePath);

            // 1. Upscale if low resolution
            if (scaleFactor > 1) {
                const newWidth = Math.round(metadata.width * scaleFactor);
                const newHeight = Math.round(metadata.height * scaleFactor);
                logger.debug(`Upscaling image from ${metadata.width}x${metadata.height} to ${newWidth}x${newHeight}`);
                pipeline = pipeline.resize(newWidth, newHeight, {
                    kernel: sharp.kernel.lanczos3,
                    fit: 'fill'
                });
            }

            // 2. Convert to grayscale
            pipeline = pipeline.grayscale();

            // 3. Noise reduction (median filter)
            if (process.env.ENABLE_NOISE_REDUCTION !== 'false') {
                pipeline = pipeline.median(3);
            }

            // 4. Enhance contrast and sharpness
            pipeline = pipeline
                .normalize() // Auto-adjust contrast
                .sharpen({
                    sigma: 1.5,
                    m1: 1.0,
                    m2: 0.7,
                    x1: 3,
                    y2: 15,
                    y3: 15
                });

            // 5. Apply adaptive thresholding for better text clarity
            // Using linear transformation to enhance text
            pipeline = pipeline.linear(1.2, -(128 * 0.2));

            // 6. Set output DPI
            pipeline = pipeline.withMetadata({ density: targetDPI });

            // Save optimized image
            await pipeline.toFile(optimizedPath);

            logger.info(`Image optimized successfully: ${optimizedPath}`);
            return [optimizedPath];
        } catch (error) {
            logger.error(`Image processing error:`, error);
            // If optimization fails, use original
            logger.warn(`Using original image due to processing error`);
            return [imagePath];
        }
    }

    /**
     * Process ZIP file - extract and process contents
     */
    async processZIP(zipPath) {
        logger.info(`Processing ZIP: ${zipPath}`);

        try {
            const zip = new AdmZip(zipPath);
            const zipEntries = zip.getEntries();

            const extractDir = zipPath.replace('.zip', '_extracted');
            await fs.mkdir(extractDir, { recursive: true });

            const allImages = [];

            for (const entry of zipEntries) {
                if (entry.isDirectory) continue;

                const ext = path.extname(entry.entryName).toLowerCase().slice(1);

                if (this.supportedImageFormats.includes(ext)) {
                    // Extract image
                    const extractPath = path.join(extractDir, path.basename(entry.entryName));
                    await fs.writeFile(extractPath, entry.getData());

                    const images = await this.processImage(extractPath);
                    allImages.push(...images);
                } else if (ext === 'pdf') {
                    // Extract PDF
                    const extractPath = path.join(extractDir, path.basename(entry.entryName));
                    await fs.writeFile(extractPath, entry.getData());

                    const images = await this.processPDF(extractPath);
                    allImages.push(...images);
                }
            }

            return allImages;
        } catch (error) {
            logger.error(`ZIP processing error:`, error);
            throw new Error(`ZIP processing failed: ${error.message}`);
        }
    }

    /**
     * Validate file size
     */
    validateFileSize(files) {
        const maxFileSize = parseInt(process.env.MAX_FILE_SIZE) || 52428800; // 50MB
        const maxTotalSize = parseInt(process.env.MAX_TOTAL_SIZE) || 209715200; // 200MB

        let totalSize = 0;

        for (const file of files) {
            if (file.size > maxFileSize) {
                throw new Error(`File ${file.originalname} exceeds maximum size of ${maxFileSize} bytes`);
            }
            totalSize += file.size;
        }

        if (totalSize > maxTotalSize) {
            throw new Error(`Total upload size exceeds maximum of ${maxTotalSize} bytes`);
        }

        return true;
    }
}

module.exports = new FileProcessorService();

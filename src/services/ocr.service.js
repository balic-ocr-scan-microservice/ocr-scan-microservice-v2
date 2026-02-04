/**
 * OCR Service - Enhanced Version
 * Handles text extraction from images and PDFs using Tesseract with multi-pass processing
 */

const Tesseract = require('tesseract.js');
const logger = require('../utils/logger');

class OCRService {
    constructor() {
        this.language = process.env.OCR_LANGUAGE || 'eng';
        this.workers = parseInt(process.env.OCR_WORKERS) || 4;
        this.timeout = parseInt(process.env.OCR_TIMEOUT) || 300000; // 5 minutes
        this.enableMultiPass = process.env.ENABLE_MULTI_PASS_OCR !== 'false';
        this.minConfidence = parseInt(process.env.OCR_MIN_CONFIDENCE) || 60;

        // PSM (Page Segmentation Mode) configurations
        // 3 = Fully automatic page segmentation (default)
        // 6 = Assume a single uniform block of text
        // 11 = Sparse text. Find as much text as possible in no particular order
        this.psmModes = process.env.OCR_PSM_MODES
            ? process.env.OCR_PSM_MODES.split(',').map(m => parseInt(m.trim()))
            : [3, 6, 11];
    }

    /**
     * Extract text from a single image with enhanced multi-pass processing
     */
    async extractFromImage(imagePath) {
        const startTime = Date.now();

        try {
            logger.info(`Starting enhanced OCR for image: ${imagePath}`);

            if (this.enableMultiPass) {
                // Multi-pass OCR with different PSM modes
                const results = await this.multiPassOCR(imagePath);
                const merged = this.mergeOCRResults(results);

                const processingTime = Date.now() - startTime;
                logger.info(`Multi-pass OCR completed for ${imagePath} in ${processingTime}ms with confidence: ${merged.confidence.toFixed(2)}%`);

                return {
                    text: merged.text,
                    confidence: merged.confidence,
                    processingTime,
                    passes: results.length,
                    charConfidences: merged.charConfidences
                };
            } else {
                // Single-pass OCR
                const result = await this.singlePassOCR(imagePath, 3);
                const processingTime = Date.now() - startTime;

                return {
                    text: result.text,
                    confidence: result.confidence,
                    processingTime,
                    passes: 1,
                    charConfidences: result.charConfidences
                };
            }
        } catch (error) {
            logger.error(`OCR failed for ${imagePath}:`, error);
            throw new Error(`OCR extraction failed: ${error.message}`);
        }
    }

    /**
     * Perform single-pass OCR with specific PSM mode
     */
    async singlePassOCR(imagePath, psm = 3) {
        const result = await Tesseract.recognize(
            imagePath,
            this.language,
            {
                logger: (m) => {
                    if (m.status === 'recognizing text') {
                        logger.debug(`OCR progress (PSM ${psm}): ${Math.round(m.progress * 100)}%`);
                    }
                },
                tessedit_pageseg_mode: psm
            }
        );

        // Extract character-level confidences
        const charConfidences = this.extractCharConfidences(result.data);

        return {
            text: result.data.text,
            confidence: result.data.confidence,
            psm,
            charConfidences,
            words: result.data.words
        };
    }

    /**
     * Perform multi-pass OCR with different PSM modes
     */
    async multiPassOCR(imagePath) {
        const results = [];

        for (const psm of this.psmModes) {
            try {
                logger.debug(`Running OCR pass with PSM mode ${psm}`);
                const result = await this.singlePassOCR(imagePath, psm);

                if (result.confidence >= this.minConfidence) {
                    results.push(result);
                } else {
                    logger.debug(`Skipping PSM ${psm} result due to low confidence: ${result.confidence.toFixed(2)}%`);
                }
            } catch (error) {
                logger.warn(`OCR pass with PSM ${psm} failed:`, error.message);
            }
        }

        if (results.length === 0) {
            throw new Error('All OCR passes failed or returned low confidence results');
        }

        return results;
    }

    /**
     * Merge results from multiple OCR passes using confidence-weighted voting
     */
    mergeOCRResults(results) {
        if (results.length === 1) {
            return {
                text: results[0].text,
                confidence: results[0].confidence,
                charConfidences: results[0].charConfidences
            };
        }

        // Use the result with highest confidence as base
        results.sort((a, b) => b.confidence - a.confidence);
        const bestResult = results[0];

        // Calculate weighted average confidence
        const totalWeight = results.reduce((sum, r) => sum + r.confidence, 0);
        const weightedConfidence = results.reduce((sum, r) =>
            sum + (r.confidence * r.confidence / totalWeight), 0
        );

        // Boost confidence if multiple passes agree (within 5% similarity)
        const agreementBoost = this.calculateAgreementBoost(results);
        const finalConfidence = Math.min(100, weightedConfidence + agreementBoost);

        logger.debug(`Merged ${results.length} OCR passes. Base: ${bestResult.confidence.toFixed(2)}%, Final: ${finalConfidence.toFixed(2)}%`);

        return {
            text: bestResult.text,
            confidence: finalConfidence,
            charConfidences: bestResult.charConfidences
        };
    }

    /**
     * Calculate confidence boost based on agreement between multiple passes
     */
    calculateAgreementBoost(results) {
        if (results.length < 2) return 0;

        const texts = results.map(r => r.text.toLowerCase().trim());
        let agreementCount = 0;

        // Check pairwise similarity
        for (let i = 0; i < texts.length - 1; i++) {
            for (let j = i + 1; j < texts.length; j++) {
                const similarity = this.calculateTextSimilarity(texts[i], texts[j]);
                if (similarity > 0.95) {
                    agreementCount++;
                }
            }
        }

        // Boost confidence by up to 10% based on agreement
        const maxBoost = 10;
        const maxPairs = (results.length * (results.length - 1)) / 2;
        return (agreementCount / maxPairs) * maxBoost;
    }

    /**
     * Calculate text similarity (simple character-based)
     */
    calculateTextSimilarity(text1, text2) {
        const len1 = text1.length;
        const len2 = text2.length;
        const maxLen = Math.max(len1, len2);

        if (maxLen === 0) return 1.0;

        let matches = 0;
        const minLen = Math.min(len1, len2);

        for (let i = 0; i < minLen; i++) {
            if (text1[i] === text2[i]) matches++;
        }

        return matches / maxLen;
    }

    /**
     * Extract character-level confidence scores
     */
    extractCharConfidences(ocrData) {
        const confidences = [];

        if (ocrData.words) {
            for (const word of ocrData.words) {
                if (word.confidence !== undefined) {
                    confidences.push(word.confidence);
                }
            }
        }

        return confidences;
    }

    /**
     * Extract text from multiple images (parallel processing)
     */
    async extractFromImages(imagePaths) {
        logger.info(`Starting enhanced OCR for ${imagePaths.length} images`);

        const results = await Promise.all(
            imagePaths.map(async (imagePath, index) => {
                try {
                    const result = await this.extractFromImage(imagePath);
                    return {
                        page: index + 1,
                        ...result
                    };
                } catch (error) {
                    logger.error(`Failed to process image ${index + 1}:`, error);
                    return {
                        page: index + 1,
                        text: '',
                        confidence: 0,
                        error: error.message
                    };
                }
            })
        );

        // Combine all text
        const combinedText = results
            .filter(r => r.text)
            .map(r => r.text)
            .join('\n\n');

        // Calculate weighted average confidence
        const validResults = results.filter(r => r.confidence > 0);
        const avgConfidence = validResults.length > 0
            ? validResults.reduce((sum, r) => sum + r.confidence, 0) / validResults.length
            : 0;

        // Collect all character confidences
        const allCharConfidences = results
            .filter(r => r.charConfidences)
            .flatMap(r => r.charConfidences);

        return {
            text: combinedText,
            pages: results,
            avgConfidence,
            totalPages: results.length,
            charConfidences: allCharConfidences
        };
    }

    /**
     * Clean and preprocess OCR text
     */
    cleanText(text) {
        return text
            .replace(/\r\n/g, '\n') // Normalize line endings
            .replace(/\n{3,}/g, '\n\n') // Remove excessive newlines
            .replace(/\s+/g, ' ') // Normalize whitespace
            .replace(/[^\x20-\x7E\n]/g, '') // Remove non-printable characters except newlines
            .trim();
    }

    /**
     * Get OCR quality metrics
     */
    getQualityMetrics(charConfidences) {
        if (!charConfidences || charConfidences.length === 0) {
            return { avg: 0, min: 0, max: 0, std: 0 };
        }

        const avg = charConfidences.reduce((sum, c) => sum + c, 0) / charConfidences.length;
        const min = Math.min(...charConfidences);
        const max = Math.max(...charConfidences);

        // Calculate standard deviation
        const variance = charConfidences.reduce((sum, c) => sum + Math.pow(c - avg, 2), 0) / charConfidences.length;
        const std = Math.sqrt(variance);

        return { avg, min, max, std };
    }
}

module.exports = new OCRService();

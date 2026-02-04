/**
 * Extractor Service
 * Orchestrates the entire extraction pipeline: OCR → Pattern Matching → Normalization → Calculation
 */

const ocrService = require('./ocr.service');
const patternMatcher = require('./pattern-matcher.service');
const fieldCalculator = require('./field-calculator.service');
const fileProcessor = require('./file-processor.service');
const validationService = require('./validation.service');
const { normalize } = require('../utils/normalizers');
const { fields } = require('../config/schema');
const logger = require('../utils/logger');

class ExtractorService {
    /**
     * Main extraction pipeline with enhanced confidence scoring
     */
    async extract(files) {
        const startTime = Date.now();
        logger.info(`Starting extraction pipeline for ${files.length} files`);

        try {
            // Step 1: Validate file sizes
            fileProcessor.validateFileSize(files);

            // Step 2: Process files (extract images)
            const { images, processedFiles } = await fileProcessor.processFiles(files);

            if (images.length === 0) {
                throw new Error('No processable images found in uploaded files');
            }

            // Step 3: Perform OCR with enhanced multi-pass processing
            const ocrResult = await ocrService.extractFromImages(images);
            const rawText = ocrService.cleanText(ocrResult.text);

            logger.debug(`OCR extracted ${rawText.length} characters with avg confidence: ${ocrResult.avgConfidence.toFixed(2)}%`);

            // Get OCR quality metrics
            const ocrQualityMetrics = ocrService.getQualityMetrics(ocrResult.charConfidences);
            logger.debug(`OCR quality: avg=${ocrQualityMetrics.avg.toFixed(2)}%, min=${ocrQualityMetrics.min.toFixed(2)}%, max=${ocrQualityMetrics.max.toFixed(2)}%`);

            // Step 4: Pattern matching extraction
            const matchedFields = patternMatcher.extract(rawText);

            // Step 5: Normalize extracted values
            const normalizedFields = this.normalizeFields(matchedFields);

            // Step 6: Calculate derived fields
            const derivedFields = fieldCalculator.calculate(normalizedFields);

            // Step 7: Merge normalized and derived fields
            const allFields = { ...normalizedFields, ...derivedFields };

            // Step 8: Generate initial confidence scores
            const initialConfidenceScores = this.generateConfidenceScores(matchedFields, derivedFields, ocrResult);

            // Step 9: Validate fields and adjust confidence scores
            const validationResults = validationService.validate(allFields, initialConfidenceScores);
            const finalConfidenceScores = validationResults.adjustedScores;

            // Step 10: Calculate weighted confidence scores
            const weightedConfidenceScores = this.calculateWeightedConfidence(
                finalConfidenceScores,
                ocrQualityMetrics,
                matchedFields
            );

            // Step 11: Generate warnings
            const warnings = [
                ...this.generateWarnings(matchedFields, weightedConfidenceScores),
                ...validationResults.warnings
            ];

            const processingTime = Date.now() - startTime;

            logger.info(`Extraction completed in ${processingTime}ms with avg confidence: ${this.calculateAverageConfidence(weightedConfidenceScores).toFixed(2)}%`);

            return {
                success: true,
                extracted_fields: allFields,
                confidence_scores: weightedConfidenceScores,
                raw_text: process.env.NODE_ENV === 'development' ? rawText : undefined,
                warnings,
                metadata: {
                    files_processed: files.length,
                    total_pages: ocrResult.totalPages,
                    processing_time_ms: processingTime,
                    ocr_language: process.env.OCR_LANGUAGE || 'eng',
                    extraction_strategies_used: ['regex', 'key_value', 'table', 'proximity'],
                    avg_confidence: this.calculateAverageConfidence(weightedConfidenceScores),
                    ocr_quality: ocrQualityMetrics,
                    validation_summary: validationService.getValidationSummary(validationResults),
                    multi_pass_ocr_enabled: process.env.ENABLE_MULTI_PASS_OCR !== 'false'
                }
            };
        } catch (error) {
            logger.error('Extraction pipeline error:', error);
            throw error;
        }
    }

    /**
     * Normalize all extracted fields
     */
    normalizeFields(matchedFields) {
        const normalized = {};

        for (const fieldName in matchedFields) {
            const match = matchedFields[fieldName];
            const fieldConfig = fields[fieldName];

            if (!fieldConfig) continue;

            const normalizedValue = normalize(
                match.value,
                fieldConfig.normalize,
                fieldConfig.unit
            );

            if (normalizedValue !== null) {
                normalized[fieldName] = normalizedValue;
            }
        }

        return normalized;
    }

    /**
     * Generate initial confidence scores for all fields
     */
    generateConfidenceScores(matchedFields, derivedFields, ocrResult) {
        const scores = {};

        // Scores from pattern matching
        for (const fieldName in matchedFields) {
            scores[fieldName] = Math.round(matchedFields[fieldName].confidence * 100) / 100;
        }

        // Derived fields get confidence based on source fields
        for (const fieldName in derivedFields) {
            if (fieldName === 'aging' || fieldName === 'aging_days') {
                scores[fieldName] = scores.installation_Date || 0.8;
            } else if (fieldName === 'end_Of_Warranty') {
                scores[fieldName] = Math.min(
                    scores.installation_Date || 0.8,
                    scores.warranty_Period || 0.8
                );
            } else if (fieldName === 'under_Warranty') {
                scores[fieldName] = scores.end_Of_Warranty || 0.8;
            } else if (fieldName === 'under_amc') {
                scores[fieldName] = scores.end_Of_AMC_Contract || 0.8;
            }
        }

        return scores;
    }

    /**
     * Calculate weighted confidence combining OCR quality, pattern matching, and validation
     * Weights: OCR 40%, Pattern Matching 40%, Validation 20%
     */
    calculateWeightedConfidence(confidenceScores, ocrQualityMetrics, matchedFields) {
        const weightedScores = {};
        const ocrWeight = 0.40;
        const patternWeight = 0.40;
        const validationWeight = 0.20;

        // Normalize OCR quality to 0-1 scale
        const normalizedOCRQuality = ocrQualityMetrics.avg / 100;

        for (const fieldName in confidenceScores) {
            const patternConfidence = confidenceScores[fieldName];

            // Get validation confidence (if field was validated, use higher confidence)
            const validationConfidence = confidenceScores[fieldName]; // Already adjusted by validation service

            // Calculate weighted average
            // If field has multi-strategy agreement, boost OCR weight
            const hasAgreement = matchedFields[fieldName]?.agreementCount > 1;
            const adjustedOCRWeight = hasAgreement ? ocrWeight * 1.1 : ocrWeight;
            const adjustedPatternWeight = hasAgreement ? patternWeight * 1.1 : patternWeight;

            const weightedConfidence = (
                (normalizedOCRQuality * adjustedOCRWeight) +
                (patternConfidence * adjustedPatternWeight) +
                (validationConfidence * validationWeight)
            ) / (adjustedOCRWeight + adjustedPatternWeight + validationWeight);

            // Round to 2 decimal places
            weightedScores[fieldName] = Math.round(Math.min(1.0, weightedConfidence) * 100) / 100;
        }

        return weightedScores;
    }

    /**
     * Generate warnings for low-confidence or missing fields
     */
    generateWarnings(matchedFields, confidenceScores) {
        const warnings = [];
        const lowConfidenceThreshold = 0.6;

        // Check for low confidence fields
        for (const fieldName in confidenceScores) {
            if (confidenceScores[fieldName] < lowConfidenceThreshold) {
                warnings.push(`${fieldName} has low confidence (${confidenceScores[fieldName]})`);
            }
        }

        // Check for critical missing fields
        const criticalFields = ['make', 'model_No', 'serial_No'];
        for (const fieldName of criticalFields) {
            if (!matchedFields[fieldName]) {
                warnings.push(`Critical field ${fieldName} not found`);
            }
        }

        return warnings;
    }

    /**
     * Calculate average confidence across all fields
     */
    calculateAverageConfidence(confidenceScores) {
        const scores = Object.values(confidenceScores);
        if (scores.length === 0) return 0;

        const sum = scores.reduce((acc, score) => acc + score, 0);
        return Math.round((sum / scores.length) * 100) / 100;
    }
}

module.exports = new ExtractorService();

/**
 * Validation Service
 * Validates extracted fields and boosts confidence for logically consistent data
 */

const logger = require('../utils/logger');
const { fields } = require('../config/schema');

class ValidationService {
    constructor() {
        this.validationBoost = parseFloat(process.env.CONFIDENCE_BOOST_VALIDATION) || 0.10;
        this.validationPenalty = 0.20;
        this.confidenceFloor = parseFloat(process.env.CONFIDENCE_FLOOR_VALIDATED) || 0.85;
    }

    /**
     * Validate all extracted fields and adjust confidence scores
     */
    validate(extractedFields, confidenceScores) {
        const validationResults = {
            adjustedScores: { ...confidenceScores },
            validations: {},
            warnings: []
        };

        // Run all validation checks
        this.validateDates(extractedFields, validationResults);
        this.validateNumericRanges(extractedFields, validationResults);
        this.validateFormats(extractedFields, validationResults);
        this.validateCrossFieldConsistency(extractedFields, validationResults);
        this.validateBusinessLogic(extractedFields, validationResults);

        // Apply confidence floor for validated fields
        this.applyConfidenceFloor(extractedFields, validationResults);

        return validationResults;
    }

    /**
     * Validate date fields
     */
    validateDates(fields, results) {
        const dateFields = ['installation_Date', 'commission_date', 'end_Of_Warranty',
            'end_Of_AMC_Contract', 'amc_start_date'];

        for (const fieldName of dateFields) {
            if (fields[fieldName]) {
                const dateValue = new Date(fields[fieldName]);

                // Check if date is valid
                if (isNaN(dateValue.getTime())) {
                    results.warnings.push(`Invalid date format for ${fieldName}: ${fields[fieldName]}`);
                    results.adjustedScores[fieldName] = Math.max(0,
                        (results.adjustedScores[fieldName] || 0) - this.validationPenalty);
                    results.validations[fieldName] = { valid: false, reason: 'Invalid date format' };
                } else {
                    // Check if date is reasonable (not too far in past or future)
                    const now = new Date();
                    const yearsDiff = (now - dateValue) / (1000 * 60 * 60 * 24 * 365);

                    if (yearsDiff < -5 || yearsDiff > 50) {
                        results.warnings.push(`Suspicious date for ${fieldName}: ${fields[fieldName]} (${yearsDiff.toFixed(1)} years from now)`);
                        results.adjustedScores[fieldName] = Math.max(0,
                            (results.adjustedScores[fieldName] || 0) - (this.validationPenalty / 2));
                        results.validations[fieldName] = { valid: false, reason: 'Date out of reasonable range' };
                    } else {
                        // Valid date - boost confidence
                        results.adjustedScores[fieldName] = Math.min(1.0,
                            (results.adjustedScores[fieldName] || 0) + this.validationBoost);
                        results.validations[fieldName] = { valid: true };
                    }
                }
            }
        }

        // Cross-validate date relationships
        if (fields.installation_Date && fields.end_Of_Warranty) {
            const installDate = new Date(fields.installation_Date);
            const warrantyEnd = new Date(fields.end_Of_Warranty);

            if (!isNaN(installDate.getTime()) && !isNaN(warrantyEnd.getTime())) {
                if (warrantyEnd < installDate) {
                    results.warnings.push('Warranty end date is before installation date');
                    results.adjustedScores.end_Of_Warranty = Math.max(0,
                        (results.adjustedScores.end_Of_Warranty || 0) - this.validationPenalty);
                } else {
                    // Dates are consistent - boost both
                    results.adjustedScores.installation_Date = Math.min(1.0,
                        (results.adjustedScores.installation_Date || 0) + 0.05);
                    results.adjustedScores.end_Of_Warranty = Math.min(1.0,
                        (results.adjustedScores.end_Of_Warranty || 0) + 0.05);
                }
            }
        }

        // Validate AMC dates
        if (fields.amc_start_date && fields.end_Of_AMC_Contract) {
            const amcStart = new Date(fields.amc_start_date);
            const amcEnd = new Date(fields.end_Of_AMC_Contract);

            if (!isNaN(amcStart.getTime()) && !isNaN(amcEnd.getTime())) {
                if (amcEnd < amcStart) {
                    results.warnings.push('AMC end date is before AMC start date');
                    results.adjustedScores.end_Of_AMC_Contract = Math.max(0,
                        (results.adjustedScores.end_Of_AMC_Contract || 0) - this.validationPenalty);
                } else {
                    results.adjustedScores.amc_start_date = Math.min(1.0,
                        (results.adjustedScores.amc_start_date || 0) + 0.05);
                    results.adjustedScores.end_Of_AMC_Contract = Math.min(1.0,
                        (results.adjustedScores.end_Of_AMC_Contract || 0) + 0.05);
                }
            }
        }
    }

    /**
     * Validate numeric ranges
     */
    validateNumericRanges(fields, results) {
        const numericValidations = {
            power_consumption: { min: 100, max: 50000, unit: 'watts' },
            capacity_tonnage_hp: { min: 0.5, max: 100, unit: 'ton' },
            warranty_Period: { min: 1, max: 120, unit: 'months' },
            specified_area_in_branch_sqft: { min: 10, max: 100000, unit: 'sqft' },
            volt: { min: 100, max: 500, unit: 'volts' },
            purchase_cost: { min: 1000, max: 10000000, unit: 'currency' },
            amc_rate_per_ton: { min: 100, max: 100000, unit: 'currency' }
        };

        for (const fieldName in numericValidations) {
            if (fields[fieldName] !== undefined && fields[fieldName] !== null) {
                const value = parseFloat(fields[fieldName]);
                const { min, max, unit } = numericValidations[fieldName];

                if (isNaN(value)) {
                    results.warnings.push(`Invalid numeric value for ${fieldName}: ${fields[fieldName]}`);
                    results.adjustedScores[fieldName] = Math.max(0,
                        (results.adjustedScores[fieldName] || 0) - this.validationPenalty);
                    results.validations[fieldName] = { valid: false, reason: 'Not a number' };
                } else if (value < min || value > max) {
                    results.warnings.push(`${fieldName} value ${value} ${unit} is outside expected range (${min}-${max})`);
                    results.adjustedScores[fieldName] = Math.max(0,
                        (results.adjustedScores[fieldName] || 0) - (this.validationPenalty / 2));
                    results.validations[fieldName] = { valid: false, reason: 'Out of range' };
                } else {
                    // Valid range - boost confidence
                    results.adjustedScores[fieldName] = Math.min(1.0,
                        (results.adjustedScores[fieldName] || 0) + this.validationBoost);
                    results.validations[fieldName] = { valid: true };
                }
            }
        }
    }

    /**
     * Validate field formats
     */
    validateFormats(fields, results) {
        // Validate serial numbers (should be alphanumeric, 6+ chars)
        const serialFields = ['serial_No', 'serial_number', 'asset_Manufactures_Serial_No'];
        for (const fieldName of serialFields) {
            if (fields[fieldName]) {
                const value = String(fields[fieldName]).trim();
                if (value.length >= 6 && /^[A-Z0-9\-]+$/i.test(value)) {
                    results.adjustedScores[fieldName] = Math.min(1.0,
                        (results.adjustedScores[fieldName] || 0) + this.validationBoost);
                    results.validations[fieldName] = { valid: true };
                } else {
                    results.warnings.push(`${fieldName} format may be incorrect: ${value}`);
                    results.validations[fieldName] = { valid: false, reason: 'Format mismatch' };
                }
            }
        }

        // Validate PO Number format
        if (fields.PO_Number) {
            const value = String(fields.PO_Number).trim();
            if (/^PO[-\s]?\d+$/i.test(value)) {
                results.adjustedScores.PO_Number = Math.min(1.0,
                    (results.adjustedScores.PO_Number || 0) + this.validationBoost);
                results.validations.PO_Number = { valid: true };
            } else {
                results.warnings.push(`PO_Number format may be incorrect: ${value}`);
                results.validations.PO_Number = { valid: false, reason: 'Format mismatch' };
            }
        }

        // Validate energy rating (should be 1-5 stars or similar)
        if (fields.energy_rating) {
            const value = String(fields.energy_rating).toLowerCase();
            if (/[1-5][\s\-]?star/i.test(value) || /^[1-5]$/.test(value)) {
                results.adjustedScores.energy_rating = Math.min(1.0,
                    (results.adjustedScores.energy_rating || 0) + this.validationBoost);
                results.validations.energy_rating = { valid: true };
            }
        }
    }

    /**
     * Validate cross-field consistency
     */
    validateCrossFieldConsistency(fields, results) {
        // If warranty period and installation date exist, check end_Of_Warranty
        if (fields.warranty_Period && fields.installation_Date && fields.end_Of_Warranty) {
            const installDate = new Date(fields.installation_Date);
            const warrantyEnd = new Date(fields.end_Of_Warranty);
            const warrantyMonths = parseInt(fields.warranty_Period);

            if (!isNaN(installDate.getTime()) && !isNaN(warrantyEnd.getTime()) && !isNaN(warrantyMonths)) {
                const expectedEnd = new Date(installDate);
                expectedEnd.setMonth(expectedEnd.getMonth() + warrantyMonths);

                // Allow 1 month tolerance
                const diffMonths = Math.abs((warrantyEnd - expectedEnd) / (1000 * 60 * 60 * 24 * 30));

                if (diffMonths <= 1) {
                    // Consistent - boost all three fields
                    results.adjustedScores.warranty_Period = Math.min(1.0,
                        (results.adjustedScores.warranty_Period || 0) + 0.05);
                    results.adjustedScores.installation_Date = Math.min(1.0,
                        (results.adjustedScores.installation_Date || 0) + 0.05);
                    results.adjustedScores.end_Of_Warranty = Math.min(1.0,
                        (results.adjustedScores.end_Of_Warranty || 0) + 0.05);

                    logger.debug('Warranty fields are consistent - boosting confidence');
                } else {
                    results.warnings.push(`Warranty end date doesn't match installation date + warranty period`);
                }
            }
        }

        // Validate boolean consistency
        if (fields.under_Warranty !== undefined && fields.end_Of_Warranty) {
            const warrantyEnd = new Date(fields.end_Of_Warranty);
            const now = new Date();

            if (!isNaN(warrantyEnd.getTime())) {
                const shouldBeUnderWarranty = warrantyEnd > now;
                const isUnderWarranty = fields.under_Warranty === true || fields.under_Warranty === 'true';

                if (shouldBeUnderWarranty === isUnderWarranty) {
                    results.adjustedScores.under_Warranty = Math.min(1.0,
                        (results.adjustedScores.under_Warranty || 0) + 0.05);
                }
            }
        }

        // Validate AMC consistency
        if (fields.under_amc !== undefined && fields.end_Of_AMC_Contract) {
            const amcEnd = new Date(fields.end_Of_AMC_Contract);
            const now = new Date();

            if (!isNaN(amcEnd.getTime())) {
                const shouldBeUnderAMC = amcEnd > now;
                const isUnderAMC = fields.under_amc === true || fields.under_amc === 'true';

                if (shouldBeUnderAMC === isUnderAMC) {
                    results.adjustedScores.under_amc = Math.min(1.0,
                        (results.adjustedScores.under_amc || 0) + 0.05);
                }
            }
        }
    }

    /**
     * Validate business logic
     */
    validateBusinessLogic(fields, results) {
        // Critical fields should exist
        const criticalFields = ['make', 'model_No', 'serial_No'];
        let criticalFieldsPresent = 0;

        for (const fieldName of criticalFields) {
            if (fields[fieldName]) {
                criticalFieldsPresent++;
                // Boost critical fields that are present
                results.adjustedScores[fieldName] = Math.min(1.0,
                    (results.adjustedScores[fieldName] || 0) + 0.05);
            }
        }

        // If all critical fields present, boost overall confidence
        if (criticalFieldsPresent === criticalFields.length) {
            logger.debug('All critical fields present - applying confidence boost');
            for (const fieldName of criticalFields) {
                results.adjustedScores[fieldName] = Math.min(1.0,
                    (results.adjustedScores[fieldName] || 0) + 0.05);
            }
        }

        // If AMC vendor exists, AMC-related fields should have higher confidence
        if (fields.amc_vendor) {
            const amcFields = ['covered_Under_AMC_Contract', 'end_Of_AMC_Contract', 'amc_start_date'];
            for (const fieldName of amcFields) {
                if (fields[fieldName]) {
                    results.adjustedScores[fieldName] = Math.min(1.0,
                        (results.adjustedScores[fieldName] || 0) + 0.03);
                }
            }
        }
    }

    /**
     * Apply confidence floor for validated fields
     */
    applyConfidenceFloor(fields, results) {
        for (const fieldName in fields) {
            if (results.validations[fieldName]?.valid === true) {
                // Apply confidence floor for validated fields
                if (results.adjustedScores[fieldName] < this.confidenceFloor) {
                    logger.debug(`Applying confidence floor for ${fieldName}: ${results.adjustedScores[fieldName].toFixed(2)} -> ${this.confidenceFloor}`);
                    results.adjustedScores[fieldName] = this.confidenceFloor;
                }
            }
        }
    }

    /**
     * Get validation summary
     */
    getValidationSummary(validationResults) {
        const total = Object.keys(validationResults.validations).length;
        const valid = Object.values(validationResults.validations).filter(v => v.valid).length;
        const invalid = total - valid;

        return {
            total_validated: total,
            valid_fields: valid,
            invalid_fields: invalid,
            validation_rate: total > 0 ? (valid / total * 100).toFixed(1) + '%' : '0%',
            warnings_count: validationResults.warnings.length
        };
    }
}

module.exports = new ValidationService();

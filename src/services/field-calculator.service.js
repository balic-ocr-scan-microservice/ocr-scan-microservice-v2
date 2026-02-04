/**
 * Field Calculator Service
 * Calculates derived fields based on extracted data
 */

const { normalizeDate } = require('../utils/normalizers');
const logger = require('../utils/logger');

class FieldCalculatorService {
    /**
     * Calculate all derived fields
     */
    calculate(extractedFields) {
        logger.info('Calculating derived fields');

        const derived = {};

        // Calculate aging_days and aging
        if (extractedFields.installation_Date) {
            const agingResult = this.calculateAging(extractedFields.installation_Date);
            if (agingResult) {
                derived.aging_days = agingResult.days;
                derived.aging = agingResult.human;
            }
        }

        // Calculate end_Of_Warranty
        if (extractedFields.installation_Date && extractedFields.warranty_Period) {
            derived.end_Of_Warranty = this.calculateWarrantyEnd(
                extractedFields.installation_Date,
                extractedFields.warranty_Period
            );
        }

        // Calculate under_Warranty
        if (extractedFields.end_Of_Warranty || derived.end_Of_Warranty) {
            const warrantyEnd = extractedFields.end_Of_Warranty || derived.end_Of_Warranty;
            derived.under_Warranty = this.isUnderWarranty(warrantyEnd);
        }

        // Calculate under_amc
        if (extractedFields.end_Of_AMC_Contract) {
            derived.under_amc = this.isUnderAMC(extractedFields.end_Of_AMC_Contract);
        }

        return derived;
    }

    /**
     * Calculate aging in days and human-readable format
     */
    calculateAging(installationDate) {
        try {
            const installed = new Date(installationDate);
            const now = new Date();

            if (isNaN(installed.getTime())) {
                return null;
            }

            // Calculate days
            const diffMs = now - installed;
            const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));

            // Calculate human-readable format
            const years = Math.floor(days / 365);
            const months = Math.floor((days % 365) / 30);
            const remainingDays = days % 30;

            let human = '';
            if (years > 0) human += `${years} year${years > 1 ? 's' : ''}`;
            if (months > 0) {
                if (human) human += ' ';
                human += `${months} month${months > 1 ? 's' : ''}`;
            }
            if (remainingDays > 0 && years === 0) {
                if (human) human += ' ';
                human += `${remainingDays} day${remainingDays > 1 ? 's' : ''}`;
            }

            return {
                days,
                human: human || '0 days'
            };
        } catch (error) {
            logger.error('Error calculating aging:', error);
            return null;
        }
    }

    /**
     * Calculate warranty end date
     */
    calculateWarrantyEnd(installationDate, warrantyPeriodMonths) {
        try {
            const installed = new Date(installationDate);

            if (isNaN(installed.getTime())) {
                return null;
            }

            const warrantyEnd = new Date(installed);
            warrantyEnd.setMonth(warrantyEnd.getMonth() + parseInt(warrantyPeriodMonths));

            return warrantyEnd.toISOString().split('T')[0];
        } catch (error) {
            logger.error('Error calculating warranty end:', error);
            return null;
        }
    }

    /**
     * Check if asset is under warranty
     */
    isUnderWarranty(warrantyEndDate) {
        try {
            const endDate = new Date(warrantyEndDate);
            const now = new Date();

            if (isNaN(endDate.getTime())) {
                return null;
            }

            return now < endDate;
        } catch (error) {
            logger.error('Error checking warranty status:', error);
            return null;
        }
    }

    /**
     * Check if asset is under AMC
     */
    isUnderAMC(amcEndDate) {
        try {
            const endDate = new Date(amcEndDate);
            const now = new Date();

            if (isNaN(endDate.getTime())) {
                return null;
            }

            return now < endDate;
        } catch (error) {
            logger.error('Error checking AMC status:', error);
            return null;
        }
    }
}

module.exports = new FieldCalculatorService();

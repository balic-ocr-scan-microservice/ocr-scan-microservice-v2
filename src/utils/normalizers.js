/**
 * Normalization Utilities
 * Functions to normalize extracted values to proper types
 */

/**
 * Normalize date to ISO format (YYYY-MM-DD)
 */
function normalizeDate(value) {
    if (!value) return null;

    const str = String(value).trim();

    // Try various date formats
    const formats = [
        // DD-MM-YYYY or DD/MM/YYYY
        /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/,
        // DD-Mon-YYYY (15-Mar-2022)
        /^(\d{1,2})[-/]([A-Za-z]{3})[-/](\d{4})$/,
        // YYYY-MM-DD
        /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/,
        // MM/DD/YYYY
        /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/
    ];

    const monthMap = {
        jan: '01', feb: '02', mar: '03', apr: '04',
        may: '05', jun: '06', jul: '07', aug: '08',
        sep: '09', oct: '10', nov: '11', dec: '12'
    };

    for (const format of formats) {
        const match = str.match(format);
        if (match) {
            let year, month, day;

            if (format.source.includes('[A-Za-z]')) {
                // DD-Mon-YYYY format
                day = match[1].padStart(2, '0');
                month = monthMap[match[2].toLowerCase()];
                year = match[3];
            } else if (format.source.startsWith('^\\(\\\\d\\{4\\}')) {
                // YYYY-MM-DD format
                year = match[1];
                month = match[2].padStart(2, '0');
                day = match[3].padStart(2, '0');
            } else {
                // DD-MM-YYYY format (assume Indian format)
                day = match[1].padStart(2, '0');
                month = match[2].padStart(2, '0');
                year = match[3];
            }

            return `${year}-${month}-${day}`;
        }
    }

    // Try JavaScript Date parsing as fallback
    try {
        const date = new Date(str);
        if (!isNaN(date.getTime())) {
            return date.toISOString().split('T')[0];
        }
    } catch (e) {
        // Ignore
    }

    return null;
}

/**
 * Normalize boolean values
 */
function normalizeBoolean(value) {
    if (value === null || value === undefined) return null;

    const str = String(value).toLowerCase().trim();

    const trueValues = ['yes', 'true', 'y', '1', 'active', 'enabled'];
    const falseValues = ['no', 'false', 'n', '0', 'inactive', 'disabled'];

    if (trueValues.includes(str)) return true;
    if (falseValues.includes(str)) return false;

    return null;
}

/**
 * Normalize number (remove currency symbols, units, commas)
 */
function normalizeNumber(value, unit = null) {
    if (!value) return null;

    let str = String(value).trim();

    // Remove currency symbols
    str = str.replace(/[₹$€£,]/g, '');

    // Remove units if specified
    if (unit) {
        const unitPatterns = {
            currency: /(?:rs|inr|usd)/gi,
            watts: /(?:w|watts?|watt)/gi,
            ton: /(?:ton|tr|hp|horsepower)/gi,
            sqft: /(?:sqft|sq\.?\s*ft|square\s*feet)/gi,
            volts: /(?:v|volts?|volt)/gi,
            months: /(?:months?|mon|mo)/gi
        };

        if (unitPatterns[unit]) {
            str = str.replace(unitPatterns[unit], '');
        }
    }

    // Extract number
    str = str.trim();
    const match = str.match(/[\d.]+/);

    if (match) {
        const num = parseFloat(match[0]);
        return isNaN(num) ? null : num;
    }

    return null;
}

/**
 * Normalize string (trim, clean whitespace)
 */
function normalizeString(value) {
    if (!value) return null;

    return String(value)
        .trim()
        .replace(/\s+/g, ' '); // Replace multiple spaces with single space
}

/**
 * Normalize to lowercase
 */
function normalizeLowercase(value) {
    if (!value) return null;
    return String(value).toLowerCase().trim();
}

/**
 * Apply normalization based on field type
 */
function normalize(value, type, unit = null) {
    if (value === null || value === undefined || value === '') {
        return null;
    }

    switch (type) {
        case 'date':
            return normalizeDate(value);
        case 'boolean':
            return normalizeBoolean(value);
        case 'number':
            return normalizeNumber(value, unit);
        case 'lowercase':
            return normalizeLowercase(value);
        case 'trim':
        case 'string':
        default:
            return normalizeString(value);
    }
}

module.exports = {
    normalize,
    normalizeDate,
    normalizeBoolean,
    normalizeNumber,
    normalizeString,
    normalizeLowercase
};

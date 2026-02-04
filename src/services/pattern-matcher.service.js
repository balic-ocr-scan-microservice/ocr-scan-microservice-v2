/**
 * Pattern Matching Service
 * Extracts field values using fuzzy matching, regex, and proximity analysis
 */

const fuzzball = require('fuzzball');
const logger = require('../utils/logger');
const { fields } = require('../config/schema');

class PatternMatcherService {
    constructor() {
        this.fuzzyThreshold = parseFloat(process.env.FUZZY_MATCH_THRESHOLD) || 0.8;
        this.confidenceThreshold = parseFloat(process.env.CONFIDENCE_THRESHOLD) || 0.5;
    }

    /**
     * Extract all fields from OCR text using multiple strategies
     */
    extract(text) {
        logger.info('Starting pattern matching extraction');

        const results = {
            regex: this.extractUsingRegex(text),
            keyValue: this.extractKeyValuePairs(text),
            table: this.extractFromTables(text),
            proximity: this.extractByProximity(text)
        };

        // Merge results with conflict resolution
        const merged = this.mergeResults(results);

        logger.info(`Extracted ${Object.keys(merged).length} fields`);

        return merged;
    }

    /**
     * Extract using regex patterns for specific fields
     */
    extractUsingRegex(text) {
        const results = {};

        // Date pattern
        const datePattern = /(\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}[-/][A-Za-z]{3}[-/]\d{4})/g;

        // Serial number pattern (alphanumeric, 6+ chars)
        const serialPattern = /\b[A-Z0-9]{6,}\b/g;

        // Currency pattern
        const currencyPattern = /₹?\s*\d+[,\d]*\.?\d*/g;

        // PO Number pattern
        const poPattern = /PO[-\s]?\d+/gi;

        // Tonnage pattern
        const tonnagePattern = /(\d+\.?\d*)\s*(ton|TR|hp)/gi;

        // Extract PO Number
        const poMatch = text.match(poPattern);
        if (poMatch) {
            results.PO_Number = { value: poMatch[0], confidence: 0.9 };
        }

        return results;
    }

    /**
     * Extract key-value pairs (Field: Value) with enhanced fuzzy matching
     */
    extractKeyValuePairs(text) {
        const results = {};
        const lines = text.split('\n');

        for (const fieldName in fields) {
            const fieldConfig = fields[fieldName];
            const aliases = fieldConfig.aliases || [];

            for (const line of lines) {
                // Try different separators: :, -, =
                const separators = [':', '-', '='];

                for (const sep of separators) {
                    const parts = line.split(sep);
                    if (parts.length >= 2) {
                        const label = parts[0].trim();
                        const value = parts.slice(1).join(sep).trim();

                        // Skip if value is empty or too long
                        if (!value || value.length > 200) continue;

                        // Fuzzy match the label against field aliases using multiple algorithms
                        for (const alias of aliases) {
                            // Use multiple fuzzy matching algorithms
                            const ratioScore = fuzzball.ratio(label.toLowerCase(), alias.toLowerCase()) / 100;
                            const tokenSortScore = fuzzball.token_sort_ratio(label.toLowerCase(), alias.toLowerCase()) / 100;
                            const partialScore = fuzzball.partial_ratio(label.toLowerCase(), alias.toLowerCase()) / 100;

                            // Take the best score from all algorithms
                            const similarity = Math.max(ratioScore, tokenSortScore, partialScore);

                            if (similarity >= this.fuzzyThreshold && value) {
                                // Boost confidence for exact separator matches
                                let confidenceBoost = 0;
                                if (sep === ':') confidenceBoost = 0.05; // Colon is most common

                                const finalConfidence = Math.min(1.0, similarity + confidenceBoost);

                                if (!results[fieldName] || results[fieldName].confidence < finalConfidence) {
                                    results[fieldName] = {
                                        value,
                                        confidence: finalConfidence,
                                        source: 'key_value',
                                        matchedAlias: alias,
                                        matchAlgorithm: tokenSortScore === similarity / (1 + confidenceBoost) ? 'token_sort' :
                                            partialScore === similarity / (1 + confidenceBoost) ? 'partial' : 'ratio'
                                    };
                                }
                            }
                        }
                    }
                }
            }
        }

        return results;
    }

    /**
     * Extract from table structures
     */
    extractFromTables(text) {
        const results = {};
        const lines = text.split('\n');

        // Detect table rows (contains | or multiple spaces)
        const tableLines = lines.filter(line =>
            line.includes('|') || /\s{3,}/.test(line)
        );

        if (tableLines.length === 0) return results;

        for (const line of tableLines) {
            // Split by | or multiple spaces
            const cells = line.split(/\||  +/).map(c => c.trim()).filter(c => c);

            if (cells.length >= 2) {
                const label = cells[0];
                const value = cells[1];

                // Match against field aliases
                for (const fieldName in fields) {
                    const fieldConfig = fields[fieldName];
                    const aliases = fieldConfig.aliases || [];

                    for (const alias of aliases) {
                        const similarity = fuzzball.ratio(label.toLowerCase(), alias.toLowerCase()) / 100;

                        if (similarity >= this.fuzzyThreshold && value) {
                            const confidence = similarity * 0.95; // Slightly lower for table extraction

                            if (!results[fieldName] || results[fieldName].confidence < confidence) {
                                results[fieldName] = {
                                    value,
                                    confidence,
                                    source: 'table'
                                };
                            }
                        }
                    }
                }
            }
        }

        return results;
    }

    /**
     * Extract by proximity (value near field name)
     */
    extractByProximity(text) {
        const results = {};

        for (const fieldName in fields) {
            const fieldConfig = fields[fieldName];
            const aliases = fieldConfig.aliases || [];

            for (const alias of aliases) {
                // Find alias in text (case insensitive)
                const regex = new RegExp(alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
                let match;

                while ((match = regex.exec(text)) !== null) {
                    const startPos = match.index + match[0].length;

                    // Extract next 50 characters
                    const proximity = text.substring(startPos, startPos + 50).trim();

                    // Extract first meaningful value (before newline or next field)
                    const valueMatch = proximity.match(/^[\s:=-]*([^\n]+)/);

                    if (valueMatch) {
                        const value = valueMatch[1].trim();

                        if (value && value.length > 0 && value.length < 100) {
                            const confidence = 0.7; // Lower confidence for proximity

                            if (!results[fieldName] || results[fieldName].confidence < confidence) {
                                results[fieldName] = {
                                    value,
                                    confidence,
                                    source: 'proximity'
                                };
                            }
                        }
                    }
                }
            }
        }

        return results;
    }

    /**
     * Merge results from multiple strategies with conflict resolution and agreement boosting
     */
    mergeResults(strategies) {
        const merged = {};

        // Collect all fields from all strategies
        const allFields = new Set();
        for (const strategy in strategies) {
            Object.keys(strategies[strategy]).forEach(field => allFields.add(field));
        }

        // For each field, pick the best value with agreement boosting
        for (const fieldName of allFields) {
            const candidates = [];

            for (const strategyName in strategies) {
                const result = strategies[strategyName][fieldName];
                if (result) {
                    candidates.push({
                        ...result,
                        strategy: strategyName
                    });
                }
            }

            if (candidates.length > 0) {
                // Sort by confidence (highest first)
                candidates.sort((a, b) => b.confidence - a.confidence);

                // Pick highest confidence
                let best = candidates[0];

                // Check for multi-strategy agreement
                if (candidates.length > 1) {
                    // Check if multiple strategies extracted similar values
                    const agreementCount = candidates.filter(c =>
                        this.areValuesSimilar(c.value, best.value)
                    ).length;

                    if (agreementCount > 1) {
                        // Boost confidence based on agreement
                        const agreementBoost = parseFloat(process.env.CONFIDENCE_BOOST_MULTI_STRATEGY) || 0.15;
                        const boost = Math.min(agreementBoost, agreementBoost * (agreementCount - 1) / candidates.length);

                        best = {
                            ...best,
                            confidence: Math.min(1.0, best.confidence + boost),
                            agreementCount,
                            strategies: candidates.filter(c => this.areValuesSimilar(c.value, best.value)).map(c => c.strategy)
                        };

                        logger.debug(`Field ${fieldName}: ${agreementCount} strategies agree, boosting confidence by ${(boost * 100).toFixed(1)}%`);
                    }
                }

                // Only include if above threshold
                if (best.confidence >= this.confidenceThreshold) {
                    merged[fieldName] = best;
                }
            }
        }

        return merged;
    }

    /**
     * Check if two values are similar (for agreement detection)
     */
    areValuesSimilar(value1, value2) {
        if (!value1 || !value2) return false;

        const v1 = String(value1).toLowerCase().trim();
        const v2 = String(value2).toLowerCase().trim();

        // Exact match
        if (v1 === v2) return true;

        // Fuzzy match (95% similarity)
        const similarity = fuzzball.ratio(v1, v2) / 100;
        return similarity >= 0.95;
    }
}

module.exports = new PatternMatcherService();

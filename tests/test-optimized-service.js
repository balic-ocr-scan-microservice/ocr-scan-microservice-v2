/**
 * Test Script for Optimized Asset Extraction Service
 * Run this to test the enhanced confidence scoring system
 */

const fs = require('fs');
const path = require('path');
const FormData = require('form-data');
const axios = require('axios');

const API_URL = process.env.API_URL || 'http://localhost:3000';
const TEST_SAMPLES_DIR = path.join(__dirname, '..', 'test-samples');

async function testExtraction() {
    console.log('🚀 Testing Optimized Asset Extraction Service\n');
    console.log('='.repeat(60));

    try {
        // Check if test samples exist
        if (!fs.existsSync(TEST_SAMPLES_DIR)) {
            console.error(`❌ Test samples directory not found: ${TEST_SAMPLES_DIR}`);
            console.log('Please add sample documents to the test-samples directory');
            return;
        }

        const files = fs.readdirSync(TEST_SAMPLES_DIR)
            .filter(f => /\.(pdf|png|jpg|jpeg)$/i.test(f));

        if (files.length === 0) {
            console.error('❌ No test files found in test-samples directory');
            return;
        }

        console.log(`\n📁 Found ${files.length} test file(s):\n`);
        files.forEach((f, i) => console.log(`   ${i + 1}. ${f}`));

        // Test each file
        const results = [];

        for (const file of files) {
            console.log(`\n${'='.repeat(60)}`);
            console.log(`\n📄 Testing: ${file}\n`);

            const filePath = path.join(TEST_SAMPLES_DIR, file);
            const formData = new FormData();
            formData.append('files', fs.createReadStream(filePath));

            try {
                const response = await axios.post(`${API_URL}/api/extract`, formData, {
                    headers: formData.getHeaders(),
                    timeout: 60000
                });

                const result = response.data;

                console.log('✅ Extraction successful!\n');
                console.log('📊 Results Summary:');
                console.log(`   • Fields extracted: ${Object.keys(result.extracted_fields).length}`);
                console.log(`   • Average confidence: ${(result.metadata.avg_confidence * 100).toFixed(2)}%`);
                console.log(`   • Processing time: ${result.metadata.processing_time_ms}ms`);
                console.log(`   • OCR quality (avg): ${result.metadata.ocr_quality.avg.toFixed(2)}%`);
                console.log(`   • Multi-pass OCR: ${result.metadata.multi_pass_ocr_enabled ? 'Enabled' : 'Disabled'}`);

                if (result.metadata.validation_summary) {
                    console.log(`\n📋 Validation Summary:`);
                    console.log(`   • Fields validated: ${result.metadata.validation_summary.total_validated}`);
                    console.log(`   • Valid fields: ${result.metadata.validation_summary.valid_fields}`);
                    console.log(`   • Validation rate: ${result.metadata.validation_summary.validation_rate}`);
                }

                // Show high-confidence fields
                const highConfidenceFields = Object.entries(result.confidence_scores)
                    .filter(([_, score]) => score >= 0.95)
                    .sort((a, b) => b[1] - a[1]);

                if (highConfidenceFields.length > 0) {
                    console.log(`\n✨ High Confidence Fields (≥95%):`);
                    highConfidenceFields.forEach(([field, score]) => {
                        console.log(`   • ${field}: ${(score * 100).toFixed(2)}% - "${result.extracted_fields[field]}"`);
                    });
                }

                // Show low-confidence fields
                const lowConfidenceFields = Object.entries(result.confidence_scores)
                    .filter(([_, score]) => score < 0.80)
                    .sort((a, b) => a[1] - b[1]);

                if (lowConfidenceFields.length > 0) {
                    console.log(`\n⚠️  Low Confidence Fields (<80%):`);
                    lowConfidenceFields.forEach(([field, score]) => {
                        console.log(`   • ${field}: ${(score * 100).toFixed(2)}%`);
                    });
                }

                // Show warnings
                if (result.warnings && result.warnings.length > 0) {
                    console.log(`\n⚠️  Warnings (${result.warnings.length}):`);
                    result.warnings.forEach(w => console.log(`   • ${w}`));
                }

                results.push({
                    file,
                    success: true,
                    avgConfidence: result.metadata.avg_confidence,
                    fieldsExtracted: Object.keys(result.extracted_fields).length,
                    processingTime: result.metadata.processing_time_ms,
                    ocrQuality: result.metadata.ocr_quality.avg
                });

            } catch (error) {
                console.error(`❌ Extraction failed: ${error.message}`);
                results.push({
                    file,
                    success: false,
                    error: error.message
                });
            }
        }

        // Overall summary
        console.log(`\n${'='.repeat(60)}`);
        console.log('\n📈 Overall Test Summary:\n');

        const successful = results.filter(r => r.success);
        const failed = results.filter(r => !r.success);

        console.log(`   • Total files tested: ${results.length}`);
        console.log(`   • Successful: ${successful.length}`);
        console.log(`   • Failed: ${failed.length}`);

        if (successful.length > 0) {
            const avgConfidence = successful.reduce((sum, r) => sum + r.avgConfidence, 0) / successful.length;
            const avgOCRQuality = successful.reduce((sum, r) => sum + r.ocrQuality, 0) / successful.length;
            const avgFields = successful.reduce((sum, r) => sum + r.fieldsExtracted, 0) / successful.length;
            const avgTime = successful.reduce((sum, r) => sum + r.processingTime, 0) / successful.length;

            console.log(`\n   Average Metrics:`);
            console.log(`   • Confidence: ${(avgConfidence * 100).toFixed(2)}%`);
            console.log(`   • OCR Quality: ${avgOCRQuality.toFixed(2)}%`);
            console.log(`   • Fields Extracted: ${avgFields.toFixed(1)}`);
            console.log(`   • Processing Time: ${avgTime.toFixed(0)}ms`);

            // Check if we achieved 95%+ confidence
            if (avgConfidence >= 0.95) {
                console.log(`\n   🎉 SUCCESS! Average confidence ≥95% achieved!`);
            } else {
                console.log(`\n   📊 Current average: ${(avgConfidence * 100).toFixed(2)}%`);
                console.log(`   🎯 Target: 95%+`);
                console.log(`   📈 Gap: ${((0.95 - avgConfidence) * 100).toFixed(2)}%`);
            }
        }

        console.log(`\n${'='.repeat(60)}\n`);

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        process.exit(1);
    }
}

// Run the test
if (require.main === module) {
    testExtraction().catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });
}

module.exports = { testExtraction };

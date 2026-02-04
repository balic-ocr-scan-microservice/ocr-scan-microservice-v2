// API Configuration
const API_BASE_URL = 'http://localhost:3000';

// DOM Elements
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('fileInput');
const selectedFilesDiv = document.getElementById('selectedFiles');
const extractBtn = document.getElementById('extractBtn');
const resultsSection = document.getElementById('resultsSection');
const loadingOverlay = document.getElementById('loadingOverlay');
const errorMessage = document.getElementById('errorMessage');
const errorText = document.getElementById('errorText');
const closeError = document.getElementById('closeError');
const copyBtn = document.getElementById('copyBtn');

// State
let selectedFiles = [];
let extractionResults = null;

// Sample document buttons
document.querySelectorAll('.sample-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const sample = btn.dataset.sample;
        loadSampleDocuments(sample);
    });
});

// Dropzone events
dropzone.addEventListener('click', () => fileInput.click());

dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
});

dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
});

dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    handleFiles(e.dataTransfer.files);
});

fileInput.addEventListener('change', (e) => {
    handleFiles(e.target.files);
});

// Extract button
extractBtn.addEventListener('click', extractAssetData);

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
        const tabName = tab.dataset.tab;
        switchTab(tabName);
    });
});

// Copy button
copyBtn.addEventListener('click', () => {
    if (extractionResults) {
        navigator.clipboard.writeText(JSON.stringify(extractionResults, null, 2));
        showNotification('JSON copied to clipboard!');
    }
});

// Close error
closeError.addEventListener('click', () => {
    errorMessage.style.display = 'none';
});

// Functions
async function loadSampleDocuments(sample) {
    const sampleFiles = {
        nameplate: ['sample-ac-nameplate.png'],
        warranty: ['sample-warranty-card.png'],
        invoice: ['sample-invoice.png'],
        all: ['sample-ac-nameplate.png', 'sample-warranty-card.png', 'sample-invoice.png']
    };

    const files = sampleFiles[sample];
    if (!files) return;

    try {
        showLoading();
        const fileObjects = [];

        for (const filename of files) {
            const response = await fetch(`/test-samples/${filename}`);
            const blob = await response.blob();
            const file = new File([blob], filename, { type: blob.type });
            fileObjects.push(file);
        }

        selectedFiles = fileObjects;
        displaySelectedFiles();
        extractBtn.disabled = false;
        hideLoading();

        // Auto-extract for samples
        setTimeout(() => extractAssetData(), 500);
    } catch (error) {
        hideLoading();
        showError('Failed to load sample documents: ' + error.message);
    }
}

function handleFiles(files) {
    const fileArray = Array.from(files);
    const validExtensions = ['pdf', 'png', 'jpg', 'jpeg', 'zip'];

    const validFiles = fileArray.filter(file => {
        const ext = file.name.split('.').pop().toLowerCase();
        return validExtensions.includes(ext);
    });

    if (validFiles.length === 0) {
        showError('Please select valid files (PDF, PNG, JPG, JPEG, ZIP)');
        return;
    }

    selectedFiles = validFiles;
    displaySelectedFiles();
    extractBtn.disabled = false;
}

function displaySelectedFiles() {
    selectedFilesDiv.innerHTML = '';

    selectedFiles.forEach((file, index) => {
        const fileItem = document.createElement('div');
        fileItem.className = 'file-item';
        fileItem.innerHTML = `
            <div class="file-info">
                <span class="file-icon">📄</span>
                <div class="file-details">
                    <div class="file-name">${file.name}</div>
                    <div class="file-size">${formatFileSize(file.size)}</div>
                </div>
            </div>
            <button class="remove-file" data-index="${index}">×</button>
        `;
        selectedFilesDiv.appendChild(fileItem);
    });

    // Add remove file listeners
    document.querySelectorAll('.remove-file').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const index = parseInt(e.target.dataset.index);
            selectedFiles.splice(index, 1);
            displaySelectedFiles();
            extractBtn.disabled = selectedFiles.length === 0;
        });
    });
}

async function extractAssetData() {
    if (selectedFiles.length === 0) return;

    showLoading();
    hideError();

    const formData = new FormData();
    selectedFiles.forEach(file => {
        formData.append('files', file);
    });

    try {
        const response = await fetch(`${API_BASE_URL}/extract`, {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error?.message || 'Extraction failed');
        }

        extractionResults = data;
        displayResults(data);
        hideLoading();

        // Scroll to results
        resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (error) {
        hideLoading();
        showError('Extraction failed: ' + error.message);
    }
}

function displayResults(data) {
    resultsSection.style.display = 'block';

    // Display extracted fields
    displayFields(data.extracted_fields);

    // Display confidence scores
    displayConfidence(data.confidence_scores);

    // Display metadata
    displayMetadata(data.metadata);

    // Display raw JSON
    displayRawJSON(data);

    // Display warnings
    if (data.warnings && data.warnings.length > 0) {
        displayWarnings(data.warnings);
    } else {
        document.getElementById('warningsSection').style.display = 'none';
    }
}

function displayFields(fields) {
    const fieldsContent = document.getElementById('fieldsContent');
    fieldsContent.innerHTML = '';

    if (!fields || Object.keys(fields).length === 0) {
        fieldsContent.innerHTML = '<p style="color: var(--text-muted);">No fields extracted</p>';
        return;
    }

    Object.entries(fields).forEach(([key, value]) => {
        const fieldItem = document.createElement('div');
        fieldItem.className = 'field-item';
        fieldItem.innerHTML = `
            <div class="field-label">${formatFieldName(key)}</div>
            <div class="field-value">${formatFieldValue(value)}</div>
        `;
        fieldsContent.appendChild(fieldItem);
    });
}

function displayConfidence(scores) {
    const confidenceContent = document.getElementById('confidenceContent');
    confidenceContent.innerHTML = '';

    if (!scores || Object.keys(scores).length === 0) {
        confidenceContent.innerHTML = '<p style="color: var(--text-muted);">No confidence scores available</p>';
        return;
    }

    // Sort by confidence (highest first)
    const sortedScores = Object.entries(scores).sort((a, b) => b[1] - a[1]);

    sortedScores.forEach(([key, value]) => {
        const percentage = Math.round(value * 100);
        // Updated thresholds: 95%+ is excellent (green), 80-94% is good (blue), 60-79% is medium (orange), <60% is low (red)
        const level = percentage >= 95 ? 'excellent' : percentage >= 80 ? 'high' : percentage >= 60 ? 'medium' : 'low';
        const emoji = percentage >= 95 ? '🎉' : percentage >= 80 ? '✅' : percentage >= 60 ? '⚠️' : '❌';

        const confidenceItem = document.createElement('div');
        confidenceItem.className = 'confidence-item';
        confidenceItem.innerHTML = `
            <div class="confidence-header">
                <span class="confidence-label">${formatFieldName(key)}</span>
                <span class="confidence-score ${level}">${emoji} ${percentage}%</span>
            </div>
            <div class="confidence-bar">
                <div class="confidence-fill ${level}" style="width: ${percentage}%"></div>
            </div>
        `;
        confidenceContent.appendChild(confidenceItem);
    });

    // Add summary at the top
    const avgConfidence = Object.values(scores).reduce((sum, val) => sum + val, 0) / Object.values(scores).length;
    const avgPercentage = Math.round(avgConfidence * 100);
    const excellentCount = sortedScores.filter(([_, v]) => v >= 0.95).length;

    const summaryDiv = document.createElement('div');
    summaryDiv.className = 'confidence-summary';
    summaryDiv.style.cssText = `
        background: linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%);
        border: 2px solid #3b82f6;
        border-radius: 0.75rem;
        padding: 1rem;
        margin-bottom: 1.5rem;
    `;
    summaryDiv.innerHTML = `
        <div style="font-size: 1.1em; font-weight: 600; margin-bottom: 0.5rem;">
            📊 Confidence Summary
        </div>
        <div style="font-size: 0.95em; color: #1e40af;">
            <div>Average Confidence: <strong style="color: ${avgPercentage >= 95 ? '#10b981' : '#3b82f6'};">${avgPercentage}%</strong></div>
            <div>Fields ≥95%: <strong style="color: #10b981;">${excellentCount}</strong> / ${sortedScores.length}</div>
            <div style="margin-top: 0.5rem; font-size: 0.9em;">
                ${avgPercentage >= 95 ? '🎉 <strong>Target Achieved!</strong> Average confidence ≥95%' :
            `🎯 Target: 95% | Current: ${avgPercentage}% | Gap: ${95 - avgPercentage}%`}
            </div>
        </div>
    `;
    confidenceContent.insertBefore(summaryDiv, confidenceContent.firstChild);
}

function displayMetadata(metadata) {
    const metadataContent = document.getElementById('metadataContent');
    metadataContent.innerHTML = '';

    if (!metadata) {
        metadataContent.innerHTML = '<p style="color: var(--text-muted);">No metadata available</p>';
        return;
    }

    // Create sections for better organization
    const sections = {
        'Performance': ['processing_time_ms', 'files_processed', 'total_pages'],
        'OCR Quality': ['avg_confidence', 'ocr_quality', 'multi_pass_ocr_enabled'],
        'Validation': ['validation_summary'],
        'Configuration': ['ocr_language', 'extraction_strategies_used']
    };

    Object.entries(sections).forEach(([sectionName, keys]) => {
        const sectionDiv = document.createElement('div');
        sectionDiv.className = 'metadata-section';

        const sectionTitle = document.createElement('h4');
        sectionTitle.className = 'metadata-section-title';
        sectionTitle.textContent = sectionName;
        sectionDiv.appendChild(sectionTitle);

        keys.forEach(key => {
            if (metadata[key] !== undefined) {
                const value = metadata[key];
                const metadataItem = document.createElement('div');
                metadataItem.className = 'metadata-item';

                // Special formatting for specific fields
                let displayValue = formatMetadataValue(key, value);

                metadataItem.innerHTML = `
                    <div class="metadata-label">${formatFieldName(key)}</div>
                    <div class="metadata-value">${displayValue}</div>
                `;
                sectionDiv.appendChild(metadataItem);
            }
        });

        if (sectionDiv.children.length > 1) { // Only add if has items beyond title
            metadataContent.appendChild(sectionDiv);
        }
    });
}

function formatMetadataValue(key, value) {
    // Special formatting for specific metadata fields
    if (key === 'avg_confidence') {
        const percentage = Math.round(value * 100);
        const emoji = percentage >= 95 ? '🎉' : percentage >= 80 ? '✅' : '⚠️';
        const color = percentage >= 95 ? '#10b981' : percentage >= 80 ? '#3b82f6' : '#f59e0b';
        return `<span style="color: ${color}; font-weight: 600;">${emoji} ${percentage}%</span>`;
    }

    if (key === 'ocr_quality' && typeof value === 'object') {
        return `
            <div style="font-size: 0.9em;">
                <div>Average: <strong>${value.avg?.toFixed(2) || 'N/A'}%</strong></div>
                <div>Min: ${value.min?.toFixed(2) || 'N/A'}% | Max: ${value.max?.toFixed(2) || 'N/A'}%</div>
                <div>Std Dev: ${value.std?.toFixed(2) || 'N/A'}%</div>
            </div>
        `;
    }

    if (key === 'validation_summary' && typeof value === 'object') {
        return `
            <div style="font-size: 0.9em;">
                <div>Fields Validated: <strong>${value.total_validated || 0}</strong></div>
                <div>Valid: <span style="color: #10b981;">${value.valid_fields || 0}</span> | Invalid: <span style="color: #ef4444;">${value.invalid_fields || 0}</span></div>
                <div>Validation Rate: <strong>${value.validation_rate || '0%'}</strong></div>
                <div>Warnings: ${value.warnings_count || 0}</div>
            </div>
        `;
    }

    if (key === 'multi_pass_ocr_enabled') {
        const enabled = value === true || value === 'true';
        const emoji = enabled ? '✅' : '❌';
        const text = enabled ? 'Enabled' : 'Disabled';
        const color = enabled ? '#10b981' : '#6b7280';
        return `<span style="color: ${color};">${emoji} ${text}</span>`;
    }

    if (key === 'processing_time_ms') {
        return `<strong>${value}ms</strong> (${(value / 1000).toFixed(2)}s)`;
    }

    return formatFieldValue(value);
}

function displayRawJSON(data) {
    const rawContent = document.getElementById('rawContent');
    rawContent.textContent = JSON.stringify(data, null, 2);
}

function displayWarnings(warnings) {
    const warningsSection = document.getElementById('warningsSection');
    const warningsList = document.getElementById('warningsList');

    warningsSection.style.display = 'block';
    warningsList.innerHTML = '';

    warnings.forEach(warning => {
        const li = document.createElement('li');
        li.textContent = warning;
        warningsList.appendChild(li);
    });
}

function switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.tab === tabName);
    });

    // Update tab panes
    document.querySelectorAll('.tab-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === `${tabName}-pane`);
    });
}

function formatFieldName(name) {
    return name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
}

function formatFieldValue(value) {
    if (value === null || value === undefined) return 'N/A';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'object') return JSON.stringify(value);
    return String(value);
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

function showLoading() {
    loadingOverlay.style.display = 'flex';
}

function hideLoading() {
    loadingOverlay.style.display = 'none';
}

function showError(message) {
    errorText.textContent = message;
    errorMessage.style.display = 'block';

    // Auto-hide after 5 seconds
    setTimeout(() => {
        errorMessage.style.display = 'none';
    }, 5000);
}

function hideError() {
    errorMessage.style.display = 'none';
}

function showNotification(message) {
    // Create temporary notification
    const notification = document.createElement('div');
    notification.style.cssText = `
        position: fixed;
        top: 2rem;
        left: 50%;
        transform: translateX(-50%);
        background: linear-gradient(135deg, #6366f1, #8b5cf6);
        color: white;
        padding: 1rem 2rem;
        border-radius: 0.75rem;
        box-shadow: 0 10px 30px rgba(99, 102, 241, 0.4);
        z-index: 1002;
        animation: slideInDown 0.3s ease-out;
    `;
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'fadeOut 0.3s ease-out';
        setTimeout(() => notification.remove(), 300);
    }, 2000);
}

// Add slideInDown animation
const style = document.createElement('style');
style.textContent = `
    @keyframes slideInDown {
        from {
            transform: translate(-50%, -100%);
            opacity: 0;
        }
        to {
            transform: translate(-50%, 0);
            opacity: 1;
        }
    }
    @keyframes fadeOut {
        to {
            opacity: 0;
        }
    }
`;
document.head.appendChild(style);

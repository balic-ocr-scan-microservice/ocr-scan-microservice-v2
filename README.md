# Asset Extraction Service

> **Production-ready OCR-based microservice for extracting structured asset metadata from documents**

A stateless Node.js microservice that extracts 54+ structured asset fields from uploaded documents (PDF, images, ZIP) using OCR and intelligent pattern matching. No LLM dependency - fully deterministic, fast, and cost-effective.

---

## 🚀 Features

- **OCR-Based Extraction**: Uses Tesseract.js for text extraction
- **Multi-Format Support**: PDF, PNG, JPG, JPEG, ZIP archives
- **Intelligent Pattern Matching**: 
  - Fuzzy field name matching
  - Key-value pair extraction
  - Table structure detection
  - Proximity-based extraction
- **54 Structured Fields**: Complete asset metadata schema
- **Derived Field Calculation**: Auto-calculates aging, warranty status, AMC status
- **Confidence Scoring**: Per-field confidence scores
- **Production-Ready**: Logging, error handling, rate limiting, health checks
- **Stateless**: No database required
- **Containerized**: Docker and Kubernetes ready
- **Deployment Flexible**: On-prem, cloud, or Kubernetes

---

## 📋 Table of Contents

- [Quick Start](#quick-start)
- [Installation](#installation)
- [Configuration](#configuration)
- [API Documentation](#api-documentation)
- [Deployment](#deployment)
- [Architecture](#architecture)
- [Field Schema](#field-schema)
- [Examples](#examples)
- [Troubleshooting](#troubleshooting)

---

## ⚡ Quick Start

### Using Docker Compose (Recommended)

```bash
# Clone or download the service
cd asset-extraction-service

# Start the service
docker-compose up -d

# Test the service
curl http://localhost:3000/health

# Extract from a document
curl -X POST http://localhost:3000/extract \
  -F "files=@your-document.pdf" | jq '.'
```

### Using Node.js Directly

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Start the service
npm start

# For development with auto-reload
npm run dev
```

---

## 📦 Installation

### Prerequisites

- **Node.js**: 18.x or higher
- **npm**: 9.x or higher
- **Docker** (optional, for containerized deployment)

### Local Installation

```bash
# Install dependencies
npm install

# Create required directories
mkdir -p uploads logs

# Configure environment
cp .env.example .env
# Edit .env with your configuration

# Start the service
npm start
```

### Docker Installation

```bash
# Build Docker image
docker build -t asset-extraction-service .

# Run container
docker run -p 3000:3000 \
  -e OCR_LANGUAGE=eng \
  -e CONFIDENCE_THRESHOLD=0.5 \
  asset-extraction-service
```

---

## ⚙️ Configuration

### Environment Variables

Create a `.env` file in the root directory:

```bash
# Server Configuration
PORT=3000
NODE_ENV=production

# OCR Configuration
OCR_ENGINE=tesseract
OCR_LANGUAGE=eng              # Language code (eng, hin, etc.)
OCR_WORKERS=4                 # Parallel OCR workers
OCR_TIMEOUT=300000            # 5 minutes

# Pattern Matching Configuration
FUZZY_MATCH_THRESHOLD=0.8     # 0.0 - 1.0 (higher = stricter)
CONFIDENCE_THRESHOLD=0.5      # Minimum confidence to include field
EXTRACTION_TIMEOUT=300000     # 5 minutes per file

# File Processing Configuration
MAX_FILE_SIZE=52428800        # 50MB per file
MAX_TOTAL_SIZE=209715200      # 200MB total
ALLOWED_EXTENSIONS=pdf,png,jpg,jpeg,zip
UPLOAD_DIR=./uploads

# Logging Configuration
LOG_LEVEL=info                # error, warn, info, debug
LOG_FORMAT=json               # json or text

# Security Configuration
RATE_LIMIT_WINDOW_MS=900000   # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100   # Max requests per window
```

### OCR Language Support

To add support for additional languages:

```bash
# For Docker, add to Dockerfile:
RUN apk add --no-cache tesseract-ocr-data-hin  # Hindi
RUN apk add --no-cache tesseract-ocr-data-fra  # French

# Then set in .env:
OCR_LANGUAGE=eng+hin  # Multiple languages
```

---

## 📡 API Documentation

### Base URL

```
http://localhost:3000
```

### Endpoints

#### 1. Health Check

```http
GET /health
```

**Response:**

```json
{
  "status": "healthy",
  "uptime": 86400,
  "timestamp": "2024-01-15T10:30:00.000Z",
  "ocr": "ready",
  "pattern_matcher": "ready",
  "environment": "production"
}
```

---

#### 2. Extract Asset Metadata

```http
POST /extract
Content-Type: multipart/form-data
```

**Request:**

```bash
curl -X POST http://localhost:3000/extract \
  -F "files=@document1.pdf" \
  -F "files=@document2.jpg" \
  -F "files=@archive.zip"
```

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| files | File[] | Yes | Array of files (PDF, PNG, JPG, JPEG, ZIP) |

**Success Response (200):**

```json
{
  "success": true,
  "extracted_fields": {
    "make": "Daikin",
    "model_No": "FTKF50TV16U",
    "serial_No": "ABC123456",
    "installation_Date": "2022-03-15",
    "under_Warranty": false,
    "warranty_Period": 12,
    "end_Of_Warranty": "2023-03-15",
    "aging": "1 year 10 months",
    "aging_days": 691,
    "purchase_cost": 45000.00,
    "capacity_tonnage_hp": 1.5,
    "energy_rating": "5 Star",
    "power_consumption": 1200,
    "volt": 230,
    "vendor_name": "Cool Air Solutions",
    "PO_Number": "PO-2022-0315",
    ...
  },
  "confidence_scores": {
    "make": 0.95,
    "model_No": 0.92,
    "serial_No": 0.88,
    ...
  },
  "warnings": [
    "warranty_Period not found, calculated from dates",
    "amc_vendor has low confidence (0.65)"
  ],
  "metadata": {
    "files_processed": 2,
    "total_pages": 5,
    "processing_time_ms": 3245,
    "ocr_language": "eng",
    "extraction_strategies_used": ["regex", "key_value", "table", "proximity"],
    "avg_confidence": 0.82
  }
}
```

**Error Response (400/500):**

```json
{
  "success": false,
  "error": {
    "code": "OCR_FAILED",
    "message": "Failed to extract text from page 3",
    "details": "Tesseract error: Invalid image format"
  }
}
```

**Error Codes:**

| Code | Status | Description |
|------|--------|-------------|
| NO_FILES | 400 | No files uploaded |
| FILE_TOO_LARGE | 400 | File exceeds size limit |
| TOO_MANY_FILES | 400 | Too many files in request |
| VALIDATION_ERROR | 400 | Invalid request data |
| OCR_FAILED | 500 | OCR processing failed |
| EXTRACTION_FAILED | 500 | Field extraction failed |
| INTERNAL_ERROR | 500 | Unexpected server error |
| RATE_LIMIT_EXCEEDED | 429 | Too many requests |

---

## 🚢 Deployment

### Docker Deployment

```bash
# Build image
docker build -t asset-extraction-service:1.0.0 .

# Run container
docker run -d \
  --name asset-extraction \
  -p 3000:3000 \
  -v $(pwd)/uploads:/app/uploads \
  -v $(pwd)/logs:/app/logs \
  -e OCR_LANGUAGE=eng \
  -e CONFIDENCE_THRESHOLD=0.5 \
  --restart unless-stopped \
  asset-extraction-service:1.0.0
```

### Docker Compose Deployment

```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

### Kubernetes Deployment

Create `k8s-deployment.yaml`:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: asset-extraction-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: asset-extraction
  template:
    metadata:
      labels:
        app: asset-extraction
    spec:
      containers:
      - name: asset-extraction
        image: asset-extraction-service:1.0.0
        ports:
        - containerPort: 3000
        env:
        - name: NODE_ENV
          value: "production"
        - name: OCR_LANGUAGE
          value: "eng"
        - name: CONFIDENCE_THRESHOLD
          value: "0.5"
        resources:
          requests:
            memory: "2Gi"
            cpu: "1000m"
          limits:
            memory: "4Gi"
            cpu: "2000m"
        livenessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 30
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: /health
            port: 3000
          initialDelaySeconds: 10
          periodSeconds: 5
---
apiVersion: v1
kind: Service
metadata:
  name: asset-extraction-service
spec:
  selector:
    app: asset-extraction
  ports:
  - port: 80
    targetPort: 3000
  type: LoadBalancer
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: asset-extraction-hpa
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: asset-extraction-service
  minReplicas: 2
  maxReplicas: 10
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: 70
  - type: Resource
    resource:
      name: memory
      target:
        type: Utilization
        averageUtilization: 80
```

Deploy:

```bash
kubectl apply -f k8s-deployment.yaml
kubectl get pods
kubectl get svc
```

### On-Premise VM Deployment

```bash
# Install Node.js 18+
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Clone service
git clone <repository-url>
cd asset-extraction-service

# Install dependencies
npm install --production

# Install PM2 for process management
sudo npm install -g pm2

# Start service with PM2
pm2 start src/app.js --name asset-extraction

# Save PM2 configuration
pm2 save
pm2 startup

# Configure Nginx reverse proxy
sudo nano /etc/nginx/sites-available/asset-extraction

# Add:
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}

# Enable site
sudo ln -s /etc/nginx/sites-available/asset-extraction /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

## 🏗️ Architecture

### Service Layers

```
┌─────────────────────────────────────────────────────────┐
│                     Client Application                   │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│                  Express API Layer                       │
│  - Rate Limiting  - CORS  - Helmet  - Logging           │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│                  File Processor Service                  │
│  - PDF Processing  - Image Optimization  - ZIP Extract  │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│                     OCR Service                          │
│  - Tesseract.js  - Parallel Processing  - Confidence    │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│              Pattern Matching Service                    │
│  - Fuzzy Matching  - Regex  - Tables  - Proximity       │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│              Normalizer & Validator                      │
│  - Date Normalization  - Type Conversion                │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│              Field Calculator Service                    │
│  - Aging  - Warranty Status  - AMC Status               │
└─────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────┐
│                  Response Builder                        │
└─────────────────────────────────────────────────────────┘
```

### Project Structure

```
asset-extraction-service/
├── src/
│   ├── routes/
│   │   └── extract.route.js          # API endpoint
│   ├── services/
│   │   ├── ocr.service.js            # Tesseract OCR
│   │   ├── pattern-matcher.service.js # Pattern matching
│   │   ├── extractor.service.js      # Main orchestrator
│   │   ├── file-processor.service.js # File handling
│   │   └── field-calculator.service.js # Derived fields
│   ├── utils/
│   │   ├── normalizers.js            # Type normalization
│   │   ├── logger.js                 # Winston logger
│   │   └── cleanup.js                # File cleanup
│   ├── config/
│   │   └── schema.js                 # Field definitions
│   ├── middleware/
│   │   ├── upload.middleware.js      # Multer config
│   │   ├── error.middleware.js       # Error handler
│   │   └── validation.middleware.js  # Request validation
│   └── app.js                        # Express app
├── examples/
│   ├── sample-request.sh             # Example requests
│   └── sample-response.json          # Example response
├── uploads/                          # Temporary uploads
├── logs/                             # Application logs
├── .env.example                      # Environment template
├── .gitignore
├── .dockerignore
├── Dockerfile
├── docker-compose.yml
├── package.json
└── README.md
```

---

## 📊 Field Schema

The service extracts **54 structured fields**:

### Asset Identification
- `make` - Manufacturer name
- `model_No` - Model number
- `serial_No` - Serial number
- `asset_Manufactures_Serial_No` - Manufacturer's serial
- `asset_tag_no` - Internal asset tag

### Status & Dates
- `current_Status` - Current operational status
- `installation_Date` - Installation date (ISO format)
- `commission_date` - Commissioning date

### Warranty Information
- `under_Warranty` - Boolean (derived)
- `warranty_Period` - Period in months
- `end_Of_Warranty` - End date (derived)

### AMC Information
- `covered_Under_AMC_Contract` - Boolean
- `end_Of_AMC_Contract` - AMC end date
- `under_amc` - Boolean (derived)
- `amc_vendor` - AMC service provider
- `amc_start_date` - AMC start date
- `amc_rate_per_ton` - AMC cost per ton

### Technical Specifications
- `specification1`, `specification2`, `specification3`
- `ac_type` - Air conditioner type
- `energy_rating` - Energy efficiency rating
- `power_consumption` - Power in watts
- `voltage_phase` - Voltage and phase
- `capacity_tonnage_hp` - Capacity in tons/HP
- `volt` - Voltage

### Location & Area
- `zone` - Zone/area
- `specified_area_in_branch_sqft` - Area in sqft
- `installed_location_at_branch` - Specific location

### Financial
- `purchase_cost` - Purchase price
- `PO_Number` - Purchase order number
- `vendor_name` - Vendor/supplier name
- `vendor_base_locations` - Vendor locations

### Aging (Derived)
- `aging` - Human-readable age (e.g., "2 years 3 months")
- `aging_days` - Age in days

### Administrative
- `custodian` - Responsible person
- `narration` - Description/notes
- `branch_remarks` - Branch-level comments
- `central_admin_remarks` - Central admin comments
- `far_no` - FAR number
- `ac_status` - AC operational status

---

## 📝 Examples

See `examples/` directory for complete examples.

### Example 1: Single PDF

```bash
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-document.pdf" \
  | jq '.extracted_fields'
```

### Example 2: Multiple Images

```bash
curl -X POST http://localhost:3000/extract \
  -F "files=@nameplate.jpg" \
  -F "files=@warranty-card.jpg" \
  | jq '.confidence_scores'
```

### Example 3: ZIP Archive

```bash
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-docs.zip" \
  | jq '.metadata'
```

### Example 4: Using JavaScript

```javascript
const FormData = require('form-data');
const fs = require('fs');
const axios = require('axios');

const form = new FormData();
form.append('files', fs.createReadStream('asset.pdf'));

axios.post('http://localhost:3000/extract', form, {
  headers: form.getHeaders()
})
.then(response => {
  console.log('Extracted Fields:', response.data.extracted_fields);
  console.log('Confidence:', response.data.metadata.avg_confidence);
})
.catch(error => {
  console.error('Error:', error.response.data);
});
```

### Example 5: Using Python

```python
import requests

url = 'http://localhost:3000/extract'
files = {
    'files': ('asset.pdf', open('asset.pdf', 'rb'), 'application/pdf')
}

response = requests.post(url, files=files)
data = response.json()

if data['success']:
    print(f"Make: {data['extracted_fields'].get('make')}")
    print(f"Model: {data['extracted_fields'].get('model_No')}")
    print(f"Confidence: {data['metadata']['avg_confidence']}")
else:
    print(f"Error: {data['error']['message']}")
```

---

## 🔧 Troubleshooting

### OCR Not Working

**Issue**: OCR fails or returns empty text

**Solutions**:
1. Check image quality (min 300 DPI recommended)
2. Ensure image is not rotated
3. Try different OCR language: `OCR_LANGUAGE=eng+hin`
4. Check logs: `docker-compose logs -f`

### Low Confidence Scores

**Issue**: Extracted fields have low confidence

**Solutions**:
1. Improve document quality
2. Lower threshold: `CONFIDENCE_THRESHOLD=0.3`
3. Adjust fuzzy matching: `FUZZY_MATCH_THRESHOLD=0.7`
4. Check field aliases in `src/config/schema.js`

### File Upload Fails

**Issue**: File upload rejected

**Solutions**:
1. Check file size: `MAX_FILE_SIZE=104857600` (100MB)
2. Check file type: `ALLOWED_EXTENSIONS=pdf,png,jpg,jpeg,zip`
3. Verify file is not corrupted

### Memory Issues

**Issue**: Service crashes with large files

**Solutions**:
1. Increase Node.js memory: `NODE_OPTIONS=--max-old-space-size=4096`
2. Reduce parallel workers: `OCR_WORKERS=2`
3. Process files sequentially instead of parallel

### Rate Limiting

**Issue**: Getting 429 errors

**Solutions**:
1. Increase rate limit: `RATE_LIMIT_MAX_REQUESTS=200`
2. Increase window: `RATE_LIMIT_WINDOW_MS=1800000` (30 min)
3. Implement request queuing on client side

---

## 📈 Performance

### Benchmarks

| File Type | Pages/Images | Processing Time | Memory Usage |
|-----------|--------------|-----------------|--------------|
| Single PDF (10 pages) | 10 | ~25s | ~350MB |
| Single Image | 1 | ~8s | ~150MB |
| ZIP (5 PDFs) | 50 | ~2min | ~800MB |
| Mixed (3 files) | 15 | ~40s | ~400MB |

### Optimization Tips

1. **Use grayscale images** for faster OCR
2. **Compress PDFs** before upload
3. **Batch similar documents** together
4. **Increase OCR_WORKERS** for multi-core systems
5. **Use SSD storage** for uploads directory

---

## 🔒 Security

- **Rate Limiting**: Prevents abuse
- **File Type Validation**: Whitelist only
- **Size Limits**: Prevents DoS
- **Helmet.js**: Security headers
- **CORS**: Configurable origins
- **No Data Persistence**: Files auto-deleted
- **Input Sanitization**: All inputs validated

---

## 📄 License

MIT License - See LICENSE file for details

---

## 🤝 Support

For issues, questions, or contributions:

1. Check [Troubleshooting](#troubleshooting) section
2. Review logs: `docker-compose logs -f`
3. Open an issue with:
   - Service version
   - Environment details
   - Error logs
   - Sample document (if possible)

---

## 🎯 Roadmap

- [ ] Multi-language OCR support
- [ ] Custom field schema configuration
- [ ] Batch processing API
- [ ] Webhook callbacks
- [ ] Result caching with Redis
- [ ] Admin dashboard
- [ ] Prometheus metrics
- [ ] PDF page rendering for better OCR

---

**Built with ❤️ for Enterprise Asset Management**

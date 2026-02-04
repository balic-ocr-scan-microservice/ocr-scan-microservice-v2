#!/bin/bash

# Example curl request to extract asset metadata from documents

# Single PDF file
curl -X POST http://localhost:3000/extract \
  -F "files=@sample-asset-document.pdf" \
  -H "Accept: application/json"

# Multiple images
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-photo-1.jpg" \
  -F "files=@asset-photo-2.jpg" \
  -H "Accept: application/json"

# ZIP file containing multiple documents
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-documents.zip" \
  -H "Accept: application/json"

# Mixed file types
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-spec.pdf" \
  -F "files=@asset-nameplate.jpg" \
  -F "files=@warranty-card.png" \
  -H "Accept: application/json"

# Save response to file
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-document.pdf" \
  -H "Accept: application/json" \
  -o response.json

# Pretty print response
curl -X POST http://localhost:3000/extract \
  -F "files=@asset-document.pdf" \
  -H "Accept: application/json" | jq '.'

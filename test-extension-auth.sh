#!/bin/bash

# Extension Authentication Test Script
# Run this to verify your extension auth flow is working

echo "============================================"
echo "Extension Authentication Test"
echo "============================================"
echo ""

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if backend is running
echo "1. Checking if Flask backend is running..."
if curl -s http://localhost:5000/api/responses > /dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Backend is running at http://localhost:5000"
else
    echo -e "${RED}✗${NC} Backend is NOT running!"
    echo -e "${YELLOW}Start it with:${NC} cd backend && python app.py"
    exit 1
fi

echo ""
echo "2. Checking if webapp is accessible..."
if curl -s http://localhost:3000 > /dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Webapp is accessible at http://localhost:3000"
else
    echo -e "${RED}✗${NC} Webapp is NOT accessible!"
    echo -e "${YELLOW}Make sure your Next.js app is running at port 3000${NC}"
fi

echo ""
echo "3. Building extension..."
cd browser-extension
if npm run build > /dev/null 2>&1; then
    echo -e "${GREEN}✓${NC} Extension built successfully"
else
    echo -e "${RED}✗${NC} Extension build failed!"
    echo -e "${YELLOW}Run:${NC} cd browser-extension && npm install && npm run build"
    exit 1
fi

echo ""
echo "4. Checking extension files..."
if [ -f "dist/manifest.json" ]; then
    echo -e "${GREEN}✓${NC} manifest.json exists"
else
    echo -e "${RED}✗${NC} manifest.json missing!"
fi

if [ -f "dist/background.js" ]; then
    echo -e "${GREEN}✓${NC} background.js exists"
else
    echo -e "${RED}✗${NC} background.js missing!"
fi

if [ -f "dist/auth-callback.html" ]; then
    echo -e "${GREEN}✓${NC} auth-callback.html exists"
else
    echo -e "${RED}✗${NC} auth-callback.html missing!"
fi

if [ -f "dist/auth-callback.js" ]; then
    echo -e "${GREEN}✓${NC} auth-callback.js exists"
else
    echo -e "${RED}✗${NC} auth-callback.js missing!"
fi

echo ""
echo "============================================"
echo "✅ Pre-flight checks complete!"
echo "============================================"
echo ""
echo "Next steps:"
echo "1. Open Chrome and go to chrome://extensions"
echo "2. Enable 'Developer mode' (top right)"
echo "3. Click 'Load unpacked'"
echo "4. Select the 'browser-extension/dist' folder"
echo ""
echo "Testing the auth flow:"
echo "1. Open Chrome DevTools console (F12)"
echo "2. Run: chrome.storage.local.clear()"
echo "3. Click the extension icon"
echo "4. You should see the login page open"
echo "5. Complete LinkedIn login"
echo "6. Extension should auto-authenticate"
echo ""
echo "Check background script logs:"
echo "1. Go to chrome://extensions"
echo "2. Find your extension"
echo "3. Click 'Inspect views: service worker'"
echo "4. Look for authentication messages"
echo ""

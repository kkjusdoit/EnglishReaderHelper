#!/bin/bash

# English Reading Helper Setup Script

echo "Setting up English Reading Helper Chrome Extension..."

# Create icons directory
mkdir -p icons

# Generate placeholder icons using ImageMagick (if available)
if command -v convert &> /dev/null; then
    echo "Generating icons..."
    # 16x16
    convert -size 16x16 xc:'#667eea' -fill white -gravity center \
            -pointsize 10 -annotate +0+0 'E' icons/icon-16.png
    
    # 48x48
    convert -size 48x48 xc:'#667eea' -fill white -gravity center \
            -pointsize 24 -annotate +0+0 'E' icons/icon-48.png
    
    # 128x128
    convert -size 128x128 xc:'#667eea' -fill white -gravity center \
            -pointsize 64 -annotate +0+0 'E' icons/icon-128.png
    
    echo "Icons generated successfully!"
else
    echo "ImageMagick not found. Creating placeholder icons..."
    
    # Create simple placeholder files
    echo "placeholder" > icons/icon-16.png
    echo "placeholder" > icons/icon-48.png
    echo "placeholder" > icons/icon-128.png
    
    echo ""
    echo "⚠️  Placeholder files created. Please:"
    echo "1. Open generate-icons.html in a browser"
    echo "2. Download the generated icons to the icons folder"
    echo ""
fi

echo ""
echo "✅ Setup complete!"
echo ""
echo "To install the extension:"
echo "1. Open Chrome and go to: chrome://extensions/"
echo "2. Enable 'Developer mode' (top right)"
echo "3. Click 'Load unpacked'"
echo "4. Select this folder: $(pwd)"
echo ""
echo "For icon generation (if needed):"
echo "Open file://$(pwd)/generate-icons.html in Chrome"

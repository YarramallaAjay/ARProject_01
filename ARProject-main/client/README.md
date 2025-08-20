# AR Card Scanner - Real-time Credit Card Detection

A React-based application that provides real-time credit card detection using camera and OCR technology, combined with 3D visualization.

## Features

### 🎯 Real-time Card Scanning
- **Live Camera Detection**: Uses device camera to detect credit cards in real-time
- **OCR Processing**: Advanced text recognition with Tesseract.js
- **Smart Pattern Matching**: Enhanced regex patterns for card numbers, names, and bank information
- **Confidence Scoring**: Real-time confidence assessment of detected data
- **Visual Scanning Guide**: Interactive overlay with scanning frame and status indicators

### 🎨 3D Card Visualization
- **Interactive 3D Card**: Realistic credit card rendered with Three.js
- **Multiple Themes**: 5 different visual themes (Midnight Blue, Sunset Gold, Neon Purple, Minimal White, Carbon Fiber)
- **Real-time Updates**: Card appearance updates as data is detected
- **Card Flip Animation**: Smooth 3D flip animation between front and back
- **Screenshot Capability**: Download the 3D card as an image

### 🔧 Technical Features
- **React + TypeScript**: Modern development stack
- **Three.js + React Three Fiber**: Advanced 3D graphics
- **Zustand**: Lightweight state management
- **Tesseract.js**: OCR for text extraction
- **Real-time Processing**: Continuous frame analysis every 2 seconds

## Getting Started

### Prerequisites
- Node.js (v16 or higher)
- Modern browser with camera support
- HTTPS connection (required for camera access)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd ARProject
   ```

2. **Install dependencies**
   ```bash
   cd client
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Start the backend server** (in a new terminal)
   ```bash
   cd ../server
   npm install
   npm run dev
   ```

## Usage

### Real-time Scanning
1. Click "Start Scanning" in the control panel
2. Allow camera access when prompted
3. Position your credit card within the green scanning frame
4. The system will automatically detect and extract card information
5. Detected data updates the 3D card visualization in real-time

### 3D Card Customization
- **Theme Selection**: Choose from 5 different visual themes
- **Manual Input**: Edit card details manually in the toolbar
- **Card Flip**: Click the "Flip" button to see the back of the card
- **Screenshot**: Download the current 3D card view

### AR Mode
- Switch to AR mode for an augmented reality experience
- View card information overlaid on the camera feed

## Technical Architecture

### Frontend (React + TypeScript)
- **ScanPanel.tsx**: Real-time camera scanning and OCR processing
- **Card3D.tsx**: Complex 3D card geometry and rendering
- **ARScene.tsx**: Augmented reality camera overlay
- **ocr.ts**: Enhanced OCR with pattern matching and validation
- **store.ts**: Centralized state management with Zustand

### Backend (Express.js)
- **Simple API**: REST endpoints for saving/loading card presets
- **CORS Enabled**: Cross-origin requests supported

## Browser Compatibility

- **Chrome**: Full support
- **Firefox**: Full support
- **Safari**: Full support (iOS 13+)
- **Edge**: Full support

## Security Notes

- Camera access requires HTTPS in production
- OCR processing happens client-side
- No card data is stored on servers
- All processing is done locally for privacy

## Development

### Available Scripts
- `npm run dev`: Start development server
- `npm run build`: Build for production
- `npm run preview`: Preview production build
- `npm run lint`: Run ESLint

### Key Technologies
- **React 19**: Latest React with concurrent features
- **Three.js**: 3D graphics and rendering
- **Tesseract.js**: OCR for text recognition
- **Zustand**: State management
- **Vite**: Fast development and build tooling

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

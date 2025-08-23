import { useEffect, useState } from 'react'
import './App.css'
import { useApp } from './store'
import ARScene from './ARScene'

export default function App() {
  const [arMode, setArMode] = useState(false)

  // AR Mode - Full screen experience
  if (arMode) {
    return (
      <div className="ar-mode-container">
        <ARScene onExit={() => setArMode(false)} />
      </div>
    )
  }

  return (
    <div className="app-container">
      <div className="main-content">
        <div className="hero-section">
          <h1>Rupay AR Card Scanner</h1>
          <p>Experience your credit card in augmented reality</p>
          <div className="features">
            <div className="feature">
              <span className="feature-icon">🔍</span>
              <span>Real-time Card Detection</span>
            </div>
            <div className="feature">
              <span className="feature-icon">📱</span>
              <span>Interactive AR Overlays</span>
            </div>
            <div className="feature">
              <span className="feature-icon">💳</span>
              <span>Live Card Information</span>
            </div>
          </div>
        </div>
        
        <div className="ar-launch-section">
          <button 
            onClick={() => setArMode(true)} 
            className="ar-launch-button"
          >
            <span className="ar-icon">🚀</span>
            Launch AR Experience
          </button>
          <p className="ar-instructions">
            Click to activate your camera and start scanning for Rupay credit cards
          </p>
        </div>
      </div>
    </div>
  )
}

import { useState, useRef, useEffect } from 'react'
import { runOCR } from './ocr'
import { useApp } from './store'

export default function ScanPanel() {
  const [isARMode, setIsARMode] = useState(false)
  const [scanResult, setScanResult] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [detectionStatus, setDetectionStatus] = useState<'idle' | 'detecting' | 'detected'>('idle')
  const [cameraStatus, setCameraStatus] = useState<'initializing' | 'ready' | 'error'>('initializing')
  
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const scanningIntervalRef = useRef<number | null>(null)
  
  const setScanned = useApp((s) => s.setScanned)
  const setName = useApp((s) => s.setName)
  const setNumber = useApp((s) => s.setNumber)

  const startARMode = async () => {
    try {
      setError(null)
      setDetectionStatus('idle')
      setCameraStatus('initializing')
      
      // Check if camera is available
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access is not supported in this browser')
      }

      // Try different camera configurations
      const cameraConfigs = [
        // High quality back camera
        {
          video: { 
            width: { ideal: 1920, max: 2560 },
            height: { ideal: 1080, max: 1440 },
            facingMode: 'environment',
            frameRate: { ideal: 30, max: 60 }
          } 
        },
        // Standard quality back camera
        {
          video: { 
            width: { ideal: 1280, max: 1920 },
            height: { ideal: 720, max: 1080 },
            facingMode: 'environment'
          } 
        },
        // Any camera (fallback)
        {
          video: { 
            width: { ideal: 1280 },
            height: { ideal: 720 }
          } 
        }
      ]

      let stream: MediaStream | null = null
      let lastError: Error | null = null

      // Try each camera configuration
      for (const config of cameraConfigs) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(config)
          console.log('Camera initialized with config:', config)
          break
        } catch (err) {
          lastError = err as Error
          console.warn('Camera config failed:', config, err)
          continue
        }
      }

      if (!stream) {
        throw lastError || new Error('Failed to access camera')
      }
      
      if (videoRef.current) {
        // Set video properties
        videoRef.current.srcObject = stream
        videoRef.current.autoplay = true
        videoRef.current.playsInline = true
        videoRef.current.muted = true
        
        // Wait for video to be ready
        await new Promise<void>((resolve, reject) => {
          const video = videoRef.current!
          
          const onLoadedMetadata = () => {
            console.log('Video loaded, dimensions:', video.videoWidth, 'x', video.videoHeight)
            setCameraStatus('ready')
            resolve()
          }
          
          const onError = () => {
            reject(new Error('Video failed to load'))
          }
          
          video.addEventListener('loadedmetadata', onLoadedMetadata, { once: true })
          video.addEventListener('error', onError, { once: true })
          
          // Start playing
          video.play().catch(reject)
        })

        setIsARMode(true)
        
        // Start real-time motion tracking and card detection immediately
        startMotionTracking()
      }
    } catch (err) {
      console.error('Error starting AR mode:', err)
      setCameraStatus('error')
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Camera access denied. Please allow camera permissions and try again.')
        } else if (err.name === 'NotFoundError') {
          setError('No camera found. Please check your device has a camera.')
        } else if (err.name === 'NotSupportedError') {
          setError('Camera not supported in this browser. Please use a modern browser.')
        } else {
          setError(`Camera error: ${err.message}`)
        }
      } else {
        setError('Failed to start camera. Please check camera permissions.')
      }
    }
  }

  const stopARMode = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => {
        track.stop()
        console.log('Camera track stopped:', track.kind)
      })
      videoRef.current.srcObject = null
    }
    
    if (scanningIntervalRef.current) {
      clearInterval(scanningIntervalRef.current)
      scanningIntervalRef.current = null
    }
    
    setIsARMode(false)
    setDetectionStatus('idle')
    setCameraStatus('initializing')
    setScanResult(null)
  }

  const startMotionTracking = () => {
    if (!videoRef.current || !canvasRef.current) return

    const processFrame = async () => {
      if (!videoRef.current || !canvasRef.current || videoRef.current.readyState !== videoRef.current.HAVE_ENOUGH_DATA) {
        return
      }

      setDetectionStatus('detecting')

      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // Set canvas size to match video
      canvas.width = videoRef.current.videoWidth
      canvas.height = videoRef.current.videoHeight

      // Draw current video frame to canvas
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)

      try {
        // Convert canvas to blob for OCR processing
        const blob = await new Promise<Blob>((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) resolve(blob)
          }, 'image/jpeg', 0.9) // Higher quality for better detection
        })

        // Create a File object from the blob
        const file = new File([blob], 'frame.jpg', { type: 'image/jpeg' })

        // Run OCR on the frame
        const ocr = await runOCR(file)
        
        // Check if we have meaningful card data
        const hasCardData = ocr.parsed.cardNumber || ocr.parsed.cardholderName || ocr.parsed.bankName
        
        if (hasCardData && ocr.confidence > 25) {
          setScanResult(ocr)
          setDetectionStatus('detected')
          
          // Update store with detected data
          setScanned({
            cardNumber: ocr.parsed.cardNumber,
            cardholderName: ocr.parsed.cardholderName,
            bankName: ocr.parsed.bankName,
            expiry: ocr.parsed.expiry,
            cvv: ocr.parsed.cvv,
            otherDetails: ocr.lines.join(' | '),
            metadata: { 
              timestamp: Date.now(), 
              confidence: ocr.confidence,
              detectionMethod: 'AR_RealTime'
            },
          })

          // Update card details in real-time
          if (ocr.parsed.cardholderName) setName(ocr.parsed.cardholderName)
          if (ocr.parsed.cardNumber) setNumber(ocr.parsed.cardNumber)
        } else {
          setDetectionStatus('detecting')
        }
      } catch (err) {
        console.error('OCR processing error:', err)
        setDetectionStatus('detecting')
      }
    }

    // Process frames every 1.5 seconds for responsive detection
    scanningIntervalRef.current = window.setInterval(processFrame, 1500)
  }

  useEffect(() => {
    return () => {
      stopARMode()
    }
  }, [])

  // AR Mode - Full Screen Experience
  if (isARMode) {
    return (
      <div className="ar-mode">
        {/* Live camera feed - full screen */}
        <video
          ref={videoRef}
          className="ar-camera-feed"
          autoPlay
          playsInline
          muted
        />

        {/* Camera status overlay */}
        {cameraStatus === 'initializing' && (
          <div className="camera-status-overlay">
            <div className="camera-status-content">
              <div className="loading-spinner"></div>
              <h3>Initializing Camera...</h3>
              <p>Please wait while we set up your camera</p>
            </div>
          </div>
        )}

        {cameraStatus === 'error' && (
          <div className="camera-status-overlay">
            <div className="camera-status-content">
              <h3>Camera Error</h3>
              <p>{error}</p>
              <button onClick={stopARMode} className="retry-button">
                Exit AR Mode
              </button>
            </div>
          </div>
        )}

        {/* AR Overlay with detection frame and UI */}
        {cameraStatus === 'ready' && (
          <div className="ar-overlay">
            {/* Card detection frame */}
            <div className="card-detection-frame">
              {/* Corner indicators */}
              <div className="corner-indicator top-left" />
              <div className="corner-indicator top-right" />
              <div className="corner-indicator bottom-left" />
              <div className="corner-indicator bottom-right" />
            </div>
            
            {/* AR Instructions */}
            <div className="ar-instructions">
              <h3>AR Card Scanner</h3>
              <p>Position your credit card within the green frame</p>
              <p>The scanner will detect card details in real-time</p>
              
              {/* Status indicator */}
              <div className="ar-status">
                <div className={`ar-status-dot ${detectionStatus}`} />
                <span>
                  {detectionStatus === 'idle' && 'Ready to scan'}
                  {detectionStatus === 'detecting' && 'Detecting card...'}
                  {detectionStatus === 'detected' && 'Card detected!'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* AR Controls */}
        <div className="ar-controls">
          <button onClick={stopARMode} className="close">
            Exit AR Mode
          </button>
        </div>

        {/* Detection results overlay */}
        {scanResult && detectionStatus === 'detected' && (
          <div className="detection-overlay">
            <h4>✓ Card Detected</h4>
            <div className="detection-data">
              {scanResult.parsed.cardNumber && (
                <div><strong>Card:</strong> {scanResult.parsed.cardNumber}</div>
              )}
              {scanResult.parsed.cardholderName && (
                <div><strong>Name:</strong> {scanResult.parsed.cardholderName}</div>
              )}
              {scanResult.parsed.bankName && (
                <div><strong>Bank:</strong> {scanResult.parsed.bankName}</div>
              )}
              {scanResult.parsed.expiry && (
                <div><strong>Expiry:</strong> {scanResult.parsed.expiry}</div>
              )}
              <div><strong>Confidence:</strong> {scanResult.confidence}%</div>
            </div>
          </div>
        )}

        {/* Hidden canvas for processing */}
        <canvas
          ref={canvasRef}
          className="processing-canvas"
        />
      </div>
    )
  }

  // Control Panel - Main Interface
  return (
    <div className="control-panel">
      <div className="detection-data-title">AR Card Scanner</div>
      
      {error && (
        <div className="error-message">{error}</div>
      )}
      
      <div className="mb-4">
        <button 
          onClick={startARMode}
          disabled={isARMode}
        >
          Start AR Mode
        </button>
      </div>

      <div className="mb-4">
        <div className="status-text">
          Status: {isARMode ? 'AR Mode Active' : 'Ready'}
        </div>
        <div className="status-text">
          Click "Start AR Mode" to begin real-time card detection
        </div>
      </div>

      {/* Hidden video and canvas for processing */}
      <video
        ref={videoRef}
        className="processing-video"
      />
      <canvas
        ref={canvasRef}
        className="processing-canvas"
      />

      {scanResult && !isARMode && (
        <div className="detection-data">
          <div className="detection-data-title">
            Last Detected Data (Confidence: {scanResult.confidence}%)
          </div>
          <pre className="detection-data-content">
            {JSON.stringify(scanResult.parsed, null, 2)}
          </pre>
        </div>
      )}
    </div>
  )
} 
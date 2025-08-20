import { useEffect, useRef, useState, Suspense, useCallback } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Text, Html } from '@react-three/drei'
import * as THREE from 'three'
import { useApp } from './store'

// Processing states
type ProcessingState = 'idle' | 'detecting' | 'processing' | 'completed' | 'failed'

// 3D Card Component for AR - Only show when no physical card detected AND scanning is complete
function ARCard3D({ isPhysicalCardVisible, scannedCard, processingState }: { 
  isPhysicalCardVisible: boolean, 
  scannedCard: any,
  processingState: ProcessingState
}) {
  const theme = useApp((s) => s.theme)
  const name = useApp((s) => s.name)
  const number = useApp((s) => s.number)
  const scanned = useApp((s) => s.scanned)
  
  // NEVER show 3D card if physical card is visible OR if we're still processing
  if (isPhysicalCardVisible || processingState === 'detecting' || processingState === 'processing') {
    console.log('ARCard3D: Not showing - Physical card visible or still processing')
    return null
  }
  
  // Only show 3D card if scanning is completed
  if (processingState !== 'completed') {
    console.log('ARCard3D: Not showing - Processing not completed')
    return null
  }
  
  console.log('ARCard3D: Showing 3D card - All conditions met')
  
  // Card dimensions and colors
  const cardDims = { width: 1.6, height: 1.0, thickness: 0.01 }
  const themeColors = {
    midnight: { primary: '#1e3a8a', secondary: '#3b82f6' },
    sunset: { primary: '#f59e0b', secondary: '#fbbf24' },
    neon: { primary: '#8b5cf6', secondary: '#a78bfa' },
    minimal: { primary: '#374151', secondary: '#6b7280' },
    carbon: { primary: '#111827', secondary: '#374151' }
  }
  
  const colors = themeColors[theme] || themeColors.midnight
  
  return (
    <group>
      {/* Main card body */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[cardDims.width, cardDims.height, cardDims.thickness]} />
        <meshStandardMaterial color={colors.primary} />
      </mesh>
      
      {/* Card chip */}
      <mesh position={[-0.6, 0.3, cardDims.thickness / 2 + 0.001]}>
        <boxGeometry args={[0.15, 0.15, 0.02]} />
        <meshStandardMaterial color="#d4af37" />
      </mesh>
      
      {/* Bank name */}
      <Text
        position={[0, 0.3, cardDims.thickness / 2 + 0.001]}
        fontSize={0.08}
        color="white"
        anchorX="center"
        anchorY="middle"
      >
        {scanned?.bankName || scannedCard?.bankName || "Ajay Co-operative Bank"}
      </Text>
      
      {/* Card number */}
      <Text
        position={[-0.6, 0, cardDims.thickness / 2 + 0.001]}
        fontSize={0.12}
        color="white"
        anchorX="left"
        anchorY="middle"
        maxWidth={1.2}
      >
        {scanned?.cardNumber || scannedCard?.cardNumber || number || "4242 4242 4242 4242"}
      </Text>
      
      {/* Cardholder name */}
      <Text
        position={[-0.6, -0.3, cardDims.thickness / 2 + 0.001]}
        fontSize={0.06}
        color="white"
        anchorX="left"
        anchorY="middle"
      >
        {scanned?.cardholderName || scannedCard?.cardholderName || name || "JANE DOE"}
      </Text>
      
      {/* Expiry date */}
      <Text
        position={[0.6, -0.3, cardDims.thickness / 2 + 0.001]}
        fontSize={0.06}
        color="white"
        anchorX="right"
        anchorY="middle"
      >
        {scanned?.expiry || scannedCard?.expiry || "12/25"}
      </Text>
      
      {/* Rim glow effect */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[cardDims.width + 0.02, cardDims.height + 0.02, cardDims.thickness + 0.01]} />
        <meshBasicMaterial color={colors.secondary} transparent opacity={0.3} />
      </mesh>
    </group>
  )
}

export default function ARScene() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isARReady, setIsARReady] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [show3D, setShow3D] = useState(false)
  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown')
  const [isPhysicalCardVisible, setIsPhysicalCardVisible] = useState(false)
  const [scannedCardData, setScannedCardData] = useState<any>(null)
  const [cardDetectionMode, setCardDetectionMode] = useState<'front' | 'back' | 'none'>('none')
  const [processingState, setProcessingState] = useState<ProcessingState>('idle')
  const [detectionProgress, setDetectionProgress] = useState(0)
  const scanned = useApp((s) => s.scanned)
  const name = useApp((s) => s.name)
  const number = useApp((s) => s.number)

  // Check WebGL support
  const checkWebGLSupport = useCallback(() => {
    try {
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      if (!gl) {
        throw new Error('WebGL not supported')
      }
      return true
    } catch (err) {
      console.error('WebGL check failed:', err)
      return false
    }
  }, [])

  // Check camera permissions
  const checkCameraPermissions = useCallback(async () => {
    try {
      if (!navigator.permissions || !navigator.permissions.query) {
        return 'prompt'
      }
      
      const permission = await navigator.permissions.query({ name: 'camera' as PermissionName })
      return permission.state
    } catch (err) {
      console.log('Permissions API not supported, will prompt for camera access')
      return 'prompt'
    }
  }, [])

  // Simplified but effective card detection
  const detectCard = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    try {
      console.log('Starting card detection...')
      setProcessingState('detecting')
      
      // Define the detection area (center 60% of the screen)
      const centerX = width / 2
      const centerY = height / 2
      const detectionWidth = width * 0.6
      const detectionHeight = height * 0.4
      const startX = centerX - detectionWidth / 2
      const startY = centerY - detectionHeight / 2
      
      // Get image data from the detection area only
      const imageData = ctx.getImageData(startX, startY, detectionWidth, detectionHeight)
      const data = imageData.data
      
      let cardPixels = 0
      let totalPixels = detectionWidth * detectionHeight
      let edgePixels = 0
      
      // Analyze pixels in the detection area
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        
        // More sensitive card-like color detection
        const isCardColor = (
          (r > 60 && g > 60 && b > 60) || // Light colors (white, silver, light gray)
          (r < 100 && g < 100 && b < 100) || // Dark colors (black, navy, dark gray)
          (r > 100 && g < 70 && b < 70) || // Red tones
          (r < 70 && g < 70 && b > 100) || // Blue tones
          (r > 100 && g > 100 && b < 70) || // Yellow/cream tones
          (Math.abs(r - g) < 30 && Math.abs(g - b) < 30 && Math.abs(r - b) < 30) // Neutral colors
        )
        
        if (isCardColor) {
          cardPixels++
        }
        
        // More sensitive edge detection
        if (i > 0 && i < data.length - 4) {
          const colorDiff = Math.abs(r - data[i - 4]) + 
                          Math.abs(g - data[i - 3]) + 
                          Math.abs(b - data[i - 2])
          if (colorDiff > 20) { // Lower threshold for edge detection
            edgePixels++
          }
        }
      }
      
      const cardRatio = cardPixels / totalPixels
      const edgeRatio = edgePixels / totalPixels
      
      console.log(`Detection results - Card ratio: ${cardRatio.toFixed(3)}, Edge ratio: ${edgeRatio.toFixed(3)}`)
      
      // More sensitive detection logic with lower thresholds
      if (cardRatio > 0.15 && edgeRatio > 0.02) { // Lower thresholds for better detection
        // Determine side based on brightness
        let avgBrightness = 0
        let pixelCount = 0
        
        for (let i = 0; i < data.length; i += 4) {
          avgBrightness += (data[i] + data[i + 1] + data[i + 2]) / 3
          pixelCount++
        }
        
        avgBrightness /= pixelCount
        const detectedSide = avgBrightness < 120 ? 'back' : 'front' // Adjusted brightness threshold
        
        console.log(`Card detected! Side: ${detectedSide}, Brightness: ${avgBrightness.toFixed(1)}`)
        setProcessingState('completed')
        
        return { 
          detected: true, 
          side: detectedSide, 
          confidence: (cardRatio + edgeRatio) / 2,
          area: { x: startX, y: startY, width: detectionWidth, height: detectionHeight }
        }
      }
      
      console.log('No card detected')
      setProcessingState('idle')
      return { detected: false, side: 'none', confidence: 0, area: null }
    } catch (err) {
      console.error('Card detection error:', err)
      setProcessingState('failed')
      return { detected: false, side: 'none', confidence: 0, area: null }
    }
  }, [])

  // Process camera feed for card detection
  const processCameraFeed = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isStreaming) return
    
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx) return
    
    const drawFrame = () => {
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        
        // Draw video frame
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        
        // ALWAYS draw detection guide rectangle - MAKE IT SUPER VISIBLE!
        const centerX = canvas.width / 2
        const centerY = canvas.height / 2
        const guideWidth = canvas.width * 0.6
        const guideHeight = canvas.height * 0.4
        const guideX = centerX - guideWidth / 2
        const guideY = centerY - guideHeight / 2
        
        // Make the dotted rectangle EXTREMELY visible
        ctx.strokeStyle = '#00ff00'
        ctx.lineWidth = 8
        ctx.setLineDash([20, 15])
        ctx.strokeRect(guideX, guideY, guideWidth, guideHeight)
        ctx.setLineDash([])
        
        // Add guide text with maximum visibility
        ctx.fillStyle = '#00ff00'
        ctx.font = 'bold 28px Arial'
        ctx.textAlign = 'center'
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 4
        ctx.strokeText('Place Credit Card Here', centerX, guideY - 40)
        ctx.fillText('Place Credit Card Here', centerX, guideY - 40)
        
        // Add additional visual guides
        ctx.strokeStyle = '#00ff00'
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(guideX, guideY + guideHeight + 20)
        ctx.lineTo(guideX + guideWidth, guideY + guideHeight + 20)
        ctx.stroke()
        
        // Detect card in the frame
        const detection = detectCard(ctx, canvas.width, canvas.height)
        
        if (detection.detected) {
          console.log('Setting physical card visible')
          setIsPhysicalCardVisible(true)
          setCardDetectionMode(detection.side as 'front' | 'back')
          
          // Update scanned card data based on detection
          if (detection.side === 'front' && scanned) {
            setScannedCardData({
              cardNumber: scanned.cardNumber,
              cardholderName: scanned.cardholderName,
              bankName: scanned.bankName,
              expiry: scanned.expiry,
              side: 'front'
            })
          } else if (detection.side === 'back' && scanned) {
            setScannedCardData({
              cvv: scanned.cvv,
              otherDetails: scanned.otherDetails,
              side: 'back'
            })
          }
          
          // Highlight detection area with bright green
          if (detection.area) {
            ctx.strokeStyle = '#00ff00'
            ctx.lineWidth = 10
            ctx.setLineDash([])
            ctx.strokeRect(detection.area.x, detection.area.y, detection.area.width, detection.area.height)
            
            // Add "CARD DETECTED!" text
            ctx.fillStyle = '#00ff00'
            ctx.font = 'bold 32px Arial'
            ctx.textAlign = 'center'
            ctx.strokeStyle = '#000000'
            ctx.lineWidth = 4
            ctx.strokeText('✅ CARD DETECTED!', centerX, guideY - 80)
            ctx.fillText('✅ CARD DETECTED!', centerX, guideY - 80)
          }
        } else {
          console.log('Setting physical card not visible')
          setIsPhysicalCardVisible(false)
          setCardDetectionMode('none')
        }
        
        // Add detection status overlay with better visibility
        ctx.fillStyle = 'rgba(0, 0, 0, 0.9)'
        ctx.fillRect(10, 10, 400, 160)
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 18px Arial'
        ctx.textAlign = 'left'
        
        ctx.fillText(`Card Detection: ${detection.detected ? '✅ DETECTED' : '❌ NOT DETECTED'}`, 20, 35)
        ctx.fillText(`Side: ${detection.side.toUpperCase()}`, 20, 60)
        ctx.fillText(`Confidence: ${(detection.confidence * 100).toFixed(1)}%`, 20, 85)
        ctx.fillText(`Status: ${processingState.toUpperCase()}`, 20, 110)
        
        if (processingState === 'detecting') {
          ctx.fillText(`Progress: ${detectionProgress.toFixed(1)}%`, 20, 135)
        }
        
        // Add debug info
        ctx.fillStyle = '#ffff00'
        ctx.font = '14px Arial'
        ctx.fillText(`Debug: isPhysicalCardVisible=${isPhysicalCardVisible}`, 20, 160)
        ctx.fillText(`Debug: show3D=${show3D}`, 20, 180)
        ctx.fillText(`Debug: processingState=${processingState}`, 20, 200)
      }
      
      if (isStreaming) {
        requestAnimationFrame(drawFrame)
      }
    }
    
    drawFrame()
  }, [detectCard, isStreaming, scanned, processingState, detectionProgress, isPhysicalCardVisible, show3D])

  useEffect(() => {
    // Check for camera and WebGL support
    const checkARSupport = async () => {
      try {
        setError(null)
        
        // Check WebGL support
        if (!checkWebGLSupport()) {
          setError('WebGL is not supported in this browser')
          return
        }

        // Check if getUserMedia is supported
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setError('Camera access not supported in this browser')
          return
        }

        // Check camera permissions
        const permission = await checkCameraPermissions()
        setCameraPermission(permission)
        
        if (permission === 'denied') {
          setError('Camera permission denied. Please enable camera access in your browser settings.')
          return
        }

        setIsARReady(true)
      } catch (err) {
        console.error('AR support check failed:', err)
        if (err instanceof Error) {
          setError(`Camera error: ${err.message}`)
        } else {
          setError('Unknown camera error occurred.')
        }
      }
    }

    checkARSupport()
  }, [checkWebGLSupport, checkCameraPermissions])

  const startAR = async () => {
    if (!videoRef.current) return
    
    try {
      setError(null)
      setProcessingState('idle')
      setDetectionProgress(0)
      setIsPhysicalCardVisible(false) // Reset state
      console.log('Starting AR...')
      
      // Request camera access with specific constraints
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          facingMode: 'environment',
          frameRate: { ideal: 30, max: 60 }
        },
        audio: false
      })
      
      console.log('Camera stream obtained:', stream)
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
        
        // Wait for video to be ready
        await new Promise((resolve) => {
          if (videoRef.current) {
            videoRef.current.onloadedmetadata = resolve
          }
        })
        
        setIsStreaming(true)
        setShow3D(true)
        console.log('AR started successfully')
        
        // Start card detection
        processCameraFeed()
      }
    } catch (err) {
      console.error('Error starting AR:', err)
      setProcessingState('failed')
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Camera permission denied. Please allow camera access and try again.')
        } else if (err.name === 'NotFoundError') {
          setError('No camera found on this device.')
        } else if (err.name === 'NotSupportedError') {
          setError('Camera not supported on this device.')
        } else if (err.name === 'NotReadableError') {
          setError('Camera is already in use by another application.')
        } else {
          setError(`Failed to start AR: ${err.message}`)
        }
      } else {
        setError('Failed to start AR')
      }
    }
  }

  const stopAR = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => {
        track.stop()
        console.log('Camera track stopped:', track.label)
      })
      videoRef.current.srcObject = null
      setIsStreaming(false)
      setShow3D(false)
      setIsPhysicalCardVisible(false)
      setCardDetectionMode('none')
      setProcessingState('idle')
      setDetectionProgress(0)
      console.log('AR stopped')
    }
  }, [])

  const goBack = () => {
    stopAR()
    window.location.reload()
  }

  if (error) {
    return (
      <div className="ar-mode-container">
        <div className="ar-overlay">
          <h2>AR Not Available</h2>
          <p className="error-message">{error}</p>
          <button onClick={goBack} className="close-button">
            Back to 3D Mode
          </button>
        </div>
      </div>
    )
  }

  if (!isARReady) {
    return (
      <div className="ar-mode-container">
        <div className="ar-overlay">
          <h2>Checking AR Support...</h2>
          <p>Please wait while we check your device capabilities</p>
          <div style={{ marginTop: 20 }}>
            <p>WebGL: {checkWebGLSupport() ? '✅ Supported' : '❌ Not Supported'}</p>
            <p>Camera: {cameraPermission === 'granted' ? '✅ Granted' : cameraPermission === 'denied' ? '❌ Denied' : '⏳ Checking...'}</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="ar-mode-container">
      <div className="ar-controls">
        <button onClick={startAR} disabled={isStreaming}>
          Start AR
        </button>
        <button onClick={stopAR} disabled={!isStreaming} className="stop">
          Stop AR
        </button>
        <button onClick={goBack}>
          Back to 3D
        </button>
      </div>

      <div style={{ position: 'relative', width: '100%', height: '100%' }}>
        {/* Camera Video Background */}
        <video
          ref={videoRef}
          className="ar-video"
          style={{ display: isStreaming ? 'block' : 'none' }}
          autoPlay
          playsInline
          muted
        />
        
        {/* Processing Canvas for Card Detection */}
        <canvas
          ref={canvasRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            display: isStreaming ? 'block' : 'none',
            pointerEvents: 'none'
          }}
          width={1280}
          height={720}
        />
        
        {/* Full 3D Scene - Only show when no physical card detected AND scanning completed */}
        {show3D && isStreaming && !isPhysicalCardVisible && processingState === 'completed' && (
          <div style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 1002,
            pointerEvents: 'none'
          }}>
            <Canvas
              camera={{ position: [0, 0, 5], fov: 75 }}
              style={{ background: 'transparent' }}
              gl={{ 
                powerPreference: 'high-performance',
                antialias: true,
                alpha: true,
                preserveDrawingBuffer: false
              }}
            >
              <ambientLight intensity={0.6} />
              <directionalLight position={[10, 10, 5]} intensity={1} />
              <pointLight position={[-10, -10, -5]} intensity={0.5} />
              
              <Suspense fallback={null}>
                <ARCard3D 
                  isPhysicalCardVisible={isPhysicalCardVisible}
                  scannedCard={scannedCardData}
                  processingState={processingState}
                />
              </Suspense>
              
              {/* Full 3D controls - card can move anywhere in space */}
              <OrbitControls 
                enableZoom={true}
                enablePan={true}
                enableRotate={true}
                autoRotate={true}
                autoRotateSpeed={0.5}
                minDistance={1}
                maxDistance={20}
                target={[0, 0, 0]}
              />
            </Canvas>
          </div>
        )}
        
        {/* AR Status Overlay */}
        {isStreaming && (
          <div style={{
            position: 'absolute',
            top: 20,
            right: 20,
            background: 'rgba(0, 0, 0, 0.8)',
            color: 'white',
            padding: '15px',
            borderRadius: '8px',
            zIndex: 1003,
            minWidth: '250px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
              <div style={{
                width: '12px',
                height: '12px',
                borderRadius: '50%',
                background: isPhysicalCardVisible ? '#00ff00' : '#ffff00',
                animation: 'pulse 2s infinite'
              }} />
              <span style={{ fontWeight: 'bold' }}>
                {isPhysicalCardVisible ? 'PHYSICAL CARD' : '3D CARD'}
              </span>
            </div>
            <div style={{ fontSize: '12px', lineHeight: '1.4' }}>
              <p><strong>Mode:</strong> {cardDetectionMode.toUpperCase()}</p>
              <p><strong>Status:</strong> {processingState.toUpperCase()}</p>
              {processingState === 'detecting' && (
                <p><strong>Progress:</strong> {detectionProgress.toFixed(1)}%</p>
              )}
              {scannedCardData && (
                <p><strong>Data:</strong> {scannedCardData.side} side loaded</p>
              )}
              <p><strong>Debug:</strong> 3D Visible: {(!isPhysicalCardVisible).toString()}</p>
            </div>
          </div>
        )}
        
        {/* Instructions */}
        {!isStreaming && (
          <div style={{ 
            position: 'absolute', 
            top: '50%', 
            left: '50%', 
            transform: 'translate(-50%, -50%)', 
            color: 'white', 
            textAlign: 'center',
            zIndex: 1002,
            maxWidth: '600px'
          }}>
            <h2>Advanced AR Card Experience</h2>
            <p>Click "Start AR" to begin intelligent card detection</p>
            <div style={{ marginTop: 20, padding: 20, background: 'rgba(255,255,255,0.1)', borderRadius: 8 }}>
              <h3>How It Works:</h3>
              <ul style={{ textAlign: 'left', lineHeight: '1.6' }}>
                <li><strong>Green Dotted Box:</strong> Place your credit card in this area</li>
                <li><strong>Card Detection:</strong> App automatically detects card presence</li>
                <li><strong>Side Recognition:</strong> Identifies front vs. back automatically</li>
                <li><strong>Data Extraction:</strong> Uses your scanned OCR data</li>
                <li><strong>3D Rendering:</strong> Shows 3D card when physical card removed</li>
              </ul>
            </div>
            <div style={{ marginTop: 20, padding: 20, background: 'rgba(255,255,255,0.1)', borderRadius: 8 }}>
              <h3>Processing States:</h3>
              <ul style={{ textAlign: 'left', lineHeight: '1.6' }}>
                <li><strong>IDLE:</strong> Ready for card detection</li>
                <li><strong>DETECTING:</strong> Analyzing camera feed</li>
                <li><strong>PROCESSING:</strong> Extracting card data</li>
                <li><strong>COMPLETED:</strong> Card successfully detected</li>
                <li><strong>FAILED:</strong> Detection error occurred</li>
              </ul>
            </div>
            <div style={{ marginTop: 20, padding: 20, background: 'rgba(255,255,255,0.1)', borderRadius: 8 }}>
              <h3>System Status:</h3>
              <p>WebGL: {checkWebGLSupport() ? '✅ Ready' : '❌ Not Available'}</p>
              <p>Camera: {cameraPermission === 'granted' ? '✅ Ready' : cameraPermission === 'denied' ? '❌ Permission Denied' : '⏳ Checking...'}</p>
            </div>
            {scanned && (
              <div className="detection-result">
                <h3>Scanned Data:</h3>
              <div style={{ marginTop: 20, padding: 20, background: 'rgba(255,255,255,0.1)', borderRadius: 8 }}>
                <h3>Scanned Data Available:</h3>
                <p>Card: {scanned.cardNumber || number}</p>
                <p>Name: {scanned.cardholderName || name}</p>
                {scanned.bankName && <p>Bank: {scanned.bankName}</p>}
                {scanned.expiry && <p>Expiry: {scanned.expiry}</p>}
                {scanned.cvv && <p>CVV: {scanned.cvv}</p>}
              </div>
            )}
          </div>
        )}
      </div>
      
      {/* CSS Animation */}
      <style>{`
        @keyframes pulse {
          0% { opacity: 1; }
          50% { opacity: 0.5; }
          100% { opacity: 1; }
        }
      `}</style>
    </div>
  )
} 
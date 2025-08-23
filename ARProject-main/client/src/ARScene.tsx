// Global type declarations for external libraries
declare global {
  interface Window {
    cv?: any
    ort?: any
  }
}

import React, { useRef, useState, useCallback, useEffect } from 'react'
import * as THREE from 'three'
import { runOCR } from './ocr'
import { fetchCardPerks, fetchCardBalance, fetchRecentTransactions, fetchUserDetails } from './api'

interface CardData {
  cardId: string
  last4: string
  brand: string
  holderDisplay: string
  perks: string[]
  balance: number
  creditLimit: number
  currency: string
  transactions: Array<{
    id: string
    merchant: string
    amount: number
    currency: string
    date: string
    status: string
  }>
}

interface BubbleOverlay {
  id: string
  type: 'perks' | 'transactions' | 'balance'
  position: { x: number; y: number; z: number }
  isEnabled: boolean
  isExpanded: boolean
  data: any
}

const ARScene: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cardPlaneRef = useRef<THREE.Mesh | null>(null)
  
  const [isStreaming, setIsStreaming] = useState(false)
  const [isARActive, setIsARActive] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  
  // Card tracking state
  const [trackingState, setTrackingState] = useState<'idle' | 'scanning' | 'locked' | 'lost'>('idle')
  const [trackingConfidence, setTrackingConfidence] = useState(0)
  
  // Card data state
  const [cardData, setCardData] = useState<CardData | null>(null)
  const [dataStatus, setDataStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  
  // Bubble overlays
  const [bubbles, setBubbles] = useState<BubbleOverlay[]>([])
  const [expandedPanel, setExpandedPanel] = useState<string | null>(null)
  
  // Detection intervals
  const [detectionInterval, setDetectionInterval] = useState<number | null>(null)
  const [ocrInterval, setOcrInterval] = useState<number | null>(null)
  
  // Performance monitoring as per briefing requirements
  const [fps, setFps] = useState(0)
  const [frameCount, setFrameCount] = useState(0)
  const [lastFpsUpdate, setLastFpsUpdate] = useState(Date.now())
  
  // FPS counter
  const updateFPS = useCallback(() => {
    setFrameCount(prev => prev + 1)
    const now = Date.now()
    
    if (now - lastFpsUpdate >= 1000) {
      setFps(frameCount)
      setFrameCount(0)
      setLastFpsUpdate(now)
    }
  }, [frameCount, lastFpsUpdate])
  
  // Initialize Three.js scene
  const initThreeJS = useCallback(() => {
    if (!canvasRef.current) return
    
    try {
      const canvas = canvasRef.current
      const scene = new THREE.Scene()
      const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
      
      renderer.setSize(canvas.width, canvas.height)
      renderer.setPixelRatio(window.devicePixelRatio)
      
      // Create card plane (85.6mm x 53.98mm in meters)
      const cardGeometry = new THREE.PlaneGeometry(0.0856, 0.05398)
      const cardMaterial = new THREE.MeshBasicMaterial({ 
        color: 0x00ff00, 
        transparent: true, 
        opacity: 0.3,
        wireframe: true
      })
      const cardPlane = new THREE.Mesh(cardGeometry, cardMaterial)
      cardPlane.visible = false
      scene.add(cardPlane)
      
      // Store refs
      sceneRef.current = scene
      rendererRef.current = renderer
      cardPlaneRef.current = cardPlane
      
      console.log('✅ Three.js scene initialized successfully')
    } catch (err) {
      console.warn('⚠️ Three.js initialization failed, falling back to 2D mode:', err)
      // Fallback to 2D mode as per briefing requirements
      init2DFallback()
    }
  }, [])
  
  // 2D Fallback mode as specified in briefing
  const init2DFallback = useCallback(() => {
    console.log('🔄 Initializing 2D HUD fallback mode')
    
    // Don't create bubbles yet - wait for card detection
    console.log('✅ 2D fallback mode initialized - bubbles will appear when card is detected')
  }, [])
  
  // Create bubbles when card is first detected
  const createBubblesForCard = useCallback((cardArea: { x: number; y: number; width: number; height: number }) => {
    const bubbleTypes: Array<'perks' | 'transactions' | 'balance'> = ['perks', 'transactions', 'balance']
    
    // Calculate bubble positions relative to detected card area
    const cardCenterX = cardArea.x + cardArea.width / 2
    const cardCenterY = cardArea.y + cardArea.height / 2
    
    const newBubbles: BubbleOverlay[] = bubbleTypes.map((type, index) => {
      let position
      
      switch (index) {
        case 0: // Perks - left of card
          position = { 
            x: Math.max(5, (cardCenterX - cardArea.width * 0.6) / canvasRef.current!.width * 100), 
            y: (cardCenterY / canvasRef.current!.height) * 100, 
            z: 0 
          }
          break
        case 1: // Transactions - right of card
          position = { 
            x: Math.min(95, (cardCenterX + cardArea.width * 0.6) / canvasRef.current!.width * 100), 
            y: (cardCenterY / canvasRef.current!.height) * 100, 
            z: 0 
          }
          break
        case 2: // Balance - below card
          position = { 
            x: (cardCenterX / canvasRef.current!.width) * 100, 
            y: Math.min(95, (cardCenterY + cardArea.height * 0.6) / canvasRef.current!.height * 100), 
            z: 0 
          }
          break
        default:
          position = { x: 50, y: 50, z: 0 }
      }
      
      return {
        id: `${type}-${Date.now()}`,
        type,
        position,
        isEnabled: false, // Will be enabled when data loads
        isExpanded: false,
        data: null
      }
    })
    
    setBubbles(newBubbles)
    console.log('🎯 Bubbles created and positioned relative to detected card')
  }, [])
  
  // Check device capabilities as per briefing requirements
  const checkDeviceCapabilities = useCallback(() => {
    const capabilities = {
      webXR: false,
      openCV: false,
      ml: false,
      webGL: false
    }
    
    try {
      // Check WebGL support
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      capabilities.webGL = !!gl
      
      // Check WebXR support
      if ('xr' in navigator) {
        navigator.xr?.isSessionSupported('immersive-ar').then((supported) => {
          capabilities.webXR = supported
          console.log(`WebXR AR: ${supported ? '✅ Supported' : '❌ Not Supported'}`)
        }).catch(() => {
          capabilities.webXR = false
          console.log('WebXR AR: ❌ Not Supported')
        })
      }
      
      // Check for OpenCV.js (would be loaded as external script)
      if (typeof window.cv !== 'undefined') {
        capabilities.openCV = true
        console.log('OpenCV.js: ✅ Available')
      } else {
        console.log('OpenCV.js: ❌ Not Available')
      }
      
      // Check for ML capabilities (ONNX Runtime Web)
      if (typeof window.ort !== 'undefined') {
        capabilities.ml = true
        console.log('ONNX Runtime: ✅ Available')
      } else {
        console.log('ONNX Runtime: ❌ Not Available')
      }
      
      console.log('📱 Device Capabilities:', capabilities)
      return capabilities
    } catch (err) {
      console.warn('⚠️ Capability check failed:', err)
      return capabilities
    }
  }, [])
  
  // Enhanced card detection using OpenCV-style approach
  const detectCard = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    try {
      // Define detection area (center 60% of screen)
      const centerX = width / 2
      const centerY = height / 2
      const detectionWidth = width * 0.6
      const detectionHeight = height * 0.6
      const startX = centerX - detectionWidth / 2
      const startY = centerY - detectionHeight / 2
      
      // Get image data from detection area
      const imageData = ctx.getImageData(startX, startY, detectionWidth, detectionHeight)
      const data = imageData.data
      
      let cardPixels = 0
      let edgePixels = 0
      let totalPixels = detectionWidth * detectionHeight
      
      // Edge detection using Sobel-like approach
      for (let y = 1; y < detectionHeight - 1; y++) {
        for (let x = 1; x < detectionWidth - 1; x++) {
          const idx = (y * detectionWidth + x) * 4
          
          // Get surrounding pixels
          const top = data[idx - detectionWidth * 4]
          const bottom = data[idx + detectionWidth * 4]
          const left = data[idx - 4]
          const right = data[idx + 4]
          
          // Calculate gradients
          const gradX = Math.abs(right - left)
          const gradY = Math.abs(bottom - top)
          const gradient = Math.sqrt(gradX * gradX + gradY * gradY)
          
          if (gradient > 30) {
            edgePixels++
          }
          
          // Card color detection (white/light colors typical of cards)
          const r = data[idx]
          const g = data[idx + 1]
          const b = data[idx + 2]
          
          const isCardColor = (
            (r > 200 && g > 200 && b > 200) || // White
            (r > 150 && g > 150 && b > 150) || // Light gray
            (Math.abs(r - g) < 20 && Math.abs(g - b) < 20) // Neutral colors
          )
          
          if (isCardColor) {
            cardPixels++
          }
        }
      }
      
      // Calculate confidence scores
      const edgeRatio = edgePixels / totalPixels
      const cardRatio = cardPixels / totalPixels
      
      // Enhanced detection logic
      const hasStrongEdges = edgeRatio > 0.08
      const hasCardColors = cardRatio > 0.25
      const isDetected = hasStrongEdges && hasCardColors
      
      let confidence = 0
      if (isDetected) {
        confidence = (edgeRatio * 0.4) + (cardRatio * 0.6)
        
        // Bonus for strong detection
        if (edgeRatio > 0.12 && cardRatio > 0.35) {
          confidence += 0.2
        }
      }
      
      confidence = Math.min(confidence, 1.0)
      
      console.log(`Card Detection: ${isDetected ? 'YES' : 'NO'}, Confidence: ${(confidence * 100).toFixed(1)}%`)
      console.log(`Edge Ratio: ${(edgeRatio * 100).toFixed(1)}%, Card Ratio: ${(cardRatio * 100).toFixed(1)}%`)
      
      return {
        detected: isDetected,
        confidence,
        area: { x: startX, y: startY, width: detectionWidth, height: detectionHeight }
      }
    } catch (err) {
      console.error('Card detection error:', err)
      return { detected: false, confidence: 0, area: null }
    }
  }, [])
  
  // Process camera feed for real-time card detection
  const processCameraFeed = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isStreaming) return
    
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx) return
    
    const drawFrame = () => {
      if (video.readyState === video.HAVE_ENOUGH_DATA) {
        // Update FPS counter
        updateFPS()
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        
        // Draw video frame
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        
        // Draw detection guide
        const centerX = canvas.width / 2
        const centerY = canvas.height / 2
        const guideWidth = canvas.width * 0.4
        const guideHeight = guideWidth / 1.586
        const guideX = centerX - guideWidth / 2
        const guideY = centerY - guideHeight / 2
        
        // Detection guide rectangle
        ctx.strokeStyle = '#00ff00'
        ctx.lineWidth = 4
        ctx.setLineDash([20, 15])
        ctx.strokeRect(guideX, guideY, guideWidth, guideHeight)
        ctx.setLineDash([])
        
        // Guide text
        ctx.fillStyle = '#00ff00'
        ctx.font = 'bold 24px Arial'
        ctx.textAlign = 'center'
        ctx.strokeStyle = '#000000'
        ctx.lineWidth = 3
        ctx.strokeText('🎯 Place Credit Card Here', centerX, guideY - 40)
        ctx.fillText('🎯 Place Credit Card Here', centerX, guideY - 40)
        
        // Detect card
        const detection = detectCard(ctx, canvas.width, canvas.height)
        
        if (detection.detected && detection.confidence > 0.6) {
          if (trackingState !== 'locked') {
            setTrackingState('locked')
            setTrackingConfidence(detection.confidence)
            console.log('🎉 Card locked! Starting OCR...')
            
            // Create bubbles for the detected card
            if (detection.area && bubbles.length === 0) {
              createBubblesForCard(detection.area)
            }
            
            // Start OCR after card is locked
            setTimeout(() => {
              runOCROnFrame()
            }, 500)
          }
          
          // Update card pose for Three.js
          if (cardPlaneRef.current) {
            cardPlaneRef.current.visible = true
            // Simple 2D positioning for now
            cardPlaneRef.current.position.set(0, 0, -0.1)
          }
          
          // Highlight detection area
          if (detection.area) {
            ctx.strokeStyle = '#00ff00'
            ctx.lineWidth = 6
            ctx.strokeRect(detection.area.x, detection.area.y, detection.area.width, detection.area.height)
          }
          
          // Success message
          ctx.fillStyle = '#00ff00'
          ctx.font = 'bold 28px Arial'
          ctx.textAlign = 'center'
          ctx.strokeStyle = '#000000'
          ctx.lineWidth = 5
          ctx.strokeText('✅ CARD DETECTED!', centerX, guideY - 80)
          ctx.fillText('✅ CARD DETECTED!', centerX, guideY - 80)
          
          // Confidence display
          ctx.font = 'bold 20px Arial'
          ctx.strokeText(`Confidence: ${(detection.confidence * 100).toFixed(1)}%`, centerX, guideY - 50)
          ctx.fillText(`Confidence: ${(detection.confidence * 100).toFixed(1)}%`, centerX, guideY - 50)
        } else {
          if (trackingState === 'locked') {
            setTrackingState('lost')
            setTrackingConfidence(0)
            if (cardPlaneRef.current) {
              cardPlaneRef.current.visible = false
            }
            
            // Hide bubbles when card is lost
            setBubbles([])
            setExpandedPanel(null)
            console.log('❌ Card lost - hiding bubbles')
          }
          
          // Show searching message
          ctx.fillStyle = '#ffff00'
          ctx.font = 'bold 20px Arial'
          ctx.textAlign = 'center'
          ctx.strokeStyle = '#000000'
          ctx.lineWidth = 3
          ctx.strokeText('🔍 Searching for card...', centerX, guideY - 80)
          ctx.fillText('🔍 Searching for card...', centerX, guideY - 80)
        }
        
        // Status overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'
        ctx.fillRect(10, 10, 300, 120)
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 16px Arial'
        ctx.textAlign = 'left'
        ctx.fillText(`Tracking: ${trackingState.toUpperCase()}`, 20, 35)
        ctx.fillStyle = trackingState === 'locked' ? '#00ff00' : '#ffff00'
        ctx.fillText(`Confidence: ${(trackingConfidence * 100).toFixed(1)}%`, 20, 60)
        ctx.fillStyle = '#ffffff'
        ctx.fillText(`Data Status: ${dataStatus.toUpperCase()}`, 20, 85)
        ctx.fillText(`Bubbles: ${bubbles.filter(b => b.isEnabled).length}/3`, 20, 110)
      }
      
      if (isStreaming) {
        requestAnimationFrame(drawFrame)
      }
    }
    
    drawFrame()
  }, [isStreaming, detectCard, trackingState, trackingConfidence, dataStatus, bubbles, updateFPS, createBubblesForCard])
  
  // Fetch card data from backend
  const fetchCardData = useCallback(async (last4: string) => {
    try {
      console.log('📡 Fetching card data from backend...')
      
      // Mock API calls for now (replace with real backend)
      const [perks, balance, transactions, userDetails] = await Promise.all([
        fetchCardPerks('rupay'),
        fetchCardBalance('rupay'),
        fetchRecentTransactions('rupay'),
        fetchUserDetails('rupay')
      ])
      
      // Create card data object
      const cardDataObj: CardData = {
        cardId: `card_${Date.now()}`,
        last4,
        brand: 'RUPAY',
        holderDisplay: userDetails.name || 'Card Holder',
        perks: perks.map((p: any) => p.name),
        balance: balance.currentBalance || 0,
        creditLimit: balance.creditLimit || 0,
        currency: 'INR', // Default currency for Rupay cards
        transactions: transactions.map((t: any) => ({
          id: t.id,
          merchant: t.merchant,
          amount: t.amount,
          currency: 'INR', // Default currency
          date: t.date,
          status: 'posted' // Default status
        }))
      }
      
      setCardData(cardDataObj)
      setDataStatus('ready')
      
      // Enable bubble overlays
      setBubbles(prev => prev.map(bubble => ({
        ...bubble,
        isEnabled: true
      })))
      
      console.log('✅ Card data loaded, bubbles enabled!')
      
    } catch (err) {
      console.error('Failed to fetch card data:', err)
      setDataStatus('error')
    }
  }, [])
  
  // Run OCR on the current frame
  const runOCROnFrame = useCallback(async () => {
    if (!canvasRef.current || !videoRef.current || trackingState !== 'locked') return
    
    try {
      setDataStatus('loading')
      console.log('🔍 Running OCR on card...')
      
      const canvas = canvasRef.current
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      
      // Capture current frame
      ctx.drawImage(videoRef.current!, 0, 0, canvas.width, canvas.height)
      
      // Convert to blob for OCR
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => {
          if (blob) resolve(blob)
        }, 'image/jpeg', 0.9)
      })
      
      const file = new File([blob], 'card-frame.jpg', { type: 'image/jpeg' })
      
      // Run OCR
      const ocrResult = await runOCR(file)
      
      if (ocrResult.confidence > 30 && ocrResult.parsed.cardNumber) {
        console.log('✅ OCR successful:', ocrResult.parsed)
        
        // Extract last 4 digits only (security)
        const last4 = ocrResult.parsed.cardNumber.slice(-4)
        
        // Fetch card data from backend
        await fetchCardData(last4)
        
      } else {
        console.log('❌ OCR failed or low confidence')
        setDataStatus('error')
      }
    } catch (err) {
      console.error('OCR error:', err)
      setDataStatus('error')
    }
  }, [trackingState, fetchCardData])
  
  // Handle bubble click
  const handleBubbleClick = useCallback((bubbleId: string) => {
    if (dataStatus !== 'ready') {
      // Shake animation for disabled bubbles
      console.log('❌ Bubbles not ready yet')
      return
    }
    
    setBubbles(prev => prev.map(bubble => ({
      ...bubble,
      isExpanded: bubble.id === bubbleId ? !bubble.isExpanded : false
    })))
    
    setExpandedPanel(expandedPanel === bubbleId ? null : bubbleId)
  }, [dataStatus, expandedPanel])
  
  // Start AR session
  const startAR = async () => {
    if (!videoRef.current) return
    
    try {
      setError(null)
      setIsProcessing(true)
      
      // Check device capabilities first as per briefing
      const capabilities = checkDeviceCapabilities()
      console.log('🔍 Device capabilities checked:', capabilities)
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280, max: 1920 },
          height: { ideal: 720, max: 1080 },
          facingMode: 'environment',
          frameRate: { ideal: 30, max: 60 }
        },
        audio: false
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        videoRef.current.play()
        
        await new Promise((resolve) => {
          if (videoRef.current) {
            videoRef.current!.onloadedmetadata = resolve
          }
        })
        
        setIsStreaming(true)
        setIsARActive(true)
        setTrackingState('scanning')
        console.log('🚀 AR started successfully')
        
        // Initialize scene based on capabilities
        if (capabilities.webGL) {
          initThreeJS()
        } else {
          console.log('🔄 WebGL not available, using 2D fallback')
          init2DFallback()
        }
        
        // Start card detection
        setTimeout(() => {
          processCameraFeed()
        }, 1000)
      }
    } catch (err) {
      console.error('Error starting AR:', err)
      setIsProcessing(false)
      if (err instanceof Error) {
        if (err.name === 'NotAllowedError') {
          setError('Camera permission denied. Please allow camera access and try again.')
        } else if (err.name === 'NotFoundError') {
          setError('No camera found on this device.')
        } else if (err.name === 'NotSupportedError') {
          setError('Camera not supported on this device.')
        } else {
          setError(`Failed to start AR: ${err.message}`)
        }
      } else {
        setError('Failed to start AR')
      }
    }
  }
  
  // Stop AR session
  const stopAR = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => track.stop())
    }
    
    setIsStreaming(false)
    setIsARActive(false)
    setTrackingState('idle')
    setTrackingConfidence(0)
    setCardData(null)
    setDataStatus('idle')
    setBubbles([])
    setExpandedPanel(null)
    
    if (detectionInterval) {
      clearInterval(detectionInterval)
      setDetectionInterval(null)
    }
    
    if (ocrInterval) {
      clearInterval(ocrInterval)
      setOcrInterval(null)
    }
    
    console.log('🛑 AR stopped')
  }, [detectionInterval, ocrInterval])
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopAR()
    }
  }, [stopAR])
  
  // Render Three.js scene
  useEffect(() => {
    if (!rendererRef.current || !sceneRef.current) return
    
    const animate = () => {
      if (rendererRef.current && sceneRef.current) {
        rendererRef.current.render(sceneRef.current, new THREE.Camera())
      }
      requestAnimationFrame(animate)
    }
    
    animate()
  }, [])
  
  return (
    <div className="ar-scene">
      {/* Camera Video */}
      <video
        ref={videoRef}
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover'
        }}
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
          pointerEvents: 'none',
          zIndex: 1001
        }}
        width={1280}
        height={720}
      />
      
      {/* AR Controls */}
      <div className="ar-controls">
        {!isARActive ? (
          <button
            onClick={startAR}
            disabled={isProcessing}
            className="ar-button start"
          >
            {isProcessing ? 'Starting AR...' : 'Start AR'}
          </button>
        ) : (
          <button
            onClick={stopAR}
            className="ar-button stop"
          >
            Stop AR
          </button>
        )}
        
        <button
          onClick={onExit}
          className="ar-button exit"
        >
          Exit AR
        </button>
      </div>
      
      {/* Status Display */}
      {isStreaming && (
        <div className="ar-status">
          <div className="status-item">
            <span className="label">Tracking:</span>
            <span className={`value ${trackingState}`}>{trackingState.toUpperCase()}</span>
          </div>
          <div className="status-item">
            <span className="label">Confidence:</span>
            <span className="value">{Math.round(trackingConfidence * 100)}%</span>
          </div>
          <div className="status-item">
            <span className="label">Data:</span>
            <span className={`value ${dataStatus}`}>{dataStatus.toUpperCase()}</span>
          </div>
          <div className="status-item">
            <span className="label">FPS:</span>
            <span className={`value ${fps >= 30 ? 'good' : 'warning'}`}>{fps}</span>
          </div>
          <div className="status-item">
            <span className="label">Mode:</span>
            <span className="value">{rendererRef.current ? '3D' : '2D'}</span>
          </div>
        </div>
      )}
      
      {/* Bubble Overlays - Only visible when card is detected */}
      {bubbles.length > 0 && trackingState === 'locked' && (
        <>
          {/* Connection lines from card to bubbles */}
          {bubbles.map(bubble => (
            <div
              key={`line-${bubble.id}`}
              className="bubble-connection-line"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '2px',
                height: '2px',
                background: 'rgba(0, 255, 0, 0.6)',
                transform: `translate(-50%, -50%)`,
                zIndex: 1000
              }}
            />
          ))}
          
          {/* Bubbles */}
          {bubbles.map(bubble => (
            <div
              key={bubble.id}
              className={`bubble-overlay ${bubble.type} ${bubble.isEnabled ? 'enabled' : 'disabled'}`}
              style={{
                position: 'absolute',
                left: `${bubble.position.x}%`,
                top: `${bubble.position.y}%`,
                transform: 'translate(-50%, -50%)',
                opacity: bubble.isEnabled ? 1 : 0.5,
                cursor: bubble.isEnabled ? 'pointer' : 'default',
                zIndex: 1001
              }}
              onClick={() => handleBubbleClick(bubble.id)}
            >
              <div className="bubble-icon">
                {bubble.type === 'perks' && '🎁'}
                {bubble.type === 'transactions' && '💳'}
                {bubble.type === 'balance' && '💰'}
              </div>
              <div className="bubble-label">{bubble.type}</div>
            </div>
          ))}
        </>
      )}
      
      {/* Expanded Panels */}
      {expandedPanel && cardData && (
        <div className="expanded-panel">
          <div className="panel-header">
            <h3>{expandedPanel.split('-')[0].toUpperCase()}</h3>
            <button onClick={() => setExpandedPanel(null)}>✕</button>
          </div>
          <div className="panel-content">
            {expandedPanel.includes('perks') && (
              <div className="perks-list">
                {cardData.perks.map((perk, index) => (
                  <div key={index} className="perk-item">
                    <span className="perk-icon">🎁</span>
                    <span className="perk-text">{perk}</span>
                  </div>
                ))}
              </div>
            )}
            
            {expandedPanel.includes('transactions') && (
              <div className="transactions-list">
                {cardData.transactions.map((txn) => (
                  <div key={txn.id} className="transaction-item">
                    <div className="transaction-icon">💳</div>
                    <div className="transaction-details">
                      <div className="merchant">{txn.merchant}</div>
                      <div className="date">{txn.date}</div>
                    </div>
                    <div className="amount">{txn.currency} {txn.amount.toFixed(2)}</div>
                  </div>
                ))}
              </div>
            )}
            
            {expandedPanel.includes('balance') && (
              <div className="balance-info">
                <div className="balance-amount">
                  {cardData.currency} {cardData.balance.toLocaleString()}
                </div>
                <div className="credit-limit">
                  Credit Limit: {cardData.currency} {cardData.creditLimit.toLocaleString()}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      
      {/* Error Display */}
      {error && (
        <div className="ar-error">
          <div className="error-content">
            <span className="error-icon">⚠️</span>
            <span className="error-message">{error}</span>
            <button onClick={() => setError(null)} className="error-close">✕</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default ARScene 
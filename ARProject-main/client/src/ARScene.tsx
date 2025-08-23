import { useEffect, useRef, useState, useCallback } from 'react'
import { useApp } from './store'
import { runOCR } from './ocr'
import { fetchCardPerks, fetchCardBalance, fetchRecentTransactions, fetchUserDetails } from './api'

interface ARSceneProps {
  onExit: () => void
}

// AR Overlay Component
function AROverlay({ overlay, onClick }: { 
  overlay: any, 
  onClick: () => void 
}) {
  const getOverlayIcon = (type: string) => {
    switch (type) {
      case 'perks': return '🎁'
      case 'balance': return '💰'
      case 'transactions': return '📊'
      case 'userDetails': return '👤'
      default: return '💫'
    }
  }

  const getOverlayColor = (type: string) => {
    switch (type) {
      case 'perks': return '#8b5cf6'
      case 'balance': return '#10b981'
      case 'transactions': return '#3b82f6'
      case 'userDetails': return '#f59e0b'
      default: return '#6b7280'
    }
  }

  return (
    <div
      className="ar-overlay-bubble"
      style={{
        position: 'absolute',
        left: overlay.position.x,
        top: overlay.position.y,
        backgroundColor: getOverlayColor(overlay.type),
        transform: 'translate(-50%, -50%)',
        zIndex: 1000,
        cursor: 'pointer'
      }}
      onClick={onClick}
    >
      <div className="overlay-icon">{getOverlayIcon(overlay.type)}</div>
      <div className="overlay-label">{overlay.type}</div>
    </div>
  )
}

// Expanded Overlay Content
function ExpandedOverlay({ overlay, onClose }: { 
  overlay: any, 
  onClose: () => void 
}) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Fetch data when overlay is expanded
  useEffect(() => {
    if (overlay.isExpanded && !data) {
      fetchOverlayData()
    }
  }, [overlay.isExpanded, overlay.type, data])

  const fetchOverlayData = async () => {
    try {
      setLoading(true)
      setError(null)
      
      switch (overlay.type) {
        case 'perks':
          const perks = await fetchCardPerks()
          setData(perks)
          break
        case 'balance':
          const balance = await fetchCardBalance()
          setData(balance)
          break
        case 'transactions':
          const transactions = await fetchRecentTransactions()
          setData(transactions)
          break
        case 'userDetails':
          const userDetails = await fetchUserDetails()
          setData(userDetails)
          break
        default:
          setError('Unknown overlay type')
      }
    } catch (err) {
      console.error('Error fetching overlay data:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch data')
    } finally {
      setLoading(false)
    }
  }

  const renderContent = () => {
    if (loading) {
      return (
        <div className="overlay-content loading">
          <div className="loading-spinner"></div>
          <p>Loading {overlay.type}...</p>
        </div>
      )
    }

    if (error) {
      return (
        <div className="overlay-content error">
          <h3>❌ Error</h3>
          <p>{error}</p>
          <button onClick={fetchOverlayData} className="retry-button">
            Retry
          </button>
        </div>
      )
    }

    switch (overlay.type) {
      case 'perks':
        return (
          <div className="overlay-content perks">
            <h3>🎁 Card Perks</h3>
            <div className="perks-list">
              {data?.map((perk: any) => (
                <div key={perk.id} className="perk-item">
                  <span className="perk-icon">{perk.icon}</span>
                  <div className="perk-details">
                    <span className="perk-name">{perk.name}</span>
                    <span className="perk-description">{perk.description}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      
      case 'balance':
        return (
          <div className="overlay-content balance">
            <h3>💰 Account Balance</h3>
            <div className="balance-info">
              <div className="balance-amount">₹{data?.currentBalance?.toLocaleString() || '0'}</div>
              <div className="balance-details">
                <div className="detail-item">
                  <span>Available Credit:</span>
                  <span>₹{data?.availableCredit?.toLocaleString() || '0'}</span>
                </div>
                <div className="detail-item">
                  <span>Credit Limit:</span>
                  <span>₹{data?.creditLimit?.toLocaleString() || '0'}</span>
                </div>
                <div className="detail-item">
                  <span>Due Date:</span>
                  <span>{data?.dueDate ? new Date(data.dueDate).toLocaleDateString() : 'N/A'}</span>
                </div>
                <div className="detail-item">
                  <span>Minimum Due:</span>
                  <span>₹{data?.minimumDue?.toLocaleString() || '0'}</span>
                </div>
              </div>
            </div>
          </div>
        )
      
      case 'transactions':
        return (
          <div className="overlay-content transactions">
            <h3>📊 Recent Transactions</h3>
            <div className="transactions-list">
              {data?.map((transaction: any) => (
                <div key={transaction.id} className="transaction-item">
                  <span className="transaction-icon">
                    {transaction.category === 'shopping' ? '🛒' :
                     transaction.category === 'fuel' ? '⛽' :
                     transaction.category === 'food' ? '🍕' :
                     transaction.category === 'entertainment' ? '🎬' :
                     transaction.category === 'transport' ? '🚗' : '💳'}
                  </span>
                  <div className="transaction-details">
                    <span className="merchant">{transaction.merchant}</span>
                    <span className="date">
                      {new Date(transaction.date).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </span>
                  </div>
                  <span className="amount">₹{Math.abs(transaction.amount).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        )
      
      case 'userDetails':
        return (
          <div className="overlay-content user-details">
            <h3>👤 Cardholder Details</h3>
            <div className="user-info">
              <div className="info-item">
                <span className="label">Name:</span>
                <span className="value">{data?.name || 'N/A'}</span>
              </div>
              <div className="info-item">
                <span className="label">Card Type:</span>
                <span className="value">{data?.cardType || 'N/A'}</span>
              </div>
              <div className="info-item">
                <span className="label">Member Since:</span>
                <span className="value">
                  {data?.memberSince ? new Date(data.memberSince).toLocaleDateString('en-IN', {
                    month: 'long',
                    year: 'numeric'
                  }) : 'N/A'}
                </span>
              </div>
              <div className="info-item">
                <span className="label">Status:</span>
                <span className={`value status-${data?.status?.toLowerCase() || 'unknown'}`}>
                  {data?.status || 'N/A'}
                </span>
              </div>
              <div className="info-item">
                <span className="label">Card Number:</span>
                <span className="value">{data?.cardNumber || 'N/A'}</span>
              </div>
              <div className="info-item">
                <span className="label">Expiry Date:</span>
                <span className="value">{data?.expiryDate || 'N/A'}</span>
              </div>
            </div>
          </div>
        )
      
      default:
        return <div>No content available</div>
    }
  }

  return (
    <div className="expanded-overlay">
      <div className="overlay-header">
        <button className="close-button" onClick={onClose}>×</button>
      </div>
      {renderContent()}
    </div>
  )
}

export default function ARScene({ onExit }: ARSceneProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const overlayContainerRef = useRef<HTMLDivElement>(null)
  
  const [isARReady, setIsARReady] = useState(false)
  const [isStreaming, setIsStreaming] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cameraPermission, setCameraPermission] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown')
  
  // Store state
  const {
    scannedCard,
    setScannedCard,
    overlays,
    addOverlay,
    updateOverlay,
    removeOverlay,
    toggleOverlay,
    isARActive,
    setIsARActive,
    isCardDetected,
    setIsCardDetected,
    isProcessing,
    setIsProcessing
  } = useApp()

  // AR tracking state
  const [cardPosition, setCardPosition] = useState<{ x: number; y: number } | null>(null)
  const [cardDimensions, setCardDimensions] = useState<{ width: number; height: number } | null>(null)
  const [screenshotInterval, setScreenshotInterval] = useState<number | null>(null)

  // Check WebAR support
  const checkWebARSupport = useCallback(() => {
    try {
      // Check for WebGL support
      const canvas = document.createElement('canvas')
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl')
      if (!gl) {
        throw new Error('WebGL not supported')
      }

      // Check for camera support
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Camera access not supported')
      }

      // Check for device motion/orientation (for AR-like features)
      if (!window.DeviceMotionEvent && !window.DeviceOrientationEvent) {
        console.warn('Device motion/orientation not supported - limited AR features')
      }

      return true
    } catch (err) {
      console.error('WebAR support check failed:', err)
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

  // Initialize AR overlays
  const initializeOverlays = useCallback(() => {
    if (!cardPosition || !cardDimensions) return

    const overlayTypes: Array<'perks' | 'balance' | 'transactions' | 'userDetails'> = ['perks', 'balance', 'transactions', 'userDetails']
    const overlayPositions = [
      { x: cardPosition.x - cardDimensions.width * 0.3, y: cardPosition.y - cardDimensions.height * 0.4 },
      { x: cardPosition.x + cardDimensions.width * 0.3, y: cardPosition.y - cardDimensions.height * 0.4 },
      { x: cardPosition.x - cardDimensions.width * 0.3, y: cardPosition.y + cardDimensions.height * 0.4 },
      { x: cardPosition.x + cardDimensions.width * 0.3, y: cardPosition.y + cardDimensions.height * 0.4 }
    ]

    overlayTypes.forEach((type, index) => {
      const overlay = {
        id: `${type}-${Date.now()}`,
        type,
        position: overlayPositions[index],
        isVisible: true,
        isExpanded: false,
        data: {}
      }
      addOverlay(overlay)
    })
  }, [cardPosition, cardDimensions, addOverlay])

  // Enhanced card detection with Rupay focus
  const detectCard = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number) => {
    try {
      // Define the detection area (center 70% of the screen)
      const centerX = width / 2
      const centerY = height / 2
      const detectionWidth = width * 0.7
      const detectionHeight = height * 0.5
      const startX = centerX - detectionWidth / 2
      const startY = centerY - detectionHeight / 2
      
      // Get image data from the detection area
      const imageData = ctx.getImageData(startX, startY, detectionWidth, detectionHeight)
      const data = imageData.data
      
      let cardPixels = 0
      let totalPixels = detectionWidth * detectionHeight
      let edgePixels = 0
      let rupayPixels = 0
      
      // Analyze pixels for card-like features and Rupay-specific colors
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        
        // Card-like color detection
        const isCardColor = (
          (r > 60 && g > 60 && b > 60) || // Light colors
          (r < 100 && g < 100 && b < 100) || // Dark colors
          (r > 100 && g < 70 && b < 70) || // Red tones
          (r < 70 && g < 70 && b > 100) || // Blue tones
          (Math.abs(r - g) < 30 && Math.abs(g - b) < 30) // Neutral colors
        )
        
        if (isCardColor) {
          cardPixels++
        }
        
        // Rupay-specific color detection (blue-green tones)
        if (r < 100 && g > 120 && b > 120) {
          rupayPixels++
        }
        
        // Edge detection
        if (i > 0 && i < data.length - 4) {
          const colorDiff = Math.abs(r - data[i - 4]) + 
                          Math.abs(g - data[i - 3]) + 
                          Math.abs(b - data[i - 2])
          if (colorDiff > 20) {
            edgePixels++
          }
        }
      }
      
      const cardRatio = cardPixels / totalPixels
      const edgeRatio = edgePixels / totalPixels
      const rupayRatio = rupayPixels / totalPixels
      
      // Enhanced detection logic for Rupay cards
      if (cardRatio > 0.15 && edgeRatio > 0.02) {
        const detectedSide = 'front' // Assume front for now
        
        // Calculate card position and dimensions
        const cardX = centerX
        const cardY = centerY
        const cardWidth = detectionWidth * 0.8
        const cardHeight = cardWidth * 0.63 // Standard card aspect ratio
        
        setCardPosition({ x: cardX, y: cardY })
        setCardDimensions({ width: cardWidth, height: cardHeight })
        
        return { 
          detected: true, 
          side: detectedSide, 
          confidence: (cardRatio + edgeRatio) / 2,
          isRupay: rupayRatio > 0.05,
          area: { x: startX, y: startY, width: detectionWidth, height: detectionHeight }
        }
      }
      
      return { detected: false, side: 'none', confidence: 0, isRupay: false, area: null }
    } catch (err) {
      console.error('Card detection error:', err)
      return { detected: false, side: 'none', confidence: 0, isRupay: false, area: null }
    }
  }, [])

  // Rapid screenshot capture for OCR
  const startRapidScreenshots = useCallback(() => {
    if (!canvasRef.current || !videoRef.current) return

    const captureScreenshot = async () => {
      if (!canvasRef.current || !videoRef.current || !isCardDetected) return

      try {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        // Set canvas size to match video
        canvas.width = videoRef.current.videoWidth
        canvas.height = videoRef.current.videoHeight

        // Draw current video frame
        ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height)

        // Convert to blob for OCR
        const blob = await new Promise<Blob>((resolve) => {
          canvas.toBlob((blob) => {
            if (blob) resolve(blob)
          }, 'image/jpeg', 0.9)
        })

        const file = new File([blob], 'card-frame.jpg', { type: 'image/jpeg' })
        
        // Run OCR
        const ocr = await runOCR(file)
        
        if (ocr.confidence > 30 && ocr.parsed.cardNumber) {
          console.log('Card detected via OCR:', ocr.parsed)
          setScannedCard({
            ...ocr.parsed,
            cardType: ocr.parsed.cardNumber?.startsWith('6') ? 'rupay' : 'visa',
            metadata: {
              timestamp: Date.now(),
              confidence: ocr.confidence,
              detectionMethod: 'RapidOCR'
            }
          })
        }
      } catch (err) {
        console.error('Screenshot OCR error:', err)
      }
    }

    // Capture screenshots every 1 second when card is detected
    const interval = setInterval(captureScreenshot, 1000)
    setScreenshotInterval(interval)
  }, [isCardDetected, setScannedCard])

  // Process camera feed for real-time card detection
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
        
        // Draw detection guide
        const centerX = canvas.width / 2
        const centerY = canvas.height / 2
        const guideWidth = canvas.width * 0.7
        const guideHeight = canvas.height * 0.5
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
        ctx.strokeText('Place Rupay Credit Card Here', centerX, guideY - 40)
        ctx.fillText('Place Rupay Credit Card Here', centerX, guideY - 40)
        
        // Detect card
        const detection = detectCard(ctx, canvas.width, canvas.height)
        
        if (detection.detected) {
          if (!isCardDetected) {
            setIsCardDetected(true)
            console.log('Card detected! Starting rapid screenshots...')
            startRapidScreenshots()
          }
          
          // Highlight detection area
          if (detection.area) {
            ctx.strokeStyle = detection.isRupay ? '#00ff00' : '#ffff00'
            ctx.lineWidth = 8
            ctx.setLineDash([])
            ctx.strokeRect(detection.area.x, detection.area.y, detection.area.width, detection.area.height)
            
            // Detection status text
            const statusText = detection.isRupay ? '✅ RUPAY CARD DETECTED!' : '✅ CARD DETECTED!'
            ctx.fillStyle = detection.isRupay ? '#00ff00' : '#ffff00'
            ctx.font = 'bold 28px Arial'
            ctx.textAlign = 'center'
            ctx.strokeStyle = '#000000'
            ctx.lineWidth = 4
            ctx.strokeText(statusText, centerX, guideY - 80)
            ctx.fillText(statusText, centerX, guideY - 80)
          }
        } else {
          if (isCardDetected) {
            setIsCardDetected(false)
            if (screenshotInterval) {
              clearInterval(screenshotInterval)
              setScreenshotInterval(null)
            }
          }
        }
        
        // Status overlay
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'
        ctx.fillRect(10, 10, 350, 120)
        ctx.fillStyle = '#ffffff'
        ctx.font = 'bold 16px Arial'
        ctx.textAlign = 'left'
        
        ctx.fillText(`Card Detection: ${detection.detected ? '✅ DETECTED' : '❌ NOT DETECTED'}`, 20, 35)
        ctx.fillText(`Card Type: ${detection.isRupay ? '🟢 RUPAY' : '⚪ UNKNOWN'}`, 20, 60)
        ctx.fillText(`Confidence: ${(detection.confidence * 100).toFixed(1)}%`, 20, 85)
        ctx.fillText(`Status: ${isCardDetected ? 'TRACKING' : 'SEARCHING'}`, 20, 110)
      }
      
      if (isStreaming) {
        requestAnimationFrame(drawFrame)
      }
    }
    
    drawFrame()
  }, [detectCard, isStreaming, isCardDetected, screenshotInterval, startRapidScreenshots])

  useEffect(() => {
    // Check for WebAR support
    const checkARSupport = async () => {
      try {
        setError(null)
        
        if (!checkWebARSupport()) {
          setError('WebAR is not supported in this browser')
          return
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setError('Camera access not supported in this browser')
          return
        }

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
  }, [checkWebARSupport, checkCameraPermissions])

  // Initialize overlays when card is detected
  useEffect(() => {
    if (isCardDetected && cardPosition && cardDimensions && overlays.length === 0) {
      initializeOverlays()
    }
  }, [isCardDetected, cardPosition, cardDimensions, overlays.length, initializeOverlays])

  const startAR = async () => {
    if (!videoRef.current) return
    
    try {
      setError(null)
      setIsProcessing(true)
      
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
            videoRef.current.onloadedmetadata = resolve
          }
        })
        
        setIsStreaming(true)
        setIsARActive(true)
        console.log('AR started successfully')
        
        // Start card detection
        processCameraFeed()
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

  const stopAR = useCallback(() => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream
      stream.getTracks().forEach(track => {
        track.stop()
      })
      videoRef.current.srcObject = null
    }
    
    if (screenshotInterval) {
      clearInterval(screenshotInterval)
      setScreenshotInterval(null)
    }
    
    setIsStreaming(false)
    setIsARActive(false)
    setIsCardDetected(false)
    setIsProcessing(false)
    setCardPosition(null)
    setCardDimensions(null)
  }, [screenshotInterval])

  const goBack = () => {
    stopAR()
    onExit()
  }

  if (error) {
    return (
      <div className="ar-mode-container">
        <div className="ar-overlay">
          <h2>AR Not Available</h2>
          <p className="error-message">{error}</p>
          <button onClick={goBack} className="close-button">
            Back to Main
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
            <p>WebAR: {checkWebARSupport() ? '✅ Supported' : '❌ Not Supported'}</p>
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
          Back to Main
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
        
        {/* AR Overlays Container */}
        <div
          ref={overlayContainerRef}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            zIndex: 1002,
            pointerEvents: 'auto'
          }}
        >
          {/* Card Overlays */}
          {overlays.map((overlay) => (
            <AROverlay
              key={overlay.id}
              overlay={overlay}
              onClick={() => toggleOverlay(overlay.id)}
            />
          ))}
          
          {/* Expanded Overlays */}
          {overlays.map((overlay) => 
            overlay.isExpanded ? (
              <ExpandedOverlay
                key={`expanded-${overlay.id}`}
                overlay={overlay}
                onClose={() => toggleOverlay(overlay.id)}
              />
            ) : null
          )}
        </div>
        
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
                background: isCardDetected ? '#00ff00' : '#ffff00',
                animation: 'pulse 2s infinite'
              }} />
              <span style={{ fontWeight: 'bold' }}>
                {isCardDetected ? 'CARD TRACKING' : 'SEARCHING FOR CARD'}
              </span>
            </div>
            <div style={{ fontSize: '12px', lineHeight: '1.4' }}>
              <p><strong>Status:</strong> {isCardDetected ? 'ACTIVE' : 'SCANNING'}</p>
              {scannedCard && (
                <>
                  <p><strong>Card Type:</strong> {scannedCard.cardType?.toUpperCase() || 'UNKNOWN'}</p>
                  <p><strong>Number:</strong> {scannedCard.cardNumber || 'Not detected'}</p>
                  <p><strong>Name:</strong> {scannedCard.cardholderName || 'Not detected'}</p>
                </>
              )}
              <p><strong>Overlays:</strong> {overlays.length} active</p>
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
            <h2>Rupay AR Card Experience</h2>
            <p>Click "Start AR" to begin intelligent card detection</p>
            <div style={{ marginTop: 20, padding: 20, background: 'rgba(255,255,255,0.1)', borderRadius: 8 }}>
              <h3>How It Works:</h3>
              <ul style={{ textAlign: 'left', lineHeight: '1.6' }}>
                <li><strong>Green Dotted Box:</strong> Place your Rupay credit card in this area</li>
                <li><strong>Card Detection:</strong> App automatically detects card presence</li>
                <li><strong>Rupay Recognition:</strong> Identifies Rupay cards specifically</li>
                <li><strong>Interactive Overlays:</strong> Tap bubbles to see card details</li>
                <li><strong>Real-time Updates:</strong> Live information from your card</li>
              </ul>
            </div>
            <div style={{ marginTop: 20, padding: 20, background: 'rgba(255,255,255,0.1)', borderRadius: 8 }}>
              <h3>Available Overlays:</h3>
              <ul style={{ textAlign: 'left', lineHeight: '1.6' }}>
                <li><strong>🎁 Perks:</strong> View card benefits and rewards</li>
                <li><strong>💰 Balance:</strong> Check account balance and limits</li>
                <li><strong>📊 Transactions:</strong> See recent transaction history</li>
                <li><strong>👤 User Details:</strong> View cardholder information</li>
              </ul>
            </div>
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
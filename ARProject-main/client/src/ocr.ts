import Tesseract from 'tesseract.js'

export type OCRResult = {
  rawText: string
  lines: string[]
  parsed: {
    cardNumber?: string
    cardholderName?: string
    bankName?: string
    expiry?: string
    cvv?: string
  }
  confidence: number
  processingTime: number
  errors?: string[]
}

// Enhanced regex patterns for better card detection
const CARD_NUMBER_REGEX = /(?:\d[ -]?){13,19}/
const EXPIRY_REGEX = /(0[1-9]|1[0-2])\s*[\/\-\.]\s*(\d{2,4})/
const BANK_KEYWORDS = /BANK|CARD|CREDIT|FINANCE|CO-OPERATIVE|COOPERATIVE|CORPORATION|AMEX|VISA|MASTERCARD|DISCOVER|CHASE|WELLS|FARGO|CITI|BOA|CAPITAL|ONE/

// Common card number patterns for validation
const CARD_PATTERNS = {
  visa: /^4[0-9]{12}(?:[0-9]{3})?$/,
  mastercard: /^5[1-5][0-9]{14}$/,
  amex: /^3[47][0-9]{13}$/,
  discover: /^6(?:011|5[0-9]{2})[0-9]{12}$/,
  jcb: /^(?:2131|1800|35\d{3})\d{11}$/,
  diners: /^3(?:0[0-5]|[68][0-9])[0-9]{11}$/
}

// Common bank names and variations
const BANK_NAMES = [
  'CHASE', 'WELLS FARGO', 'CITI', 'BANK OF AMERICA', 'CAPITAL ONE',
  'AMERICAN EXPRESS', 'DISCOVER', 'US BANK', 'PNC', 'TD BANK',
  'REGIONS', 'BB&T', 'SUNTRUST', 'KEYBANK', 'FIFTH THIRD',
  'AJAY CO-OPERATIVE', 'AJAY COOPERATIVE', 'AJAY BANK'
]

export async function runOCR(file: File): Promise<OCRResult> {
  const startTime = performance.now()
  const errors: string[] = []
  
  try {
    // Validate file
    if (!file || file.size === 0) {
      throw new Error('Invalid file provided')
    }

    if (file.size > 10 * 1024 * 1024) { // 10MB limit
      throw new Error('File too large. Please use an image under 10MB.')
    }

    // Check file type
    if (!file.type.startsWith('image/')) {
      throw new Error('File must be an image')
    }

    console.log('Starting OCR processing for file:', file.name, 'Size:', file.size, 'Type:', file.type)

    const { data } = await Tesseract.recognize(await file.arrayBuffer(), 'eng', {
      logger: (m) => {
        if (m.status === 'recognizing text') {
          console.log(`OCR Progress: ${Math.round(m.progress * 100)}%`)
        }
      },
      errorHandler: (err) => {
        console.error('OCR Error:', err)
        errors.push(`OCR Error: ${err.message}`)
      }
    })
    
    const rawText = data.text || ''
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .filter((l) => l.length > 2) // Filter out very short lines

    if (lines.length === 0) {
      throw new Error('No text detected in image')
    }

    console.log('OCR completed. Raw text length:', rawText.length, 'Lines:', lines.length)
    console.log('Sample lines:', lines.slice(0, 3))

    const joined = lines.join(' ')
    
    // Enhanced card number detection with better validation
    let cardNumber = (joined.match(CARD_NUMBER_REGEX)?.[0] || '').replace(/[^\d]/g, '')
    
    // Validate card number format and length
    if (cardNumber.length >= 13 && cardNumber.length <= 19) {
      // Check if it matches known card patterns
      const isValidFormat = Object.values(CARD_PATTERNS).some(pattern => pattern.test(cardNumber))
      if (isValidFormat) {
        console.log('Card number matches known pattern')
        cardNumber = cardNumber.replace(/(.{4})/g, '$1 ').trim()
      } else {
        console.log('Card number format not recognized but length is valid')
        cardNumber = cardNumber.replace(/(.{4})/g, '$1 ').trim()
      }
    } else if (cardNumber.length > 0) {
      console.log('Card number length invalid:', cardNumber.length)
      cardNumber = ''
    }

    // Enhanced expiry detection with validation
    const expiryMatch = joined.match(EXPIRY_REGEX)
    let expiry: string | undefined
    if (expiryMatch) {
      const month = parseInt(expiryMatch[1])
      const year = parseInt(expiryMatch[2])
      
      // Basic validation
      if (month >= 1 && month <= 12) {
        const currentYear = new Date().getFullYear()
        const fullYear = year < 100 ? 2000 + year : year
        
        if (fullYear >= currentYear && fullYear <= currentYear + 20) {
          expiry = `${expiryMatch[1]}/${(expiryMatch[2] || '').slice(-2)}`
          console.log('Valid expiry detected:', expiry)
        } else {
          console.log('Expiry year out of range:', fullYear)
        }
      }
    }

    // Enhanced name detection - look for patterns that match cardholder names
    const upperLines = lines.filter((l) => /[A-Z]/.test(l) && l === l.toUpperCase())
    const cardholderName = upperLines.find((l) => {
      const words = l.split(' ')
      return words.length >= 2 && 
             words.length <= 4 && 
             !/BANK|CARD|VALID|THRU|EXP|DATE|CREDIT|DEBIT|PLATINUM|GOLD|SILVER|REWARDS|MEMBER|SINCE|GOOD|THRU|VALID|FROM/.test(l) &&
             words.every(word => word.length > 1) &&
             !/^\d+$/.test(l) // Not just numbers
    })

    // Enhanced bank name detection with fuzzy matching
    let bankName: string | undefined
    const upperJoined = joined.toUpperCase()
    
    // First try exact matches
    bankName = BANK_NAMES.find(name => upperJoined.includes(name))
    
    // If no exact match, try partial matches
    if (!bankName) {
      bankName = upperLines.find((l) => BANK_KEYWORDS.test(l)) || 
                 lines.find((l) => BANK_KEYWORDS.test(l.toUpperCase()))
    }

    // Enhanced CVV detection - look for 3-4 digit numbers, preferably at the end
    const possibleDigits = lines.flatMap((l) => l.split(/\s+/)).filter((t) => /^\d{3,4}$/.test(t))
    const cvv = possibleDigits.reverse().find((t) => t.length === 3 || t.length === 4)

    // Calculate confidence score based on detected elements and quality
    let confidence = 0
    let qualityBonus = 0
    
    // Base confidence from detected elements
    if (cardNumber) {
      confidence += 30
      // Bonus for valid card format
      if (Object.values(CARD_PATTERNS).some(pattern => pattern.test(cardNumber.replace(/\s/g, '')))) {
        qualityBonus += 10
      }
    }
    
    if (cardholderName) confidence += 25
    if (bankName) confidence += 20
    if (expiry) confidence += 15
    if (cvv) confidence += 10

    // Quality bonuses
    if (lines.length >= 5) qualityBonus += 5 // More text lines
    if (rawText.length > 100) qualityBonus += 5 // Longer text
    if (confidence >= 50) qualityBonus += 10 // Multiple elements detected
    
    confidence += qualityBonus
    
    // Cap confidence at 100
    confidence = Math.min(confidence, 100)

    const processingTime = performance.now() - startTime
    
    console.log('OCR processing completed in', processingTime.toFixed(2), 'ms')
    console.log('Final confidence:', confidence)
    console.log('Detected data:', { cardNumber, cardholderName, bankName, expiry, cvv })

    return {
      rawText,
      lines,
      parsed: { 
        cardNumber: cardNumber || undefined, 
        cardholderName, 
        bankName, 
        expiry, 
        cvv 
      },
      confidence,
      processingTime,
      errors: errors.length > 0 ? errors : undefined
    }
    
  } catch (error) {
    const processingTime = performance.now() - startTime
    console.error('OCR processing failed:', error)
    
    return {
      rawText: '',
      lines: [],
      parsed: {},
      confidence: 0,
      processingTime,
      errors: [error instanceof Error ? error.message : 'Unknown error occurred']
    }
  }
} 
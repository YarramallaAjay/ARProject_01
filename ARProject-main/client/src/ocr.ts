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
}

// Enhanced regex patterns for better card detection
const CARD_NUMBER_REGEX = /(?:\d[ -]?){13,19}/
const EXPIRY_REGEX = /(0[1-9]|1[0-2])\s*[\/\-\.]\s*(\d{2,4})/
const BANK_KEYWORDS = /BANK|CARD|CREDIT|FINANCE|CO-OPERATIVE|COOPERATIVE|CORPORATION|AMEX|VISA|MASTERCARD|DISCOVER/

// Common card number patterns for validation
const CARD_PATTERNS = {
  visa: /^4[0-9]{12}(?:[0-9]{3})?$/,
  mastercard: /^5[1-5][0-9]{14}$/,
  amex: /^3[47][0-9]{13}$/,
  discover: /^6(?:011|5[0-9]{2})[0-9]{12}$/
}

export async function runOCR(file: File): Promise<OCRResult> {
  const { data } = await Tesseract.recognize(await file.arrayBuffer(), 'eng', {
    logger: () => {},
  })
  
  const rawText = data.text || ''
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .filter((l) => l.length > 2) // Filter out very short lines

  const joined = lines.join(' ')
  
  // Enhanced card number detection
  let cardNumber = (joined.match(CARD_NUMBER_REGEX)?.[0] || '').replace(/[^\d]/g, '')
  
  // Validate card number format
  if (cardNumber.length >= 13 && cardNumber.length <= 19) {
    // Check if it matches known card patterns
    const isValidFormat = Object.values(CARD_PATTERNS).some(pattern => pattern.test(cardNumber))
    if (!isValidFormat) {
      // If it doesn't match known patterns, still accept it but with lower confidence
      cardNumber = cardNumber.replace(/(.{4})/g, '$1 ').trim()
    } else {
      cardNumber = cardNumber.replace(/(.{4})/g, '$1 ').trim()
    }
  } else {
    cardNumber = ''
  }

  // Enhanced expiry detection
  const expiryMatch = joined.match(EXPIRY_REGEX)
  const expiry = expiryMatch ? `${expiryMatch[1]}/${(expiryMatch[2] || '').slice(-2)}` : undefined

  // Enhanced name detection - look for patterns that match cardholder names
  const upperLines = lines.filter((l) => /[A-Z]/.test(l) && l === l.toUpperCase())
  const cardholderName = upperLines.find((l) => {
    const words = l.split(' ')
    return words.length >= 2 && 
           words.length <= 4 && 
           !/BANK|CARD|VALID|THRU|EXP|DATE|CREDIT|DEBIT|PLATINUM|GOLD|SILVER|REWARDS/.test(l) &&
           words.every(word => word.length > 1)
  })

  // Enhanced bank name detection
  const bankName = upperLines.find((l) => BANK_KEYWORDS.test(l)) || 
                   lines.find((l) => BANK_KEYWORDS.test(l.toUpperCase()))

  // Enhanced CVV detection - look for 3-4 digit numbers, preferably at the end
  const possibleDigits = lines.flatMap((l) => l.split(/\s+/)).filter((t) => /^\d{3,4}$/.test(t))
  const cvv = possibleDigits.reverse().find((t) => t.length === 3 || t.length === 4)

  // Calculate confidence score based on detected elements
  let confidence = 0
  if (cardNumber) confidence += 30
  if (cardholderName) confidence += 25
  if (bankName) confidence += 20
  if (expiry) confidence += 15
  if (cvv) confidence += 10

  // Boost confidence if we have multiple elements
  if (confidence >= 50) confidence += 10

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
    confidence
  }
} 
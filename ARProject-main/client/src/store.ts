import { create } from 'zustand'

export interface ScannedCard {
  cardNumber?: string
  cardholderName?: string
  bankName?: string
  expiry?: string
  cvv?: string
  cardType?: 'rupay' | 'visa' | 'mastercard' | 'amex' | 'discover'
  otherDetails?: string
  metadata?: Record<string, unknown>
}

export interface CardOverlay {
  id: string
  type: 'perks' | 'balance' | 'transactions' | 'userDetails'
  position: { x: number; y: number }
  isVisible: boolean
  isExpanded: boolean
  data?: any
}

export interface AppState {
  // Card detection
  scannedCard?: ScannedCard
  setScannedCard: (card: ScannedCard) => void
  
  // AR overlays
  overlays: CardOverlay[]
  addOverlay: (overlay: CardOverlay) => void
  updateOverlay: (id: string, updates: Partial<CardOverlay>) => void
  removeOverlay: (id: string) => void
  toggleOverlay: (id: string) => void
  
  // AR state
  isARActive: boolean
  setIsARActive: (active: boolean) => void
  
  // Card tracking
  isCardDetected: boolean
  setIsCardDetected: (detected: boolean) => void
  
  // Processing state
  isProcessing: boolean
  setIsProcessing: (processing: boolean) => void
}

export const useApp = create<AppState>()((set, get) => ({
  // Card detection
  scannedCard: undefined,
  setScannedCard: (card) => set({ scannedCard: card }),
  
  // AR overlays
  overlays: [],
  addOverlay: (overlay) => set((state) => ({ 
    overlays: [...state.overlays, overlay] 
  })),
  updateOverlay: (id, updates) => set((state) => ({
    overlays: state.overlays.map(overlay => 
      overlay.id === id ? { ...overlay, ...updates } : overlay
    )
  })),
  removeOverlay: (id) => set((state) => ({
    overlays: state.overlays.filter(overlay => overlay.id !== id)
  })),
  toggleOverlay: (id) => set((state) => ({
    overlays: state.overlays.map(overlay => 
      overlay.id === id ? { ...overlay, isExpanded: !overlay.isExpanded } : overlay
    )
  })),
  
  // AR state
  isARActive: false,
  setIsARActive: (active) => set({ isARActive: active }),
  
  // Card tracking
  isCardDetected: false,
  setIsCardDetected: (detected) => set({ isCardDetected: detected }),
  
  // Processing state
  isProcessing: false,
  setIsProcessing: (processing) => set({ isProcessing: processing }),
})) 
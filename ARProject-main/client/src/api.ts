// API client for Rupay AR Card Scanner
const API_BASE_URL = 'http://localhost:5180/api'

export interface CardPerk {
  id: number
  name: string
  description: string
  icon: string
}

export interface CardBalance {
  currentBalance: number
  availableCredit: number
  creditLimit: number
  dueDate: string
  minimumDue: number
}

export interface CardTransaction {
  id: number
  merchant: string
  amount: number
  date: string
  category: string
}

export interface UserDetails {
  name: string
  cardType: string
  memberSince: string
  status: string
  cardNumber: string
  expiryDate: string
}

export interface CardData {
  perks: CardPerk[]
  balance: CardBalance
  transactions: CardTransaction[]
  userDetails: UserDetails
}

// Fetch card perks
export async function fetchCardPerks(cardType: string = 'rupay'): Promise<CardPerk[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/card/${cardType}/perks`)
    if (!response.ok) {
      throw new Error(`Failed to fetch perks: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching card perks:', error)
    throw error
  }
}

// Fetch card balance
export async function fetchCardBalance(cardType: string = 'rupay'): Promise<CardBalance> {
  try {
    const response = await fetch(`${API_BASE_URL}/card/${cardType}/balance`)
    if (!response.ok) {
      throw new Error(`Failed to fetch balance: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching card balance:', error)
    throw error
  }
}

// Fetch recent transactions
export async function fetchRecentTransactions(cardType: string = 'rupay', limit: number = 5): Promise<CardTransaction[]> {
  try {
    const response = await fetch(`${API_BASE_URL}/card/${cardType}/transactions?limit=${limit}`)
    if (!response.ok) {
      throw new Error(`Failed to fetch transactions: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching transactions:', error)
    throw error
  }
}

// Fetch user details
export async function fetchUserDetails(cardType: string = 'rupay'): Promise<UserDetails> {
  try {
    const response = await fetch(`${API_BASE_URL}/card/${cardType}/user`)
    if (!response.ok) {
      throw new Error(`Failed to fetch user details: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching user details:', error)
    throw error
  }
}

// Fetch all card data
export async function fetchAllCardData(cardType: string = 'rupay'): Promise<CardData> {
  try {
    const response = await fetch(`${API_BASE_URL}/card/${cardType}`)
    if (!response.ok) {
      throw new Error(`Failed to fetch card data: ${response.statusText}`)
    }
    return await response.json()
  } catch (error) {
    console.error('Error fetching all card data:', error)
    throw error
  }
}

// Health check
export async function checkAPIHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`)
    return response.ok
  } catch (error) {
    console.error('API health check failed:', error)
    return false
  }
} 
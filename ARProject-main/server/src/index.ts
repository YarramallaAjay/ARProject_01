import express from 'express'
import cors from 'cors'

const app = express()
app.use(cors())
app.use(express.json())

// Mock data for Rupay card details
const mockCardData = {
  'rupay': {
    perks: [
      { id: 1, name: 'Travel Insurance', description: 'Comprehensive travel coverage', icon: '✈️' },
      { id: 2, name: 'Movie Discounts', description: 'Up to 50% off on movie tickets', icon: '🎬' },
      { id: 3, name: 'Dining Rewards', description: '5% cashback on dining', icon: '🍽️' },
      { id: 4, name: 'Shopping Cashback', description: '3% cashback on online shopping', icon: '🛒' }
    ],
    balance: {
      currentBalance: 45670.50,
      availableCredit: 54329.50,
      creditLimit: 100000.00,
      dueDate: '2024-12-15',
      minimumDue: 5000.00
    },
    transactions: [
      { id: 1, merchant: 'Amazon.in', amount: -1250.00, date: '2024-11-20T14:30:00Z', category: 'shopping' },
      { id: 2, merchant: 'HP Petrol Pump', amount: -2000.00, date: '2024-11-19T18:15:00Z', category: 'fuel' },
      { id: 3, merchant: 'Domino\'s Pizza', amount: -450.00, date: '2024-11-19T13:20:00Z', category: 'food' },
      { id: 4, merchant: 'Netflix', amount: -499.00, date: '2024-11-18T10:00:00Z', category: 'entertainment' },
      { id: 5, merchant: 'Uber', amount: -350.00, date: '2024-11-17T20:45:00Z', category: 'transport' }
    ],
    userDetails: {
      name: 'Rahul Kumar',
      cardType: 'Rupay Credit',
      memberSince: '2022-03-15',
      status: 'Active',
      cardNumber: '6XXXXXXXXXXX1234',
      expiryDate: '12/26'
    }
  }
}

// Routes
app.get('/', (_req, res) => {
  res.type('text/plain').send('Rupay AR Card API Server is running.')
})

// Get card perks
app.get('/api/card/:type/perks', (req, res) => {
  const { type } = req.params
  const cardData = mockCardData[type as keyof typeof mockCardData]
  
  if (!cardData) {
    return res.status(404).json({ error: 'Card type not found' })
  }
  
  res.json(cardData.perks)
})

// Get card balance
app.get('/api/card/:type/balance', (req, res) => {
  const { type } = req.params
  const cardData = mockCardData[type as keyof typeof mockCardData]
  
  if (!cardData) {
    return res.status(404).json({ error: 'Card type not found' })
  }
  
  res.json(cardData.balance)
})

// Get recent transactions
app.get('/api/card/:type/transactions', (req, res) => {
  const { type } = req.params
  const { limit = 5 } = req.query
  const cardData = mockCardData[type as keyof typeof mockCardData]
  
  if (!cardData) {
    return res.status(404).json({ error: 'Card type not found' })
  }
  
  const transactions = cardData.transactions.slice(0, Number(limit))
  res.json(transactions)
})

// Get user details
app.get('/api/card/:type/user', (req, res) => {
  const { type } = req.params
  const cardData = mockCardData[type as keyof typeof mockCardData]
  
  if (!cardData) {
    return res.status(404).json({ error: 'Card type not found' })
  }
  
  res.json(cardData.userDetails)
})

// Get all card data
app.get('/api/card/:type', (req, res) => {
  const { type } = req.params
  const cardData = mockCardData[type as keyof typeof mockCardData]
  
  if (!cardData) {
    return res.status(404).json({ error: 'Card type not found' })
  }
  
  res.json(cardData)
})

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() })
})

const PORT = process.env.PORT || 5180
app.listen(PORT, () => console.log(`Rupay AR Card API Server listening on http://localhost:${PORT}`)) 
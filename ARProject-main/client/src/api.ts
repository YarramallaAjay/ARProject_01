// For now, we'll work without a backend API
// The app will function with local state management only

export type Preset = { id: string; name: string; number: string; theme: string }

// Use environment variable for API base URL, fallback to localhost for development
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5180'
export async function listPresets(): Promise<any[]> {
  // Return empty array since no backend is available
  console.log('Backend not available - using local state only')
  return []
}

export async function savePreset(preset: any): Promise<boolean> {
  // Store in localStorage since no backend is available
  try {
    const existing = JSON.parse(localStorage.getItem('cardPresets') || '[]')
    const updated = [...existing, { ...preset, id: Date.now().toString() }]
    localStorage.setItem('cardPresets', JSON.stringify(updated))
    console.log('Preset saved to localStorage:', preset)
    return true
  } catch (error) {
    console.error('Failed to save preset to localStorage:', error)
    return false
  }
}

export async function loadLocalPresets(): Promise<any[]> {
  try {
    const presets = JSON.parse(localStorage.getItem('cardPresets') || '[]')
    return presets
  } catch (error) {
    console.error('Failed to load presets from localStorage:', error)
    return []
  }
} 
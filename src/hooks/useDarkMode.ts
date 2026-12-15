import { useEffect, useState } from 'react'

const STORAGE_KEY = 'kilavuz-tema'

function readStoredPreference(): 'dark' | 'light' | null {
  try {
    const value = localStorage.getItem(STORAGE_KEY)
    return value === 'dark' || value === 'light' ? value : null
  } catch {
    return null
  }
}

function initialDark(): boolean {
  return (readStoredPreference() ?? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'
}

export function useDarkMode() {
  const [dark, setDark] = useState(initialDark)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    try {
      localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light')
    } catch {
      // koyu mod tercihi hatirlanmazsa sorun degil
    }
  }, [dark])

  return { dark, toggle: () => setDark((value) => !value) }
}

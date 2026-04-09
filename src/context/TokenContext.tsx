import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react'

interface TokenContextValue {
  token: string
  setToken: (token: string) => void
  rememberToken: boolean
  setRememberToken: (remember: boolean) => void
  clearToken: () => void
}

const TokenContext = createContext<TokenContextValue | null>(null)

const STORAGE_KEY = 'gh_stats_token'

export function TokenProvider({ children }: { children: ReactNode }) {
  const [token, setTokenState] = useState('')
  const [rememberToken, setRememberTokenState] = useState(false)

  // Load token from localStorage on mount (client-side only)
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY)
      if (stored) {
        setTokenState(stored)
        setRememberTokenState(true)
      }
    } catch {
      // localStorage not available
    }
  }, [])

  function setToken(newToken: string) {
    setTokenState(newToken)
    if (rememberToken) {
      try {
        if (newToken) {
          localStorage.setItem(STORAGE_KEY, newToken)
        } else {
          localStorage.removeItem(STORAGE_KEY)
        }
      } catch {
        // ignore
      }
    }
  }

  function setRememberToken(remember: boolean) {
    setRememberTokenState(remember)
    try {
      if (remember && token) {
        localStorage.setItem(STORAGE_KEY, token)
      } else if (!remember) {
        localStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // ignore
    }
  }

  function clearToken() {
    setTokenState('')
    try {
      localStorage.removeItem(STORAGE_KEY)
    } catch {
      // ignore
    }
  }

  return (
    <TokenContext.Provider
      value={{ token, setToken, rememberToken, setRememberToken, clearToken }}
    >
      {children}
    </TokenContext.Provider>
  )
}

export function useToken() {
  const ctx = useContext(TokenContext)
  if (!ctx) throw new Error('useToken must be used within TokenProvider')
  return ctx
}

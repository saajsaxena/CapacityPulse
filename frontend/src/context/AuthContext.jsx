
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, TOKEN_KEY } from '../services/api'

const AuthContext = createContext(null)
export const useAuth = () => useContext(AuthContext)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [booting, setBooting] = useState(!!sessionStorage.getItem(TOKEN_KEY))

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY)
    setUser(null)
  }, [])

  useEffect(() => {
    if (!sessionStorage.getItem(TOKEN_KEY)) {
      setBooting(false)
      return
    }

    api.me()
      .then(setUser)
      .catch(() => sessionStorage.removeItem(TOKEN_KEY))
      .finally(() => setBooting(false))
  }, [])

  useEffect(() => {
    window.addEventListener('capacitypulse:unauthorized', logout)
    return () => window.removeEventListener('capacitypulse:unauthorized', logout)
  }, [logout])

  const acceptSession = (data) => {
    sessionStorage.setItem(TOKEN_KEY, data.access_token)
    setUser(data.user)
    return data.user
  }

  const login = async (email, password) =>
    acceptSession(await api.login({ email, password }))

  const register = async (payload) =>
    acceptSession(await api.register(payload))

  return (
    <AuthContext.Provider
      value={{ user, setUser, booting, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  )
}

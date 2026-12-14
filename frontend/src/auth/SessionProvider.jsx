import { useState } from 'react'
import { demoMode, request } from '../api/client.js'
import { SessionContext } from './session.js'

const storageKey = demoMode ? 'biit-demo-session' : 'biit-api-session'

function loadSession() {
  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey))
    return stored?.token && stored?.user ? stored : null
  } catch {
    return null
  }
}

export default function SessionProvider({ children }) {
  const [session, setSession] = useState(loadSession)

  function store(sessionValue) {
    if (sessionValue) sessionStorage.setItem(storageKey, JSON.stringify(sessionValue))
    else sessionStorage.removeItem(storageKey)
    setSession(sessionValue)
  }

  async function login(fields) {
    const result = await request('login', null, fields)
    if (!result?.token || !result?.user?.role) throw new Error('The sign-in response is missing the account or token.')
    store(result)
    return result.user
  }

  function updateUser(details) {
    const { fullName, email } = details
    store({ ...session, user: { ...session.user, fullName, email } })
  }

  return (
    <SessionContext.Provider value={{
      user: session?.user ?? null,
      token: session?.token ?? null,
      login,
      logout: () => store(null),
      updateUser,
    }}>
      {children}
    </SessionContext.Provider>
  )
}

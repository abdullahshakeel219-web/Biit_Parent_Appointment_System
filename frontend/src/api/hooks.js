import { useEffect, useState } from 'react'
import { useSession } from '../auth/session.js'
import { request } from './client.js'

export function useQuery(method, ...args) {
  const { token } = useSession()
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState(null)
  const params = JSON.stringify(args)
  const key = JSON.stringify([method, params, version, token])

  useEffect(() => {
    if (!method) return
    let current = true
    request(method, token, ...JSON.parse(params)).then(
      (data) => { if (current) setResult({ key, data }) },
      (error) => { if (current) setResult({ key, error: error.message }) },
    )
    return () => { current = false }
  }, [key, method, params, token])

  const matching = result?.key === key ? result : null
  return { data: matching?.data, error: matching?.error, loading: Boolean(method && !matching), reload: () => setVersion((number) => number + 1) }
}

export function useAction() {
  const { token } = useSession()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function run(work) {
    setPending(true)
    setError('')
    try {
      await work((method, ...args) => request(method, token, ...args))
    } catch (failure) {
      setError(failure.message)
    } finally {
      setPending(false)
    }
  }
  return { run, pending, error }
}

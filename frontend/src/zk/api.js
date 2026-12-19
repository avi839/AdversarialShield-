import { useEffect, useState } from 'react'

export const API = 'http://localhost:8000'

export function useBackendStatus() {
  const [up, setUp] = useState(null)
  useEffect(() => {
    let alive = true
    fetch(`${API}/api/status`)
      .then((r) => alive && setUp(r.ok))
      .catch(() => alive && setUp(false))
    return () => {
      alive = false
    }
  }, [])
  return [up, setUp]
}

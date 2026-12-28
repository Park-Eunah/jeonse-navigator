import { useEffect, useState } from 'react'
import { getSession } from './api.js'

// 주소에 있는 상담을 서버에서 불러온다. 새 상담('new')이면 아직 불러올 것이 없다
export function useSession(id) {
  const [session, setSession] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (id === 'new') return undefined
    let ignore = false
    getSession(id)
      .then((data) => !ignore && setSession(data))
      .catch((failure) => !ignore && setError(failure))
    return () => {
      ignore = true
    }
  }, [id])

  return { session, setSession, error }
}

import { useEffect, useState } from 'react'
import { getConsultation } from './api.js'

// 주소에 있는 상담을 서버에서 불러온다
export function useConsultation(id) {
  const [consultation, setConsultation] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    let ignore = false
    getConsultation(id)
      .then((data) => !ignore && setConsultation(data))
      .catch((failure) => !ignore && setError(failure))
    return () => {
      ignore = true
    }
  }, [id])

  return { consultation, setConsultation, error }
}

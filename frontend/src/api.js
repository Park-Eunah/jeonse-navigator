// FastAPI 서버를 부르는 함수 모음

import { fitPhoto } from './photo.js'

async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, options)
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    const error = new Error(
      typeof data?.detail === 'string' ? data.detail : '서버에 연결하지 못했어요.',
    )
    error.status = response.status
    throw error
  }
  return response.status === 204 ? null : response.json()
}

function send(method, path, body) {
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

export const getHealth = () => request('/health')

export async function readDocument(kind, file, signal) {
  const form = new FormData()
  form.append('kind', kind)
  form.append('file', await fitPhoto(file))
  return request('/documents/read', { method: 'POST', body: form, signal })
}

export const listConsultations = () => request('/consultations')
export const getConsultation = (id) => request(`/consultations/${id}`)
export const createConsultation = (facts) => send('POST', '/consultations', facts)
export const updateFacts = (id, facts) => send('PUT', `/consultations/${id}/facts`, facts)
export const deleteConsultation = (id) => request(`/consultations/${id}`, { method: 'DELETE' })
export const askQuestion = (id, text) => send('POST', `/consultations/${id}/messages`, { text })
export const getSummary = (id) => request(`/consultations/${id}/summary`)
export const summaryPdfUrl = (id) => `/api/consultations/${id}/summary.pdf`

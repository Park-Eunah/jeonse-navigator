// 팀원이 만든 서버(backend/)를 부르는 함수 모음. 주소와 값의 설명은 backend/docs/API.md에 있다

import { fitPhoto } from './photo.js'

// 로그인이 없어서, 브라우저마다 짐작할 수 없는 이름표를 하나 만들어 내 상담을 구분한다
function getUserId() {
  let id = localStorage.getItem('user_id')
  if (!id) {
    id = crypto.randomUUID()
    localStorage.setItem('user_id', id)
  }
  return id
}

const USER_ID = getUserId()
const ME = `user_id=${USER_ID}`

async function request(path, options) {
  const response = await fetch(path, options)
  const data = await response.json().catch(() => null)
  if (!response.ok || data === null) {
    const error = new Error(
      typeof data?.detail === 'string' ? data.detail : '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요.',
    )
    error.status = response.status
    throw error
  }
  return data
}

// 상황은 사용자가 확인 버튼을 눌렀을 때만 보낸다. 그래서 상황이 있으면 confirmed도 함께 보낸다
function post(path, { situation, sessionId, ...body }) {
  return request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...body,
      user_id: USER_ID,
      ...(sessionId && { session_id: sessionId }),
      ...(situation && { situation, confirmed: true }),
    }),
  })
}

export async function readDocument(file, signal) {
  const form = new FormData()
  form.append('photo', await fitPhoto(file))
  return request('/documents/read', { method: 'POST', body: form, signal })
}

export const makeGuide = (situation, sessionId) => post('/guide', { situation, sessionId })
export const askQuestion = (question, { sessionId, situation }) =>
  post('/chat', { question, sessionId, situation })

export const getMemory = () => request(`/users/${USER_ID}/memory`)
export const listSessions = () => request(`/sessions?${ME}`)
export const getSession = (id) => request(`/sessions/${id}?${ME}`)
export const endSession = (id) => request(`/sessions/${id}/end?${ME}`, { method: 'POST' })
export const reportUrl = (id) => `/sessions/${id}/report?${ME}`
export const deleteSession = (id) => request(`/sessions/${id}?${ME}`, { method: 'DELETE' })
export const deleteAll = () => request(`/users/${USER_ID}`, { method: 'DELETE' })

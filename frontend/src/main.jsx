import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { getHealth } from './api.js'
import { EMPTY_DRAFT } from './draft.js'
import Chat from './pages/Chat.jsx'
import Confirm from './pages/Confirm.jsx'
import Start from './pages/Start.jsx'
import Summary from './pages/Summary.jsx'
import Todo from './pages/Todo.jsx'
import Upload from './pages/Upload.jsx'
import './styles.css'

function App() {
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [demo, setDemo] = useState(false) // API 키가 없어 예시 값을 쓰는 상태
  const { pathname } = useLocation()

  useEffect(() => {
    getHealth()
      .then((health) => setDemo(!health.npu_configured))
      .catch(() => {}) // 서버가 꺼져 있으면 각 화면이 오류를 보여준다
  }, [])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  const shared = { draft, setDraft, demo }
  return (
    <Routes>
      <Route path="/" element={<Start {...shared} />} />
      <Route path="/upload" element={<Upload {...shared} />} />
      <Route path="/confirm" element={<Confirm {...shared} />} />
      <Route path="/consultations/:id" element={<Todo {...shared} />} />
      <Route path="/consultations/:id/chat" element={<Chat {...shared} />} />
      <Route path="/consultations/:id/summary" element={<Summary {...shared} />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

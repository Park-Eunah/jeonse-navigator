import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { listConsultations } from '../api.js'
import { TopBar } from '../components.jsx'
import { EMPTY_DRAFT } from '../draft.js'

const ROUTE = ['임차권등기 신청', '등기 확인', '이사', '보증금 청구']

function shortDate(value) {
  const date = new Date(value)
  return `${date.getMonth() + 1}월 ${date.getDate()}일`
}

export default function Start({ setDraft, demo }) {
  const navigate = useNavigate()
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    listConsultations()
      .then(setItems)
      .catch((failure) => setError(failure.message))
  }, [])

  function start() {
    setDraft(EMPTY_DRAFT)
    navigate('/upload')
  }

  return (
    <div className="page white">
      <TopBar demo={demo} />
      <main className="start">
        <section className="hero">
          <h1 className="display">
            보증금을 못 받았다면,
            <br />
            이사하기 전에
            <br />
            <mark>순서</mark>부터 확인하세요
          </h1>
          <p>
            계약서와 등기부등본 사진을 올리면 지금 할 일, 주의할 일, 필요한 서류를 법령과 판례
            근거와 함께 알려드려요.
          </p>
          <button className="button large" onClick={start}>
            내 상황 확인하기
          </button>
          <ol className="journey">
            {ROUTE.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ol>
          <p className="small">법률 자문을 대신하지 않아요.</p>
        </section>

        <section className="history">
          <h2>지난 상담 이어하기</h2>
          {error && <p className="error">{error}</p>}
          {items?.length === 0 && <p className="muted ruled">아직 저장된 상담이 없어요.</p>}
          {items?.length > 0 && (
            <ul>
              {items.map((item) => (
                <li key={item.id}>
                  <div>
                    <strong>{item.title}</strong>
                    <span className="small muted">
                      {shortDate(item.updated_at)} · 질문 {item.question_count}개
                    </span>
                  </div>
                  <Link
                    className="button secondary"
                    to={`/consultations/${item.id}/chat`}
                    aria-label={`${item.title} 이어하기`}
                  >
                    이어하기
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}

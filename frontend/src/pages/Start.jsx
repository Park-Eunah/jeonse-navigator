import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { deleteAll, getMemory, listSessions } from '../api.js'
import { Dialog, HistorySkeleton, TopBar } from '../components.jsx'
import { draftFromSituation, EMPTY_DRAFT } from '../draft.js'
import { describeLine } from '../situation.js'

const ROUTE = ['내용증명', '임차권등기', '지급명령·소송', '강제집행']

function shortDate(value) {
  const date = new Date(value)
  return `${date.getMonth() + 1}월 ${date.getDate()}일`
}

// 가장 최근 상담의 요약과 상황
function Last({ memory, onStart }) {
  const situation = memory.situation_to_confirm?.situation
  return (
    <section className="last">
      <h2>지난번에 이렇게 상담했어요</h2>
      {situation && <p>{describeLine(situation)}</p>}
      <ul>
        {memory.summary.map(({ question, answer }, index) => (
          <li key={index}>
            <strong>{question}</strong>
            <span className="muted">{answer}</span>
          </li>
        ))}
      </ul>
      {situation && (
        <>
          <p>지금도 상황이 같나요? 새 상담에서 확인하고 고칠 수 있어요.</p>
          <button className="button secondary" onClick={() => onStart(situation)}>
            이 상황으로 새 상담
          </button>
        </>
      )}
    </section>
  )
}

export default function Start({ setDraft }) {
  const navigate = useNavigate()
  const [memory, setMemory] = useState(null)
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    Promise.all([getMemory(), listSessions()])
      .then(([last, sessions]) => {
        setMemory(last)
        setItems(sessions)
      })
      .catch((failure) => setError(failure.message))
  }, [])

  function start() {
    setDraft(EMPTY_DRAFT)
    navigate('/upload')
  }

  function startFromLast(situation) {
    setDraft(draftFromSituation(situation, null))
    navigate('/upload')
  }

  async function removeAll() {
    try {
      await deleteAll()
      setItems([])
      setMemory(null)
      setDraft(EMPTY_DRAFT)
    } catch (failure) {
      setError(failure.message)
    }
    setDeleting(false)
  }

  return (
    <div className="page white">
      <TopBar />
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
          <Link className="ask-now" to="/consultations/new/chat">
            서류 없이 바로 질문하기
          </Link>
          <ol className="journey">
            {ROUTE.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ol>
          <p className="small">법률 자문을 대신하지 않아요.</p>
        </section>

        <section className="history">
          {memory?.session_id && <Last memory={memory} onStart={startFromLast} />}
          <h2>지난 상담 이어하기</h2>
          {error && <p className="error">{error}</p>}
          {!items && !error && <HistorySkeleton />}
          {items?.length === 0 && <p className="muted ruled">아직 저장된 상담이 없어요.</p>}
          {items?.length > 0 && (
            <ul>
              {items.map((item) => (
                <li key={item.session_id}>
                  <div>
                    <strong>{item.title}</strong>
                    <span className="small muted">
                      {shortDate(item.updated_at)} · 대화 {item.message_count}개
                      {item.ended_at && ' · 끝난 상담'}
                    </span>
                  </div>
                  <Link
                    className="button secondary"
                    to={`/consultations/${item.session_id}/chat`}
                    aria-label={`${item.title} ${item.ended_at ? '보기' : '이어하기'}`}
                  >
                    {item.ended_at ? '보기' : '이어하기'}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {items?.length > 0 && (
            <button className="link" onClick={() => setDeleting(true)}>
              내 기록 모두 지우기
            </button>
          )}
        </section>
      </main>

      {deleting && (
        <Dialog
          title="상담 기록을 모두 지울까요?"
          onClose={() => setDeleting(false)}
          actions={
            <>
              <button className="button secondary" onClick={() => setDeleting(false)}>
                취소
              </button>
              <button className="button warn" onClick={removeAll}>
                모두 지우기
              </button>
            </>
          }
        >
          이 브라우저에서 한 상담이 모두 지워지고, 되돌릴 수 없어요.
        </Dialog>
      )}
    </div>
  )
}

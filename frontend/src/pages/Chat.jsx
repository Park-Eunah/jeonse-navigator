import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { askQuestion } from '../api.js'
import { Dialog, Notice, TopBar } from '../components.jsx'
import { useConsultation } from '../useConsultation.js'

function Answer({ message }) {
  const found = message.sources.length > 0
  return (
    <div className="answer">
      <h2>{found ? <mark>{message.conclusion}</mark> : message.conclusion}</h2>
      {message.body && <p>{message.body}</p>}
      {found && (
        <ul>
          {message.sources.map((source, index) => (
            <li key={source.id}>
              <span className="ref">{index + 1}</span>
              <a href={source.url} target="_blank" rel="noreferrer" title={source.quote}>
                {source.title}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default function Chat({ demo }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { consultation, setConsultation, error: loadError } = useConsultation(id)
  const [text, setText] = useState(null) // null이면 아직 손대지 않은 상태
  const [pending, setPending] = useState('') // 답을 기다리거나 답을 못 받은 질문
  const [error, setError] = useState(null)
  const [ending, setEnding] = useState(false)
  const bottom = useRef(null)

  const messages = consultation?.messages ?? []
  // 2번 화면에 적은 궁금한 점은 첫 질문으로 미리 채워 둔다
  const value = text ?? (messages.length === 0 ? (consultation?.facts.question ?? '') : '')

  useEffect(() => {
    if (pending) bottom.current?.scrollIntoView({ block: 'end' })
  }, [pending, error])

  async function ask(question) {
    setPending(question)
    setError(null)
    setText('')
    try {
      const reply = await askQuestion(id, question)
      setConsultation((old) => ({
        ...old,
        messages: [...old.messages, { role: 'user', text: question }, reply],
      }))
      setPending('')
    } catch (failure) {
      setError(failure)
    }
  }

  function submit(event) {
    event.preventDefault()
    const question = value.trim()
    if (question && (!pending || error)) ask(question)
  }

  return (
    <div className="page white">
      <TopBar step={4} demo={demo} />
      <main className="chat">
        <aside>
          <h2>내 상황</h2>
          <dl>
            {consultation?.situation.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          <div className="stack">
            <button className="button secondary" onClick={() => navigate(`/consultations/${id}`)}>
              할 일 다시 보기
            </button>
            <button className="button warn" onClick={() => setEnding(true)}>
              상담 종료
            </button>
          </div>
        </aside>

        <div className="talk">
          <h1>추가 질문</h1>
          {loadError && <p className="error">{loadError.message}</p>}
          {messages.map((message, index) =>
            message.role === 'user' ? (
              <p key={index} className="mine">
                {message.text}
              </p>
            ) : (
              <Answer key={index} message={message} />
            ),
          )}
          {pending && <p className="mine">{pending}</p>}
          {pending && !error && (
            <p className="muted" role="status">
              근거를 찾고 있어요.
            </p>
          )}
          {error && (
            <Notice
              title={error.status === 503 ? '아직 답할 수 없어요' : '답변을 받지 못했어요'}
              actions={
                <button className="button secondary" onClick={() => ask(pending)}>
                  다시 시도
                </button>
              }
            >
              {error.status === 503
                ? error.message
                : '질문은 그대로 남아 있어요. 잠시 뒤 다시 시도해 주세요.'}
            </Notice>
          )}
          <form ref={bottom} onSubmit={submit}>
            <input
              aria-label="이어서 질문하기"
              maxLength={1000}
              value={value}
              placeholder="예: 신청 비용은 집주인에게 받을 수 있나요?"
              onChange={(event) => setText(event.target.value)}
            />
            <button className="button" disabled={!consultation || (Boolean(pending) && !error)}>
              보내기
            </button>
          </form>
        </div>
      </main>

      {ending && (
        <Dialog
          title="상담을 끝낼까요?"
          onClose={() => setEnding(false)}
          actions={
            <>
              <button className="button secondary" onClick={() => setEnding(false)}>
                계속 질문하기
              </button>
              <button className="button" onClick={() => navigate(`/consultations/${id}/summary`)}>
                끝내고 요약 받기
              </button>
            </>
          }
        >
          대화 내용을 요약해 PDF로 만들어요. 대화는 저장돼서 나중에 이어갈 수 있어요.
        </Dialog>
      )}
    </div>
  )
}

import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Answer } from '../answer.jsx'
import { askQuestion, endSession } from '../api.js'
import { ConfirmAgain, Dialog, Notice, TopBar } from '../components.jsx'
import { draftFromSituation } from '../draft.js'
import { findGuide, readReply } from '../reply.js'
import { describe } from '../situation.js'
import { useSession } from '../useSession.js'

const NEW = { situation: {}, messages: [], ended_at: null, needs_confirm: false }

export default function Chat({ draft, setDraft }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const isNew = id === 'new' // 아직 저장되지 않은 새 상담. 첫 답을 받으면 상담 번호가 생긴다
  const { session: saved, setSession, error: loadError } = useSession(id)
  const session = isNew ? NEW : saved
  const [text, setText] = useState(null) // null이면 아직 손대지 않은 상태
  const [pending, setPending] = useState('') // 답을 기다리거나 답을 못 받은 질문
  const [error, setError] = useState(null)
  const [suggested, setSuggested] = useState(null) // 서버가 다시 확인해 달라고 보낸 지난 상황
  const [confirmed, setConfirmed] = useState(null) // 사용자가 맞다고 한 지난 상황. 다음 질문과 함께 보낸다
  const [ending, setEnding] = useState(false)
  const [endError, setEndError] = useState('')
  const latest = useRef(null) // 가장 최근 질문. 물어본 뒤에 화면을 여기로 옮긴다
  const hasAsked = useRef(false)

  const messages = session?.messages ?? []
  const asked = messages.some(({ question }) => question !== null)
  const ended = Boolean(session?.ended_at)
  // 서류를 확인하지 않고 바로 질문한 상담에는 '할 일 보기'에 보여 줄 안내가 없다
  const guided = Boolean(session && findGuide(session))
  const old = session?.needs_confirm ? session.situation : suggested
  const toConfirm = !confirmed && !ended ? old : null
  const situation = describe(confirmed ?? session?.situation ?? {})
  const busy = Boolean(pending) && !error
  // 2번 화면에 적은 궁금한 점은 첫 질문으로 미리 채워 둔다
  const value = text ?? (!asked && draft.id === id ? draft.answers.question : '')

  useEffect(() => {
    if (pending) hasAsked.current = true
    if (hasAsked.current) latest.current?.scrollIntoView({ block: 'start' })
  }, [pending, error])

  async function ask(question) {
    setPending(question)
    setError(null)
    setText('')
    try {
      const reply = await askQuestion(question, {
        sessionId: isNew ? null : id,
        situation: confirmed,
      })
      if (reply.session_id === null) throw new Error('그사이에 상담이 끝났거나 지워졌어요.')
      const message = { question, understood_question: reply.understood_question, reply }
      const before = session
      setSession({
        ...before,
        ...(confirmed && { situation: confirmed, needs_confirm: false }),
        messages: [...before.messages, message],
      })
      setSuggested(reply.situation_to_confirm?.situation ?? null)
      setConfirmed(null)
      setPending('')
      if (isNew) navigate(`/consultations/${reply.session_id}/chat`, { replace: true })
    } catch (failure) {
      setError(failure)
    }
  }

  function submit(event) {
    event.preventDefault()
    const question = value.trim()
    if (question && !busy) ask(question)
  }

  function edit(known) {
    setDraft(draftFromSituation(known, isNew ? null : id))
    navigate('/upload')
  }

  async function end() {
    try {
      await endSession(id)
      navigate(`/consultations/${id}/summary`)
    } catch (failure) {
      setEnding(false)
      setEndError(failure.message)
    }
  }

  return (
    <div className="page white">
      <TopBar step={guided ? 4 : undefined} />
      <main className="chat">
        <aside>
          <h2>내 상황</h2>
          {session && situation.length === 0 && <p className="muted">아직 확인한 상황이 없어요.</p>}
          {situation.length > 0 && (
            <dl>
              {situation.map((row) => (
                <div key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {session && (
            <div className="stack">
              {guided && (
                <button
                  className="button secondary"
                  onClick={() => navigate(`/consultations/${id}`)}
                >
                  할 일 보기
                </button>
              )}
              {!guided && !ended && (
                <button
                  className="button secondary"
                  disabled={busy}
                  onClick={() => edit(confirmed ?? session.situation)}
                >
                  내 상황 알려주기
                </button>
              )}
              {isNew ? null : ended ? (
                <button
                  className="button secondary"
                  onClick={() => navigate(`/consultations/${id}/summary`)}
                >
                  요약 보기
                </button>
              ) : (
                <button
                  className="button warn"
                  disabled={busy}
                  onClick={() => setEnding(true)}
                >
                  상담 종료
                </button>
              )}
              {endError && <p className="error">{endError}</p>}
            </div>
          )}
        </aside>

        <div className="talk">
          <h1>{session && !guided ? '바로 질문하기' : '추가 질문'}</h1>
          {loadError && <p className="error">{loadError.message}</p>}
          {messages.map(({ question, understood_question: understood, reply }, index) =>
            // 먼저 받은 안내는 '할 일 보기'에 있어서 여기에는 넣지 않는다
            question === null ? null : (
              <div
                key={index}
                className="turn"
                ref={index === messages.length - 1 && !pending ? latest : null}
              >
                <p className="mine">{question}</p>
                <Answer
                  reply={readReply(reply)}
                  asked={question}
                  understood={understood}
                  onChoose={index === messages.length - 1 && !pending && !ended ? ask : null}
                />
              </div>
            ),
          )}
          {pending && (
            <div className="turn" ref={latest}>
              <p className="mine">{pending}</p>
              {busy && (
                <p className="muted" role="status">
                  근거를 찾고 있어요.
                </p>
              )}
            </div>
          )}
          {asked && (
            <p className="small muted">괄호 안의 용어 풀이는 이해를 돕기 위한 설명이에요.</p>
          )}
          {toConfirm && !busy && (
            <ConfirmAgain
              situation={toConfirm}
              onConfirm={() => setConfirmed(toConfirm)}
              onEdit={() => edit(toConfirm)}
            />
          )}
          {confirmed && !busy && (
            <p className="muted" role="status">
              확인했어요. 다음 질문부터 이 상황에 맞춰 답할게요.
            </p>
          )}
          {error && (
            <Notice
              title="답변을 받지 못했어요"
              actions={
                <button className="button secondary" onClick={() => ask(pending)}>
                  다시 시도
                </button>
              }
            >
              {error.message}
            </Notice>
          )}
          {ended && (
            <Notice
              title="끝난 상담이에요"
              actions={
                <button
                  className="button secondary"
                  onClick={() => navigate('/consultations/new/chat')}
                >
                  새 상담에서 질문하기
                </button>
              }
            >
              더 질문할 수는 없지만 내용은 계속 볼 수 있어요. 새 상담에서 “지난번에 이어서”라고
              물으면 가장 최근 상담을 이어 가요.
            </Notice>
          )}
          {!ended && (
            <form onSubmit={submit}>
              <div className="ask-box">
                <input
                  aria-label="이어서 질문하기"
                  maxLength={1000}
                  value={value}
                  placeholder="예: 신청 비용은 집주인에게 받을 수 있나요?"
                  onChange={(event) => setText(event.target.value)}
                />
                <button className="button" disabled={!session || busy}>
                  보내기
                </button>
              </div>
            </form>
          )}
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
              <button className="button" onClick={end}>
                끝내고 요약 받기
              </button>
            </>
          }
        >
          대화 내용을 요약해 PDF로 만들어요. 끝낸 상담에는 더 질문할 수 없고, 되돌릴 수 없어요.
        </Dialog>
      )}
    </div>
  )
}

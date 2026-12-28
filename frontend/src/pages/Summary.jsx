import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { deleteSession, reportUrl } from '../api.js'
import { Dialog, TopBar } from '../components.jsx'
import { EMPTY_DRAFT } from '../draft.js'
import { formatDate } from '../format.js'
import { findGuide, readReply, sourceTitle } from '../reply.js'
import { describeLine } from '../situation.js'
import { useSession } from '../useSession.js'

// 저장된 상담에서 화면에 보여 줄 요약을 만든다. 자세한 내용은 PDF에 있다
function summarize(session) {
  const saved = findGuide(session)
  const guide = saved && readReply(saved)
  const sources = session.messages.flatMap(({ reply }) => reply.sources.map(sourceTitle))
  return {
    date: formatDate(session.ended_at.slice(0, 10)),
    situation: describeLine(session.situation),
    steps: guide?.steps ?? [],
    questions: session.messages
      .filter(({ question }) => question !== null)
      .map(({ question, reply }) => ({ question, answer: readReply(reply).summary.text })),
    sources: [...new Set(sources)],
  }
}

export default function Summary({ setDraft }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session, error: loadError } = useSession(id)
  const [deleteError, setDeleteError] = useState('')
  const [deleting, setDeleting] = useState(false)

  if (session && !session.ended_at) return <Navigate to={`/consultations/${id}/chat`} replace />
  const summary = session && summarize(session)
  const error = deleteError || loadError?.message

  async function remove() {
    try {
      await deleteSession(id)
      setDraft(EMPTY_DRAFT)
      navigate('/', { replace: true })
    } catch (failure) {
      setDeleting(false)
      setDeleteError(failure.message)
    }
  }

  return (
    <div className="page desk-color">
      <TopBar />
      <main className="summary">
        <section className="summary-info">
          <h1 className="display">
            상담 내용을
            <br />
            요약했어요
          </h1>
          <p>법원이나 상담 기관에 갈 때 보여주세요.</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {summary && (
            <a className="button large" href={reportUrl(id)} download>
              요약 PDF 받기
            </a>
          )}
          <div className="saved">
            <p>대화 내용은 저장됐어요.</p>
            <div className="actions">
              <button
                className="button secondary"
                onClick={() => navigate(`/consultations/${id}/chat`)}
              >
                대화 보기
              </button>
              <button className="button secondary" onClick={() => navigate('/')}>
                처음으로
              </button>
              <button className="button warn" onClick={() => setDeleting(true)}>
                이 대화 삭제
              </button>
            </div>
          </div>
        </section>

        {summary && (
          <article className="document">
            <header>
              <h2>상담 요약</h2>
              <p className="muted">
                전세보증금 반환 절차 내비게이터
                <br />
                {summary.date}
              </p>
            </header>
            {summary.situation && (
              <section>
                <h3>내 상황</h3>
                <p>{summary.situation}</p>
              </section>
            )}
            {summary.steps.length > 0 && (
              <section>
                <h3>할 일 순서</h3>
                {summary.steps.map(({ key, title }, index) => (
                  <p key={key}>
                    {index + 1}. {title}
                  </p>
                ))}
              </section>
            )}
            {summary.questions.length > 0 && (
              <section>
                <h3>질문과 답</h3>
                {summary.questions.map(({ question, answer }, index) => (
                  <p key={index}>
                    {question} {answer}
                  </p>
                ))}
              </section>
            )}
            <footer className="muted">
              근거: {summary.sources.join(', ')}
              <br />
              법률 자문이 아닌 참고 자료예요.
            </footer>
          </article>
        )}
      </main>

      {deleting && (
        <Dialog
          title="이 대화를 삭제할까요?"
          onClose={() => setDeleting(false)}
          actions={
            <>
              <button className="button secondary" onClick={() => setDeleting(false)}>
                취소
              </button>
              <button className="button warn" onClick={remove}>
                삭제하기
              </button>
            </>
          }
        >
          삭제하면 되돌릴 수 없어요.
        </Dialog>
      )}
    </div>
  )
}

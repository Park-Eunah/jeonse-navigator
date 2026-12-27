import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { deleteConsultation, getSummary, summaryPdfUrl } from '../api.js'
import { Dialog, TopBar } from '../components.jsx'
import { EMPTY_DRAFT } from '../draft.js'

export default function Summary({ setDraft, demo }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    getSummary(id)
      .then(setSummary)
      .catch((failure) => setError(failure.message))
  }, [id])

  async function remove() {
    try {
      await deleteConsultation(id)
      setDraft(EMPTY_DRAFT)
      navigate('/', { replace: true })
    } catch (failure) {
      setDeleting(false)
      setError(failure.message)
    }
  }

  return (
    <div className="page desk-color">
      <TopBar demo={demo} />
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
            <a className="button large" href={summaryPdfUrl(id)} download>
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
                대화로 돌아가기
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
            <section>
              <h3>내 상황</h3>
              <p>{summary.situation}</p>
            </section>
            <section>
              <h3>할 일</h3>
              {summary.todos.map((todo, index) => (
                <p key={todo}>
                  {index + 1}. {todo}
                </p>
              ))}
            </section>
            {summary.documents && (
              <section>
                <h3>필요한 서류</h3>
                <p>{summary.documents}</p>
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

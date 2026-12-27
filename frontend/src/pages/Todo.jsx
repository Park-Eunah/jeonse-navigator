import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Notice, TopBar } from '../components.jsx'
import { draftFromConsultation } from '../draft.js'
import { useConsultation } from '../useConsultation.js'

function Refs({ numbers, selected, onSelect }) {
  return numbers.map((number) => (
    <button
      key={number}
      className="ref"
      aria-label={`근거 ${number} 보기`}
      aria-pressed={selected === number}
      onClick={() => onSelect(number)}
    >
      {number}
    </button>
  ))
}

function Source({ source, title }) {
  return (
    <section className="source" aria-live="polite">
      <h2>{title}</h2>
      <strong>{source.title}</strong>
      <span className="small muted">{source.date}</span>
      <p>“{source.quote}”</p>
      <a href={source.url} target="_blank" rel="noreferrer">
        원문 열기
      </a>
    </section>
  )
}

function Checked({ rows, onEdit }) {
  return (
    <section className="checked" aria-label="확인한 내용">
      <dl>
        {rows.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <button className="link" onClick={onEdit}>
        고치기
      </button>
    </section>
  )
}

function MainPlan({ plan, onEdit }) {
  const [selected, setSelected] = useState(3)
  const refs = { selected, onSelect: setSelected }
  return (
    <>
      <section className="band">
        <h1 className="display">
          아직 이사하지 마세요.
          <br />
          <mark>임차권등기</mark>가 먼저예요.
        </h1>
        <p>
          등기 전에 집을 비우면 새 집주인 등에게 보증금을 주장할 힘(대항력)을 잃을 수 있어요.
          <br />
          나중에 등기해도 예전 순위로 되돌아가지 않아요.
        </p>
      </section>
      <Checked rows={plan.checked} onEdit={onEdit} />

      <div className="plan">
        <div>
          <ol className="steps">
            {plan.steps.map((step, index) => (
              <li key={step.title}>
                {index === 0 && <span className="now-tag">지금 할 일</span>}
                <div className="step-title">
                  <h2>
                    {index + 1}. {step.title}
                  </h2>
                  <Refs numbers={step.refs} {...refs} />
                </div>
                <p>{step.body}</p>
              </li>
            ))}
          </ol>
          <section className="cautions">
            <h2>주의할 일</h2>
            {plan.cautions.map((caution) => (
              <div key={caution.body}>
                <p>{caution.body}</p>
                <Refs numbers={caution.refs} {...refs} />
              </div>
            ))}
          </section>
        </div>

        <div>
          <section className="needed">
            <div className="needed-title">
              <h2>신청에 필요한 서류</h2>
              <Refs numbers={plan.documents_refs} {...refs} />
            </div>
            {plan.documents.map(({ name, note }) => (
              <label key={name}>
                <input type="checkbox" />
                <span>
                  <strong>{name}</strong>
                  {note && <span className="small muted">{note}</span>}
                </span>
              </label>
            ))}
          </section>
          <Source source={plan.sources[selected - 1]} title={`근거 ${selected}`} />
        </div>
      </div>
    </>
  )
}

function AlertPlan({ plan, onEdit, onAction }) {
  const buttons = { edit_facts: '만기일 고치기', edit_answers: '답변 고치기', ask: '질문하기' }
  return (
    <>
      <section className="band">
        <h1 className="display">{plan.alerts[0].title}</h1>
      </section>
      <Checked rows={plan.checked} onEdit={onEdit} />
      <div className="alerts">
        {plan.alerts.map((alert, index) => (
          <Notice
            key={alert.kind}
            danger
            title={index === 0 ? '왜 그런가요?' : alert.title}
            actions={
              <button className="button secondary" onClick={() => onAction(alert.action)}>
                {buttons[alert.action]}
              </button>
            }
          >
            <p>{alert.body}</p>
            {alert.sources.map((source) => (
              <Source key={source.id} source={source} title="근거" />
            ))}
          </Notice>
        ))}
      </div>
    </>
  )
}

export default function Todo({ draft, setDraft, demo }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { consultation, error } = useConsultation(id)

  function edit(path) {
    // 방금 올린 사진이 있으면 그대로 두고, 아니면 저장된 값으로 채운다
    if (draft.id !== id) setDraft(draftFromConsultation(consultation))
    navigate(path)
  }

  function act(action) {
    if (action === 'edit_facts') edit('/confirm')
    else if (action === 'edit_answers') edit('/upload')
    else navigate(`/consultations/${id}/chat`)
  }

  const Plan = consultation?.plan.alerts.length > 0 ? AlertPlan : MainPlan
  return (
    <div className="page white">
      <TopBar step={3} demo={demo} />
      <main>
        {error && <p className="error load-error">{error.message}</p>}
        {consultation && (
          <>
            <Plan plan={consultation.plan} onEdit={() => edit('/confirm')} onAction={act} />
            <section className="ask-more">
              <h2>더 궁금한 점이 있으면 이어서 물어보세요.</h2>
              <button className="button large" onClick={() => act('ask')}>
                추가 질문하기
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

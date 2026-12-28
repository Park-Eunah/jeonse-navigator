import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getSession, makeGuide } from '../api.js'
import { ConfirmAgain, Notice, TopBar } from '../components.jsx'
import { draftFromSituation } from '../draft.js'
import { formatDate } from '../format.js'
import { findGuide, readReply, sourceTitle } from '../reply.js'
import { describe } from '../situation.js'
import { useSession } from '../useSession.js'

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

function Source({ source }) {
  return (
    <section className="source" aria-live="polite">
      <h2>근거 {source.number}</h2>
      <strong>{sourceTitle(source)}</strong>
      <span className="small muted">
        {formatDate(source.date)} ({source.date_type})
      </span>
      <a href={source.url} target="_blank" rel="noreferrer">
        원문 열기
      </a>
    </section>
  )
}

function Lines({ section, refs }) {
  return (
    <section className={section.key === 'caution' ? 'part caution' : 'part'}>
      <h3>{section.title}</h3>
      <ul>
        {section.items.map((item, index) => (
          <li key={index}>
            <span>{item.text}</span> <Refs numbers={item.refs} {...refs} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Headline({ steps, movedOut }) {
  const first = steps[0]
  if (first?.key === 'ended') {
    return (
      <h1 className="display">
        <mark>계약이 끝났는지</mark>
        <br />
        먼저 확인하세요.
      </h1>
    )
  }
  if (movedOut || !['notice', 'registration'].includes(first?.key)) {
    return <h1 className="display">{first ? `먼저 할 일은 ${first.title}예요.` : '할 일 안내'}</h1>
  }
  return (
    <>
      <h1 className="display">
        {first.key === 'registration' ? (
          <>
            아직 이사하지 마세요.
            <br />
            <mark>임차권등기</mark>가 먼저예요.
          </>
        ) : (
          <>
            <mark>내용증명</mark>부터 보내세요.
            <br />
            이사는 임차권등기 뒤에 하세요.
          </>
        )}
      </h1>
      <p>
        등기 전에 집을 비우면 새 집주인 등에게 보증금을 주장할 힘(대항력)을 잃을 수 있어요.
        <br />
        나중에 등기해도 예전 순위로 되돌아가지 않아요.
      </p>
    </>
  )
}

function Checked({ facts, situation, onEdit }) {
  const rows = [
    ...facts,
    ...describe(situation).filter(({ label }) => ['거주', '집주인', '등기부의 권리'].includes(label)),
  ]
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
      {onEdit && (
        <button className="link" onClick={onEdit}>
          고치기
        </button>
      )}
    </section>
  )
}

function Guide({ guide }) {
  const { steps, sections, sources } = guide
  const [selected, setSelected] = useState(sources[0]?.number)
  const [reasons, cautions, tips] = ['order_reasons', 'caution', 'tips'].map((key) =>
    sections.find((section) => section.key === key),
  )
  const source = sources.find(({ number }) => number === selected)
  const papers = steps.filter((step) => step.papers.length > 0)

  function select(number) {
    setSelected(number)
    // 휴대폰에서는 근거가 맨 아래에 있어서 그리로 옮긴다
    document.querySelector('.plan .source')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }
  const refs = { selected, onSelect: select }

  return (
    <div className="plan">
      <div>
        {reasons?.items.map((item) => (
          <p key={item.text} className="muted order-reason">
            {item.text} <Refs numbers={item.refs} {...refs} />
          </p>
        ))}
        <ol className="steps">
          {steps.map((step, index) => (
            <li key={step.key}>
              {index === 0 && <span className="now-tag">지금 할 일</span>}
              <div className="step-title">
                <h2>
                  {index + 1}. {step.title}
                </h2>
              </div>
              {step.when && (
                <p>
                  {step.when.text} <Refs numbers={step.when.refs} {...refs} />
                </p>
              )}
              {step.sections.map((section) => (
                <Lines key={section.key} section={section} refs={refs} />
              ))}
            </li>
          ))}
        </ol>
        {cautions && (
          <section className="cautions">
            <h2>주의할 일</h2>
            {cautions.items.map((item, index) => (
              <div key={index}>
                <p>{item.text}</p>
                <Refs numbers={item.refs} {...refs} />
              </div>
            ))}
          </section>
        )}
        {tips && <Lines section={tips} refs={refs} />}
        <p className="small muted">괄호 안의 용어 풀이는 이해를 돕기 위한 설명이에요.</p>
      </div>

      <div>
        {papers.length > 0 && (
          <section className="needed">
            <div className="needed-title">
              <h2>필요한 서류</h2>
            </div>
            {papers.map((step) => (
              <div key={step.key} className="papers-of">
                <h3>{step.title}</h3>
                {step.papers.map(({ key, title, items }) => (
                  <div key={key}>
                    <p className="small muted">{title}</p>
                    {items.map((item, index) => (
                      <div key={index} className="paper-line">
                        <label>
                          <input type="checkbox" />
                          <span>{item.text}</span>
                        </label>
                        <Refs numbers={item.refs} {...refs} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </section>
        )}
        {source && <Source source={source} />}
      </div>
    </div>
  )
}

export default function Todo({ draft, setDraft }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { session, setSession, error: loadError } = useSession(id)
  const [making, setMaking] = useState(false)
  const [error, setError] = useState(null)

  const saved = session && findGuide(session)
  const guide = saved && readReply(saved)
  const ended = Boolean(session?.ended_at)

  function edit(path) {
    // 방금 올린 사진이 있으면 그대로 두고, 아니면 저장된 값으로 채운다
    if (draft.id !== id) setDraft(draftFromSituation(session.situation, id))
    navigate(path)
  }

  // 지난 상황이 지금도 맞다고 확인했을 때. 날짜가 지나면 안내도 달라지므로 새로 만든다
  async function guideAgain() {
    setMaking(true)
    setError(null)
    try {
      await makeGuide(session.situation, id)
      setSession(await getSession(id))
    } catch (failure) {
      setError(failure)
    }
    setMaking(false)
  }

  return (
    <div className="page white">
      <TopBar step={3} />
      <main>
        {loadError && <p className="error load-error">{loadError.message}</p>}
        {making && (
          <div className="alerts">
            <Notice title="안내를 만들고 있어요">
              확인한 상황에 맞는 법령과 안내 자료를 찾고 있어요. 10초쯤 걸려요.
            </Notice>
          </div>
        )}
        {session && !making && (
          <>
            {session.needs_confirm && !ended ? (
              <div className="alerts">
                <ConfirmAgain
                  situation={session.situation}
                  onConfirm={guideAgain}
                  onEdit={() => edit('/upload')}
                />
                {error && <p className="error">{error.message}</p>}
              </div>
            ) : guide?.found ? (
              <>
                <section className="band">
                  <Headline
                    steps={guide.steps}
                    movedOut={session.situation.still_living === false}
                  />
                </section>
                <Checked
                  facts={guide.facts}
                  situation={session.situation}
                  onEdit={ended ? null : () => edit('/upload')}
                />
                <Guide guide={guide} />
              </>
            ) : (
              <div className="alerts">
                <Notice
                  title={guide ? guide.summary.text : '아직 할 일을 안내하지 않았어요'}
                  actions={
                    !ended && (
                      <button className="button secondary" onClick={() => edit('/upload')}>
                        {guide ? '상황 고치기' : '내 상황 알려주기'}
                      </button>
                    )
                  }
                >
                  계약 만기일과 보증금 같은 상황을 확인하면 단계별 할 일을 알려드려요.
                </Notice>
              </div>
            )}
            <section className="ask-more">
              <h2>{ended ? '끝난 상담이에요.' : '더 궁금한 점이 있으면 이어서 물어보세요.'}</h2>
              <button
                className="button large"
                onClick={() => navigate(`/consultations/${id}/chat`)}
              >
                {ended ? '대화 보기' : '추가 질문하기'}
              </button>
            </section>
          </>
        )}
      </main>
    </div>
  )
}

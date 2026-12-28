import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { getSession, makeGuide } from '../api.js'
import { ConfirmAgain, GuideSkeleton, Notice, TopBar } from '../components.jsx'
import { draftFromSituation } from '../draft.js'
import { formatDate } from '../format.js'
import { findGuide, readReply, sourceTitle } from '../reply.js'
import { describe } from '../situation.js'
import { useSession } from '../useSession.js'

const NARROW = '(max-width: 1000px)' // styles.css에서 두 칸이 한 칸으로 바뀌는 너비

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

function SourceText({ source }) {
  return (
    <div className="source-text">
      <strong>{sourceTitle(source)}</strong>
      <span className="small muted">
        {formatDate(source.date)} ({source.date_type})
      </span>
      <a href={source.url} target="_blank" rel="noreferrer">
        원문 열기
      </a>
    </div>
  )
}

// 오른쪽에 붙어 있는 체크리스트와 근거. 본문을 내려도 화면에 남는다
function Side({ papers, sources, picked, refs, tab, onTab }) {
  const list = useRef(null)

  // 누른 근거가 목록 안에서 보이게 한다. 본문은 움직이지 않는다
  useEffect(() => {
    if (tab !== 'sources' || !list.current) return
    const row = list.current.querySelector('.selected')
    if (row) list.current.scrollTop = row.offsetTop - list.current.offsetTop
  }, [tab, picked])

  return (
    <aside className="side" aria-label="체크리스트와 근거">
      {papers.length > 0 && (
        <div className="tabs">
          <button aria-pressed={tab === 'papers'} onClick={() => onTab('papers')}>
            체크리스트
          </button>
          <button aria-pressed={tab === 'sources'} onClick={() => onTab('sources')}>
            근거
          </button>
        </div>
      )}
      {/* 탭을 바꿔도 체크한 것이 남도록 지우지 않고 숨긴다 */}
      <section className={tab === 'papers' ? 'needed' : 'needed closed'}>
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
      <ol className={tab === 'sources' ? 'source-list' : 'source-list closed'} ref={list}>
        {sources.map((source) => (
          <li key={source.number} className={source.number === picked.number ? 'selected' : undefined}>
            <span className="ref">{source.number}</span>
            <SourceText source={source} />
          </li>
        ))}
      </ol>
    </aside>
  )
}

// 휴대폰에서는 옆에 자리가 없어서, 누른 근거를 화면 아래에 띄운다
function SourceSheet({ source, onClose }) {
  return (
    <section className="source-sheet" role="status">
      <span className="ref">{source.number}</span>
      <SourceText source={source} />
      <button className="link" onClick={onClose}>
        닫기
      </button>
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
  const papers = steps.filter((step) => step.papers.length > 0)
  // 고른 근거. 처음에는 첫 번째 근거다. 같은 번호를 다시 눌러도 그 자리로 옮기도록 누를 때마다 새로 만든다
  const [picked, setPicked] = useState({ number: sources[0]?.number })
  const [tab, setTab] = useState(papers.length > 0 ? 'papers' : 'sources')
  const [sheet, setSheet] = useState(false)
  const [reasons, cautions, tips] = ['order_reasons', 'caution', 'tips'].map((key) =>
    sections.find((section) => section.key === key),
  )
  const source = sources.find(({ number }) => number === picked.number)

  function select(number) {
    setPicked({ number })
    if (window.matchMedia(NARROW).matches) setSheet(true)
    else setTab('sources')
  }
  // 본문의 번호는 근거가 보이는 동안에만 눌린 모양으로 둔다
  const refs = { selected: tab === 'sources' || sheet ? picked.number : null, onSelect: select }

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

      <Side
        papers={papers}
        sources={sources}
        picked={picked}
        refs={refs}
        tab={tab}
        onTab={setTab}
      />
      {sheet && source && <SourceSheet source={source} onClose={() => setSheet(false)} />}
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
        {making && <GuideSkeleton />}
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

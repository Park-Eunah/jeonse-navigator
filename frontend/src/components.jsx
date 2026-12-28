import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { describeLine } from './situation.js'
import { helpFor } from './terms.js'

const STEPS = ['서류 올리기', '내용 확인', '할 일 보기', '추가 질문']

export function TopBar({ step }) {
  return (
    <header className="topbar">
      <Link className="brand" to="/">
        전세보증금 반환 절차 내비게이터
      </Link>
      {step && (
        <ol className="route" aria-label="진행 단계">
          {STEPS.map((name, index) => {
            const number = index + 1
            const state = number < step ? 'done' : number === step ? 'now' : 'next'
            return (
              <li key={name} className={state} aria-current={state === 'now' ? 'step' : undefined}>
                <span className="stop">{name}</span>
              </li>
            )
          })}
        </ol>
      )}
    </header>
  )
}

export function Notice({ title, children, danger = false, actions }) {
  return (
    <section className={danger ? 'notice danger' : 'notice'} role="status">
      <h2>{title}</h2>
      <div className="notice-body">{children}</div>
      {actions && <div className="actions">{actions}</div>}
    </section>
  )
}

// 쉬었다가 이어 갈 때, 지난 상황이 지금도 맞는지 다시 확인받는다
export function ConfirmAgain({ situation, onConfirm, onEdit }) {
  return (
    <Notice
      title="지난번에 확인한 상황이에요. 지금도 맞나요?"
      actions={
        <>
          <button className="button" onClick={onConfirm}>
            네, 맞아요
          </button>
          <button className="button secondary" onClick={onEdit}>
            고치기
          </button>
        </>
      }
    >
      <p>{describeLine(situation)}</p>
      <p>확인하기 전에는 이 상황을 안내에 쓰지 않아요.</p>
    </Notice>
  )
}

// 어려운 말 옆의 ? 버튼. 마우스를 올리거나 누르면 설명이 나온다.
// words는 글에 나온 낱말마다의 [이름, 설명]이다. 예: [['근저당권', '은행 등이 …']]
export function Help({ term, words = [] }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  const box = useRef(null)
  const text = helpFor(term)

  // 설명이 화면 밖으로 나가거나 스크롤 칸에 잘리지 않게, 버튼 자리를 재서 화면 위에 띄운다
  useLayoutEffect(() => {
    if (!open) return
    const button = box.current.firstChild.getBoundingClientRect()
    const bubble = box.current.lastChild
    const { width, height } = bubble.getBoundingClientRect()
    const right = document.documentElement.clientWidth - width - 16
    const below = button.bottom + 10
    const fits = below + height <= window.innerHeight - 8
    bubble.style.left = `${Math.max(16, Math.min(button.left - 24, right))}px`
    bubble.style.top = `${fits ? below : Math.max(8, button.top - height - 10)}px`

    const close = () => setOpen(false)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  // 손가락은 떼는 순간 나간 것으로 처리되므로, 마우스가 나갔을 때만 닫는다
  const hide = (event) => event.pointerType === 'mouse' && setOpen(false)
  return (
    <span className="help" ref={box} onPointerEnter={() => setOpen(true)} onPointerLeave={hide}>
      <button
        type="button"
        aria-label={`${term} 설명`}
        aria-describedby={open ? id : undefined}
        onClick={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
      >
        ?
      </button>
      {open && (
        <span id={id} role="tooltip" className="help-text">
          {text && <span>{text}</span>}
          {words.map(([name, help]) => (
            <span key={name}>
              {name && <strong>{name}</strong>} {help}
            </span>
          ))}
        </span>
      )}
    </span>
  )
}

export function Dialog({ title, children, onClose, actions }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog ref={ref} className="dialog" aria-labelledby="dialog-title" onCancel={onClose}>
      <h2 id="dialog-title">{title}</h2>
      <p>{children}</p>
      <div className="actions">{actions}</div>
    </dialog>
  )
}

// 기다리는 동안 보여 주는, 답이 들어올 자리 모양
function Bones({ widths }) {
  return widths.map((width, index) => <span key={index} className="bone" style={{ width }} />)
}

export function AnswerSkeleton() {
  return (
    <div className="skeleton" role="status">
      <p className="muted">근거를 찾고 있어요.</p>
      <div className="skeleton-conclusion" aria-hidden="true">
        <Bones widths={['100%', '64%']} />
      </div>
      <div className="skeleton-lines" aria-hidden="true">
        <Bones widths={['24%', '92%', '84%', '70%']} />
      </div>
      <div className="skeleton-lines" aria-hidden="true">
        <Bones widths={['20%', '88%', '58%']} />
      </div>
    </div>
  )
}

// 첫 화면의 지난 상담 목록 자리
export function HistorySkeleton() {
  return (
    <ul className="skeleton-history" role="status" aria-label="지난 상담을 불러오고 있어요">
      {['72%', '54%', '64%'].map((width) => (
        <li key={width} aria-hidden="true">
          <div className="skeleton-lines">
            <Bones widths={[width, '38%']} />
          </div>
          <span className="bone pill" />
        </li>
      ))}
    </ul>
  )
}

// 서류를 읽는 동안 보여 주는, 다음 화면(내용 확인)의 모양. children은 서류마다의 진행 상태
export function ReadSkeleton({ children, onCancel }) {
  // 아래쪽 버튼을 누르고 들어오므로 제목이 보이게 맨 위로 올린다
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <main className="confirm">
      <aside className="desk waiting" aria-hidden="true">
        <div className="sheet skeleton-lines">
          <Bones widths={['56%', '100%', '92%', '96%', '70%', '100%', '88%', '94%', '62%']} />
        </div>
      </aside>
      <div className="confirm-body">
        <h1>
          서류를
          <br />
          읽고 있어요
        </h1>
        <div className="read-status" role="status">
          {children}
        </div>
        <div className="skeleton-fields" aria-hidden="true">
          {['44%', '52%', '30%', '68%'].map((width) => (
            <div key={width}>
              <Bones widths={['88px', width]} />
            </div>
          ))}
        </div>
        <button className="button secondary" onClick={onCancel}>
          취소
        </button>
      </div>
    </main>
  )
}

export function GuideSkeleton() {
  return (
    <div role="status">
      <section className="band">
        <h1>안내를 만들고 있어요</h1>
        <p>확인한 상황에 맞는 법령과 안내 자료를 찾고 있어요. 10초쯤 걸려요.</p>
      </section>
      <div className="plan" aria-hidden="true">
        <div className="skeleton">
          {[0, 1, 2].map((step) => (
            <div key={step} className="skeleton-lines">
              <Bones widths={['48%', '94%', '86%', '62%']} />
            </div>
          ))}
        </div>
        <div className="skeleton">
          <div className="skeleton-lines">
            <Bones widths={['50%', '90%', '78%', '84%']} />
          </div>
        </div>
      </div>
    </div>
  )
}

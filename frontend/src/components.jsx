import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { describeLine } from './situation.js'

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

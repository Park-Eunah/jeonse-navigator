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

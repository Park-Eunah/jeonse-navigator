import { useEffect, useRef } from 'react'
import { Link } from 'react-router'

const STEPS = ['서류 올리기', '내용 확인', '할 일 보기', '추가 질문']

export function TopBar({ step, demo }) {
  return (
    <header className="topbar">
      <Link className="brand" to="/">
        전세보증금 반환 절차 내비게이터
      </Link>
      {demo && <span className="demo-tag">예시 모드</span>}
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

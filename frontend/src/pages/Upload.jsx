import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { readDocument } from '../api.js'
import { Notice, TopBar } from '../components.jsx'

const DOCUMENTS = [
  { kind: 'contract', name: '임대차계약서', short: '계약서' },
  { kind: 'registry', name: '등기부등본', short: '등기부등본' },
]

const QUESTIONS = [
  {
    name: 'notice',
    text: '만기 2개월 전까지 집주인에게 나가겠다고 알렸나요?',
    options: [
      ['yes', '알렸어요'],
      ['no', '알리지 않았어요'],
      ['unknown', '잘 모르겠어요'],
    ],
  },
  {
    name: 'contact',
    text: '집주인과 연락이 되나요?',
    options: [
      ['yes', '연락돼요'],
      ['no', '연락이 안 돼요'],
    ],
  },
  {
    name: 'living',
    text: '아직 그 집에 살고 있나요?',
    options: [
      ['yes', '살고 있어요'],
      ['no', '이미 이사했어요'],
    ],
  },
]

const PROGRESS = { waiting: '읽는 중이에요', done: '다 읽었어요', failed: '읽지 못했어요' }

export default function Upload({ draft, setDraft, demo }) {
  const navigate = useNavigate()
  const { answers, photos } = draft
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(null) // 서류를 읽는 동안만 { contract: 'waiting', ... }
  const [failures, setFailures] = useState([])
  const abort = useRef(null)

  useEffect(() => () => abort.current?.abort(), [])

  const chosen = DOCUMENTS.filter(({ kind }) => photos[kind])

  function setAnswer(name, value) {
    setDraft((old) => ({ ...old, answers: { ...old.answers, [name]: value } }))
  }

  function choosePhoto(kind, file) {
    if (!file) return
    setDraft((old) => ({
      ...old,
      photos: { ...old.photos, [kind]: file },
      read: old.read.filter((item) => item !== kind), // 사진을 바꾸면 다시 읽는다
    }))
  }

  function answered() {
    if (QUESTIONS.every(({ name }) => answers[name])) return true
    setError('질문 3개에 모두 답해 주세요.')
    return false
  }

  function goConfirm() {
    setDraft((old) => ({ ...old, ready: true }))
    navigate('/confirm')
  }

  async function readPhotos() {
    if (!answered()) return
    const targets = chosen.filter(({ kind }) => !draft.read.includes(kind))
    if (targets.length === 0) {
      if (draft.ready || draft.read.length > 0) goConfirm()
      else setError('사진을 한 장 이상 선택하거나 직접 입력해 주세요.')
      return
    }

    setError('')
    const controller = new AbortController()
    abort.current = controller
    setProgress(Object.fromEntries(targets.map(({ kind }) => [kind, 'waiting'])))

    const failed = []
    await Promise.all(
      targets.map(async ({ kind }) => {
        try {
          const result = await readDocument(kind, photos[kind], controller.signal)
          if (controller.signal.aborted) return
          const fields = Object.fromEntries(
            Object.entries(result.fields).map(([name, value]) => [name, String(value ?? '')]),
          )
          setDraft((old) => ({
            ...old,
            fields: { ...old.fields, ...fields },
            unclear: [
              ...old.unclear.filter((name) => !(name in fields)),
              ...result.unclear,
            ],
            read: [...old.read, kind],
          }))
          setProgress((old) => ({ ...old, [kind]: 'done' }))
        } catch (failure) {
          if (controller.signal.aborted) return
          failed.push(failure)
          setProgress((old) => ({ ...old, [kind]: 'failed' }))
        }
      }),
    )
    if (controller.signal.aborted) return
    if (failed.length > 0) setFailures(failed)
    else goConfirm()
  }

  function backToForm() {
    abort.current?.abort()
    setProgress(null)
    setFailures([])
  }

  if (failures.length > 0) {
    // 502는 사진을 읽지 못한 경우, 나머지는 파일 형식이나 서버 연결 문제
    const other = failures.find((failure) => failure.status !== 502)
    return (
      <div className="page">
        <TopBar step={1} demo={demo} />
        <main className="center">
          <Notice
            title={other ? '서류를 읽지 못했어요' : '글자를 읽지 못했어요'}
            actions={
              <>
                <button className="button secondary" onClick={backToForm}>
                  다시 올리기
                </button>
                <button className="button secondary" onClick={goConfirm}>
                  직접 입력
                </button>
              </>
            }
          >
            {other
              ? other.message
              : '사진이 흐리거나 일부가 잘렸을 수 있어요. 밝은 곳에서 다시 찍거나 직접 입력해 주세요.'}
          </Notice>
        </main>
      </div>
    )
  }

  if (progress) {
    return (
      <div className="page">
        <TopBar step={1} demo={demo} />
        <main className="center">
          <Notice
            title="서류를 읽고 있어요"
            actions={
              <button className="button secondary" onClick={backToForm}>
                취소
              </button>
            }
          >
            {DOCUMENTS.filter(({ kind }) => progress[kind]).map(({ kind, short }) => (
              <div key={kind}>
                {short}: {PROGRESS[progress[kind]]}
              </div>
            ))}
          </Notice>
        </main>
      </div>
    )
  }

  return (
    <div className="page">
      <TopBar step={1} demo={demo} />
      <main className="upload">
        <aside>
          <h1>
            서류 사진을
            <br />
            올려주세요
          </h1>
          <p className="muted">
            한 면이 다 나오게 찍어주세요.
            <br />한 가지만 있어도 돼요.
          </p>
          <p className="tip">
            주민등록번호는
            <br />
            가리고 올려주세요.
          </p>
          <button className="link" onClick={() => answered() && goConfirm()}>
            직접 입력하기
          </button>
        </aside>

        <div>
          <div className="papers">
            {DOCUMENTS.map(({ kind, name }) => (
              <section
                key={kind}
                className="paper"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  choosePhoto(kind, event.dataTransfer.files[0])
                }}
              >
                <h2>{name}</h2>
                {photos[kind] && <p className="filename">{photos[kind].name}</p>}
                <label className="button secondary">
                  {photos[kind] ? '사진 바꾸기' : '사진 선택'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label={`${name} 사진 선택`}
                    onChange={(event) => choosePhoto(kind, event.target.files[0])}
                  />
                </label>
              </section>
            ))}
          </div>

          <h2>지금 상황을 알려주세요</h2>
          {QUESTIONS.map(({ name, text, options }, index) => (
            <fieldset key={name} className="question">
              <legend>
                <span className="number">{index + 1}</span>
                {text}
              </legend>
              <div className="options">
                {options.map(([value, label]) => (
                  <label key={value} className="option">
                    <input
                      type="radio"
                      name={name}
                      checked={answers[name] === value}
                      onChange={() => setAnswer(name, value)}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}

          <label className="ask-first">
            가장 궁금한 점 (선택)
            <textarea
              maxLength={1000}
              value={answers.question}
              placeholder="예: 만기가 지났는데 다음 주에 먼저 이사 가도 되나요?"
              onChange={(event) => setAnswer('question', event.target.value)}
            />
          </label>

          <div className="submit">
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button" onClick={readPhotos}>
              서류 읽기
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

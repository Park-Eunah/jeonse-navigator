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
  {
    name: 'moving',
    text: '곧 이사할 예정인가요?',
    options: [
      ['yes', '이사할 예정이에요'],
      ['no', '이사 계획이 없어요'],
    ],
    when: (answers) => answers.living === 'yes', // 이미 이사했으면 묻지 않는다
  },
]

const SLOTS = { contract: '계약서', registry: '등기부' } // 서버가 알아낸 서류 이름

// 서버가 읽은 값의 이름을 화면의 칸 이름으로 바꾼다. 집주인 이름은 계약서의 것을 쓴다
const FIELDS = {
  contract: { end_date: 'end_date', deposit: 'deposit', landlord_name: 'landlord' },
  registry: { rights: 'rights' },
}

const PROGRESS = { waiting: '읽는 중이에요', done: '다 읽었어요', failed: '읽지 못했어요' }

const hasFiles = (event) => event.dataTransfer.types.includes('Files')

export default function Upload({ draft, setDraft }) {
  const navigate = useNavigate()
  const { answers, photos } = draft
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(null) // 서류를 읽는 동안만 { contract: 'waiting', ... }
  const [failures, setFailures] = useState([])
  const [over, setOver] = useState(null) // 파일을 끌고 올라와 있는 칸
  const abort = useRef(null)

  useEffect(() => () => abort.current?.abort(), [])

  // 칸 밖에 놓으면 브라우저가 사진을 열어 버려 적은 내용이 사라진다. 그래서 칸 밖에는 놓을 수 없게 한다
  useEffect(() => {
    function block(event) {
      if (event.defaultPrevented || !hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'none'
    }
    window.addEventListener('dragover', block)
    window.addEventListener('drop', block)
    return () => {
      window.removeEventListener('dragover', block)
      window.removeEventListener('drop', block)
    }
  }, [])

  const questions = QUESTIONS.filter(({ when }) => !when || when(answers))
  const chosen = DOCUMENTS.filter(({ kind }) => photos[kind])

  function setAnswer(name, value) {
    setDraft((old) => ({ ...old, answers: { ...old.answers, [name]: value } }))
  }

  function choosePhoto(kind, file) {
    if (!file) return
    setDraft((old) => ({
      ...old,
      photos: { ...old.photos, [kind]: file },
      papers: { ...old.papers, [kind]: undefined }, // 사진을 바꾸면 다시 읽는다
    }))
  }

  function answered() {
    if (questions.every(({ name }) => answers[name])) return true
    setError('질문에 모두 답해 주세요.')
    return false
  }

  function goConfirm() {
    setDraft((old) => ({ ...old, ready: true }))
    navigate('/confirm')
  }

  async function readPhotos() {
    if (!answered()) return
    const targets = chosen.filter(({ kind }) => !draft.papers[kind])
    if (targets.length === 0) {
      if (draft.ready || chosen.length > 0) goConfirm()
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
          const result = await readDocument(photos[kind], controller.signal)
          if (controller.signal.aborted) return
          if (result.document !== SLOTS[kind]) {
            throw new Error(`${SLOTS[kind]} 칸에 ${result.document} 사진이 올라왔어요. 자리를 바꿔 주세요.`)
          }
          const found = result.fields
            .filter(({ name }) => name in FIELDS[kind])
            .map((field) => ({ ...field, name: FIELDS[kind][field.name] }))
          const names = found.map(({ name }) => name)
          setDraft((old) => ({
            ...old,
            fields: {
              ...old.fields,
              ...Object.fromEntries(found.map(({ name, value }) => [name, String(value ?? '')])),
            },
            unclear: [
              ...old.unclear.filter((name) => !names.includes(name)),
              ...found.filter(({ value }) => value === null).map(({ name }) => name),
            ],
            reasons: {
              ...old.reasons,
              ...Object.fromEntries(found.map(({ name, reason }) => [name, reason])),
            },
            papers: { ...old.papers, [kind]: result },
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
    return (
      <div className="page">
        <TopBar step={1} />
        <main className="center">
          <Notice
            title="서류를 읽지 못했어요"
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
            {[...new Set(failures.map(({ message }) => message))].map((message) => (
              <p key={message}>{message}</p>
            ))}
          </Notice>
        </main>
      </div>
    )
  }

  if (progress) {
    return (
      <div className="page">
        <TopBar step={1} />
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
      <TopBar step={1} />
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
                className={over === kind ? 'paper over' : 'paper'}
                onDragOver={(event) => {
                  if (!hasFiles(event)) return
                  event.preventDefault()
                  setOver(kind)
                }}
                onDragLeave={(event) => {
                  // 칸 안의 글자나 버튼 위로 옮겨 간 것은 나간 것이 아니다
                  if (!event.currentTarget.contains(event.relatedTarget)) setOver(null)
                }}
                onDrop={(event) => {
                  event.preventDefault()
                  setOver(null)
                  choosePhoto(kind, event.dataTransfer.files[0])
                }}
              >
                <h2>{name}</h2>
                {photos[kind] && <p className="filename">{photos[kind].name}</p>}
                <label className="button secondary">
                  {over === kind ? '여기에 놓으세요' : photos[kind] ? '사진 바꾸기' : '사진 선택'}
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
          {questions.map(({ name, text, options }, index) => (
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

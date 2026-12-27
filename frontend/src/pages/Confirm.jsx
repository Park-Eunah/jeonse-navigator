import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { createConsultation, updateFacts } from '../api.js'
import { TopBar } from '../components.jsx'
import { factsFromDraft } from '../draft.js'
import { formatDate, formatWon } from '../format.js'

const FIELDS = [
  { name: 'fixed_date', label: '확정일자', type: 'date', source: 'contract' },
  { name: 'report_date', label: '전입신고한 날', type: 'date' },
  { name: 'movein_date', label: '살기 시작한 날', type: 'date' },
  { name: 'end_date', label: '만기일', type: 'date', source: 'contract', required: true },
  { name: 'deposit', label: '보증금', type: 'won', source: 'contract', required: true },
  { name: 'landlord', label: '집주인 이름', type: 'text', source: 'contract' },
  { name: 'mortgage_date', label: '근저당', type: 'date', source: 'registry' },
  { name: 'mortgage_amount', label: '채권최고액', type: 'won', source: 'registry' },
]

const TABS = [
  ['contract', '임대차계약서'],
  ['registry', '등기부등본'],
]

function display({ name, type }, value) {
  if (!value) return '없음'
  if (name === 'mortgage_date') return `${formatDate(value)} 설정`
  if (type === 'date') return formatDate(value)
  if (type === 'won') return formatWon(value)
  return value
}

function hint({ name, source }, { unclear, read, id }) {
  if (unclear.includes(name)) return '흐려서 정확히 읽지 못했어요. 고쳐주세요.'
  if (id) return '비어 있어요. 알면 적어주세요.'
  if (source === 'registry') return '등기부등본에 근저당이 없으면 비워 두세요.'
  if (read.length > 0 && (!source || read.includes(source))) return '서류에 없어요. 직접 적어주세요.'
  return ''
}

function FieldInput({ field, value, onChange, invalid, describedBy, autoFocus }) {
  const shared = {
    id: field.name,
    value,
    'aria-invalid': invalid,
    'aria-describedby': describedBy,
    autoFocus,
  }
  if (field.type === 'won') {
    return (
      <span className="won">
        <input
          {...shared}
          inputMode="numeric"
          value={value && Number(value).toLocaleString()}
          onChange={(event) => onChange(event.target.value.replace(/\D/g, '').slice(0, 12))}
        />
        <span aria-hidden="true">원</span>
      </span>
    )
  }
  return (
    <input
      {...shared}
      type={field.type}
      max={field.type === 'date' ? '2099-12-31' : undefined}
      maxLength={field.type === 'text' ? 50 : undefined}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function Photo({ photos }) {
  const [tab, setTab] = useState(photos.contract ? 'contract' : 'registry')
  const [url, setUrl] = useState('')
  const file = photos[tab]

  useEffect(() => {
    if (!file) return setUrl('')
    const next = URL.createObjectURL(file)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [file])

  return (
    <aside className="desk">
      <div className="tabs">
        {TABS.map(([kind, name]) => (
          <button key={kind} aria-pressed={tab === kind} onClick={() => setTab(kind)}>
            {name}
          </button>
        ))}
      </div>
      <div className="sheet">
        {file && url ? (
          <a href={url} target="_blank" rel="noreferrer" title="크게 보기">
            <img src={url} alt="올린 서류 사진" />
          </a>
        ) : (
          <p className="muted">올린 사진이 없어요.</p>
        )}
      </div>
    </aside>
  )
}

export default function Confirm({ draft, setDraft, demo }) {
  const navigate = useNavigate()
  const { fields } = draft

  // 이 화면에 들어온 순간 비어 있거나 흐린 값을 위쪽에 모은다. 적는 동안에는 자리를 옮기지 않는다.
  const [toCheck] = useState(() =>
    FIELDS.filter(({ name, source }) => {
      if (draft.unclear.includes(name)) return true
      if (fields[name]) return false
      // 등기부등본을 읽었는데 값이 없으면 근저당이 없는 것
      return !(source === 'registry' && (draft.read.includes('registry') || draft.id))
    }),
  )
  const [editing, setEditing] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (!draft.ready) return <Navigate to="/upload" replace />

  const readFields = FIELDS.filter((field) => !toCheck.includes(field))
  const manual = draft.read.length === 0 && !draft.id

  function setField(name, value) {
    setDraft((old) => ({ ...old, fields: { ...old.fields, [name]: value } }))
  }

  async function save() {
    const missing = FIELDS.filter(({ name, required }) => required && !fields[name])
    if (missing.length > 0) {
      setError(`${missing.map(({ label }) => label).join(', ')}을 적어주세요.`)
      const input = document.getElementById(missing[0].name)
      if (input) input.focus()
      else setEditing((old) => [...old, missing[0].name])
      return
    }
    setSaving(true)
    setError('')
    try {
      const facts = factsFromDraft(draft)
      const saved = draft.id ? await updateFacts(draft.id, facts) : await createConsultation(facts)
      setDraft((old) => ({ ...old, id: saved.id }))
      navigate(`/consultations/${saved.id}`)
    } catch (failure) {
      setError(failure.status === 422 ? '날짜와 금액을 다시 확인해 주세요.' : failure.message)
      setSaving(false)
    }
  }

  return (
    <div className="page white">
      <TopBar step={2} demo={demo} />
      <main className="confirm">
        <Photo photos={draft.photos} />
        <div className="confirm-body">
          {manual ? (
            <h1>
              계약 내용을
              <br />
              적어주세요
            </h1>
          ) : (
            <h1>
              읽은 내용이 맞는지
              <br />
              확인해 주세요
            </h1>
          )}
          {demo && draft.read.length > 0 && (
            <p className="tip">API 키가 없어서 사진과 상관없는 예시 값을 보여줘요.</p>
          )}

          {toCheck.length > 0 && (
            <section className="to-check">
              <h2>{manual ? '직접 적을 내용' : `직접 확인할 ${toCheck.length}곳`}</h2>
              {toCheck.map((field) => {
                const note = hint(field, draft)
                return (
                  <div key={field.name} className="field">
                    <label htmlFor={field.name}>
                      {field.name === 'mortgage_date' ? '근저당 설정일' : field.label}
                    </label>
                    <div>
                      <FieldInput
                        field={field}
                        value={fields[field.name]}
                        onChange={(value) => setField(field.name, value)}
                        describedBy={note ? `${field.name}-hint` : undefined}
                      />
                      {note && <p id={`${field.name}-hint`}>{note}</p>}
                    </div>
                  </div>
                )
              })}
            </section>
          )}

          {readFields.length > 0 && (
            <section className="read">
              <h2>{draft.read.length > 0 ? '사진에서 읽은 내용' : '확인한 내용'}</h2>
              {readFields.map((field) => {
                const open = editing.includes(field.name)
                return (
                  <div key={field.name} className="field">
                    <label htmlFor={open ? field.name : undefined}>{field.label}</label>
                    {open ? (
                      <FieldInput
                        field={field}
                        value={fields[field.name]}
                        onChange={(value) => setField(field.name, value)}
                        autoFocus
                      />
                    ) : (
                      <span>
                        <mark>{display(field, fields[field.name])}</mark>
                      </span>
                    )}
                    <button
                      className="button secondary"
                      aria-label={`${field.label} ${open ? '확인' : '고치기'}`}
                      onClick={() =>
                        setEditing((old) =>
                          open ? old.filter((name) => name !== field.name) : [...old, field.name],
                        )
                      }
                    >
                      {open ? '확인' : '고치기'}
                    </button>
                  </div>
                )
              })}
            </section>
          )}

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="between">
            <button className="button secondary" onClick={() => navigate('/upload')}>
              {manual || draft.id ? '이전으로' : '사진 다시 올리기'}
            </button>
            <button className="button" onClick={save} disabled={saving}>
              맞아요, 할 일 보기
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

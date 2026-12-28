import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { makeGuide } from '../api.js'
import { GuideSkeleton, Help, TopBar } from '../components.jsx'
import { situationFromDraft } from '../draft.js'
import { formatDate, formatWon } from '../format.js'
import { explainRights } from '../terms.js'

const FIELDS = [
  { name: 'end_date', label: '만기일', type: 'date', required: true },
  { name: 'deposit', label: '보증금', type: 'won', required: true },
  { name: 'landlord', label: '집주인 이름', type: 'text', maxLength: 50 },
  { name: 'rights', label: '등기부의 권리', type: 'text', maxLength: 500 },
]

const TABS = [
  ['contract', '임대차계약서'],
  ['registry', '등기부등본'],
]

function display({ type }, value) {
  if (!value) return '모름'
  if (type === 'date') return formatDate(value)
  if (type === 'won') return formatWon(value)
  return value
}

function hint({ name }, { unclear, reasons }) {
  if (unclear.includes(name)) return reasons[name] ?? '정확히 읽지 못했어요. 서류를 보고 적어주세요.'
  if (name === 'rights') {
    return '근저당권처럼 지금 남아 있는 권리와 금액을 적어주세요. 확인했는데 없으면 “없음”, 모르면 비워 두세요.'
  }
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
      maxLength={field.type === 'text' ? field.maxLength : undefined}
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

const describeRight = ({ kind, amount }) => (amount ? `${kind} ${formatWon(amount)}` : kind)

// 서류에서 읽었지만 안내에는 쓰지 않는 참고 내용
function Extra({ draft }) {
  const { contract, registry } = draft.papers
  if (!contract && !registry) return null
  const owner = registry?.fields.find(({ name }) => name === 'landlord_name')?.value
  const terms = (contract?.special_terms ?? []).filter((term) => term.about_deposit && term.text)
  const notes = []
  if (owner && draft.fields.landlord && owner !== draft.fields.landlord) {
    notes.push(`등기부의 집주인은 ${owner}이에요. 계약서의 집주인과 같은 사람인지 확인하세요.`)
  }
  if (registry?.erased_rights.length > 0) {
    notes.push(`이미 지워진 권리라서 뺐어요: ${registry.erased_rights.map(describeRight).join(', ')}`)
  }
  for (const { text } of terms) notes.push(`보증금과 관련된 말이 있는 특약: ${text}`)
  if (contract?.special_terms_status === '확인 필요') {
    notes.push('특약사항 가운데 읽지 못한 것이 있을 수 있어요. 계약서를 확인하세요.')
  }
  const notices = new Set([...(contract?.notices ?? []), ...(registry?.notices ?? [])])
  return (
    <section className="extra">
      <h2>서류에서 함께 확인하세요</h2>
      <ul>
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      {[...notices].map((notice) => (
        <p key={notice} className="small muted">
          {notice}
        </p>
      ))}
    </section>
  )
}

export default function Confirm({ draft, setDraft }) {
  const navigate = useNavigate()
  const { fields } = draft

  // 이 화면에 들어온 순간 비어 있거나 흐린 값을 위쪽에 모은다. 적는 동안에는 자리를 옮기지 않는다.
  const [toCheck] = useState(() =>
    FIELDS.filter(({ name }) => draft.unclear.includes(name) || !fields[name]),
  )
  const [editing, setEditing] = useState([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  if (!draft.ready) return <Navigate to="/upload" replace />

  // 칸이 비어 있어도, 등기부에서 찾은 권리가 있으면 그 권리의 뜻을 알려 준다
  const found = (draft.papers.registry?.current_rights ?? []).map(({ kind }) => kind)
  const wordsFor = ({ name }) =>
    name === 'rights' ? explainRights([fields.rights, ...found].join(', ')) : undefined

  // 적은 칸은 빨간색을 뺀다. 칸의 자리는 그대로 둔다
  const filled = ({ name }) => fields[name].trim() !== ''

  const readFields = FIELDS.filter((field) => !toCheck.includes(field))
  const readAny = Boolean(draft.papers.contract || draft.papers.registry)
  const manual = !readAny && !draft.id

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
      const { session_id: id } = await makeGuide(situationFromDraft(draft), draft.id)
      setDraft((old) => ({ ...old, id }))
      navigate(`/consultations/${id}`)
    } catch (failure) {
      setError(failure.message)
      setSaving(false)
    }
  }

  if (saving) {
    return (
      <div className="page white">
        <TopBar step={2} />
        <main>
          <GuideSkeleton />
        </main>
      </div>
    )
  }

  return (
    <div className="page white">
      <TopBar step={2} />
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
          {toCheck.length > 0 && (
            <section className={toCheck.every(filled) ? 'to-check done' : 'to-check'}>
              <h2>{manual ? '직접 적을 내용' : `직접 확인할 ${toCheck.length}곳`}</h2>
              {toCheck.map((field) => {
                const note = hint(field, draft)
                return (
                  <div key={field.name} className={filled(field) ? 'field filled' : 'field'}>
                    <div className="field-label">
                      <label htmlFor={field.name}>{field.label}</label>
                      <Help term={field.label} words={wordsFor(field)} />
                    </div>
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
              <h2>{readAny ? '사진에서 읽은 내용' : '확인한 내용'}</h2>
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

          <Extra draft={draft} />

          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="between">
            <button className="button secondary" onClick={() => navigate('/upload')}>
              {manual || draft.id ? '이전으로' : '사진 다시 올리기'}
            </button>
            <button className="button" onClick={save}>
              맞아요, 할 일 보기
            </button>
          </div>
        </div>
      </main>
    </div>
  )
}

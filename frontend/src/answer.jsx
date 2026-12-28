import { sourceTitle } from './reply.js'

// 문장 끝의 근거 번호. 누르면 원문이 열린다
function Refs({ numbers, sources }) {
  return numbers.map((number) => {
    const source = sources.find((item) => item.number === number)
    if (!source) return null
    return (
      <a
        key={number}
        className="ref"
        href={source.url}
        target="_blank"
        rel="noreferrer"
        title={sourceTitle(source)}
        aria-label={`근거 ${number} 원문 열기`}
      >
        {number}
      </a>
    )
  })
}

function Sections({ sections, sources, Heading = 'h3' }) {
  return sections.map((section) => (
    <section key={section.key} className={section.key === 'caution' ? 'part caution' : 'part'}>
      <Heading>{section.title}</Heading>
      <ul>
        {section.items.map((item, index) => (
          <li key={index}>
            <span>{item.text}</span> <Refs numbers={item.refs} sources={sources} />
          </li>
        ))}
      </ul>
    </section>
  ))
}

// reply는 reply.js의 readReply가 돌려준 것
export function Answer({ reply, asked, understood, onChoose }) {
  const { found, summary, hint, facts, sections, steps, choices, sources } = reply
  return (
    <div className="answer">
      {understood && understood !== asked && (
        <p className="small muted">이렇게 이해했어요: {understood}</p>
      )}
      <h2 className={found ? 'conclusion found' : 'conclusion'}>
        {summary.text}{' '}
        <Refs numbers={summary.refs} sources={sources} />
      </h2>
      {hint && <p>{hint}</p>}
      {facts.length > 0 && (
        <p className="muted">{facts.map(({ label, value }) => `${label} ${value}`).join(', ')}</p>
      )}
      {choices.length > 0 && (
        <div className="choices">
          {choices.map((choice) => (
            <button
              key={choice.label}
              className="button secondary"
              disabled={!onChoose}
              onClick={() => onChoose(choice.question)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      )}
      <Sections sections={sections} sources={sources} />
      {steps.length > 0 && (
        <ol className="answer-steps">
          {steps.map((step, index) => (
            <li key={step.key}>
              <h3>
                {index + 1}. {step.title}
              </h3>
              {step.when && (
                <p>
                  {step.when.text} <Refs numbers={step.when.refs} sources={sources} />
                </p>
              )}
              <Sections
                sections={[...step.sections, ...step.papers]}
                sources={sources}
                Heading="h4"
              />
            </li>
          ))}
        </ol>
      )}
      {sources.length > 0 && (
        <ul className="sources">
          {sources.map((source) => (
            <li key={source.number}>
              <span className="ref">{source.number}</span>
              <a href={source.url} target="_blank" rel="noreferrer">
                {sourceTitle(source)}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

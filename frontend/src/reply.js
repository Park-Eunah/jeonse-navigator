// 서버의 답(reply)을 화면에 보여 주기 쉬운 모양으로 바꾼다

const SECTIONS = {
  order_reasons: '순서를 이렇게 정한 이유',
  caution: '주의할 일',
  todo: '할 일',
  reasons: '금액이 달라지는 이유',
  documents: '모두 내는 서류',
  documents_if: '해당하는 경우만 내는 서류',
  tips: '알아 두세요',
}
const PAPERS = ['documents', 'documents_if']

// '문장 [1][2]' -> { text: '문장', refs: [1, 2] }
function readLine(line) {
  const refs = [...line.matchAll(/\[(\d+)\]/g)].map((match) => Number(match[1]))
  return { text: line.replace(/ ?\[\d+\]/g, '').trim(), refs: [...new Set(refs)] }
}

// 내용이 없는 칸은 서버가 보내지 않는다
function readSections(part, wanted) {
  return Object.entries(SECTIONS)
    .filter(([key]) => part[key]?.length > 0 && wanted(key))
    .map(([key, title]) => ({ key, title, items: part[key].map(readLine) }))
}

export function readReply({ answer, message, hint, choices, sources, case: facts }) {
  const steps = (answer?.steps ?? []).map((step) => ({
    key: step.key,
    title: step.title,
    when: step.when ? readLine(step.when) : null,
    sections: readSections(step, (key) => !PAPERS.includes(key)),
    papers: readSections(step, (key) => PAPERS.includes(key)),
  }))
  return {
    found: Boolean(answer),
    summary: answer ? readLine(answer.summary) : { text: message, refs: [] },
    hint,
    facts,
    sections: answer ? readSections(answer, () => true) : [],
    steps,
    choices,
    sources,
  }
}

export const sourceTitle = ({ document, section }) => `${document} ${section}`.trim()

// 끝나기 전에 여러 번 안내받았으면 마지막 안내를 쓴다
export function findGuide(session) {
  return session.messages.findLast((message) => message.question === null)?.reply
}

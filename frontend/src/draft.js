// 2번, 3번 화면에서 채우는 값. '할 일 보기'를 누를 때 서버에 저장한다.

export const EMPTY_FIELDS = {
  fixed_date: '',
  report_date: '',
  movein_date: '',
  end_date: '',
  deposit: '',
  landlord: '',
  mortgage_date: '',
  mortgage_amount: '',
}

export const EMPTY_DRAFT = {
  id: null, // 이미 저장한 상담을 고칠 때만 있음
  answers: { notice: '', contact: '', living: '', question: '' },
  photos: { contract: null, registry: null },
  fields: EMPTY_FIELDS,
  unclear: [],
  read: [], // 읽은 서류: 'contract', 'registry'
  ready: false, // 3번 화면으로 갈 수 있는지
}

export function draftFromConsultation({ id, facts }) {
  const { notice, contact, living, question, ...saved } = facts
  const fields = Object.fromEntries(
    Object.keys(EMPTY_FIELDS).map((name) => [name, saved[name] == null ? '' : String(saved[name])]),
  )
  return {
    ...EMPTY_DRAFT,
    id,
    answers: { notice, contact, living, question },
    fields,
    ready: true,
  }
}

export function factsFromDraft({ answers, fields }) {
  const number = (value) => (value === '' ? null : Number(value))
  return {
    ...answers,
    ...Object.fromEntries(Object.entries(fields).map(([name, value]) => [name, value || null])),
    landlord: fields.landlord,
    deposit: number(fields.deposit),
    mortgage_amount: number(fields.mortgage_amount),
  }
}

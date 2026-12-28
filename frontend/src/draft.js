// 2번, 3번 화면에서 채우는 값. '할 일 보기'를 누르면 situation으로 바꿔 서버에 보낸다.

export const EMPTY_DRAFT = {
  id: null, // 이미 시작한 상담을 고칠 때만 있음
  answers: { notice: '', contact: '', living: '', moving: '', question: '' },
  photos: { contract: null, registry: null },
  fields: { end_date: '', deposit: '', landlord: '', rights: '' },
  unclear: [], // 사진에서 확실히 읽지 못한 칸
  reasons: {}, // 읽지 못한 이유. 예: { end_date: '글자가 잘렸을 수 있어요.' }
  papers: {}, // 서류에서 읽은 전체 값. 예: { registry: /documents/read의 답 }
  ready: false, // 3번 화면으로 갈 수 있는지
}

const NAMES = {
  notice: 'notified_2months_before',
  contact: 'landlord_reachable',
  living: 'still_living',
  moving: 'planning_to_move',
}

// 이미 확인한 상황으로 채운다. 새 상담이면 id를 null로 준다
export function draftFromSituation(situation, id) {
  const answers = Object.fromEntries(
    Object.entries(NAMES).map(([name, key]) => [
      name,
      key in situation ? (situation[key] ? 'yes' : 'no') : '',
    ]),
  )
  return {
    ...EMPTY_DRAFT,
    id,
    answers: { ...answers, question: '' },
    fields: {
      ...EMPTY_DRAFT.fields,
      end_date: situation.end_date ?? '',
      deposit: String(situation.deposit ?? ''),
      rights: situation.rights ?? '',
    },
    ready: true,
  }
}

// null은 "모름"이고 false는 "아니오"다. 둘은 안내가 다르다
export function situationFromDraft({ answers, fields }) {
  const yesNo = (value) => (value === 'yes' ? true : value === 'no' ? false : null)
  return {
    end_date: fields.end_date || null,
    deposit: fields.deposit ? Number(fields.deposit) : null,
    rights: fields.rights.trim() || null,
    notified_2months_before: yesNo(answers.notice),
    landlord_reachable: yesNo(answers.contact),
    still_living: yesNo(answers.living),
    planning_to_move: answers.living === 'yes' ? yesNo(answers.moving) : null,
  }
}

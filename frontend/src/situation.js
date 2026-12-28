// 확인한 상황(situation)을 화면에 보여 줄 글로 바꾼다. 확인하지 않은 값은 넣지 않는다

import { formatDate, formatWon } from './format.js'

const YES_NO = {
  still_living: ['거주', '살고 있음', '이미 이사함'],
  planning_to_move: ['이사', '곧 이사할 예정', '계획 없음'],
  landlord_reachable: ['집주인', '연락됨', '연락 안 됨'],
  notified_2months_before: ['나가겠다고 알림', '만기 2개월 전까지 알림', '알리지 않음'],
}

export function describe(situation) {
  const rows = []
  if (situation.end_date) rows.push({ label: '만기일', value: formatDate(situation.end_date) })
  if (situation.deposit) rows.push({ label: '보증금', value: formatWon(situation.deposit) })
  for (const [name, [label, yes, no]] of Object.entries(YES_NO)) {
    if (name in situation) rows.push({ label, value: situation[name] ? yes : no })
  }
  if (situation.rights) rows.push({ label: '등기부의 권리', value: situation.rights })
  return rows
}

export const describeLine = (situation) =>
  describe(situation)
    .map(({ label, value }) => `${label} ${value}`)
    .join(', ')

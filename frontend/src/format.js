// '2026-11-30' -> '2026년 11월 30일'
export function formatDate(value) {
  const [year, month, day] = value.split('-').map(Number)
  return `${year}년 ${month}월 ${day}일`
}

// 210000000 -> '2억 1,000만 원'
export function formatWon(value) {
  const amount = Number(value)
  const eok = Math.floor(amount / 100000000)
  const man = Math.floor((amount % 100000000) / 10000)
  const won = amount % 10000
  const parts = []
  if (eok) parts.push(`${eok.toLocaleString()}억`)
  if (man) parts.push(`${man.toLocaleString()}만`)
  if (won || parts.length === 0) parts.push(won.toLocaleString())
  return `${parts.join(' ')} 원`
}

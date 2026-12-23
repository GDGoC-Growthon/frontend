import type { Student } from '../admission/accounts'
import type { Session } from '../session/session'

export type Goal = { text: string; date: string }
export type Day = { seconds: number; periods: number; awards: number[] }
export type Rank = Pick<Student, 'id' | 'name'> & {
  score: number
  title?: number
  rank?: number | null
}
export type RecordBook = Student & {
  totalSeconds?: number
  rankingMonth?: number
  ranks?: Rank[]
  ownRank?: Rank
  received?: number[]
  days: Record<string, Day>
  streak: number
  title?: number
  pinned?: number
  goal?: Goal
  participates: boolean
}
export const awardCodes = [
  'EFFORT',
  'PERFECT_ATTENDANCE',
  'EXEMPLARY',
  'DILIGENCE_50H',
  'IMPROVEMENT',
  'ACADEMIC_EXCELLENCE',
  'DILIGENCE_10H',
  'DILIGENCE_30H',
] as const
export const challenges = [
  ['노력상', '시작이 반이다', '첫 교시 완료', '교시'],
  ['개근상', '결석이 뭐예요?', '20일 연속 정규 교시 완료', '일'],
  ['모범상', '범생이', '적발 없이 교시 10번 연속 마치기', '회'],
  ['성실상', '의자에 본드칠한', '누적 공부 시간 50시간', '시간'],
  ['향상상', '폭풍 성장 중', '지난주보다 이번 주 공부 시간 증가', '분'],
  ['학업우수상', '이달의 전교 1등', '이달의 공부왕 월간 1위 달성', '회'],
  ['성실상', '공부 워밍업', '누적 공부 시간 10시간 달성', '시간'],
  ['성실상', '집중력 만렙', '누적 공부 시간 30시간 달성', '시간'],
] as const

export function dateKey(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-')
}
export function goalLabel(goal: Goal) {
  const days = (Date.parse(goal.date) - Date.parse(dateKey())) / 86400000
  return goal.text + '  ' + (days === 0 ? 'D-day' : days < 0 ? 'D+' + -days : 'D-' + days)
}
function offset(day: string, n: number) {
  return new Date(Date.parse(day) + n * 86400000).toISOString().slice(0, 10)
}

const prefix = 'ppomogo:records:'
export function load(student: Student): RecordBook {
  const raw = localStorage.getItem(prefix + student.id)
  return raw ? JSON.parse(raw) : { ...student, days: {}, streak: 0, participates: false }
}
export function save(book: RecordBook) {
  localStorage.setItem(prefix + book.id, JSON.stringify(book))
}

export function total(book: RecordBook, month = '') {
  if (!month && book.totalSeconds !== undefined) return book.totalSeconds
  return Object.entries(book.days).reduce(
    (sum, [key, day]) => (key.startsWith(month) ? sum + day.seconds : sum),
    0,
  )
}
export function rankingDeadline(now: number) {
  // Calendar boundaries are Korean midnight, regardless of the browser's zone.
  const korea = new Date(now + 9 * 3600_000)
  const month = korea.getUTCMonth() + 1
  const end = Date.UTC(korea.getUTCFullYear(), month, 1)
  const remaining = end - korea.getTime()
  const minutes = Math.floor(remaining / 60_000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  const label = days
    ? `마감까지 ${days}일 ${hours % 24}시간`
    : hours
      ? `마감까지 ${hours}시간 ${minutes % 60}분`
      : minutes
        ? `마감까지 ${minutes}분`
        : '곧 마감돼요!'
  return {
    month,
    date: korea.toISOString().slice(0, 10),
    tone: days ? 'normal' : hours ? 'today' : 'soon',
    label,
  }
}

export function ranking(book: RecordBook, today: string): Rank[] {
  if (book.ranks) return book.ranks
  const classmates: RecordBook[] = [book]
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix) && key !== prefix + book.id)
      classmates.push(JSON.parse(localStorage.getItem(key)!))
  }
  return classmates
    .filter((b) => b.participates)
    .map((b) => ({ ...b, score: total(b, today.slice(0, 7)) }))
    .filter((b) => b.score > 0)
    .sort((a, b) => b.score - a.score)
}

export function progress(book: RecordBook, today: string, first: boolean) {
  let consecutive = 0
  const latest = book.days[today]?.periods >= 2 ? today : offset(today, -1)
  while (book.days[offset(latest, -consecutive)]?.periods >= 2) consecutive++
  const weekday = (new Date(today).getUTCDay() + 6) % 7
  const lastWeek = Array.from(
    { length: 7 },
    (_, i) => book.days[offset(today, i - weekday - 7)]?.seconds ?? 0,
  )
  const previousAverage = lastWeek.reduce((a, b) => a + b, 0) / 7
  const periods = Object.values(book.days).reduce((sum, d) => sum + d.periods, 0)
  return [
    [periods, 1],
    [consecutive, 20],
    [book.streak, 10],
    [Math.floor(total(book) / 3600), 50],
    [
      previousAverage ? Math.floor(book.days[today].seconds / 60) : 0,
      Math.ceil(previousAverage / 60) + 50,
    ],
    [first ? 1 : 0, 1],
    [Math.floor(total(book) / 3600), 10],
    [Math.floor(total(book) / 3600), 30],
  ]
}
export function earned(book: RecordBook, today: string) {
  if (book.received) return book.received
  return [
    ...new Set(
      Object.entries(book.days).flatMap(([date, day]) =>
        day.awards.filter((id) => id !== 5 || date.slice(0, 7) === today.slice(0, 7)),
      ),
    ),
  ]
}
export function updateBook(
  base: RecordBook,
  session: Pick<Session, 'studied' | 'completed' | 'cleanStreak'>,
  today: string,
  participates: boolean,
) {
  const previous = base.days[today]
  const day: Day = {
    seconds: (previous?.seconds ?? 0) + session.studied,
    periods: (previous?.periods ?? 0) + session.completed,
    awards: [...(previous?.awards ?? [])],
  }
  const book = {
    ...base,
    days: { ...base.days, [today]: day },
    participates,
    streak: session.cleanStreak,
  }
  if (participates) {
    // A monthly rank is counted only once the first class has finished.
    const existing = earned(book, today)
    const first = day.periods > 0 && ranking(book, today)[0]?.id === book.id
    progress(book, today, first).forEach(([value, goal], i) => {
      if (i < 6 && value >= goal && !existing.includes(i)) day.awards.push(i)
    })
  }
  if (book.pinned !== undefined && earned(book, today).includes(book.pinned))
    book.pinned = undefined
  return book
}

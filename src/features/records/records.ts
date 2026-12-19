import type { Student } from '../admission/accounts'
import type { Session } from '../session/session'

export type Goal = { text: string; date: string }
export type Day = { seconds: number; periods: number; awards: number[] }
export type RecordBook = Student & {
  days: Record<string, Day>
  streak: number
  title?: number
  pinned?: number
  goal?: Goal
  participates: boolean
}
export const challenges = [
  ['노력상', '시작이 반이다', '첫 교시 완료', '교시'],
  ['개근상', '결석이 뭐예요?', '20일 연속 정규 교시 완료', '일'],
  ['모범상', '범생이', '적발 없이 교시 10번 연속 마치기', '회'],
  ['성실상', '의자에 본드칠한', '누적 공부 시간 50시간', '시간'],
  ['향상상', '사람 됐네', '지난주 평균보다 1교시(50분) 더 공부', '분'],
  ['학업우수상', '엄친아', '이달 누적 공부 시간 1등 (매달 다시 받을 수 있음)', '회'],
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
  return Object.entries(book.days).reduce(
    (sum, [key, day]) => (key.startsWith(month) ? sum + day.seconds : sum),
    0,
  )
}
export function ranking(book: RecordBook, today: string) {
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
  ]
}
export function earned(book: RecordBook, today: string) {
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
      if (value >= goal && !existing.includes(i)) day.awards.push(i)
    })
  }
  if (book.pinned !== undefined && earned(book, today).includes(book.pinned))
    book.pinned = undefined
  return book
}

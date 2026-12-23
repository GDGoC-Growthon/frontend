import type { Client } from './client'
import { awardCodes, challenges, type RecordBook, type Rank } from '../features/records/records'

export type Routine = 'SHORT' | 'REGULAR'
interface Totals {
  dailyRecordId: number | null
  completedPeriods: number
  todayFocusMinutes: number
  totalStudyMinutes: number
  dailyStatus: 'ATTENDING' | 'EARLY_LEAVE' | 'FORCED_LEAVE' | 'GO_HOME' | null
}
export interface Home extends Totals {
  targetPeriods: number
  studyDate: string
  notificationAllowed: boolean
}
type Blackboard = { goalText: string | null; dDayDate: string | null }
type Award = { awardCode: string; earned: boolean; equipped: boolean }
type MonthlyRank = {
  userId: number
  rank: number | null
  name: string
  equippedTitle: string | null
  monthlyStudyMinutes: number
}
type Ranking = { month: number; rankings: MonthlyRank[]; myRank: MonthlyRank | null }
export function awardId(code: string) {
  return awardCodes.findIndex((value) => value === code)
}
function rank(row: MonthlyRank): Rank {
  const title = challenges.findIndex((c) => c[1] === row.equippedTitle)
  return {
    id: 'user-' + row.userId,
    name: row.name,
    score: row.monthlyStudyMinutes * 60,
    title: title < 0 ? undefined : title,
    rank: row.rank,
  }
}
export function setTotals(
  book: RecordBook,
  date: string,
  data: Pick<Totals, 'todayFocusMinutes' | 'completedPeriods' | 'totalStudyMinutes'>,
): RecordBook {
  const day = {
    ...book.days[date],
    seconds: data.todayFocusMinutes * 60,
    periods: data.completedPeriods,
  }
  return { ...book, totalSeconds: data.totalStudyMinutes * 60, days: { ...book.days, [date]: day } }
}
export async function fetchBoard(client: Client, book: RecordBook): Promise<RecordBook> {
  if (!book.participates) {
    return {
      ...book,
      received: [],
      title: undefined,
      ranks: [],
      ownRank: undefined,
      rankingMonth: undefined,
    }
  }
  const [{ awards }, ranking] = await Promise.all([
    client.request<{ awards: Award[] }>('/award'),
    client.request<Ranking>('/ranking'),
  ])
  const received = awards
    .filter((a) => a.earned)
    .map((a) => awardId(a.awardCode))
    .filter((id) => id >= 0)
  const equipped = awards.find((a) => a.equipped)
  const title = equipped ? awardId(equipped.awardCode) : -1
  return {
    ...book,
    received,
    title: title < 0 ? undefined : title,
    pinned: book.pinned !== undefined && received.includes(book.pinned) ? undefined : book.pinned,
    rankingMonth: ranking.month,
    ranks: ranking.rankings.map(rank),
    ownRank: ranking.myRank ? rank(ranking.myRank) : undefined,
  }
}
export async function fetchHome(client: Client) {
  const [home, board] = await Promise.all([
    client.request<Home>('/home'),
    client.request<Blackboard>('/blackboard'),
  ])
  const date = home.studyDate
  const book = setTotals(
    {
      ...client.student,
      streak: 0,
      participates: home.notificationAllowed,
      days: { [date]: { seconds: 0, periods: 0, awards: [] } },
      received: [],
      ranks: [],
      goal:
        board.goalText && board.dDayDate
          ? { text: board.goalText, date: board.dDayDate }
          : undefined,
    },
    date,
    home,
  )
  return { home, book: await fetchBoard(client, book) }
}
export async function fetchTimetable(client: Client, book: RecordBook, date: string) {
  const data = await client.request<Totals>('/timetable/today')
  return setTotals(book, date, data)
}

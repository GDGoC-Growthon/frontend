import { awardCodes, type RecordBook, type Goal } from '../features/records/records'
import {
  initialSession,
  sessionReducer,
  readySeconds,
  breakLength,
  duration,
  type Session,
  type Action,
} from '../features/session/session'
import { notificationsEnabled } from '../features/session/notifications'
import { ApiError, type Client } from './client'
import { awardId, fetchBoard, fetchHome, fetchTimetable, setTotals, type Routine } from './records'

type Inspection = { inspectionId: number; scheduledSecond: number }
type Period = {
  sessionId: number
  remainingToiletChances: number
  scheduledInspections: Inspection[]
}
type Checkpoint = {
  dailyRecordId: number
  session: Session
  period?: Period
  computer: boolean
  call?: number
  awaySince?: number
  offset: number
}
type View = Checkpoint & {
  pendingComputer?: boolean
  date: string
  book: RecordBook
  failure?: Error
  loaded: boolean
}
type End = { completedPeriods: number; todayFocusMinutes: number }
type Complete = End & {
  remainingToiletChances: number
  breakSeconds: number
  lunchTimeNext: boolean
}
type Failure = {
  inspectionId: number
  warningCount: number
  penaltyType: 'COPY_TEXT' | 'WARNING'
  copySentences: string[]
}
type Task = () => Promise<void>
const routine = (s: Session): Routine => (s.minutes === 25 ? 'SHORT' : 'REGULAR')
const mode = (computer: boolean) => (computer ? 'PC' : 'BOOK')

// A suspended tab can resume several phases late. Do not cross a server boundary
// before the corresponding period has been opened or acknowledged.
function limitTick(s: Session, action: Action): Action {
  if (action.type !== 'tick' || s.interruption) return action
  const ends: Partial<Record<Session['phase'], number>> = {
    ready: readySeconds,
    class: duration(s),
    finished: 4,
    break: breakLength(s),
  }
  const end = ends[s.phase]
  return end ? { type: 'tick', seconds: Math.min(action.seconds, end - s.elapsed) } : action
}

export class SchoolServer {
  private listeners = new Set<() => void>()
  private queue: Task[] = []
  private running = false
  private started = false
  private key: string
  private state: View
  constructor(private client: Client) {
    this.key = client.storageKey
    this.state = {
      loaded: false,
      computer: false,
      offset: 0,
      dailyRecordId: 0,
      session: initialSession(),
      date: '',
      book: { ...client.student, participates: false, days: {}, streak: 0 },
    }
  }
  snapshot = () => this.state
  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  private patch(next: Partial<View>) {
    this.state = { ...this.state, ...next }
    this.listeners.forEach((fn) => fn())
  }
  private update(next: Partial<Checkpoint> & Pick<View, 'pendingComputer'>) {
    this.patch(next)
    const { session, period, dailyRecordId, computer, call, awaySince, offset } = this.state
    try {
      if (session.phase === 'early' || session.phase === 'report') localStorage.removeItem(this.key)
      else if (dailyRecordId)
        localStorage.setItem(
          this.key,
          JSON.stringify({ session, period, dailyRecordId, computer, call, awaySince, offset }),
        )
    } catch {
      /* A blocked storage area only disables recovery. */
    }
  }
  // Serialize writes so a mode change or toilet return never overtakes completion.
  private submit(task: Task) {
    if (this.state.failure) return
    this.queue.push(task)
    void this.drain()
  }
  private async drain() {
    if (this.running) return
    this.running = true
    try {
      while (this.queue.length) {
        await this.queue[0]()
        this.queue.shift()
      }
    } catch (e) {
      this.patch({ failure: e instanceof Error ? e : new Error('서버 요청에 실패했어요.') })
    } finally {
      this.running = false
    }
  }
  retry = () => {
    this.patch({ failure: undefined })
    void this.drain()
  }
  load = () => {
    if (this.started) return
    this.started = true
    this.submit(async () => {
      const { home, book } = await fetchHome(this.client)
      let resume: Checkpoint | undefined
      try {
        const saved = JSON.parse(localStorage.getItem(this.key) || 'null') as Checkpoint | null
        if (
          saved &&
          saved.dailyRecordId === home.dailyRecordId &&
          home.dailyStatus === 'ATTENDING' &&
          saved.offset + saved.session.completed === home.completedPeriods &&
          saved.offset + 2 === home.targetPeriods
        ) {
          resume = saved
          // The OS notification no longer exists after a page reload.
          if (saved.call && !saved.session.interruption)
            resume.session = sessionReducer(saved.session, { type: 'check' })
        }
        const pinned = Number(localStorage.getItem(this.key + ':pin') ?? -1)
        if (awardCodes[pinned] && !book.received?.includes(pinned)) book.pinned = pinned
      } catch {
        /* Fresh login without a checkpoint. */
      }
      this.patch({ date: home.studyDate, book, loaded: true, ...resume })
      this.syncAlerts(notificationsEnabled())
    })
  }
  syncAlerts = (enabled: boolean) => {
    this.submit(async () => {
      if (this.state.book.participates === enabled) return
      const result = await this.client.request<{ notificationAllowed: boolean }>(
        '/notification',
        'PATCH',
        { notificationAllowed: enabled },
      )
      this.patch({ book: { ...this.state.book, participates: result.notificationAllowed } })
      this.refresh('board')
    })
  }
  refresh = (dialog: 'board' | 'timetable') => {
    this.submit(async () => {
      const { book, date } = this.state
      this.patch({
        book:
          dialog === 'board'
            ? await fetchBoard(this.client, book)
            : await fetchTimetable(this.client, book, date),
      })
    })
  }
  change = (
    patch: { goal?: Goal; title?: number; pinned?: number },
    done?: () => void,
    invalidGoal?: (message: string) => void,
  ) => {
    this.submit(async () => {
      if (patch.goal) {
        try {
          await this.client.request('/blackboard', 'PATCH', {
            goalText: patch.goal.text,
            dDayDate: patch.goal.date,
          })
        } catch (error) {
          // A rejected value must be edited, not retried unchanged at the head of the queue.
          if (invalidGoal && error instanceof ApiError && [400, 422].includes(error.status)) {
            invalidGoal(error.message)
            return
          }
          throw error
        }
      }
      // Recheck after earlier queued changes, including repeated clicks on the same button.
      if ('title' in patch && this.state.book.title !== patch.title) {
        if (patch.title === undefined) await this.client.request('/award/equip', 'DELETE')
        else
          await this.client.request('/award/equip', 'PATCH', { awardCode: awardCodes[patch.title] })
      }
      if ('pinned' in patch) {
        try {
          localStorage.setItem(this.key + ':pin', String(patch.pinned ?? -1))
        } catch {
          /* In-memory pin. */
        }
      }
      this.patch({ book: { ...this.state.book, ...patch } })
      done?.()
    })
  }
  toggle = (computer: boolean) => {
    const { period, session, pendingComputer, failure } = this.state
    if (
      !period ||
      session.phase !== 'class' ||
      session.interruption ||
      failure ||
      pendingComputer !== undefined
    )
      return
    // Use the selection for immediate departures. Only persist it after PATCH succeeds.
    this.patch({ pendingComputer: computer })
    this.submit(async () => {
      if (this.state.period?.sessionId !== period.sessionId || this.state.session.interruption) {
        this.patch({ pendingComputer: undefined })
        return
      }
      await this.client.request('/' + period.sessionId + '/mode', 'PATCH', {
        studyMode: mode(computer),
      })
      this.update({ computer, pendingComputer: undefined })
    })
  }

  private async start(s: Session) {
    const { dailyRecordId, computer } = this.state
    const period = await this.client.request<Period>('/start', 'POST', {
      dailyRecordId,
      routineType: routine(s),
      isSelfStudy: s.optional,
      studyMode: mode(computer),
    })
    this.update({
      period,
      call: undefined,
      session: { ...s, remainingToiletChances: period.remainingToiletChances },
    })
  }
  private async finish(s: Session, stop: boolean) {
    const { period, session, date, book, offset } = this.state
    if (!period) return
    const path = '/' + period.sessionId
    let result: End
    if (stop) {
      result = await this.client.request<End>(path + '/stop', 'POST', {
        elapsedFocusMinutes: Math.floor(session.elapsed / 60),
      })
    } else {
      const complete = await this.client.request<Complete>(path + '/complete', 'POST')
      result = complete
      s = {
        ...s,
        breakSeconds: complete.breakSeconds ?? s.breakSeconds,
        lunchTimeNext: complete.lunchTimeNext,
        remainingToiletChances: complete.remainingToiletChances,
      }
    }
    const totalStudyMinutes =
      (book.totalSeconds ?? 0) / 60 + result.todayFocusMinutes - book.days[date].seconds / 60
    this.patch({ book: setTotals(book, date, { ...result, totalStudyMinutes }) })
    this.update({
      period: undefined,
      call: undefined,
      session: {
        ...s,
        completed: result.completedPeriods - offset,
      },
    })
    if (!stop) this.refresh('board')
  }
  private async leaveSchool(s: Session) {
    const { dailyRecordId, book, date } = this.state
    const report = await this.client.request<End & { awards: { awardCode: string }[] }>(
      '/' + dailyRecordId + '/go_home',
      'POST',
    )
    const day = {
      seconds: report.todayFocusMinutes * 60,
      periods: report.completedPeriods,
      awards: report.awards.map((a) => awardId(a.awardCode)).filter((i) => i >= 0),
    }
    this.patch({ book: { ...book, days: { ...book.days, [date]: day } } })
    this.update({ session: s })
  }

  private async fail(s: Session, call?: number) {
    const period = this.state.period
    if (!period) return
    const failed = await this.client.request<Failure>(
      '/' + period.sessionId + '/inspections/fail',
      'POST',
      { inspectionId: call, inspectionType: call ? 'RANDOM_CALL' : 'TAB_LEAVE' },
    )
    const copy = failed.penaltyType === 'COPY_TEXT'
    this.update({
      call: undefined,
      session: {
        ...s,
        interruption: copy ? 'copy' : 'warning',
        warnings: failed.warningCount,
        pausedFor: 0,
        penalty: copy ? failed : undefined,
      },
    })
  }
  inspect = (id: number, ask: boolean, replyBy?: number) => {
    this.submit(async () => {
      const { period, session } = this.state
      if (session.interruption || !period?.scheduledInspections.some((i) => i.inspectionId === id))
        return
      if (!ask) await this.client.request('/' + id + '/pass', 'POST')
      this.update({
        period: {
          ...period,
          scheduledInspections: period.scheduledInspections.filter((i) => i.inspectionId !== id),
        },
        call: ask ? id : undefined,
        session: ask ? sessionReducer(session, { type: 'check', replyBy }) : session,
      })
    })
  }

  dispatch = (event: Action) => {
    if (this.state.failure) return
    this.submit(async () => {
      const { session: s, period, call, dailyRecordId, awaySince } = this.state
      if (s.phase === 'early' || s.phase === 'report') return
      if (event.type === 'skip' && call) return
      if (event.type === 'go' && (s.phase === event.phase || s.phase === 'closing')) return
      if (event.type === 'extend' && s.phase !== 'extra') return
      // The backend counts whole seconds and marks only returns after 300s as late.
      // A timer tick may fall immediately after the start request, or after a reload.
      if (s.interruption === 'away' && event.type === 'tick' && awaySince !== undefined) {
        const elapsed = Math.floor((Date.now() - awaySince) / 1000)
        if (elapsed <= 300) {
          this.update({ session: { ...s, pausedFor: elapsed } })
          return
        }
        event = { type: 'tick', seconds: elapsed }
      }
      const next = sessionReducer(s, limitTick(s, event))
      if (next === s) return
      if (event.type === 'start') {
        if (s.phase !== 'setup') return
        const day = await this.client.request<{
          dailyRecordId: number
          completedPeriods: number
          studyDate: string
        }>('/timetable', 'POST', { routineType: routine(next) })
        if (day.studyDate !== this.state.date) {
          const { book } = this.state
          this.patch({
            date: day.studyDate,
            book: {
              ...book,
              days: {
                ...book.days,
                [day.studyDate]: { seconds: 0, periods: day.completedPeriods, awards: [] },
              },
            },
          })
        }
        this.update({
          dailyRecordId: day.dailyRecordId,
          offset: day.completedPeriods,
          session: next,
        })
        return
      }
      if (s.phase === 'ready' && next.phase === 'class') return this.start(next)
      if (s.phase === 'class' && next.phase === 'finished') return this.finish(next, false)
      if (next.phase === 'early' || (next.phase === 'closing' && s.phase !== 'closing')) {
        if (s.phase === 'class') await this.finish(s, true)
        return this.leaveSchool(next)
      }
      if (next.phase === 'extra' && s.phase !== 'finished' && s.phase !== 'extra') {
        const lunchType = s.phase === 'meal' ? 'MEAL' : s.phase === 'nap' ? 'SLEEP' : 'SKIP'
        await this.client.request('/' + dailyRecordId + '/lunch/complete', 'POST', { lunchType })
      }
      if (next.phase === 'overslept' && s.phase === 'nap')
        await this.client.request('/' + dailyRecordId + '/lunch/sleep_timeout', 'POST')
      if (period) {
        if (event.type === 'reply' && s.interruption === 'rollCall') {
          if (next.interruption) return this.fail(next, call)
          if (call) await this.client.request('/' + call + '/pass', 'POST')
          return this.update({ call: undefined, session: next })
        }
        const path = '/' + period.sessionId
        if (event.type === 'leave') {
          const away = await this.client.request<{ remainingToiletChances: number }>(
            path + '/toilet/start',
            'POST',
          )
          next.remainingToiletChances = away.remainingToiletChances
          return this.update({ session: next, awaySince: Date.now() })
        }
        if (s.interruption === 'away' && next.interruption !== 'away') {
          const back = await this.client.request<{ warningCount: number; overtime: boolean }>(
            path + '/toilet/end',
            'POST',
          )
          next.warnings = back.warningCount
          next.interruption = back.overtime ? 'late' : undefined
          if (back.overtime) next.warnedThisClass = true
          return this.update({ session: next, awaySince: undefined })
        }
        if (
          (s.interruption === 'caught' && next.interruption !== 'caught') ||
          event.type === 'missed'
        )
          return this.fail(next, call)
        if (event.type === 'resume' && s.interruption === 'copy' && s.penalty) {
          await this.client.request('/' + s.penalty.inspectionId + '/penalty-complete', 'POST')
          next.penalty = undefined
        }
      }
      this.update({ session: next })
    })
  }
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { authenticate, localServer } from './client'
import { SchoolServer } from './school'
import { readySeconds, duration, breakLength, type Phase } from '../features/session/session'

// These cases create real records. Only run against an explicitly selected local server.
describe.runIf(localServer && import.meta.env.VITE_POMOGO_INTEGRATION === '1')(
  '로컬 Spring 서버 연동',
  () => {
    beforeEach(() => {
      const storage = new Map<string, string>()
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
        removeItem: (key: string) => storage.delete(key),
      })
      vi.stubGlobal('window', { Notification: { permission: 'granted' } })
      vi.stubGlobal('Notification', { permission: 'granted' })
    })
    afterEach(() => vi.unstubAllGlobals())
    async function enroll() {
      const client = await authenticate(
        'qa' + crypto.randomUUID().replaceAll('-', '').slice(0, 16),
        'Sample01!',
        '테스터',
      )
      const server = new SchoolServer(client)
      server.load()
      await until(server, () => server.snapshot().loaded && server.snapshot().book.participates)
      return { server, client }
    }
    async function until(server: SchoolServer, check: () => boolean) {
      await vi.waitFor(
        () => {
          const error = server.snapshot().failure
          if (error) throw error
          expect(check()).toBe(true)
        },
        { timeout: 2500, interval: 20 },
      )
    }
    const phase = (server: SchoolServer, p: Phase) =>
      until(server, () => server.snapshot().session.phase === p)
    async function next(server: SchoolServer) {
      if (server.snapshot().session.phase === 'break')
        server.dispatch({ type: 'tick', seconds: breakLength(server.snapshot().session) })
      await phase(server, 'ready')
      server.dispatch({ type: 'tick', seconds: readySeconds })
      await phase(server, 'class')
    }
    async function finish(server: SchoolServer, p: Phase) {
      server.dispatch({ type: 'tick', seconds: duration(server.snapshot().session) })
      await phase(server, 'finished')
      server.dispatch({ type: 'tick', seconds: 4 })
      await phase(server, p)
    }
    it('50분 두 교시, 점심, 25분 자율, 하교 기록과 상장', async () => {
      const { server, client } = await enroll()
      server.dispatch({ type: 'start', minutes: 50 })
      await next(server)
      server.toggle(true)
      await until(server, () => server.snapshot().computer)
      const [first, second] = server.snapshot().period!.scheduledInspections
      server.inspect(first.inspectionId, false)
      server.inspect(second.inspectionId, true)
      server.dispatch({ type: 'reply', at: Date.now() })
      server.dispatch({ type: 'leave' })
      await until(server, () => server.snapshot().session.interruption === 'away')
      server.dispatch({ type: 'resume' })
      await until(server, () => !server.snapshot().session.interruption)
      await finish(server, 'break')
      server.refresh('timetable')
      server.refresh('board')
      server.change({ title: 0 })
      server.change({ goal: { text: '복습', date: '2099-05-01' } })
      await until(server, () => !!server.snapshot().book.goal)
      expect(server.snapshot().book.title).toBe(0)
      expect(server.snapshot().book.ownRank?.score).toBe(3000)
      server.change({ title: undefined })
      await until(server, () => server.snapshot().book.title === undefined)
      const restored = new SchoolServer(client)
      restored.load()
      await until(restored, () => !!restored.snapshot().book.received?.includes(0))
      expect(restored.snapshot().book.title).toBeUndefined()
      expect(restored.snapshot().book.ownRank?.title).toBeUndefined()
      server.change({ title: 0 })
      await until(server, () => server.snapshot().book.title === 0)
      expect(await client.request('/blackboard')).toMatchObject({
        goalText: '복습',
        dDayDate: '2099-05-01',
      })
      await next(server)
      await finish(server, 'lunch')
      server.dispatch({ type: 'go', phase: 'meal' })
      server.dispatch({ type: 'go', phase: 'extra' })
      await phase(server, 'extra')
      server.dispatch({ type: 'extend', minutes: 25 })
      await phase(server, 'break')
      expect(breakLength(server.snapshot().session)).toBe(600)
      await next(server)
      await finish(server, 'extra')
      server.dispatch({ type: 'go', phase: 'closing' })
      await phase(server, 'closing')
      expect(server.snapshot().book.days[server.snapshot().date]).toMatchObject({
        periods: 2.5,
        seconds: 7500,
        awards: expect.arrayContaining([0]),
      })
      expect(await client.request('/home')).toMatchObject({ dailyStatus: 'GO_HOME' })
    }, 15000)
    it('진행 중 복구, 적발과 깜지, 조퇴', async () => {
      const { server, client } = await enroll()
      server.dispatch({ type: 'start', minutes: 50 })
      await next(server)
      server.inspect(server.snapshot().period!.scheduledInspections[0].inspectionId, true)
      await until(server, () => !!server.snapshot().call)
      const reloaded = new SchoolServer(client)
      reloaded.load()
      await phase(reloaded, 'class')
      expect(reloaded.snapshot().period?.sessionId).toBe(server.snapshot().period?.sessionId)
      expect(reloaded.snapshot().session.interruption).toBe('rollCall')
      reloaded.dispatch({ type: 'reply', at: Date.now() })
      await until(reloaded, () => !reloaded.snapshot().call)
      reloaded.dispatch({ type: 'caught' })
      reloaded.dispatch({ type: 'tick', seconds: 2 })
      await until(reloaded, () => reloaded.snapshot().session.interruption === 'warning')
      reloaded.dispatch({ type: 'tick', seconds: 3 })
      reloaded.inspect(
        reloaded.snapshot().period!.scheduledInspections[0].inspectionId,
        true,
        Date.now() + 30000,
      )
      reloaded.dispatch({ type: 'reply', at: Date.now() + 31000 })
      await until(reloaded, () => reloaded.snapshot().session.interruption === 'copy')
      expect(reloaded.snapshot().session.penalty?.copySentences).toHaveLength(3)
      reloaded.dispatch({ type: 'resume' })
      reloaded.dispatch({ type: 'go', phase: 'early' })
      reloaded.dispatch({ type: 'go', phase: 'early' })
      await phase(reloaded, 'early')
      expect(await client.request('/home')).toMatchObject({
        dailyStatus: 'EARLY_LEAVE',
        completedPeriods: 0,
      })
    }, 15000)
    it('단축 교시 4회 후 낮잠 미응답 강제 하교', async () => {
      const { server, client } = await enroll()
      server.dispatch({ type: 'start', minutes: 25 })
      for (let i = 1; i <= 4; i++) {
        await next(server)
        await finish(server, i === 4 ? 'lunch' : 'break')
      }
      server.dispatch({ type: 'go', phase: 'nap' })
      server.dispatch({ type: 'tick', seconds: 1200 })
      server.dispatch({ type: 'alarmPlayed', stage: 1 })
      await until(server, () => server.snapshot().session.playedAlarm === 1)
      const restored = new SchoolServer(client)
      restored.load()
      await phase(restored, 'nap')
      expect(restored.snapshot().session.playedAlarm).toBe(1)
      server.dispatch({ type: 'tick', seconds: 180 })
      await phase(server, 'overslept')
      server.dispatch({ type: 'go', phase: 'closing' })
      await phase(server, 'closing')
      expect(await client.request('/home')).toMatchObject({ dailyStatus: 'FORCED_LEAVE' })
    }, 15000)
  },
)

import { describe, expect, it } from 'vitest'
import {
  alarmNumber,
  readySeconds,
  canLeave,
  initialSession,
  sessionReducer,
  type Session,
} from './session'

const tick = (s: Session, seconds: number) => sessionReducer(s, { type: 'tick', seconds })
const start = (minutes: 25 | 50) =>
  tick(sessionReducer(initialSession(), { type: 'start', minutes }), readySeconds)

describe('정규 시간표', () => {
  it.each([25, 50] as const)('%i분 프리셋은 총 100분을 공부하면 점심이 된다', (minutes) => {
    let s = start(minutes)
    for (let i = 1; i <= 100 / minutes; i++) {
      s = tick(s, minutes * 60)
      expect(s.completed).toBe((i * minutes) / 50)
      expect(s.phase).toBe('finished')
      s = tick(s, 4)
      if (i < 100 / minutes) {
        expect(s.phase).toBe('break')
        s = tick(s, minutes * 12 + readySeconds)
      }
    }
    expect(s.phase).toBe('lunch')
    expect(s.studied).toBe(6000)
  })
  it('백그라운드 지연을 반영하되 선택 화면에서 멈춘다', () => {
    expect(tick(start(25), 10000)).toMatchObject({ phase: 'lunch', studied: 6000 })
  })
  it.each([25, 50] as const)('%i분 시간표 이후 매번 직전 교시만큼 쉰다', (preset) => {
    let s = sessionReducer(tick(start(preset), 8000), { type: 'go', phase: 'extra' })
    let previous = preset
    for (const minutes of [25, 25, 50, 50, 25] as const) {
      s = sessionReducer(s, { type: 'extend', minutes })
      const rest = previous === 50 ? 600 : 300
      expect(tick(s, rest - 1).phase).toBe('break')
      s = tick(s, rest + readySeconds)
      expect(s).toMatchObject({ phase: 'class', minutes, elapsed: 0 })
      s = tick(s, minutes * 60 + 4)
      expect(s.phase).toBe('extra')
      previous = minutes
    }
  })
})
describe('검사와 휴식', () => {
  it('첫 교시 잠금, 5분 초과 경고, 자리 비움 시간 제외', () => {
    expect(canLeave(start(50))).toBe(false)
    const s = tick(start(50), 3000 + 4 + 600 + readySeconds)
    expect(canLeave(s)).toBe(true)
    const late = tick(sessionReducer(s, { type: 'leave' }), 300)
    expect(late).toMatchObject({ studied: 3000, interruption: 'late', warnings: 1 })
    expect(canLeave(tick(late, 3))).toBe(false)
  })
  it('두 번째 적발 시 깜지를 끝내야 집중 시간이 다시 누적된다', () => {
    const warned = tick(sessionReducer(start(25), { type: 'caught' }), 2)
    const copy = sessionReducer(tick(warned, 3), { type: 'missed' })
    expect(tick(copy, 100)).toMatchObject({ interruption: 'copy', studied: 0 })
    expect(tick(sessionReducer(copy, { type: 'resume' }), 5).studied).toBe(5)
  })
  it('20분 낮잠 후 1분 간격으로 세 번 울린다', () => {
    const nap = sessionReducer(start(50), { type: 'go', phase: 'nap' })
    expect([1199, 1200, 1260, 1320].map((t) => alarmNumber(tick(nap, t)))).toEqual([0, 1, 2, 3])
    expect(tick(nap, 1380).phase).toBe('overslept')
  })
})

it('중복 넘기기는 다음 단계에 적용되지 않고, 출석 확인 중에는 수업을 끝내지 않는다', () => {
  const studying = tick(start(25), 11)
  const checking = sessionReducer(studying, { type: 'check' })
  const skip = { type: 'skip', phase: 'class' } as const
  expect(sessionReducer(checking, skip)).toBe(checking)
  const done = sessionReducer(studying, skip)
  expect(done).toMatchObject({ phase: 'finished', completed: 0.5, studied: 1500 })
  expect(sessionReducer(done, skip)).toBe(done)
  const resting = tick(done, 4)
  expect(sessionReducer(resting, skip)).toBe(resting)
  const next = sessionReducer(resting, { type: 'skip', phase: 'break' })
  expect(next.phase).toBe('ready')
  expect(sessionReducer(next, { type: 'skip', phase: 'break' })).toBe(next)
})

it('호명 응답 기한이 지난 탭은 첫 클릭만 처리하고 늦은 응답으로 벌칙을 닫을 수 없다', () => {
  const check = sessionReducer(start(25), { type: 'check', replyBy: 30000 })
  const delayed = tick(check, 75)
  expect(delayed.studied).toBe(30)
  const late = sessionReducer(delayed, { type: 'reply', at: 30000 })
  expect(late.interruption).toBe('warning')
  expect(sessionReducer(late, { type: 'reply', at: 31000 })).toBe(late)
})

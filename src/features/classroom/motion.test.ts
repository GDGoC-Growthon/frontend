import { expect, it } from 'vitest'
import { duration, readySeconds, initialSession, type Session } from '../session/session'
import { step, teacherPose } from './motion'

it('문턱부터 교탁까지 역주행이나 순간 이동 없이 입장한다', () => {
  const s: Session = { ...initialSession(), phase: 'ready' }
  for (let frame = 1; frame <= readySeconds * 60; frame++) {
    const dx = teacherPose(s, (frame - 1) / 60).x - teacherPose(s, frame / 60).x
    expect(dx).toBeGreaterThanOrEqual(0)
    expect(dx).toBeLessThan(4.1)
  }
  expect(teacherPose(s, readySeconds)).toEqual(teacherPose({ ...s, phase: 'class' }, 0))
})
it.each([25, 50] as const)('%i분 교시의 왕복과 퇴장을 끊김 없이 연결한다', (minutes) => {
  const s: Session = { ...initialSession(), phase: 'class', minutes }
  expect(teacherPose(s, 8).stride?.direction).toBe(1)
  expect(teacherPose(s, 13).stride?.direction).toBe(-1)
  expect(teacherPose(s, 15)).toEqual(teacherPose(s, 0))
  expect(teacherPose(s, duration(s))).toEqual(teacherPose({ ...s, phase: 'finished' }, 0))
})
it('발이 닿아 있는 동안 바닥 기준 발 위치가 유지된다', () => {
  for (const cycle of [0.05, 0.2, 0.33, 0.45]) {
    const foot = step(cycle, 110, 1)
    expect(foot.x - cycle * 220).toBeCloseTo(-55)
    expect(foot.lift).toBe(0)
  }
})

it('창가에서 정면으로 멈췄다가 반대편을 바라보며 출발한다', () => {
  const s: Session = { ...initialSession(), phase: 'class' }
  const facing = (time: number) => {
    const { stride } = teacherPose(s, time)
    return stride ? stride.direction * stride.turn : 0
  }
  expect(facing(9.5)).toBe(1)
  expect(facing(9.8)).toBeCloseTo(0.61, 2)
  expect(facing(10)).toBe(0)
  expect(facing(12)).toBe(0)
  expect(facing(12.2)).toBeCloseTo(-0.61, 2)
  expect(facing(12.5)).toBe(-1)
  expect(teacherPose(s, 9.9).x).toBeCloseTo(teacherPose(s, 12.1).x)
})

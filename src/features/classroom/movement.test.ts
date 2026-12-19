import { expect, it } from 'vitest'
import { nearbyAction, move, start, type Walker } from './movement'

function walk(player: Walker, direction: string, frames: number) {
  const keys = new Set(direction.split('').map((key) => 'Key' + key))
  for (let frame = 0; frame < frames; frame++) player = move(player, keys, 1 / 60)
  return player
}

it('자리에서 나와 책상을 통과하지 않고 앞쪽 통로를 거쳐 게시판에 도착한다', () => {
  const aisle = walk(start, 'W', 90)
  const blocked = walk(aisle, 'D', 60)
  expect(blocked.x).toBeLessThan(778)
  expect(nearbyAction(blocked)).toBeUndefined()
  const front = walk(blocked, 'W', 120)
  expect(nearbyAction(front)).toBe('goal')
  expect(nearbyAction(walk(front, 'A', 60))).toBe('timetable')
  const board = walk(front, 'D', 170)
  expect(nearbyAction(board)).toBe('board')
  expect(nearbyAction(walk(board, 'D', 180))).toBe('board')
  const otherAisle = walk(board, 'A', 57)
  expect(nearbyAction(otherAisle)).toBe('goal')
  expect(walk(otherAisle, 'S', 80).y).toBeGreaterThan(950)
})
it('대각선과 직선 이동 속도가 같고 반대 키를 누르면 정지한다', () => {
  const player = { ...start, x: 670, y: 900, seatMotion: undefined }
  expect(walk(player, 'WD', 10).distance).toBeCloseTo(walk(player, 'W', 10).distance)
  expect(walk(player, 'WS', 10)).toBe(player)
})

it('내 자리 옆에서만 착석할 수 있고 복귀할 때 책상을 가로지르지 않는다', () => {
  expect(nearbyAction(start)).toBeUndefined()
  const beside = walk(start, 'W', 60)
  expect(nearbyAction(beside)).toBe('seat')
  expect(nearbyAction({ ...beside, x: 1250 })).toBeUndefined()
  expect(nearbyAction(walk(beside, 'W', 30))).toBeUndefined()
  const approaching = walk({ ...beside, seatMotion: 'sit' }, 'W', 10)
  expect(approaching.x).toBe(beside.x)
  expect(nearbyAction(approaching)).toBeUndefined()
  expect(walk(approaching, 'W', 90)).toMatchObject({ x: start.x, y: start.y })
})

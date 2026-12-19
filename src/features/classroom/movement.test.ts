import { expect, it } from 'vitest'
import { byBoard, move, start, type Walker } from './movement'

function walk(player: Walker, direction: string, frames: number) {
  const keys = new Set(direction.split('').map((key) => 'Key' + key))
  for (let frame = 0; frame < frames; frame++) player = move(player, keys, 1 / 60)
  return player
}

it('자리에서 나와 책상을 통과하지 않고 앞쪽 통로를 거쳐 게시판에 도착한다', () => {
  const aisle = walk(start, 'W', 60)
  const blocked = walk(aisle, 'D', 60)
  expect(blocked.x).toBeLessThan(778)
  expect(byBoard(blocked)).toBe(false)
  const front = walk(blocked, 'W', 120)
  const board = walk(front, 'D', 170)
  expect(byBoard(board)).toBe(true)
  expect(byBoard(walk(board, 'D', 180))).toBe(true)
  const otherAisle = walk(board, 'A', 57)
  expect(byBoard(otherAisle)).toBe(false)
  expect(walk(otherAisle, 'S', 80).y).toBeGreaterThan(950)
})
it('대각선과 직선 이동 속도가 같고 반대 키를 누르면 정지한다', () => {
  const player = { ...start, x: 670, y: 900, leavingSeat: false }
  expect(walk(player, 'WD', 10).distance).toBeCloseTo(walk(player, 'W', 10).distance)
  expect(walk(player, 'WS', 10)).toBe(player)
})

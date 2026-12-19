export type Facing = 'left' | 'right' | 'up' | 'down'
export interface Walker {
  x: number
  y: number
  facing: Facing
  leavingSeat: boolean
  distance: number
}

// Foot positions in the 1920 × 1080 classroom. The player's chair opens onto the left aisle.
export const start: Walker = {
  x: 867,
  y: 1030,
  facing: 'left',
  leavingSeat: true,
  distance: 0,
}
const aisles = [
  [624, 718],
  [1202, 1296],
]
export const frontWall = 632
const frontRow = 680
const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max))

export type ClassroomDialog = 'timetable' | 'goal' | 'board'

export function nearbyAction({ x, y }: Walker): ClassroomDialog | undefined {
  if (y > frontRow) return
  if (x < 555) return 'timetable'
  return x < 1340 ? 'goal' : 'board'
}

export function move(player: Walker, keys: ReadonlySet<string>, seconds: number): Walker {
  const pace = 285 * seconds
  if (player.leavingSeat) {
    const x = Math.max(670, player.x - pace)
    return {
      ...player,
      x,
      leavingSeat: x > 670,
      distance: player.distance + player.x - x,
    }
  }
  const dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA'))
  const dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'))
  if (!dx && !dy) return player
  const step = pace / Math.hypot(dx, dy)
  const aisle = aisles.find(([left, right]) => player.x >= left && player.x <= right)
  const y = clamp(player.y + dy * step, frontWall, aisle ? 1030 : frontRow)
  const [left, right] = y > frontRow && aisle ? aisle : [192, 1730]
  const x = clamp(player.x + dx * step, left, right)
  const distance = Math.hypot(x - player.x, y - player.y)
  if (!distance) return player
  const facing = x !== player.x ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'
  return {
    x,
    y,
    facing,
    distance: player.distance + distance,
    leavingSeat: false,
  }
}

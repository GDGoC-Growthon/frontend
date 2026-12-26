import { afterEach, expect, it, vi } from 'vitest'
import alarm1 from './audio/alarm-1.mp3'
import alarm2 from './audio/alarm-2.mp3'
import alarm3 from './audio/alarm-3.mp3'
import attendance from './audio/attendance.mp3'
import classStart from './audio/class-start.mp3'
import breakTime from './audio/break.mp3'
import { alarms, enableSound, ring, stopBell } from './sound'

afterEach(() => vi.unstubAllGlobals())

it('수업·휴식·호명 음원을 한 번씩 미리 불러오고 수업을 넘기면 시작음을 멈춘 뒤 쉬는 시간 음원을 재생한다', async () => {
  const fetchAudio = vi.fn(async (url: string) => new Response(url))
  const source = () => ({ buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() })
  const first = source()
  const second = source()
  const call = source()
  const stages = alarms.map(source)
  const decode = vi.fn(async (data: ArrayBuffer) => new TextDecoder().decode(data))
  class Audio {
    state = 'running'
    resume = vi.fn()
    decodeAudioData = decode
    createBufferSource = vi
      .fn()
      .mockReturnValueOnce(first)
      .mockReturnValueOnce(second)
      .mockReturnValueOnce(call)
      .mockReturnValueOnce(stages[0])
      .mockReturnValueOnce(stages[1])
      .mockReturnValueOnce(stages[2])
  }
  vi.stubGlobal('window', { AudioContext: Audio })
  vi.stubGlobal('AudioContext', Audio)
  vi.stubGlobal('fetch', fetchAudio)
  enableSound()
  enableSound()
  await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(6))
  expect(fetchAudio).toHaveBeenCalledTimes(6)
  ring('start')
  expect(first.buffer).toBe(classStart)
  expect(first.start).toHaveBeenCalledOnce()
  ring('finish')
  expect(first.stop).toHaveBeenCalledBefore(second.start)
  expect(second.buffer).toBe(breakTime)
  expect(second.start).toHaveBeenCalledOnce()
  ring('attendance')
  expect(second.stop).toHaveBeenCalledOnce()
  expect(call.buffer).toBe(attendance)
  expect(call.start).toHaveBeenCalledOnce()
  stopBell()
  expect(call.stop).toHaveBeenCalledOnce()
  alarms.forEach((cue, index) => {
    ring(cue)
    expect(stages[index]).toMatchObject({ buffer: [alarm1, alarm2, alarm3][index], loop: false })
    expect(stages[index].start).toHaveBeenCalledOnce()
  })
  stopBell()
  stages.forEach((stage) => expect(stage.stop).toHaveBeenCalledOnce())
})

it('파일이 없는 알람도 예약된 음까지 모두 취소한다', async () => {
  vi.resetModules()
  const sound = await import('./sound')
  const stop = vi.fn()
  class Audio {
    state = 'running'
    currentTime = 0
    resume = vi.fn()
    createOscillator() {
      return { start: vi.fn(), stop, frequency: {}, connect: () => ({ connect: vi.fn() }) }
    }
    createGain() {
      return {
        gain: {
          setValueAtTime: vi.fn(),
          linearRampToValueAtTime: vi.fn(),
          exponentialRampToValueAtTime: vi.fn(),
        },
      }
    }
  }
  vi.stubGlobal('window', { AudioContext: Audio })
  vi.stubGlobal('AudioContext', Audio)
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(null, { status: 404 })),
  )
  sound.enableSound()
  sound.ring('alarm-1')
  const scheduled = stop.mock.calls.length
  expect(scheduled).toBeGreaterThan(0)
  stop.mockClear()
  sound.stopBell()
  sound.stopBell()
  expect(stop).toHaveBeenCalledTimes(scheduled)
})

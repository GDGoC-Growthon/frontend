import { afterEach, expect, it, vi } from 'vitest'
import classStart from './audio/class-start.mp3'
import breakTime from './audio/break.mp3'
import { enableSound, ring, stopBell } from './sound'

afterEach(() => vi.unstubAllGlobals())

it('두 종을 한 번씩 미리 불러오고 수업을 넘기면 시작음을 멈춘 뒤 쉬는 시간 음원을 재생한다', async () => {
  const fetchAudio = vi.fn(async (url: string) => new Response(url))
  const source = () => ({ buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() })
  const first = source()
  const second = source()
  const decode = vi.fn(async (data: ArrayBuffer) => new TextDecoder().decode(data))
  class Audio {
    state = 'running'
    resume = vi.fn()
    decodeAudioData = decode
    createBufferSource = vi.fn().mockReturnValueOnce(first).mockReturnValueOnce(second)
  }
  vi.stubGlobal('window', { AudioContext: Audio })
  vi.stubGlobal('AudioContext', Audio)
  vi.stubGlobal('fetch', fetchAudio)
  enableSound()
  enableSound()
  await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(2))
  expect(fetchAudio).toHaveBeenCalledTimes(2)
  ring('start')
  expect(first.buffer).toBe(classStart)
  expect(first.start).toHaveBeenCalledOnce()
  ring('finish')
  expect(first.stop).toHaveBeenCalledBefore(second.start)
  expect(second.buffer).toBe(breakTime)
  expect(second.start).toHaveBeenCalledOnce()
  stopBell()
  expect(second.stop).toHaveBeenCalledOnce()
})

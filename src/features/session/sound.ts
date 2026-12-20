import classStart from './audio/class-start.mp3'
import breakTime from './audio/break.mp3'

type Bell = 'start' | 'finish'
const bells = new Map<Bell, AudioBuffer>()
let context: AudioContext | undefined
let playing: AudioBufferSourceNode | undefined

async function preload(audio: AudioContext, cue: Bell, url: string) {
  try {
    const response = await fetch(url)
    if (response.ok) bells.set(cue, await audio.decodeAudioData(await response.arrayBuffer()))
  } catch {
    // The synthesized chime remains available if an MP3 cannot be loaded.
  }
}

export function enableSound() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    void preload(context, 'start', classStart)
    void preload(context, 'finish', breakTime)
  }
  void context.resume()
}

export function stopBell() {
  playing?.stop()
  playing = undefined
}

export function ring(cue: Bell | 'soon' | 'alarm') {
  if (!context || context.state !== 'running') return
  stopBell()
  const buffer = cue === 'start' || cue === 'finish' ? bells.get(cue) : undefined
  if (buffer) {
    playing = context.createBufferSource()
    playing.buffer = buffer
    playing.connect(context.destination)
    playing.start()
    return
  }

  const alarm = cue === 'alarm'
  const tones = alarm ? [880, 659, 880, 659, 880, 659] : [659, 523, 587, 392]
  const start = context.currentTime
  for (const [i, frequency] of tones.entries()) {
    const note = context.createOscillator()
    const volume = context.createGain()
    const at = start + i * (alarm ? 0.22 : 0.38)
    note.frequency.value = frequency
    volume.gain.setValueAtTime(0, at)
    volume.gain.linearRampToValueAtTime(0.13, at + 0.02)
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.85)
    note.connect(volume).connect(context.destination)
    note.start(at)
    note.stop(at + 0.86)
  }
}

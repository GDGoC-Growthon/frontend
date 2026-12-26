import attendance from './audio/attendance.mp3'
import classStart from './audio/class-start.mp3'
import breakTime from './audio/break.mp3'

export const alarms = ['alarm-1', 'alarm-2', 'alarm-3'] as const
type Bell = 'start' | 'finish' | 'attendance' | (typeof alarms)[number]
const alarmFiles = import.meta.glob<string>('./audio/alarm-*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
})
const bells = new Map<Bell, AudioBuffer>()
let context: AudioContext | undefined
const playing = new Set<AudioScheduledSourceNode>()

function track(source: AudioScheduledSourceNode) {
  playing.add(source)
  source.onended = () => playing.delete(source)
}

async function preload(audio: AudioContext, cue: Bell, url: string) {
  try {
    const response = await fetch(url)
    if (response.ok) bells.set(cue, await audio.decodeAudioData(await response.arrayBuffer()))
  } catch {
    // The synthesized chime remains available if an MP3 cannot be loaded.
  }
}

export function soundEnabled() {
  return !!context
}

export function enableSound() {
  if (!window.AudioContext) return
  if (!context) {
    try {
      context = new AudioContext()
    } catch {
      return
    }
    void preload(context, 'start', classStart)
    void preload(context, 'finish', breakTime)
    void preload(context, 'attendance', attendance)
    for (const cue of alarms) {
      const url = alarmFiles['./audio/' + cue + '.mp3']
      if (url) void preload(context, cue, url)
    }
  }
  void context.resume()?.catch(() => {
    // A later user gesture may unlock playback.
  })
}

export function stopBell() {
  playing.forEach((source) => source.stop())
  playing.clear()
}

export function ring(cue: Bell | 'soon') {
  if (!context || context.state !== 'running') return
  stopBell()
  const buffer = cue === 'soon' ? undefined : bells.get(cue)
  if (buffer) {
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.start()
    track(source)
    return source
  }

  if (cue === 'attendance') return
  const alarm = cue.startsWith('alarm-')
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
    track(note)
    note.start(at)
    note.stop(at + 0.86)
  }
}

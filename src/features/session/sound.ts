let context: AudioContext | undefined
export function enableSound() {
  if (!window.AudioContext) return
  context ??= new AudioContext()
  void context.resume()
}

export function ring(alarm = false) {
  if (!context || context.state !== 'running') return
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

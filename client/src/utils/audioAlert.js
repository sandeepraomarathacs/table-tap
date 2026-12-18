// Web Audio API order alert chime (no audio files needed)
let audioCtx = null

const getAudioContext = () => {
  if (typeof window === 'undefined') return null
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (AudioContextClass) {
      audioCtx = new AudioContextClass()
    }
  }
  return audioCtx
}

export const isSoundEnabled = () => {
  try {
    const val = localStorage.getItem('tabletap_sound_enabled')
    return val === null ? true : val === 'true'
  } catch {
    return true
  }
}

export const setSoundEnabled = (enabled) => {
  try {
    localStorage.setItem('tabletap_sound_enabled', enabled ? 'true' : 'false')
  } catch {}
}

/**
 * Play a double-chime ding for new incoming orders
 */
export const playOrderChime = () => {
  if (!isSoundEnabled()) return

  try {
    const ctx = getAudioContext()
    if (!ctx) return

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
      return
    }

    const now = ctx.currentTime

    // First tone (high pitch, clear)
    const osc1 = ctx.createOscillator()
    const gain1 = ctx.createGain()
    osc1.type = 'sine'
    osc1.frequency.setValueAtTime(880, now) // A5
    gain1.gain.setValueAtTime(0.3, now)
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.3)
    osc1.connect(gain1)
    gain1.connect(ctx.destination)
    osc1.start(now)
    osc1.stop(now + 0.3)

    // Second tone (higher chime)
    const osc2 = ctx.createOscillator()
    const gain2 = ctx.createGain()
    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(1174.66, now + 0.15) // D6
    gain2.gain.setValueAtTime(0.3, now + 0.15)
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.5)
    osc2.connect(gain2)
    gain2.connect(ctx.destination)
    osc2.start(now + 0.15)
    osc2.stop(now + 0.5)
  } catch (e) {
    console.warn('Audio alert could not play:', e)
  }
}

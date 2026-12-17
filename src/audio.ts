import type { Cue } from './boxing'
import { V, at } from './math'
import { Car } from './vehicle'
import { Save } from './save'
import { Activities } from './jobs'
import { Weather } from './weather'
import { Camera } from 'three'
export class Sound {
  ctx?: AudioContext
  private noise?: AudioBuffer
  tracks = new Map<string, { gain: GainNode; tone?: OscillatorNode; pan: StereoPannerNode }>()
  start() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume()
      return
    }
    if (!window.AudioContext) return
    const ctx = (this.ctx = new AudioContext())
    const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
      data = noise.getChannelData(0)
    this.noise = noise
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const add = (name: string, hz: number, type?: OscillatorType) => {
      const gain = ctx.createGain(),
        pan = ctx.createStereoPanner()
      gain.gain.value = 0
      gain.connect(pan).connect(ctx.destination)
      const tone = type ? ctx.createOscillator() : undefined
      if (tone && type) {
        tone.type = type
        tone.frequency.value = hz
        tone.connect(gain)
        tone.start()
      } else {
        const n = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter()
        n.buffer = noise
        n.loop = true
        filter.type = 'lowpass'
        filter.frequency.value = hz
        n.connect(filter).connect(gain)
        n.start(0, Math.random() * 2)
      }
      this.tracks.set(name, { gain, tone, pan })
    }
    add('waves', 850)
    add('air', 360)
    add('rain', 4700)
    add('grip', 2400)
    add('foot', 590)
    add('latch', 1420)
    add('tyre', 1300)
    add('sweep', 530)
    add('rigging', 395, 'sine')
    add('passing', 184, 'triangle')
    add('motor', 50, 'triangle')
    add('gear', 120, 'sawtooth')
    add('bass', 55, 'sine')
    add('keys', 220, 'triangle')
    add('siren', 440, 'sine')
  }
  update(
    t: number,
    cam: Camera,
    car: Car | undefined,
    j: Activities,
    w: Weather,
    s: Save['settings'],
    gas: boolean,
    traffic?: V,
    inside = false,
    phase = 0,
    weight = 0,
    door = 0,
  ) {
    if (!this.ctx) return
    const now = this.ctx.currentTime,
      vol = (s.volume / 100) * (w.shelter ? 0.68 : 1)
    const right = at(1).applyQuaternion(cam.quaternion)
    const track = (name: string, g: number, f = 0, source?: V) => {
      const layer = this.tracks.get(name)!
      if (source) {
        const dir = source.clone().sub(cam.position)
        g *= 1 / (1 + (dir.length() / 17) ** 2)
        layer.pan.pan.setTargetAtTime(dir.normalize().dot(right), now, 0.1)
      }
      layer.gain.gain.setTargetAtTime(g * vol, now, 0.1)
      if (layer.tone) layer.tone.frequency.setTargetAtTime(f, now, 0.054)
    }
    const cabin = inside ? 0.32 : 1
    const pulse = Math.min((phase * 2) % 1, 1 - ((phase * 2) % 1))
    track('foot', Math.exp(-pulse * 21) * weight * 0.32)
    const latch = Math.exp(-((Math.abs(door) - 0.09) ** 2) / 0.0016)
    track('latch', latch * 0.33)
    track(
      'rigging',
      0.029 * (0.5 + 0.5 * Math.sin(t * 2.6)) ** 6 * cabin,
      363 + 28 * Math.sin(t * 6.2),
      at(-199, -311),
    )
    track('waves', (0.38 + 0.14 * Math.sin(t * 1.21)) * cabin, 0, at(35, cam.position.z))
    track('air', 0.134 * cabin)
    track('rain', w.rain * (inside ? 0.135 : 0.25))
    track(
      'sweep',
      inside && !w.shelter
        ? w.rain * 0.114 * Math.abs(Math.sin(t * (0.46 + 0.48 * w.rain) * Math.PI * 2)) ** 2
        : 0,
    )
    track('passing', traffic ? 0.06 * cabin : 0, 78 + 7 * Math.sin(t), traffic)
    const v = Math.abs(car?.speed ?? 0),
      note = car ? { coupe: 47, bike: 72, supercar: 62, suv: 38 }[car.kind] : 0
    const gear = Math.min(5, Math.floor(v / 7))
    const pitch = note * (1 + (v - gear * 7) / (5 + gear * 2) + v / 31 + (gas ? 0.28 : 0))
    track('tyre', car ? Math.min(0.19, v * 0.0054) * (0.82 + w.wet * 0.58) * cabin : 0)
    track('motor', car ? (gas ? 0.108 : 0.064) : 0, pitch)
    track('gear', car ? 0.014 : 0, pitch * 2.016)
    track('grip', car?.braking ? Math.min(0.19, v * 0.014) : 0)
    const source = s.radio && car ? undefined : j.party > 0 ? j.meet : at(-15, -8, 16)
    const step = t * 3.32,
      melody = [55, 82.4, 65.4, 98, 73.42, 98, 82.4, 61.74],
      n = melody[Math.floor(step / 2) % 8]
    track('bass', (s.music / 100) * 0.295 * (1 - (step % 1)), n, source)
    track(
      'keys',
      (s.music / 100) * 0.041 * (1 - (step % 1)),
      n * (Math.floor(step) % 2 ? 4 : 6),
      source,
    )
    track('siren', j.heat ? (s.quiet ? 0.008 : 0.034) : 0, 610 + 154 * Math.sin(t * (3 + j.heat)))
  }
  ringside(what: Cue, volume: number) {
    const ctx = this.ctx
    if (!ctx || !this.noise || !volume) return
    const start = ctx.currentTime
    const note = (hz: number, end: number, duration: number, level: number, noise = false) => {
      const env = ctx.createGain()
      env.gain.value = 0
      env.gain.linearRampToValueAtTime((level * volume) / 100, start + 0.005)
      env.gain.exponentialRampToValueAtTime(0.00001, start + duration)
      env.connect(ctx.destination)
      if (noise) {
        const n = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter()
        filter.type = 'bandpass'
        filter.frequency.setValueAtTime(hz, start)
        filter.frequency.exponentialRampToValueAtTime(end, start + duration)
        n.buffer = this.noise!
        n.connect(filter).connect(env)
        n.start(start, Math.random())
        n.stop(start + duration)
      } else {
        const o = ctx.createOscillator()
        o.frequency.setValueAtTime(hz, start)
        o.frequency.exponentialRampToValueAtTime(end, start + duration)
        o.connect(env)
        o.start(start)
        o.stop(start + duration)
      }
    }
    if (what === 'bell') {
      note(890, 886, 1.43, 0.14)
      note(1327, 1320, 1.21, 0.087)
      note(2132, 2110, 0.68, 0.059)
    } else if (what === 'miss' || what === 'evade' || what === 'swish')
      note(1600, 280, 0.34, 0.39, true)
    else {
      const heavy = what === 'power' || what === 'break',
        block = what === 'block' || what === 'parry'
      if (what === 'parry') note(1183, 1400, 0.25, 0.126)
      note(block ? 291 : 173, heavy ? 38 : 61, heavy ? 0.37 : 0.23, heavy ? 0.53 : 0.31)
      note(block ? 3100 : 1810, 280, 0.17, heavy ? 0.81 : 0.58, true)
    }
  }
  pause() {
    if (this.ctx?.state === 'running') void this.ctx.suspend()
  }
}

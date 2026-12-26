import { MotorcyclePhysics } from './MotorcyclePhysics'
export class Sound {
  ctx?: AudioContext
  motor?: GainNode
  noise?: GainNode
  tones: OscillatorNode[] = []
  last = 0
  start() {
    if (this.ctx) {
      void this.ctx.resume()
      return
    }
    const a = (this.ctx = new AudioContext()),
      mix = (this.motor = a.createGain())
    mix.gain.value = 0
    const filter = a.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 510
    mix.connect(filter).connect(a.destination)
    for (let j = 0; j < 5; j++) {
      const osc = a.createOscillator(),
        gain = a.createGain()
      gain.gain.value = [0.64, 0.35, 0.19, 0.13, 0.07][j]
      osc.type = j === 1 ? 'sawtooth' : 'triangle'
      osc.connect(gain).connect(mix)
      osc.start()
      this.tones.push(osc)
    }
    const buffer = a.createBuffer(1, a.sampleRate * 2, a.sampleRate),
      data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const noise = a.createBufferSource(),
      vol = (this.noise = a.createGain())
    noise.loop = true
    noise.buffer = buffer
    vol.gain.value = 0
    noise.connect(vol).connect(a.destination)
    noise.start()
  }
  update(p: MotorcyclePhysics, vol: number, rain: number, gas: boolean) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.tones.forEach((o, j) =>
      o.frequency.setTargetAtTime(
        Math.max(26, (p.rpm / 60) * (p.spec.cyl + 0.62 + p.index * 0.069) * 0.56) *
          [0.5, 1, 1.01, 2, 3.02][j],
        t,
        0.05,
      ),
    )
    this.motor!.gain.setTargetAtTime(!p.fallen ? vol * (gas ? 0.22 : 0.103) : 0, t, 0.073)
    this.noise!.gain.setTargetAtTime(
      vol * (rain * 0.034 + p.speed * 0.00012 + p.slip * 0.063 + p.impact * 0.155),
      t,
      0.04,
    )
    if (p.impact > this.last + 0.15) {
      const o = this.ctx.createOscillator(),
        g = this.ctx.createGain()
      o.frequency.value = 109
      o.frequency.exponentialRampToValueAtTime(26, t + 0.19)
      g.gain.value = 0.38 * vol
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.21)
      o.connect(g).connect(this.ctx.destination)
      o.start()
      o.stop(t + 0.24)
    }
    this.last = p.impact
  }
}

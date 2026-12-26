import { MotorcyclePhysics } from './MotorcyclePhysics'
export class Sound {
  ctx?: AudioContext
  motor?: GainNode
  noise?: GainNode
  brakeTone?: OscillatorNode
  brakeGain?: GainNode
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
      noiseFilter = a.createBiquadFilter(),
      vol = (this.noise = a.createGain())
    noiseFilter.type = 'bandpass'
    noiseFilter.frequency.value = 900
    noiseFilter.Q.value = 0.7
    noise.loop = true
    noise.buffer = buffer
    vol.gain.value = 0
    noise.connect(noiseFilter).connect(vol).connect(a.destination)
    noise.start()
    const bOsc = (this.brakeTone = a.createOscillator()),
      bGain = (this.brakeGain = a.createGain())
    bOsc.type = 'sine'
    bOsc.frequency.value = 145
    bGain.gain.value = 0
    bOsc.connect(bGain).connect(a.destination)
    bOsc.start()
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
    const activeGas = gas && !p.braking
    this.motor!.gain.setTargetAtTime(!p.fallen && p.powered ? vol * (activeGas ? 0.22 : 0.103) : 0, t, 0.073)
    const skid = p.speed > 14 && p.slip > 0.35 ? (p.slip - 0.35) * 0.045 : 0
    this.noise!.gain.setTargetAtTime(
      vol * (rain * 0.034 + p.speed * 0.0001 + skid + p.impact * 0.14),
      t,
      0.06,
    )
    if (this.brakeGain && this.brakeTone) {
      const pad = !p.fallen && p.braking && p.speed > 2 ? Math.min(1, p.speed / 35) * 0.028 * vol : 0
      this.brakeTone.frequency.setTargetAtTime(115 + Math.min(90, p.speed * 1.1), t, 0.08)
      this.brakeGain.gain.setTargetAtTime(pad, t, 0.06)
    }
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

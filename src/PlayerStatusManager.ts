export const boosts = {
  money: { name: 'Double money', cost: 25, info: '2× job payouts', seconds: 300 },
  discount: { name: 'Fuel pass', cost: 12, info: '25% off petrol', seconds: 300 },
  xp: { name: 'Double XP', cost: 20, info: '2× career experience', seconds: 300 },
}
export type Boost = keyof typeof boosts
export const boostKeys = Object.keys(boosts) as Boost[]
export const stockFood = {
  drink: { name: 'Energy drink', cost: 18, gain: 15 },
  premium: { name: 'Premium food', cost: 75, gain: 55 },
}
export const cafeMenu = {
  tea: { name: 'Tea', cost: 15, gain: 10 },
  coffee: { name: 'Coffee', cost: 30, gain: 20 },
  sandwich: { name: 'Sandwich', cost: 40, gain: 25 },
  meal: { name: 'Meal', cost: 80, gain: 50 },
  premiumMeal: { name: 'Premium meal', cost: 120, gain: 75 },
}
export type CafeItem = keyof typeof cafeMenu
export const newStatus = () => ({ energy: 100, sleep: 100, boosts: { money: 0, discount: 0, xp: 0 } })
export type EnergyState = 'excellent' | 'normal' | 'tired' | 'very_tired' | 'exhausted'
export class PlayerStatusManager {
  online = false
  constructor(private read: () => ReturnType<typeof newStatus>) {}
  get data() {
    return this.read()
  }
  get energyState(): EnergyState {
    const e = this.data.energy
    if (e <= 0) return 'exhausted'
    if (e < 20) return 'very_tired'
    if (e < 50) return 'tired'
    if (e < 80) return 'normal'
    return 'excellent'
  }
  get recoveryFactor() {
    return this.data.sleep < 20 ? 0.65 : 1
  }
  get performanceFactor() {
    const e = this.data.energy,
      s = this.data.sleep
    if (e <= 0) return 0
    let f = e < 20 ? 0.78 : 1
    if (s < 20) f *= 0.9
    return f
  }
  tick(seconds: number) {
    const b = this.data.boosts
    for (const k of boostKeys) b[k] = Math.max(0, b[k] - seconds)
  }
  drain(seconds: number, speedKmh: number, loaded: boolean, jobActive: boolean) {
    if (seconds <= 0) return
    const d = this.data
    const riding = speedKmh > 2 ? 0.045 + (speedKmh / 100) * 0.085 : 0
    const mult = (loaded ? 1.25 : 1) * (jobActive ? 1.15 : 1)
    const energyLoss = (0.012 + riding * mult) * seconds
    const sleepLoss = (0.022 + (speedKmh > 2 ? 0.008 : 0)) * seconds
    d.energy = Math.max(0, d.energy - energyLoss)
    d.sleep = Math.max(0, d.sleep - sleepLoss)
  }
  eat(gain: number) {
    const eff = gain * this.recoveryFactor
    this.data.energy = Math.min(100, Math.round((this.data.energy + eff) * 100) / 100)
  }
  rest(hours: number) {
    if (hours <= 0) return
    const d = this.data
    d.sleep = Math.min(100, Math.round((d.sleep + hours * 12.5) * 100) / 100)
    d.energy = Math.min(100, Math.round((d.energy + hours * 12.5) * 100) / 100)
  }
}

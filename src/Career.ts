import { MotorcyclePhysics, bikes } from './MotorcyclePhysics'
import { places, route, nearest, signals, isRed, Node } from './NavigationSystem'
import { dist, Point, clamp } from './TerrainSystem'
export type Kind = 'Ride' | 'Food'
export const fares = {
  Ride: { base: 20, rate: 8, bonus: 15, tip: 50 },
  Food: { base: 15, rate: 7, bonus: 10, tip: 30 },
}
export const metrics = (m: number) => (m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m')
export const eta = (m: number) => Math.max(1, Math.ceil(m / 9))
export function duration(s: number) {
  return Math.floor(Math.ceil(s) / 60) + ':' + String(Math.max(0, Math.ceil(s) % 60)).padStart(2, '0')
}
export type Job = {
  kind: Kind
  from: number
  to: number
  fare: number
  length: number
  loaded: boolean
  time: number
  safe: boolean
  premium: boolean
}
export const initial = () => ({
  balance: 65,
  earned: 0,
  tips: 0,
  expenses: 0,
  daily: 0,
  rides: 0,
  orders: 0,
  violations: 0,
  safety: 100,
  rating: 4.6,
  garage: [0],
  bike: 0,
  coat: 5,
  colors: [0, 1, 3, 4, 2],
  upgrade: [0, 0, 0, 0, 0],
  history: [] as { desc: string; amount: number }[],
  job: null as Job | null,
  day: 1,
  hour: 15.2,
  showIntro: true,
})
export class EconomySystem {
  data = initial()
  get level() {
    return 1 + Math.floor((this.data.rides + this.data.orders) / 2)
  }
  record(desc: string, amount: number) {
    const d = this.data
    d.balance += amount
    if (amount < 0) d.expenses -= amount
    else {
      d.earned += amount
      d.daily += amount
    }
    d.history.unshift({ desc, amount })
    d.history = d.history.slice(0, 60)
  }
  purchase(id: number) {
    const b = bikes[id],
      d = this.data
    if (!d.garage.includes(id)) {
      if (this.level < b.level || d.balance < b.price) return false
      this.record(b.name, -b.price)
      d.garage.push(id)
    }
    d.bike = id
    return true
  }
  upgrade() {
    const d = this.data,
      id = d.bike,
      cost = 45 * (1 + d.upgrade[id])
    if (d.upgrade[id] >= 3 || d.balance < cost) return false
    d.upgrade[id]++
    this.record('Engine upgrade', -cost)
    return true
  }
}
export class Career extends EconomySystem {
  offers: Partial<Record<Kind, Job>> = {}
  message = ''
  noticeTime = 0
  lastSignal = -1
  speeding = 0
  lastFine = -100
  unsafe = 0
  route: Node[] = []
  remaining = 0
  waypoint: number | null = null
  receipt: null | { kind: Kind; fare: number; bonus: number; tip: number; reason: string } = null
  get job() {
    return this.data.job
  }
  get target() {
    const j = this.job
    return j ? places[j.loaded ? j.to : j.from] : this.waypoint !== null ? places[this.waypoint] : null
  }
  notify(s: string) {
    this.message = s
    this.noticeTime = 3.4
  }
  navigate(p: Point) {
    const target = this.target
    if (!target) {
      this.route = []
      this.remaining = 0
      return
    }
    const path = route(p, target.node)
    this.route = path.line
    this.remaining = path.length
    if (!this.job && dist(p, target.node) < 10) {
      this.waypoint = null
      this.notify('Arrived at ' + target.name)
    }
  }
  request(kind: Kind, p: Point, refresh = false) {
    if (!refresh && this.offers[kind]) return this.offers[kind]!
    const data = this.data,
      first = !refresh && (kind === 'Ride' ? data.rides === 0 : data.orders === 0)
    const options = places
      .filter(
        (l) =>
          (kind === 'Ride' || l.food) && (this.level >= 3 || l.id < 13 || l.id === 21 || l.id === 22),
      )
      .sort((a, b) => dist(p, a.node) - dist(p, b.node))
    let from = options[Math.floor(Math.random() * (refresh ? 4 : 2))].id
    let to = 0
    if (first && dist(p, places[0].node) < 80 && p.z > places[0].node.z - 5) {
      from = 0
      to = kind === 'Food' ? 2 : 1
    } else {
      const max = this.level === 1 ? 730 : this.level === 2 ? 1650 : Infinity
      let targets = places.filter(
        (a) =>
          (this.level >= 3 || a.id < 13 || a.id === 21 || a.id === 22) &&
          a.id !== from &&
          route(places[from].node, a.node).length < max,
      )
      if (!targets.length)
        targets = places
          .filter((a) => a.id !== from)
          .sort((a, b) => dist(a.node, places[from].node) - dist(b.node, places[from].node))
          .slice(0, 3)
      if (refresh && targets.length > 1) targets = targets.filter((a) => a.id !== this.offers[kind]?.to)
      to = targets[Math.floor(Math.random() * targets.length)].id
    }
    const length = route(places[from].node, places[to].node).length,
      rate = fares[kind],
      premium = kind === 'Ride' && this.level >= 4 && Math.random() < 0.48
    const fare = Math.round((rate.base + (length / 1000) * rate.rate) * (premium ? 1.65 : 1))
    const job = { kind, from, to, length, fare, premium, time: 0, safe: true, loaded: false }
    this.offers[kind] = job
    return job
  }
  accept(job: Job, p: MotorcyclePhysics) {
    if (this.job) return
    this.data.job = { ...job }
    this.data.showIntro = false
    this.waypoint = null
    this.offers = {}
    this.navigate(p)
    this.notify('Head to ' + this.target!.name)
  }
  cancel(p: MotorcyclePhysics) {
    p.loaded = false
    this.data.job = null
    this.navigate(p)
    this.notify('Job cancelled')
  }
  canInteract(p: MotorcyclePhysics) {
    return !!this.job && !!this.target && dist(p, this.target.node) < 12 && p.speed < 3 && !p.fallen
  }
  interact(p: MotorcyclePhysics) {
    const j = this.job
    if (!j) return false
    if (!this.canInteract(p)) {
      this.notify('Stop inside the pickup or drop zone')
      return false
    }
    if (!j.loaded) {
      j.loaded = true
      j.time = 45 + Math.ceil(j.length / 6.4)
      p.loaded = j.kind === 'Ride'
      this.navigate(p)
      this.notify(p.loaded ? 'Passenger on board' : 'Order collected')
      return true
    }
    const d = this.data,
      policy = fares[j.kind],
      isRide = j.kind === 'Ride',
      success = isRide ? j.safe : j.time > 0
    const bonus = success ? policy.bonus : 0,
      tip =
        j.safe && success && Math.random() < 0.62 ? 5 + Math.floor(Math.random() * (policy.tip - 4)) : 0
    this.record((isRide ? 'Ride' : 'Delivery') + ' · ' + places[j.to].name, j.fare + tip + bonus)
    d.tips += tip
    d.safety = clamp(d.safety + (j.safe ? 2 : 0), 0, 100)
    d.rating = clamp(d.rating + (j.safe && success ? 0.046 : -0.1), 1, 5)
    if (isRide) d.rides++
    else d.orders++
    this.receipt = { kind: j.kind, fare: j.fare, bonus, tip, reason: isRide ? 'Safe riding' : 'On time' }
    d.job = null
    p.loaded = false
    this.navigate(p)
    return true
  }
  penalty(desc: string, cost: number, t: number) {
    if (t - this.lastFine < 1.5) return
    this.lastFine = t
    this.data.violations++
    this.data.safety = Math.max(0, this.data.safety - 4)
    if (this.job) this.job.safe = false
    const charged = Math.min(cost, this.data.balance)
    if (charged) this.record(desc, -charged)
    this.notify(desc + '  −₹' + charged)
  }
  step(p: MotorcyclePhysics, t: number, dt: number) {
    this.noticeTime -= dt
    if (this.job?.kind === 'Food' && this.job.loaded) this.job.time = Math.max(0, this.job.time - dt)
    if (p.speed > 90) {
      this.speeding += dt
      if (this.speeding > 4) {
        this.penalty('Speeding', 5, t)
        this.speeding = -6
      }
    } else this.speeding = 0
    if (this.job && (p.slip > 0.6 || p.ax < -8.8)) this.unsafe += dt
    else this.unsafe = 0
    if (this.job && this.unsafe > 0.55) this.job.safe = false
    const n = signals.find((a) => Math.abs(p.x - a.x) < 6 && Math.abs(p.z - a.z) < 6)
    if (n && this.lastSignal !== n.id && p.speed > 6 && isRed(n, t, Math.abs(Math.cos(p.yaw)) > 0.707))
      this.penalty('Red light', 8, t)
    this.lastSignal = n?.id ?? -1
  }
}
export const saveName = 'city-rider-v1'
export const settings = {
  quality: typeof innerWidth !== 'undefined' && innerWidth < 840 ? 1 : 2,
  sound: 0.42,
  weather: 0,
  cycle: true,
  distance: 5.3,
  steering: 1,
  traffic: 0.72,
}
export class SaveSystem {
  available = false
  save(c: Career, p: MotorcyclePhysics) {
    try {
      localStorage.setItem(
        saveName,
        JSON.stringify({
          career: c.data,
          bike: { x: p.x, z: p.z, yaw: p.yaw, damage: p.damage },
          settings,
        }),
      )
      this.available = true
      return true
    } catch {
      return false
    }
  }
  load(c: Career, p: MotorcyclePhysics) {
    try {
      const s = JSON.parse(localStorage.getItem(saveName) || 'null')
      if (!s) return false
      Object.assign(c.data, s.career)
      Object.assign(settings, s.settings)
      Object.assign(p, s.bike)
      p.y = nearest(p, true).y
      p.index = c.data.bike
      p.loaded = c.job?.kind === 'Ride' && c.job.loaded
      c.navigate(p)
      this.available = true
      return true
    } catch {
      return false
    }
  }
}

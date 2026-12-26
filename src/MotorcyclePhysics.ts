import { clamp, lerp, Point, dist, ground } from './TerrainSystem'
import { nearest, start, surface } from './NavigationSystem'
export const bikes = [
  {
    name: 'Aero 155',
    style: 'Sport',
    mass: 142,
    top: 142,
    hp: 19,
    base: 1.33,
    brake: 9.4,
    grip: 1.02,
    rpm: 11000,
    price: 0,
    level: 1,
    cyl: 1,
  },
  {
    name: 'Torque 390',
    style: 'Naked',
    mass: 168,
    top: 174,
    hp: 44,
    base: 1.36,
    brake: 10.2,
    grip: 1.07,
    rpm: 10300,
    price: 180,
    level: 2,
    cyl: 1,
  },
  {
    name: 'Heritage 350',
    style: 'Cruiser',
    mass: 196,
    top: 126,
    hp: 22,
    base: 1.45,
    brake: 8.4,
    grip: 0.96,
    rpm: 6900,
    price: 245,
    level: 2,
    cyl: 1,
  },
  {
    name: 'Alpine GS',
    style: 'Adventure',
    mass: 231,
    top: 215,
    hp: 104,
    base: 1.54,
    brake: 10.1,
    grip: 1.04,
    rpm: 9500,
    price: 460,
    level: 3,
    cyl: 2,
  },
  {
    name: 'Vortex 1000',
    style: 'Superbike',
    mass: 207,
    top: 292,
    hp: 193,
    base: 1.44,
    brake: 11.7,
    grip: 1.21,
    rpm: 13700,
    price: 820,
    level: 4,
    cyl: 4,
  },
]
export const paint = ['#cefc22', '#ff5a24', '#268aff', '#e52b46', '#e4eceb', '#31343e', '#12bb90']
export type Controls = { gas: boolean; brake: boolean; rear: boolean; turn: number; push?: boolean }
export class MotorcyclePhysics {
  x = start.x - 3
  z = start.z
  y = surface(this.x, this.z)
  yaw = 0
  v = 0
  lean = 0
  rollRate = 0
  steer = 0
  wheel = 0
  rpm = 1600
  gear = 1
  shift = 0
  pitch = 0
  slope = 0
  fork = 0
  shock = 0
  damage = 0
  impact = 0
  slip = 0
  fallen = false
  fallTime = 0
  index = 0
  upgrade = 0
  steering = 1
  braking = false
  loaded = false
  distance = 0
  wobble = 0
  cooldown = 0
  pushTime = 0
  ax = 0
  get spec() {
    return bikes[this.index]
  }
  get speed() {
    return Math.abs(this.v) * 3.6
  }
  recover() {
    const a = nearest(this, true),
      e = a.edge,
      theta = Math.atan2(e.b.x - e.a.x, e.a.z - e.b.z)
    this.yaw = theta + (Math.cos(theta - this.yaw) < 0 ? Math.PI : 0)
    this.x = a.x - 2.3 * Math.cos(this.yaw)
    this.z = a.z - 2.3 * Math.sin(this.yaw)
    this.y = a.y
    this.fallen = false
    this.v =
      this.lean =
      this.steer =
      this.rollRate =
      this.wobble =
      this.fallTime =
      this.impact =
      this.slip =
        0
    this.cooldown = 0.7
  }
  hit(speed: number) {
    if (this.cooldown > 0) return false
    this.cooldown = 1.2
    this.impact = clamp(speed / 11)
    this.damage = clamp(this.damage + speed * 0.008)
    if (speed > 9.5) {
      this.fallen = true
      this.fallTime = 0
      this.rollRate = this.lean < 0 ? -3 : 3
    }
    this.v = -Math.sign(this.v) * Math.min(1.8, speed * 0.18)
    return speed > 1.4
  }
  step(dt: number, i: Controls, wet = 0) {
    this.cooldown -= dt
    this.impact = Math.max(0, this.impact - dt * 1.8)
    if (this.fallen) {
      this.fallTime += dt
      this.lean = lerp(this.lean, Math.sign(this.rollRate) * 1.39, dt * 7)
      this.v *= Math.exp(-dt * 6)
      this.rpm = 0
      return
    }
    const c = this.spec,
      s = Math.abs(this.v),
      sn = Math.sin(this.yaw),
      cs = Math.cos(this.yaw),
      r = nearest(this),
      off = !r.road
    const mass = c.mass + 76 + (this.loaded ? 64 : 0),
      grip = c.grip * (1 - 0.39 * wet) * (off ? (this.index === 3 ? 0.84 : 0.62) : 1),
      g = 9.81 * grip
    const a = surface(this.x + sn * c.base * 0.5, this.z - cs * c.base * 0.5),
      b = surface(this.x - sn * c.base * 0.5, this.z + cs * c.base * 0.5)
    this.slope = lerp(this.slope, clamp(Math.atan2(a - b, c.base), -0.42, 0.42), dt * 11)
    this.y = (a + b) * 0.5
    const vmax = (c.top / 3.6) * (1 + this.upgrade * 0.02),
      ratios = [0.25, 0.405, 0.565, 0.72, 0.865, 1.035]
    this.shift = Math.max(0, this.shift - dt)
    if (!this.shift) {
      if (this.gear < 6 && s > vmax * ratios[this.gear - 1] * 0.945) {
        this.gear++
        this.shift = 0.13
      } else if (this.gear > 1 && s < vmax * ratios[this.gear - 2] * 0.71) {
        this.gear--
        this.shift = 0.09
      }
    }
    const clutch = clamp(s / 4),
      norm = s / vmax / ratios[this.gear - 1],
      gas = i.gas && !i.brake && !this.shift
    this.rpm = lerp(
      this.rpm,
      clamp(Math.max(norm, gas ? 0.39 * (1 - clutch) : 0), 0.14, 1) * c.rpm,
      dt * 15,
    )
    const power = c.hp * 635 * (1 + 0.095 * this.upgrade) * (1 - this.damage * 0.29)
    const thrust = Math.min(
      g * 0.92,
      (power / Math.max(9, s) / mass) * (0.77 + 0.23 * Math.sin(norm * 2.32)) * (0.68 + 0.32 * clutch),
    )
    this.braking = i.brake || i.rear
    const load = clamp(0.49 - this.ax * 0.043, 0.28, 0.81)
    const brake =
      Math.min(c.brake, g) * ((i.brake ? 0.9 * load + 0.21 : 0) + (i.rear ? 0.97 * (1 - load) : 0))
    const resistance =
      brake +
      0.115 +
      ((power / mass) * s * s) / Math.pow(vmax, 3) +
      (gas ? 0 : 0.042 * s + 0.28) +
      (off ? s * 0.21 + 0.68 : 0)
    let v = this.v + (gas ? thrust * dt : 0) - Math.sin(this.slope) * 9.81 * dt
    v = Math.sign(v) * Math.max(0, Math.abs(v) - dt * resistance)
    this.pushTime = i.brake && s < 0.14 ? this.pushTime + dt : 0
    if (i.push && !i.gas && s < 1.6) v = lerp(this.v, -1.25, dt * 4)
    if (s < 0.13 && !gas && !i.push) v = 0
    this.ax = lerp(this.ax, clamp((v - this.v) / dt, -12, 11), dt * 9)
    this.v = v
    const front = clamp(-this.ax * 0.006, -0.026, 0.06),
      back = clamp(this.ax * 0.004, -0.016, 0.04)
    const bump = off ? Math.sin(this.distance * 3) * Math.min(1, s * 0.15) * 0.015 : 0
    this.fork = lerp(this.fork, front + bump, dt * 15)
    this.shock = lerp(this.shock, back - bump, dt * 11)
    this.pitch = this.slope + Math.atan2(this.shock - this.fork, c.base)
    const capacity = g * Math.sqrt(Math.max(0.08, 1 - (brake / g) ** 2)) * (i.rear ? 0.6 : 1)
    const desired =
      clamp(i.turn * this.steering, -1.2, 1.2) * Math.min(9.4, (Math.tan(0.53) * s * s) / c.base)
    const target = Math.atan2(desired, 9.81)
    const response = 9.7 * Math.sqrt(220 / mass)
    this.rollRate += ((target - this.lean) * response ** 2 - this.rollRate * 1.65 * response) * dt
    this.lean += this.rollRate * dt
    const requested = Math.tan(this.lean) * 9.81
    this.slip = lerp(
      this.slip,
      clamp((Math.abs(requested) - capacity) / 3 + (i.rear ? s * 0.021 : 0)),
      dt * 6,
    )
    this.wobble = Math.sin(this.distance * 0.72) * this.slip * 0.041
    const turn = lerp(
      i.turn * 0.52,
      Math.atan2(clamp(requested, -capacity, capacity) * c.base, Math.max(0.1, s * s)),
      clamp(s / 5),
    )
    this.steer = lerp(this.steer, clamp(turn, -0.54, 0.54), dt * 12)
    const rate = clamp(
      (this.v * Math.tan(this.steer)) / c.base,
      -capacity / Math.max(s, 0.5),
      capacity / Math.max(s, 0.5),
    )
    this.yaw += (rate + this.wobble) * dt
    this.wheel += (this.v * dt) / 0.316
    this.distance += Math.abs(this.v) * dt
    const x = this.x + Math.sin(this.yaw) * this.v * dt,
      z = this.z - Math.cos(this.yaw) * this.v * dt
    if (r.edge.bridge && r.distance > r.edge.width - 0.38 && r.distance < r.edge.width + 3) {
      this.x = lerp(this.x, r.x, 0.15)
      this.z = lerp(this.z, r.z, 0.15)
      return this.hit(s)
    }
    if (!r.road && ground(x, z) < 0.2) {
      this.x -= Math.sign(this.v) * sn * 0.23
      this.z += Math.sign(this.v) * cs * 0.23
      return this.hit(s)
    }
    this.x = x
    this.z = z
    return false
  }
}
export type Solid = Point & { radius: number }
export class CollisionSystem {
  cells = new Map<number, Solid[]>()
  add(x: number, z: number, radius: number) {
    const k = Math.floor(x / 32) * 1000 + Math.floor(z / 32)
    if (!this.cells.has(k)) this.cells.set(k, [])
    this.cells.get(k)!.push({ x, z, radius })
  }
  check(p: MotorcyclePhysics, traffic: Solid[]) {
    if (p.fallen) return false
    let crash = false
    const contact = (o: Solid) => {
      const d = dist(o, p),
        r = o.radius + 0.68
      if (d >= r) return
      const x = (p.x - o.x) / (d || 1),
        z = (p.z - o.z) / (d || 1)
      p.x += x * (r - d)
      p.z += z * (r - d)
      if (p.v * (x * Math.sin(p.yaw) - z * Math.cos(p.yaw)) < 0) crash = p.hit(Math.abs(p.v)) || crash
    }
    const k = Math.floor(p.x / 32) * 1000 + Math.floor(p.z / 32)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const list = this.cells.get(k + i * 1000 + j)
        if (list) for (const o of list) contact(o)
      }
    for (const v of traffic) contact(v)
    return crash
  }
}

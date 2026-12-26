import { clamp, lerp, Point, dist, ground } from './TerrainSystem'
import { nearest, start, surface, surfaceInfo } from './NavigationSystem'
export const bikes = [
  {
    name: 'Aero 155',
    style: 'Commuter',
    mass: 142,
    top: 90,
    hp: 27,
    base: 1.33,
    brake: 9.4,
    grip: 1.02,
    rpm: 11000,
    price: 0, tank: 10, kmpl: 32, service: 5, acceleration: 6.2,
    cyl: 1,
  },
  {
    name: 'Torque 390',
    style: 'Premium street',
    mass: 168,
    top: 174,
    hp: 44,
    base: 1.36,
    brake: 10.2,
    grip: 1.07,
    rpm: 10300,
    price: 35000, tank: 13, kmpl: 20, service: 15, acceleration: 8,
    cyl: 1,
  },
  {
    name: 'Heritage 350',
    style: 'Street',
    mass: 196,
    top: 126,
    hp: 22,
    base: 1.45,
    brake: 8.4,
    grip: 0.96,
    rpm: 6900,
    price: 15000, tank: 12, kmpl: 25, service: 10, acceleration: 6,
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
    price: 55000, tank: 20, kmpl: 18, service: 25, acceleration: 10,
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
    price: 100000, tank: 17, kmpl: 13, service: 40, acceleration: 11,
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
  brakes=0
  tyres=0
  suspension=0
  wear = { engine: 1, tyres: 1, brakes: 1, suspension: 1 }
  steering = 1
  powered=true
  fatigue=1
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
  recover(obstacles?: CollisionSystem) {
    const a = nearest(this, true),
      e = a.edge,
      theta = Math.atan2(e.b.x - e.a.x, e.a.z - e.b.z)
    this.yaw = theta + (Math.cos(theta - this.yaw) < 0 ? Math.PI : 0)
    const nx = Math.cos(this.yaw),
      nz = Math.sin(this.yaw)
    let rx = a.x,
      rz = a.z,
      ry = a.y,
      found = false
    for (const off of [0, -2.0, 2.0, -3.2, 3.2]) {
      const cx = a.x + nx * off,
        cz = a.z + nz * off
      if (!e.bridge && ground(cx, cz) < 0.2) continue
      if (obstacles?.hasHit(cx, cz, 1.05)) continue
      rx = cx
      rz = cz
      ry = surface(cx, cz)
      found = true
      break
    }
    if (!found && !e.bridge && ground(rx, rz) < 0.2) {
      rx = start.x - 3
      rz = start.z
      ry = surface(rx, rz)
    }
    this.x = rx
    this.z = rz
    this.y = ry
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
    this.v = speed > 1.4 ? -Math.sign(this.v) * Math.min(1.8, speed * 0.18) : 0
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
    const fx = this.x + sn * c.base * 0.5,
      fz = this.z - cs * c.base * 0.5,
      rx = this.x - sn * c.base * 0.5,
      rz = this.z + cs * c.base * 0.5
    const fSurf = surfaceInfo(fx, fz),
      rSurf = surfaceInfo(rx, rz),
      a = fSurf.y,
      b = rSurf.y,
      onPath = fSurf.kind === 'footpath' || rSurf.kind === 'footpath'
    const mass = c.mass + 76 + (this.loaded ? 64 : 0),
      surfGrip = !off ? 1 : onPath ? 0.92 : this.index === 3 ? 0.84 : 0.62,
      grip = c.grip * (0.8 + 0.2 * this.wear.tyres) * (1+this.tyres*.045) * (1 - (0.39-this.tyres*.045) * wet) * (1+Math.abs(this.slope)*this.suspension*.18) * surfGrip,
      g = 9.81 * grip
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
      braking = i.brake || i.rear,
      gas = this.powered && i.gas && !braking && !this.shift
    this.rpm = lerp(
      this.rpm,
      clamp(Math.max(norm, gas ? 0.39 * (1 - clutch) : 0), 0.14, 1) * c.rpm,
      dt * 15,
    )
    if(!this.powered)this.rpm=0
    const power = c.hp * 635 * (0.78 + 0.22 * this.wear.engine) * (1 + 0.095 * this.upgrade) * (1 - this.damage * 0.29) * this.fatigue
    const thrust = Math.min(
      g * 0.92, c.acceleration*(1+this.upgrade*.08) * this.fatigue,
      (power / Math.max(9, s) / mass) * (0.77 + 0.23 * Math.sin(norm * 2.32)) * (0.68 + 0.32 * clutch),
    )
    this.braking = braking
    const load = clamp(0.49 - this.ax * 0.043, 0.28, 0.81)
    const brake =
      Math.min(c.brake*(0.78+0.22*this.wear.brakes)*(1+this.brakes*.08), g*(.90+this.brakes*.032)) * ((i.brake ? 0.9 * load + 0.21 : 0) + (i.rear ? 0.97 * (1 - load) : 0))
    const curbHit = fSurf.kind === 'footpath' && rSurf.kind === 'asphalt' ? Math.max(0, a - b) : 0
    const resistance =
      brake +
      0.115 +
      ((power / mass) * s * s) / Math.pow(vmax, 3) +
      (gas ? 0 : 0.042 * s + 0.28) +
      (onPath ? s * 0.03 + 0.16 + curbHit * 18 : off ? s * 0.21 + 0.68 : 0)
    let v = this.v + (gas ? thrust * dt : 0) - Math.sin(this.slope) * 9.81 * dt
    v = Math.sign(v) * Math.max(0, Math.abs(v) - dt * resistance)
    this.pushTime = i.brake && this.v <= 0.2 ? this.pushTime + dt : 0
    const reversing = (i.push || (i.brake && this.pushTime > 0.16 && this.v <= 0.2)) && !i.gas && !i.rear
    if (reversing && s < 1.35) v = lerp(this.v, -1.25, dt * 5)
    else if (!reversing && v < 0) v = lerp(v, 0, dt * 10)
    if (s < 0.13 && !gas && !reversing) v = 0
    if(!this.powered&&i.gas&&!braking&&s<1.25)v=lerp(this.v,1.2,dt*3)
    this.ax = lerp(this.ax, clamp((v - this.v) / dt, -12, 11), dt * 9)
    this.v = v
    const front = clamp(-this.ax * 0.006, -0.026, 0.06),
      back = clamp(this.ax * 0.004, -0.016, 0.04)
    const bump =
      (onPath ? curbHit * 0.25 : off ? Math.sin(this.distance * 3) * Math.min(1, s * 0.15) * 0.015 : 0) /
      (1 + this.suspension * 0.35)
    this.fork = lerp(this.fork, front + bump, dt * 15)
    this.shock = lerp(this.shock, back - bump, dt * 11)
    this.pitch = this.slope + Math.atan2(this.shock - this.fork, c.base)
    const capacity = g * Math.sqrt(Math.max(0.08, 1 - (brake / g) ** 2)) * (i.rear ? 0.6 : 1)
    const desired =
      clamp(i.turn * this.steering, -1.2, 1.2) * Math.min(9.4, (Math.tan(0.53) * s * s) / c.base)
    const target = Math.atan2(desired, 9.81)
    const response = 9.7 * Math.sqrt(220 / mass)
    this.rollRate += ((target - this.lean) * response ** 2 - this.rollRate * (1.65 + this.suspension*.09) * response) * dt
    this.lean += this.rollRate * dt
    const requested = Math.tan(this.lean) * 9.81
    this.slip = lerp(
      this.slip,
      clamp((Math.abs(requested) - capacity) / 3 + (i.rear && s > 4 ? (s - 4) * 0.014 : 0)),
      dt * 6,
    )
    this.wobble = Math.sin(this.distance * 0.72) * this.slip * 0.041 / (1+this.suspension*.4) * (1.25 - 0.25 * this.wear.suspension)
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
  hasHit(x: number, z: number, radius = 1) {
    const k = Math.floor(x / 32) * 1000 + Math.floor(z / 32)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        const list = this.cells.get(k + i * 1000 + j)
        if (list)
          for (const o of list)
            if (Math.hypot(o.x - x, o.z - z) < o.radius + radius) return true
      }
    return false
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

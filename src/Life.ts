import * as T from 'three'
import { commuter } from './commuter'
import { mat, ball, tube, random, piece, Batch, label } from './geometry'
import { Node, signals, roads, nearest, places, isRed } from './NavigationSystem'
import { Point, dist, lerp, clamp, ground, S } from './TerrainSystem'
import { MotorcyclePhysics, Solid } from './MotorcyclePhysics'
const black = mat(0x21252c),
  metal = mat(0x839196, 0.41),
  blue = mat(0x1a5968),
  white = mat(0xffffff)
function bus() {
  const g = new T.Group()
  piece(g, white, 0, 1.59, 0, 2.37, 2.57, 8.48)
  piece(g, blue, 0, 2.014, 0, 2.39, 1.19, 8.53)
  for (const s of [-1, 1]) {
    piece(g, blue, 0, 0.756, s * 4.233, 2.39, 0.45, 0.06)
    for (let i = -3; i <= 3; i++) piece(g, white, s * 1.198, 2, i * 1.06, 0.049, 1.29, 0.084)
    for (const j of [-1, 1])
      piece(g, black, s * 1.15, 0.45, j * 2.67, 0.45, 0.28, 0.45, tube).rotation.z = Math.PI / 2
  }
  return g
}
function twoWheel(bicycle = false) {
  const g = new T.Group()
  for (const s of [-1, 1])
    piece(
      g,
      black,
      0,
      0.31,
      s * 0.64,
      1,
      1,
      1,
      new T.TorusGeometry(0.262, bicycle ? 0.021 : 0.057, 7, 18),
    ).rotation.y = Math.PI / 2
  piece(g, metal, 0, 0.538, -0.46, 0.038, 0.731, 0.038, tube).rotation.x = 0.42
  piece(g, blue, 0, 0.599, 0.05, bicycle ? 0.048 : 0.2, bicycle ? 0.076 : 0.219, 0.573, ball)
  piece(g, black, 0, 0.776, 0.219, 0.149, 0.065, 0.259, ball)
  piece(g, black, 0, 0.798, 0, 0.15, 0.301, 0.187, ball)
  piece(g, blue, 0, 1.144, -0.038, 0.212, 0.344, 0.164, ball).rotation.x = -0.34
  piece(g, black, 0, 1.54, -0.176, 0.156, 0.174, 0.175, ball)
  for (const s of [-1, 1]) {
    piece(g, black, s * 0.134, 0.636, -0.05, 0.086, 0.315, 0.106, ball)
    piece(g, blue, s * 0.209, 1.154, -0.278, 0.067, 0.24, 0.071, ball).rotation.x = 0.66
  }
  return g
}
type Actor = Solid & {
  model: T.Group
  sign: number
  line: Node[]
  u: number
  v: number
  max: number
  lane: number
  tall: boolean
}
export class TrafficAI {
  root = new T.Group()
  actors: Actor[] = []
  near: Actor[] = []
  constructor() {
    const rng = random(1112),
      models = [
        commuter(false, 0xefefe7),
        commuter(true, 0x485274),
        commuter(false, 0xd79332),
        twoWheel(),
        commuter(false, 0xb1473b),
        bus(),
        twoWheel(true),
      ]
    for (let i = 0; i < 156; i++) {
      const idx = i % 7,
        model = models[idx].clone(),
        road = roads[i % roads.length],
        line = road.points
      model.visible = false
      this.root.add(model)
      this.actors.push({
        model,
        x: 0,
        z: 0,
        radius: idx === 5 ? 2.14 : idx === 3 || idx === 6 ? 0.59 : 1.36,
        u: (line.length - 2) * (i === 0 ? 0.53 : rng()),
        sign: i === 0 ? 1 : rng() < 0.5 ? 1 : -1,
        v: 6,
        max: idx === 6 ? 4.3 : 7 + rng() * 6,
        lane: idx === 6 ? road.width - 0.92 : road.width * 0.46,
        tall: idx === 5,
        line,
      })
    }
  }
  update(p: MotorcyclePhysics, t: number, dt: number, density: number) {
    this.near = []
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i]
      if (i >= this.actors.length * density) {
        a.model.visible = false
        continue
      }
      const k = Math.floor(a.u),
        n = a.line[k],
        b = a.line[k + 1],
        l = dist(n, b) || 1,
        s = a.sign,
        dx = (s * (b.x - n.x)) / l,
        dz = (s * (b.z - n.z)) / l
      const f = a.u - k
      a.x = lerp(n.x, b.x, f) + dz * a.lane
      a.z = lerp(n.z, b.z, f) - dx * a.lane
      let goal = a.max
      for (const light of signals) {
        const x = light.x - a.x,
          z = light.z - a.z,
          d = x * dx + z * dz
        if (d > 7 && d < 35 && Math.abs(x * dz - z * dx) < 8 && isRed(light, t, Math.abs(dz) > 0.707))
          goal = Math.min(goal, Math.sqrt(8 * Math.max(0, d - 11 - a.radius)))
      }
      const brake = (q: Point, r: number) => {
        const x = q.x - a.x,
          z = q.z - a.z,
          d = x * dx + z * dz
        if (d > 0 && d < 25 && Math.abs(x * dz - z * dx) < 1.8)
          goal = Math.min(goal, Math.max(0, (d - r - a.radius - 2) * 0.94))
      }
      brake(p, 1.3)
      for (const q of this.actors)
        if (q !== a && q.line === a.line && q.sign === s && q.model.visible) brake(q, q.radius)
      a.v += clamp(goal - a.v, -dt * 6, dt * 2.65)
      a.u += (a.v * dt * s) / l
      if (a.u >= a.line.length - 1 || a.u < 0) {
        a.u = clamp(a.u, 0, a.line.length - 1.001)
        a.sign *= -1
      }
      const d = dist(a, p)
      a.model.visible = d < 138
      if (d < 12) this.near.push(a)
      if (a.model.visible) {
        a.model.position.set(a.x, lerp(n.y, b.y, f) + 0.03, a.z)
        a.model.rotation.set(Math.atan2((b.y - n.y) * s, l), -Math.atan2(dx, -dz), 0, 'YXZ')
      }
    }
  }
}
type Life = Point & {
  node: Node
  dir: number
  type: number
  seed: number
  heading: number
  shirt: number
}
export class StreetLife {
  people: Life[] = []
  mesh = new T.InstancedMesh(new T.SphereGeometry(1, 9, 7), white, 5600)
  obj = new T.Object3D()
  root = new T.Group()
  constructor() {
    this.root.add(this.mesh)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    const rng = random(422),
      b = new Batch(),
      stop = label('BUS STOP', '#ffffff', '#164379')
    for (const [id, r] of roads.entries()) {
      if (r.bridge) continue
      for (let i = 4; i < r.points.length - 4; i += id < 15 ? 6 : 14) {
        const node = r.points[i],
          next = r.points[i + 1],
          heading = Math.atan2(next.x - node.x, next.z - node.z),
          s = rng() < 0.5 ? 1 : -1
        const x = node.x + Math.cos(heading) * s * (r.width + 1.31),
          z = node.z - Math.sin(heading) * s * (r.width + 1.31)
        const pick = rng(),
          type =
            pick < 0.09
              ? 1
              : pick < 0.16
                ? 2
                : pick < 0.23
                  ? 3
                  : pick < 0.32
                    ? 4
                    : pick < 0.38
                      ? 5
                      : pick < 0.46
                        ? 6
                        : 0
        this.people.push({
          x,
          z,
          node,
          heading,
          dir: s,
          type,
          seed: rng() * 27,
          shirt: [0xe84c2e, 0x1f798b, 0x254379, 0xf3e5ca, 0xe8ac55][Math.floor(rng() * 5)],
        })
        if ((type === 3 || type === 5) && nearest({ x, z }).distance > r.width) {
          b.add(plain, x, node.y + 0.49, z, 0.89, 0.151, 2.96, 0x994e30, heading)
          b.add(plain, x, node.y + 0.23, z, 0.42, 0.49, 2.21, 0x5c5443, heading)
          if (type === 5) {
            b.add(plain, x, node.y + 2.95, z, 2.52, 0.16, 4.12, 0x164379, heading)
            b.add(stop, x, node.y + 2.38, z, 2, 0.51, 0.11, 0xffffff, heading)
            for (let a of [-1, 1])
              b.add(
                plain,
                x + Math.sin(heading) * a * 1.75,
                node.y + 1.46,
                z + Math.cos(heading) * a * 1.75,
                0.088,
                2.91,
                0.088,
                0x495459,
              )
          }
        }
      }
    }
    for (const [x, z] of [
      [368, 280],
      [487, 440],
      [577, 419],
      [514, 351],
      [398, 420],
      [598, 381],
    ]) {
      for (let k = 0; k < 4; k++) {
        const q = { x: x * S + k * 4.3, z: z * S + rng() * 16 },
          n = nearest(q, true)
        if (n.distance > 8 && ground(q.x, q.z) > 1)
          this.people.push({
            ...q,
            node: n.near,
            heading: 0,
            dir: 1,
            type: 7,
            seed: rng() * 20,
            shirt: 0x9b6d46,
          })
      }
    }
    b.finish(this.root)
  }
  update(p: Point, t: number, waiting: Node | null) {
    const obj = this.obj
    let n = 0
    const part = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
      a = 0,
      b = 0,
    ) => {
      obj.position.set(x, y, z)
      obj.scale.set(w, h, d)
      obj.rotation.set(a, b, 0, 'YXZ')
      obj.updateMatrix()
      this.mesh.setMatrixAt(n, obj.matrix)
      this.mesh.setColorAt(n++, new T.Color(color))
    }
    const human = (
      x: number,
      y: number,
      z: number,
      angle: number,
      swing: number,
      shirt: number,
      seat = false,
      photo = false,
    ) => {
      const cs = Math.cos(angle),
        sn = Math.sin(angle)
      const piece = (
        a: number,
        b: number,
        f: number,
        w: number,
        h: number,
        d: number,
        c: number,
        rot = 0,
      ) => part(x + a * cs + f * sn, y + b, z - a * sn + f * cs, w, h, d, c, rot, angle)
      piece(0, 1.146, 0, 0.215, 0.365, 0.154, shirt)
      piece(0, 1.626, 0, 0.129, 0.165, 0.134, 0xa86b4f)
      piece(0, 1.722, -0.025, 0.136, 0.091, 0.131, 0x231e1d)
      if (photo) piece(0, 1.55, 0.29, 0.115, 0.073, 0.018, 0x14151c)
      for (const s of [-1, 1]) {
        const a = s * swing
        piece(s * 0.097, 0.68, seat ? 0.19 : a * 0.205, 0.092, 0.267, 0.091, 0x203349, seat ? -1.47 : -a)
        piece(
          s * 0.097,
          0.29,
          seat ? 0.38 : a * 0.52,
          0.075,
          0.247,
          0.078,
          0x28374a,
          seat ? 0 : -a * 0.66,
        )
        piece(s * 0.097, 0.07, seat ? 0.43 : a * 0.602 + 0.045, 0.088, 0.062, 0.141, 0x22252b)
        piece(
          s * 0.224,
          1.226,
          photo ? 0.138 : -a * 0.165,
          0.069,
          0.199,
          0.082,
          shirt,
          photo ? -1.59 : a,
        )
        piece(
          s * (photo ? 0.12 : 0.25),
          photo ? 1.421 : 0.936,
          photo ? 0.26 : -a * 0.396 + 0.054,
          0.057,
          0.166,
          0.066,
          0xb4744e,
          photo ? 0.35 : a - 0.28,
        )
      }
    }
    if (waiting) human(waiting.x - 5, waiting.y, waiting.z, 0.9, 0, 0xbe4c34)
    for (const a of this.people) {
      const distance = dist(p, a)
      if (distance > 115 || n > 5500) continue
      const phase = t + a.seed,
        cs = Math.cos(a.heading),
        sn = Math.sin(a.heading),
        y = a.node.y + 0.12
      if (a.type === 7) {
        const x = a.x,
          z = a.z + Math.sin(phase * 0.16) * 3,
          h = ground(x, z)
        part(x, h + 1.02, z, 0.42, 0.51, 0.93, a.shirt)
        part(x, h + 1.28 + Math.sin(phase) * 0.12, z + 0.86, 0.278, 0.34, 0.414, 0xf2ede0)
        for (const s of [-1, 1]) {
          part(x + s * 0.24, h + 1.54, z + 0.82, 0.081, 0.184, 0.067, 0xe7ddbe)
          for (const k of [-1, 1])
            part(
              x + s * 0.25,
              h + 0.48,
              z + k * 0.48,
              0.096,
              0.544,
              0.094,
              0x594238,
              Math.sin(phase * 2) * k * s * 0.12,
            )
        }
      } else if (a.type === 1) {
        const dog = a.seed % 3 < 1 ? Math.max(0, Math.sin(phase * 0.36)) * 15 : 0,
          x = a.x - cs * dog * a.dir,
          z = a.z + sn * dog * a.dir
        const rest = a.seed % 3 > 2
        part(x, y + (rest ? 0.145 : 0.38), z, 0.16, 0.152, 0.314, 0xab6738)
        part(x, y + (rest ? 0.18 : 0.57), z + 0.24, 0.129, 0.131, 0.154, 0x87532e)
        for (const s of [-1, 1])
          for (const k of [-1, 1])
            part(
              x + s * 0.11,
              y + 0.17,
              z + k * 0.17,
              0.041,
              rest ? 0.065 : 0.19,
              0.05,
              0x654530,
              Math.sin(phase * 7) * s * k * 0.43,
            )
      } else if (a.type === 2 || a.type === 6) {
        const bird = a.type === 2,
          fly = bird ? distance < 27 || a.seed > 16 : true
        const x = a.x + (fly ? Math.sin(phase * 0.81) * 3 : 0),
          z = a.z + (fly ? Math.cos(phase * 0.81) * 4 : 0),
          h = y + (bird ? (fly ? 6 + Math.sin(phase) : 0.14) : 0.82 + 0.43 * Math.cos(phase * 3))
        for (const s of [-1, 1])
          part(
            x + s * (bird ? 0.18 : 0.052),
            h + Math.sin(phase * 10) * 0.077,
            z,
            bird ? 0.207 : 0.06,
            0.035,
            bird ? 0.095 : 0.062,
            bird ? 0x303343 : 0xf78817,
            phase * 5,
          )
      } else {
        const crossing = a.type === 4 && signals.some((v) => dist(v, a.node) < 22),
          m = (a.type === 0 || a.type === 4) && !crossing ? Math.sin(phase * 0.22) * 6 : 0
        const cross = crossing ? (Math.sin(phase * 0.18) + 1) * 7 * a.dir : 0
        const avoid = clamp((3.25 - distance) * 0.71) * a.dir
        human(
          a.x + sn * m - cs * cross + cs * avoid,
          y - (a.type === 3 ? 0.37 : 0),
          a.z + cs * m + sn * cross - sn * avoid,
          a.heading + (crossing ? Math.PI / 2 : Math.cos(phase * 0.22) < 0 ? Math.PI : 0),
          m || crossing ? 0.42 * Math.sin(phase * 5) : 0,
          a.shirt,
          a.type === 3,
          a.seed > 24,
        )
      }
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    if (n) this.mesh.instanceColor!.needsUpdate = true
  }
}
const plain = mat(0xffffff)

import * as T from 'three'
import { commuter } from './commuter'
import { mat, ball, tube, random, piece, Batch, label } from './geometry'
import { Node, signals, roads, nearest, places, isRed } from './NavigationSystem'
import { Point, dist, lerp, clamp, ground, S } from './TerrainSystem'
import { MotorcyclePhysics, Solid } from './MotorcyclePhysics'
import { resolveNpcSchedule, resolveAnimalBehavior, resolveVehicleState } from './BehaviorSystem'
import { assets, DEFAULT_LOD } from './AssetManager'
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
  glbReplaced?: boolean
  kindIdx: number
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
        kindIdx: idx,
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
      const vehId =
        a.kindIdx === 5
          ? 'vehicle_bus'
          : a.kindIdx === 0
            ? 'car_sedan'
            : a.kindIdx === 1
              ? 'car_hatchback'
              : a.kindIdx === 2
                ? 'car_suv'
                : a.kindIdx === 4
                  ? 'vehicle_van'
                  : null
      if (vehId && !a.glbReplaced && assets.get(vehId)?.status === 'ready') {
        const inst = assets.instantiate(vehId)
        if (inst) {
          a.model.removeFromParent()
          const wrap = new T.Group()
          wrap.add(inst.root)
          this.root.add(wrap)
          a.model = wrap
          a.glbReplaced = true
        }
      }
      let goal = a.max
      let atRed = false
      let minObs = Infinity
      for (const light of signals) {
        const x = light.x - a.x,
          z = light.z - a.z,
          d = x * dx + z * dz
        if (d > 7 && d < 35 && Math.abs(x * dz - z * dx) < 8 && isRed(light, t, Math.abs(dz) > 0.707)) {
          atRed = true
          goal = Math.min(goal, Math.sqrt(8 * Math.max(0, d - 11 - a.radius)))
        }
      }
      const brake = (q: Point, r: number) => {
        const x = q.x - a.x,
          z = q.z - a.z,
          d = x * dx + z * dz
        if (d > 0 && d < 25 && Math.abs(x * dz - z * dx) < 1.8) {
          minObs = Math.min(minObs, d)
          goal = Math.min(goal, Math.max(0, (d - r - a.radius - 2) * 0.94))
        }
      }
      brake(p, 1.3)
      for (const q of this.actors)
        if (q !== a && q.line === a.line && q.sign === s && q.model.visible) brake(q, q.radius)
      const vState = resolveVehicleState(atRed, minObs, a)
      if (vState === 'brake_signal' || vState === 'brake_obstacle') goal = Math.min(goal, a.max)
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
type Profession =
  | 'office'
  | 'doctor'
  | 'nurse'
  | 'police'
  | 'shopkeeper'
  | 'restaurant'
  | 'delivery'
  | 'construction'
  | 'guard'
  | 'student'
  | 'teacher'
  | 'mechanic'
  | 'vendor'
  | 'cleaner'
  | 'pedestrian'
type Life = Point & {
  node: Node
  dir: number
  type: number
  seed: number
  heading: number
  shirt: number
  gender: 'male' | 'female'
  role: Profession
  skin: number
  hair: number
}
export class StreetLife {
  people: Life[] = []
  mesh = new T.InstancedMesh(new T.SphereGeometry(1, 9, 7), white, 5600)
  obj = new T.Object3D()
  root = new T.Group()
  glbPool = new Map<
    Life,
    { id: string; root: T.Object3D; mixer?: T.AnimationMixer; clips: T.AnimationClip[]; active: T.AnimationAction | null }
  >()
  lastT = 0
  tryGlb(
    actor: Life,
    assetId: string,
    distance: number,
    maxDist: number,
    x: number,
    y: number,
    z: number,
    yaw: number,
    wantAnim: string,
    dt: number,
  ) {
    if (distance >= maxDist || assets.get(assetId)?.status !== 'ready') return false
    let pooled = this.glbPool.get(actor)
    if (!pooled && this.glbPool.size < 20) {
      const inst = assets.instantiate(assetId)
      if (inst) {
        pooled = { id: assetId, ...inst, active: null }
        this.root.add(pooled.root)
        this.glbPool.set(actor, pooled)
      }
    }
    if (!pooled) return false
    pooled.root.visible = true
    pooled.root.position.set(x, y, z)
    pooled.root.rotation.set(0, yaw, 0)
    if (pooled.mixer) {
      const clip = pooled.clips.find((c) => c.name.toLowerCase().includes(wantAnim)) ?? pooled.clips[0]
      if (clip) pooled.active = assets.crossFade(pooled.mixer, pooled.active, clip, 0.2)
      pooled.mixer.update(dt)
    }
    return true
  }
  constructor() {
    this.root.add(this.mesh)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = true
    const rng = random(422),
      b = new Batch(),
      stop = label('BUS STOP', '#ffffff', '#164379')
    const roles: Profession[] = [
      'pedestrian',
      'office',
      'student',
      'shopkeeper',
      'restaurant',
      'delivery',
      'doctor',
      'nurse',
      'police',
      'construction',
      'guard',
      'teacher',
      'mechanic',
      'vendor',
      'cleaner',
    ]
    const skins = [0xa86b4f, 0xc48b69, 0x8a543a, 0x6c422d]
    const hairs = [0x1c1817, 0x2f2119, 0x453024, 0x111216]
    for (const [id, r] of roads.entries()) {
      if (r.bridge) continue
      for (let i = 4; i < r.points.length - 4; i += id < 15 ? 5 : 13) {
        const node = r.points[i],
          next = r.points[i + 1],
          heading = Math.atan2(next.x - node.x, next.z - node.z),
          s = rng() < 0.5 ? 1 : -1
        const x = node.x + Math.cos(heading) * s * (r.width + 1.31),
          z = node.z - Math.sin(heading) * s * (r.width + 1.31)
        const pick = rng(),
          type =
            pick < 0.08
              ? 1
              : pick < 0.14
                ? 8
                : pick < 0.21
                  ? 2
                  : pick < 0.28
                    ? 3
                    : pick < 0.37
                      ? 4
                      : pick < 0.43
                        ? 5
                        : pick < 0.49
                          ? 6
                          : 0
        const gender = rng() < 0.5 ? 'male' : 'female'
        const role = roles[Math.floor(rng() * roles.length)]
        this.people.push({
          x,
          z,
          node,
          heading,
          dir: s,
          type,
          seed: rng() * 27,
          gender,
          role,
          skin: skins[Math.floor(rng() * skins.length)],
          hair: hairs[Math.floor(rng() * hairs.length)],
          shirt: [0xe84c2e, 0x1f798b, 0x254379, 0xf3e5ca, 0xe8ac55, 0x6b4c9a][Math.floor(rng() * 6)],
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
            gender: 'male',
            role: 'pedestrian',
            skin: 0x8a543a,
            hair: 0x1c1817,
            shirt: 0x9b6d46,
          })
      }
    }
    b.finish(this.root)
  }
  update(p: Point, t: number, waiting: Node | null, hour = 14) {
    const dt = this.lastT ? clamp(t - this.lastT, 0, 0.1) : 0.016
    this.lastT = t
    for (const entry of this.glbPool.values()) entry.root.visible = false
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
      gender: 'male' | 'female' = 'male',
      role: Profession = 'pedestrian',
      skin = 0xa86b4f,
      hair = 0x231e1d,
    ) => {
      const cs = Math.cos(angle),
        sn = Math.sin(angle),
        fem = gender === 'female'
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
      const topCol =
        role === 'doctor' || role === 'nurse'
          ? 0xf4f7fa
          : role === 'police'
            ? 0x1c3154
            : role === 'construction'
              ? 0xf59e0b
              : role === 'guard'
                ? 0x334155
                : role === 'mechanic'
                  ? 0x1d4ed8
                  : role === 'delivery'
                    ? 0xc6fc32
                    : shirt
      const pantsCol =
        role === 'police' || role === 'guard'
          ? 0x182235
          : role === 'doctor'
            ? 0x385069
            : fem && role === 'pedestrian'
              ? 0x4b3556
              : 0x203349
      // Torso & waist/hips
      piece(0, 1.15, 0, fem ? 0.175 : 0.225, 0.355, fem ? 0.135 : 0.158, topCol)
      if (fem) piece(0, 0.92, 0, 0.185, 0.14, 0.14, pantsCol)
      // Head, neck & distinct hairstyles / hats
      piece(0, 1.48, 0, 0.06, 0.08, 0.06, skin)
      piece(0, 1.626, 0, fem ? 0.118 : 0.13, 0.16, fem ? 0.124 : 0.134, skin)
      if (role === 'construction') {
        piece(0, 1.74, 0, 0.155, 0.075, 0.16, 0xfacc15)
      } else if (role === 'police' || role === 'guard') {
        piece(0, 1.74, 0.015, 0.145, 0.06, 0.16, 0x132238)
      } else if (fem) {
        piece(0, 1.72, -0.02, 0.136, 0.1, 0.136, hair)
        piece(0, 1.59, -0.115, 0.085, 0.16, 0.065, hair)
      } else {
        piece(0, 1.725, -0.02, 0.135, 0.085, 0.132, hair)
      }
      if (role === 'student' || role === 'delivery') {
        piece(0, 1.18, -0.14, 0.16, 0.22, 0.08, role === 'delivery' ? 0xf97316 : 0x3b4859)
      }
      if (role === 'shopkeeper' || role === 'restaurant' || role === 'vendor') {
        piece(0, 1.05, 0.085, 0.16, 0.28, 0.02, 0xf8fafc)
      }
      if (photo) piece(0, 1.55, 0.29, 0.115, 0.073, 0.018, 0x14151c)
      const hipW = fem ? 0.082 : 0.098,
        armX = fem ? 0.185 : 0.228
      for (const s of [-1, 1]) {
        const a = s * swing
        piece(s * hipW, 0.68, seat ? 0.19 : a * 0.205, fem ? 0.082 : 0.094, 0.267, 0.09, pantsCol, seat ? -1.47 : -a)
        piece(
          s * hipW,
          0.29,
          seat ? 0.38 : a * 0.52,
          fem ? 0.066 : 0.076,
          0.247,
          0.076,
          pantsCol,
          seat ? 0 : -a * 0.66,
        )
        piece(s * hipW, 0.07, seat ? 0.43 : a * 0.602 + 0.045, 0.082, 0.06, 0.138, 0x22252b)
        piece(
          s * armX,
          1.226,
          photo ? 0.138 : -a * 0.165,
          fem ? 0.058 : 0.07,
          0.199,
          0.078,
          topCol,
          photo ? -1.59 : a,
        )
        piece(
          s * (photo ? 0.12 : armX + 0.02),
          photo ? 1.421 : 0.936,
          photo ? 0.26 : -a * 0.396 + 0.054,
          fem ? 0.048 : 0.058,
          0.166,
          0.062,
          skin,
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
        if (!this.tryGlb(a, 'animal_dog', distance, DEFAULT_LOD.animals.full, x, y, z, a.heading, rest ? 'sit' : dog > 0.1 ? 'walk' : 'idle', dt)) {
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
        }
      } else if (a.type === 8) {
        // Cat near houses/shops: uses BehaviorSystem state machine
        const state = resolveAnimalBehavior('cat', distance, nearest(a).distance, phase),
          flee = state === 'flee' ? Math.max(0, 5 - distance) * 0.9 : 0,
          x = a.x + cs * flee * a.dir,
          z = a.z - sn * flee * a.dir,
          sit = state === 'sit'
        if (!this.tryGlb(a, 'animal_cat', distance, DEFAULT_LOD.animals.full, x, y, z, a.heading, flee > 0 ? 'run' : sit ? 'sit' : 'walk', dt)) {
          part(x, y + (sit ? 0.18 : 0.22), z, 0.09, 0.1, 0.2, 0xd8a872)
          part(x, y + (sit ? 0.28 : 0.31), z + 0.12, 0.08, 0.085, 0.09, 0xc9925b)
          part(x, y + (sit ? 0.24 : 0.28), z - 0.13, 0.025, 0.12, 0.025, 0xb87e48, 0.4)
        }
      } else if (a.type === 2 || a.type === 6) {
        const bird = a.type === 2,
          fly = bird ? resolveAnimalBehavior('bird', distance, 10, phase) === 'fly' : true
        const x = a.x + (fly ? Math.sin(phase * 0.81) * 3 : 0),
          z = a.z + (fly ? Math.cos(phase * 0.81) * 4 : 0),
          h = y + (bird ? (fly ? 6 + Math.sin(phase) : 0.14) : 0.82 + 0.43 * Math.cos(phase * 3))
        if (!bird || !this.tryGlb(a, 'animal_bird', distance, DEFAULT_LOD.animals.full, x, h, z, phase, fly ? 'fly' : 'perch', dt)) {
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
        }
      } else {
        const sched = resolveNpcSchedule(a.role, hour, a.seed)
        if (!sched.active) continue
        const crossing = a.type === 4 && signals.some((v) => dist(v, a.node) < 22),
          m = (a.type === 0 || a.type === 4) && !crossing ? Math.sin(phase * 0.22 * sched.speedScale) * 6 : 0
        const cross = crossing ? (Math.sin(phase * 0.18) + 1) * 7 * a.dir : 0
        const avoid = clamp((3.25 - distance) * 0.71) * a.dir
        const nx = a.x + sn * m - cs * cross + cs * avoid,
          ny = y - (a.type === 3 ? 0.37 : 0),
          nz = a.z + cs * m + sn * cross - sn * avoid,
          ang = a.heading + (crossing ? Math.PI / 2 : Math.cos(phase * 0.22 * sched.speedScale) < 0 ? Math.PI : 0),
          swing = m || crossing ? 0.42 * Math.sin(phase * 5 * sched.speedScale) : 0
        const npcAssetId =
          a.role === 'doctor' || a.role === 'nurse'
            ? 'npc_doctor'
            : a.role === 'police' || a.role === 'guard'
              ? 'npc_police'
              : a.role === 'construction' || a.role === 'mechanic'
                ? 'npc_worker'
                : a.role === 'student'
                  ? 'npc_student'
                  : 'npc_office'
        let usedGlb = false
        if (distance < DEFAULT_LOD.characters.full && assets.get(npcAssetId)?.status === 'ready') {
          let pooled = this.glbPool.get(a)
          if (!pooled && this.glbPool.size < 16) {
            const inst = assets.instantiate(npcAssetId)
            if (inst) {
              pooled = { id: npcAssetId, ...inst, active: null }
              this.root.add(pooled.root)
              this.glbPool.set(a, pooled)
            }
          }
          if (pooled) {
            pooled.root.visible = true
            pooled.root.position.set(nx, ny, nz)
            pooled.root.rotation.set(0, ang, 0)
            if (pooled.mixer) {
              const want = a.type === 3 ? 'sit' : Math.abs(swing) > 0.05 ? 'walk' : 'idle'
              const clip = pooled.clips.find((c) => c.name.toLowerCase().includes(want)) ?? pooled.clips[0]
              if (clip) pooled.active = assets.crossFade(pooled.mixer, pooled.active, clip, 0.2)
              pooled.mixer.update(dt)
            }
            usedGlb = true
          }
        }
        if (!usedGlb)
          human(
            nx,
            ny,
            nz,
            ang,
            swing,
            a.shirt,
            a.type === 3,
            a.seed > 24,
            a.gender,
            a.role,
            a.skin,
            a.hair,
          )
      }
    }
    this.mesh.count = n
    this.mesh.instanceMatrix.needsUpdate = true
    if (n) this.mesh.instanceColor!.needsUpdate = true
  }
}
const plain = mat(0xffffff)

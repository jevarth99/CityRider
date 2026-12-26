import type {Tuning} from './Workshop'
import * as T from 'three'
import { mat, ball, tube, piece, path, tex, label } from './geometry'
import { MotorcyclePhysics, bikes, paint } from './MotorcyclePhysics'
import { clamp, lerp } from './TerrainSystem'
import { surface } from './NavigationSystem'
import { assets } from './AssetManager'
const tire = mat(0x111418),
  dark = mat(0x202633, 0.37, 0.36),
  steel = mat(0x98a2ae, 0.8, 0.25),
  gold = mat(0xe5a247, 0.65, 0.26),
  leather = mat(0x161d28),
  visor = mat(0x173947, 0.78, 0.12),
  sole = mat(0x393e42),
  denim = mat(0x263449),
  white = mat(0xecf0ee),
  red = mat(0xef3926)
const vec = (x: number, y: number, z: number) => new T.Vector3(x, y, z)
const up = vec(0, 1, 0)
function align(m: T.Mesh, a: T.Vector3, b: T.Vector3) {
  m.position.copy(a).lerp(b, 0.5)
  m.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
  m.scale.y = a.distanceTo(b) * 0.56
}
function link(parent: T.Object3D, m: T.Material, a: T.Vector3, b: T.Vector3, r: number) {
  const mesh = piece(parent, m, 0, 0, 0, r, 1, r, ball)
  align(mesh, a, b)
  return mesh
}
export class RiderAnimation {
  legs: { thigh: T.Mesh; shin: T.Mesh; foot: T.Mesh; heel: T.Mesh; s: number }[] = []
  root = new T.Group()
  torso = new T.Group()
  helmet = new T.Group()
  pack = new T.Group()
  chestMesh!: T.Mesh
  waistMesh!: T.Mesh
  hipMesh!: T.Mesh
  ponytail!: T.Mesh
  jacket = mat(0x1b202a)
  helmetMat = mat(0x202633, 0.37, 0.36)
  pantsMat = mat(0x263449)
  gloveMat = mat(0x161d28)
  bootMat = mat(0x161d28)
  shoulders: T.Mesh[] = []
  arms: { upper: T.Mesh; lower: T.Mesh; hand: T.Mesh; s: number }[] = []
  constructor(public passenger = false) {
    const r = this.root,
      t = this.torso,
      h = this.helmet,
      j = this.jacket
    r.add(t)
    t.add(h, this.pack)
    h.position.set(0, 0.731, -0.056)
    this.chestMesh = piece(t, j, 0, 0.32, 0, 0.236, 0.344, 0.153, ball)
    this.waistMesh = piece(t, j, 0, 0.14, 0.005, 0.19, 0.14, 0.135, ball)
    this.hipMesh = piece(t, this.pantsMat, 0, 0.045, 0.014, 0.194, 0.122, 0.144, ball)
    piece(t, leather, 0, 0.56, -0.03, 0.105, 0.147, 0.095, tube)
    piece(h, this.helmetMat, 0, 0, 0, 0.164, 0.18, 0.192, ball)
    piece(h, visor, 0, 0.009, -0.066, 0.166, 0.103, 0.158, ball)
    piece(h, leather, 0, -0.086, -0.072, 0.154, 0.068, 0.157, ball)
    piece(h, white, 0, 0.08, 0.109, 0.022, 0.097, 0.056, ball)
    // Subtle facial structure visible behind visor
    const face = mat(0xb4744e)
    piece(h, face, 0, -0.01, -0.09, 0.095, 0.09, 0.08, ball)
    for (const s of [-1, 1]) piece(h, dark, s * 0.032, 0.01, -0.135, 0.016, 0.014, 0.01, ball)
    piece(h, face, 0, -0.012, -0.138, 0.016, 0.028, 0.018, ball)
    this.ponytail = piece(h, leather, 0, -0.02, 0.21, 0.048, 0.14, 0.058, ball)
    this.ponytail.rotation.x = 0.45
    this.ponytail.visible = false
    for (const s of [-1, 1]) {
      piece(h, steel, s * 0.164, 0, 0, 0.012, 0.035, 0.034, ball)
      const hip = vec(s * 0.126, 0.05, 0),
        knee = vec(s * 0.213, -0.163, passenger ? -0.22 : -0.318),
        shoe = vec(s * 0.2, -0.447, 0.03)
      const thigh = link(r, this.pantsMat, hip, knee, 0.105),
        shin = link(r, this.pantsMat, knee, shoe, 0.082)
      const foot = piece(r, this.bootMat, shoe.x, shoe.y, 0, 0.083, 0.079, 0.158, ball)
      const heel = piece(r, sole, shoe.x, shoe.y - 0.051, -0.019, 0.142, 0.034, 0.259)
      this.legs.push({ thigh, shin, foot, heel, s })
      this.shoulders.push(piece(t, j, s * 0.184, 0.458, 0, 0.101, 0.117, 0.129, ball))
      const upper = piece(r, j, 0, 0, 0, 0.084, 1, 0.082, ball),
        lower = piece(r, j, 0, 0, 0, 0.072, 1, 0.067, ball),
        hand = piece(r, this.gloveMat, 0, 0, 0, 0.067, 0.067, 0.079, ball)
      this.arms.push({ upper, lower, hand, s })
    }
    const bag = this.pack
    piece(bag, leather, 0, 0.346, 0.201, 0.453, 0.447, 0.252)
    piece(bag, mat(0xb4df15), 0, 0.348, 0.209, 0.433, 0.432, 0.26)
    piece(bag, leather, 0, 0.509, 0.219, 0.45, 0.018, 0.272)
    for (const s of [-1, 1]) piece(bag, leather, s * 0.164, 0.344, 0.34, 0.028, 0.43, 0.015)
    piece(bag, white, 0, 0.211, 0.346, 0.428, 0.033, 0.014)
    piece(bag, label('CITY RIDER', '#142000', '#c1ed24', 78), 0, 0.37, 0.345, 0.304, 0.095, 0.012)
  }
  setGender(gender: 'male' | 'female') {
    const fem = gender === 'female'
    this.chestMesh.scale.set(fem ? 0.2 : 0.244, 0.344, fem ? 0.14 : 0.158)
    this.waistMesh.scale.set(fem ? 0.155 : 0.205, 0.14, fem ? 0.12 : 0.142)
    this.hipMesh.scale.set(fem ? 0.214 : 0.19, 0.122, 0.15)
    this.shoulders.forEach((m, idx) => {
      const s = idx === 0 ? -1 : 1
      m.position.x = s * (fem ? 0.162 : 0.188)
      m.scale.set(fem ? 0.086 : 0.104, 0.112, 0.124)
    })
    this.ponytail.visible = fem
  }
  pose(lean: number, tilt: number, steer: number, bar: number, stop = 0, footY = -0.447) {
    this.torso.rotation.set(-tilt, 0, -lean * 0.19)
    this.helmet.rotation.set(tilt * 0.88, -steer * 0.72, lean * 0.17)
    for (const leg of this.legs) {
      const s = leg.s,
        d = s < 0 ? stop : 0,
        knee = vec(
          s * (0.213 + 0.115 * d + Math.abs(lean) * 0.051),
          -0.163 - 0.126 * d,
          (this.passenger ? -0.22 : -0.41) + 0.17 * d,
        )
      const toe = vec(s * (0.205 + 0.17 * d), footY - 0.24 * d, (this.passenger ? -0.04 : -0.12) - 0.03 * d)
      align(leg.thigh, vec(s * 0.126, 0.05, 0), knee)
      align(leg.shin, knee, toe)
      leg.foot.position.copy(toe)
      leg.heel.position.copy(toe).add(vec(0, -0.051, -0.019))
    }
    for (const a of this.arms) {
      const s = a.s,
        shoulder = vec(s * 0.2, 0.46, 0).applyQuaternion(this.torso.quaternion)
      const hand = this.passenger
        ? vec(0.196 * s, 0.186, -0.42)
        : vec(s * 0.327 * Math.cos(steer), bar, -0.558 + s * 0.327 * Math.sin(steer))
      const elbow = shoulder
        .clone()
        .lerp(hand, 0.51)
        .add(vec(s * 0.093, -0.126, 0.061))
      align(a.upper, shoulder, elbow)
      align(a.lower, elbow, hand)
      a.hand.position.copy(hand)
    }
  }
}
export class MotorcycleController {
  root = new T.Group()
  roll = new T.Group()
  frame = new T.Group()
  handle = new T.Group()
  wheels: T.Group[] = []
  rider = new RiderAnimation()
  passenger = new RiderAnimation(true)
  glbRiders: Partial<
    Record<
      'male' | 'female',
      { root: T.Object3D; mixer?: T.AnimationMixer; clips: T.AnimationClip[]; active: T.AnimationAction | null }
    >
  > = {}
  glbAttempted = new Set<'male' | 'female'>()
  lastTime = 0
  body = mat(0xbad81c, 0.51, 0.24)
  rim=mat(0,0.65)
  mirror=mat(0x333333)
  glass:T.Mesh[]=[]
  guards:T.Mesh[]=[]
  finish(color:string,t:Tuning){
    this.body.color.set(color)
    this.body.metalness=[.51,.22,.47,.97][t.body]
    this.body.roughness=[.24,.58,.09,.13][t.body]
    this.rim.color.set([color,'#eb743a','#ccefff','#ffc324'][t.rims])
    this.mirror.color.set([0x24272e,0x833631,0xb8c5c6,0xd7bc83][t.mirrors])
    this.glass.forEach(m=>m.scale.set(.096+t.mirrors*.014,.057+(t.mirrors===1?-.013:t.mirrors*.005),.034))
    this.guards.forEach((m,i)=>m.visible=i%3<t.trim)
  }
  tail = mat(0xa30c0d)
  lamp = mat(0xffffff)
  flash = [mat(0xa94f08), mat(0xa94f08)]
  head = new T.SpotLight(0xfff2da, 0, 66, 0.38, 0.69, 1.2)
  screen = tex(384, 164, () => {})
  last = ''
  seat: number
  bar: number
  constructor(public index: number) {
    const c = bikes[index],
      l = c.base / 2,
      classic = index === 2,
      adv = index === 3,
      race = index === 4 || index === 0,
      b = this.body,
      f = this.frame
    this.seat = classic ? 0.735 : adv ? 0.882 : 0.812
    this.bar = classic ? 0.354 : adv ? 0.359 : race ? 0.167 : 0.266
    this.root.add(this.roll)
    this.roll.add(f)
    f.add(this.rider.root, this.passenger.root, this.handle)
    const mount = (
      m: T.Material,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      geo?: T.BufferGeometry,
    ) => piece(f, m, x, y, z, w, h, d, geo)
    for (const sign of [-1, 1]) {
      const pivot = new T.Group()
      this.roll.add(pivot)
      pivot.position.set(0, 0.316, sign * l)
      const wheel = new T.Group()
      pivot.add(wheel)
      this.wheels.push(wheel)
      const ring = (m: T.Material, r: number, rad: number) => {
        piece(wheel, m, 0, 0, 0, 1, 1, 1, new T.TorusGeometry(r, rad, 12, 48)).rotation.y = Math.PI / 2
      }
      ring(tire, sign > 0 ? 0.256 : 0.252, sign > 0 ? 0.076 : 0.062)
      ring(dark, 0.197, 0.028)
      ring(this.rim, 0.209, 0.012)
      for (const s of [-1, 1]) {
        const discSize = sign < 0 ? 0.162 : 0.132
        const disc = piece(wheel, steel, s * 0.047, 0, 0, discSize, 0.013, discSize, tube)
        disc.rotation.z = Math.PI / 2
        const hub = piece(wheel, dark, s * 0.06, 0, 0, 0.076, 0.018, 0.076, tube)
        hub.rotation.z = Math.PI / 2
        for (let i = 0; i < 10; i++) {
          const t = i * Math.PI * 0.2
          piece(
            wheel,
            dark,
            s * 0.055,
            0.119 * Math.sin(t),
            0.119 * Math.cos(t),
            0.007,
            0.013,
            0.013,
            ball,
          )
        }
      }
      for (let i = 0; i < (classic ? 24 : 7); i++) {
        const a = (i * 2 * Math.PI) / (classic ? 24 : 7)
        piece(
          wheel,
          classic ? steel : dark,
          0,
          0.11 * Math.sin(a),
          0.11 * Math.cos(a),
          0.072,
          classic ? 0.006 : 0.029,
          0.207,
        ).rotation.x = -a + 0.15
      }
      for (let s of [-1, 1]) {
        const x = s * 0.101
        path(
          f,
          sign < 0 ? gold : steel,
          [
            [x, 0.316, sign * l],
            [x, sign < 0 ? 0.74 : 0.422, sign < 0 ? -0.554 : 0.25],
            [x, sign < 0 ? 1.02 : 0.46, sign < 0 ? -0.449 : -0.045],
          ],
          sign < 0 ? 0.026 : 0.042,
        )
        if (sign > 0) {
          const spring = Array.from({ length: 76 }, (_, i) => [
            x + 0.038 * Math.cos(i * 0.77),
            0.386 + i * 0.004,
            0.57 - i * 0.002 + 0.038 * Math.sin(i * 0.77),
          ])
          path(f, gold, spring, 0.012)
        }
      }
      const mud = new T.Mesh(new T.TorusGeometry(0.351, 0.036, 8, 24, 2.31), sign < 0 ? b : dark)
      mud.rotation.set(0.404, Math.PI / 2, 0, 'XYZ')
      mud.scale.z = 2
      mud.position.set(0, 0.316, sign * l)
      f.add(mud)
      piece(f, steel, sign * 0.21, this.seat - 0.49, 0.025, 0.085, 0.018, 0.028)
    }
    mount(dark, 0, 0.488, -0.085, 0.193, 0.254, 0.276, ball)
    for (const s of [-1, 1]) {
      const x = s * 0.154
      for (let i = 0; i < 7; i++) mount(steel, x, 0.445 + i * 0.032, -0.163, 0.091, 0.013, 0.224)
      mount(steel, x, 0.4, -0.02, 0.113, 0.086, 0.113, tube).rotation.z = Math.PI / 2
      path(
        f,
        b,
        [
          [x, 0.68, 0.32],
          [x, 0.44, 0.11],
          [x, 0.69, -0.353],
          [x, 0.742, 0.17],
          [x, 0.58, 0.245],
        ],
        0.027,
      )
      path(
        f,
        steel,
        [
          [s * 0.084, 0.477, -0.304],
          [s * 0.096, 0.221, -0.295],
          [s * 0.164, 0.208, 0.093],
          [s * 0.197, 0.326, 0.487],
        ],
        0.024,
      )
      mount(dark, s * 0.211, 0.365, 0, 0.141, 0.036, 0.068)
      mount(this.flash[s < 0 ? 0 : 1], s * 0.174, this.seat - 0.05, 0.824, 0.051, 0.033, 0.035, ball)
      mount(this.flash[s < 0 ? 0 : 1], s * 0.213, 0.938, -0.602, 0.046, 0.028, 0.041, ball)
      if (race || adv) {
        mount(b, x, 0.675, -0.281, 0.086, 0.221, 0.248, ball).rotation.x = 0.38
        mount(dark, x * 1.36, 0.669, -0.29, 0.012, 0.047, 0.146, ball)
      }
    }
    if (adv) {
      for (const s of [-1, 1]) {
        mount(dark, s * 0.279, 0.666, 0.493, 0.19, 0.341, 0.482)
        mount(steel, s * 0.279, 0.8, 0.493, 0.202, 0.052, 0.492)
        mount(white, s * 0.279, 0.682, 0.741, 0.142, 0.064, 0.017)
        path(
          f,
          steel,
          [
            [s * 0.208, 0.679, -0.36],
            [s * 0.307, 0.52, -0.311],
            [s * 0.29, 0.28, -0.1],
            [s * 0.181, 0.3, 0.083],
          ],
          0.023,
        )
      }
    } else if (classic) {
      mount(steel, 0, 0.53, 0.645, 0.176, 0.078, 0.325, ball)
      mount(leather, 0, 0.842, 0.567, 0.184, 0.168, 0.061, ball)
      for (const s of [-1, 1]) mount(steel, s * 0.184, 0.738, -0.278, 0.033, 0.088, 0.164, ball)
    } else if (race) {
      for (const s of [-1, 1]) {
        const panel = mount(b, s * 0.184, 0.477, -0.26, 0.058, 0.298, 0.239, ball)
        panel.rotation.x = 0.42
        mount(dark, s * 0.239, 0.546, -0.27, 0.014, 0.047, 0.126, ball).rotation.x = 0.32
        if (index === 4) mount(dark, s * 0.239, 0.85, -0.563, 0.143, 0.028, 0.156, ball)
      }
    }
    mount(steel, 0.212, 0.326, 0.478, 0.091, 0.452, 0.091, tube).rotation.x = 1.21
    mount(dark, 0.212, 0.41, 0.693, 0.073, 0.021, 0.073, tube).rotation.x = 1.21
    mount(b, 0, this.seat + 0.02, -0.222, 0.211, 0.177, 0.343, ball).rotation.x = -0.24
    mount(steel, 0, this.seat + 0.189, -0.216, 0.06, 0.014, 0.06, tube)
    mount(b, 0, this.seat - 0.112, 0.363, 0.171, 0.132, 0.452, ball).rotation.x = -0.132
    mount(leather, 0, this.seat - 0.018, 0.277, 0.187, 0.081, 0.448, ball)
    mount(this.tail, 0, this.seat - 0.03, 0.768, 0.145, 0.047, 0.065, ball)
    mount(dark, 0, this.seat - 0.135, 0.785, 0.083, 0.214, 0.034)
    mount(label('CR  7429', '#192432', '#f0f1ea', 88), 0, this.seat - 0.17, 0.819, 0.24, 0.098, 0.016)
    const handle = this.handle
    handle.position.set(0, this.seat + this.bar, -0.438)
    path(
      handle,
      steel,
      [
        [-0.39, 0, 0],
        [-0.23, 0, -0.018],
        [0, -0.059, -0.046],
        [0.23, 0, -0.018],
        [0.39, 0, 0],
      ],
      0.018,
    )
    for (let s of [-1, 1]) {
      piece(handle, tire, s * 0.327, 0, 0, 0.159, 0.042, 0.044)
      path(
        handle,
        dark,
        [
          [s * 0.236, 0, 0],
          [s * 0.323, 0.162, -0.074],
          [s * 0.371, 0.19, -0.08],
        ],
        0.01,
      )
      this.glass.push(piece(handle, this.mirror, s * 0.374, 0.185, -0.078, 0.096, 0.057, 0.034, ball))
      for(let k=0;k<3;k++)this.guards.push(mount(this.rim,s*.235,.425+k*.055,-.11,.042,.032,.46))
      piece(handle, steel, s * 0.374, 0.185, -0.056, 0.085, 0.044, 0.017, ball)
    }
    piece(handle, dark, 0, 0.073, -0.079, 0.276, 0.156, 0.071).rotation.x = -0.42
    piece(
      handle,
      new T.MeshBasicMaterial({ map: this.screen }),
      0,
      0.091,
      -0.044,
      0.247,
      0.109,
      0.009,
    ).rotation.x = -0.42
    mount(b, 0, 0.908, -0.667, 0.203, 0.124, 0.12, ball)
    mount(this.lamp, 0, 0.938, -0.706, classic ? 0.118 : 0.157, classic ? 0.122 : 0.063, 0.081, ball)
    if (adv || race)
      mount(
        visor,
        0,
        this.seat + this.bar + 0.076,
        -0.658,
        0.189,
        adv ? 0.186 : 0.106,
        0.042,
        ball,
      ).rotation.x = 0.36
    this.head.position.set(0, 0.97, -0.881)
    this.head.target.position.set(0, -0.4, -18)
    f.add(this.head, this.head.target)
    this.rider.root.position.set(0, this.seat, 0.11)
    this.passenger.root.position.set(0, this.seat + 0.046, 0.565)
    this.passenger.jacket.color.set(0xbe4c34)
    this.passenger.pack.visible = false
    const shade = tex(64, 64, (c) => {
      const g = c.createRadialGradient(32, 32, 2, 32, 32, 32)
      g.addColorStop(0, '#000c')
      g.addColorStop(1, '#0000')
      c.fillStyle = g
      c.fillRect(0, 0, 64, 64)
    })
    const shadow = piece(
      this.root,
      new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
      0,
      0.04,
      0,
      1.2,
      0.002,
      2.97,
    )
    shadow.castShadow = false
  }
  update(
    p: MotorcyclePhysics,
    t: number,
    light: boolean,
    signal: number,
    mode: number,
    pack: boolean,
    coat: number,
    gear?: { helmet: number; gloves: number; pants: number; shoes: number },
    gender: 'male' | 'female' = 'male',
  ) {
    this.rider.setGender(gender)
    this.root.position.set(p.x, p.y + 0.026, p.z)
    this.root.rotation.set(p.slope, -p.yaw, 0, 'YXZ')
    this.roll.rotation.z = -p.lean - p.wobble
    this.frame.rotation.x = p.pitch - p.slope
    this.frame.position.y = -(p.fork + p.shock) * 0.5
    this.wheels.forEach((w, i) => {
      w.rotation.x = -p.wheel
      w.parent!.rotation.y = i === 0 ? -p.steer : 0
    })
    this.handle.rotation.y = -p.steer
    const glbKey = gender === 'female' ? 'rider_female' : 'rider_male'
    if (typeof window !== 'undefined' && !this.glbAttempted.has(gender)) {
      this.glbAttempted.add(gender)
      void assets.load(glbKey).then((rec) => {
        if (rec?.status === 'ready') {
          const inst = assets.instantiate(glbKey)
          if (inst) {
            inst.root.position.set(0, this.seat - 0.5, 0.12)
            this.frame.add(inst.root)
            this.glbRiders[gender] = { ...inst, active: null }
          }
        }
      })
    }
    const dt = this.lastTime ? clamp(t - this.lastTime, 0, 0.1) : 0.016
    this.lastTime = t
    const activeGlb = this.glbRiders[gender]
    for (const gKey of ['male', 'female'] as const) {
      const entry = this.glbRiders[gKey]
      if (entry) entry.root.visible = gKey === gender && (mode === 0 || p.fallen)
    }
    if (activeGlb?.mixer) {
      const want = p.fallen ? 'fall' : p.speed > 2 ? 'ride' : 'idle'
      const clip = activeGlb.clips.find((c) => c.name.toLowerCase().includes(want)) ?? activeGlb.clips[0]
      if (clip) activeGlb.active = assets.crossFade(activeGlb.mixer, activeGlb.active, clip, 0.2)
      activeGlb.mixer.update(dt)
    }
    this.rider.root.visible = !activeGlb && (mode === 0 || p.fallen)
    this.passenger.root.visible = p.loaded && mode === 0
    this.rider.pack.visible = pack
    this.rider.jacket.color.set(paint[coat])
    if (gear) {
      this.rider.helmetMat.color.set(paint[gear.helmet])
      this.rider.pantsMat.color.set(paint[gear.pants])
      this.rider.gloveMat.color.set(paint[gear.gloves])
      this.rider.bootMat.color.set(paint[gear.shoes])
    }
    const tilt = [0.51, 0.29, 0.14, 0.19, 0.57][this.index] + p.ax * 0.008,
      footY = 0.365 - this.seat + 0.04
    this.rider.pose(p.lean, tilt, p.steer, this.bar, clamp(1 - p.speed / 6), footY)
    this.passenger.pose(p.lean, 0.2, 0, 0.18, 0, footY)
    this.rider.root.position.x = p.fallen ? -Math.sign(p.lean) * Math.min(0.27, p.fallTime) : 0
    this.rider.root.position.y = this.seat + (p.fallen ? Math.min(0.82, p.fallTime) : 0)
    this.rider.root.position.z = 0.12
    this.passenger.root.position.set(0, this.seat + 0.03, 0.38)
    this.head.intensity = light ? 216 : 0
    this.lamp.emissive.setHex(light ? 0xfff5dc : 0x101011)
    this.tail.emissive.setHex(p.braking ? 0xff2c16 : light ? 0xd60800 : 0x590301)
    this.flash.forEach((m, i) => m.emissive.setHex(signal === 2 * i - 1 && t % 1 < 0.5 ? 0xff8c00 : 0))
    const value = Math.round(p.speed) + ' / ' + p.gear + ' / ' + Math.round(p.rpm / 230)
    if (this.last !== value) {
      const c = this.screen.image.getContext('2d')!
      this.last = value
      c.fillStyle = '#071015'
      c.fillRect(0, 0, 384, 164)
      c.fillStyle = 'white'
      c.font = 'bold 90px Arial'
      c.fillText(String(Math.round(p.speed)), 20, 126)
      c.font = 'bold 34px Arial'
      c.fillText('KM/H', 190, 122)
      c.fillStyle = '#ccff23'
      c.fillText('D' + p.gear, 301, 85)
      for (let j = 0; j < 32; j++) {
        c.fillStyle = j > (p.rpm / p.spec.rpm) * 32 ? '#3b454a' : j > 26 ? '#ff4818' : '#cbf827'
        c.fillRect(12 + j * 11, 12, 8, 18)
      }
      this.screen.needsUpdate = true
    }
  }
}
export class CameraController {
  camera = new T.PerspectiveCamera(61, 1, 0.032, 1700)
  mode = 0
  angle = 0
  blend = 0
  lookYaw = 0
  lookPitch = 0
  looking = false
  sensitivity = 1
  switch() {
    this.mode = (this.mode + 1) % 3
    this.blend = 0.27
  }
  update(p: MotorcyclePhysics, dt: number, distance: number, snap = false) {
    const cam = this.camera,
      mode = p.fallen ? 0 : this.mode
    if (!this.looking) {
      const k = snap ? 1 : 1 - Math.exp(-dt * 7)
      this.lookYaw = lerp(this.lookYaw, 0, k)
      this.lookPitch = lerp(this.lookPitch, 0, k)
    }
    this.angle =
      snap || mode === 1
        ? p.yaw
        : this.angle +
          Math.atan2(Math.sin(p.yaw - this.angle), Math.cos(p.yaw - this.angle)) *
            (1 - Math.exp(-dt * 9))
    const orbitYaw = this.angle + (mode === 1 ? 0 : this.lookYaw),
      s = Math.sin(orbitYaw),
      c = Math.cos(orbitYaw),
      distScale = mode === 2 ? Math.max(2.6, distance * 0.58) : distance,
      d = distScale + Math.min(0.96, p.speed * 0.006)
    const eye =
      mode === 1
        ? vec(p.x, p.y + 1.535, p.z)
        : vec(
            p.x - s * d,
            p.y + (mode === 2 ? 1.75 : 2.19) + d * 0.075 - p.slope * d + Math.sin(this.lookPitch) * d * 0.65,
            p.z + c * d,
          )
    if (mode === 1) {
      eye.x += c * Math.sin(p.lean) * 0.78
      eye.z += s * Math.sin(p.lean) * 0.78
    } else {
      eye.y = Math.max(eye.y, surface(eye.x, eye.z) + 0.35)
    }
    const lookAngle = mode === 1 ? p.yaw + this.lookYaw : orbitYaw,
      ls = Math.sin(lookAngle),
      lc = Math.cos(lookAngle),
      pitchOff = mode === 1 ? -Math.sin(this.lookPitch) * 8 : 0
    const target = vec(p.x + ls * 13, p.y + (mode === 1 ? 0.6 + pitchOff : 0.45) + p.slope * 12, p.z - lc * 13)
    const old = cam.quaternion.clone(),
      f = snap || this.blend <= 0 ? 1 : clamp(dt * 16)
    cam.position.lerp(eye, f)
    cam.lookAt(target)
    cam.rotateZ(-p.lean * (mode === 1 ? 0.49 : 0.085))
    cam.quaternion.slerp(old, 1 - f)
    cam.fov = lerp(cam.fov, (mode === 1 ? 79 : mode === 2 ? 64 : 59) + Math.min(p.speed * 0.054, 9), snap ? 1 : clamp(dt * 6))
    cam.updateProjectionMatrix()
    this.blend -= dt
  }
}

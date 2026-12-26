import * as T from 'three'
import { Batch, mat, random, tex, label, tube, cube, ball, piece } from './geometry'
import { grain, palmLeaf } from './plants'
import { S, Point, ground, heights, NX, NZ, DX, clamp, dist, region, lerp } from './TerrainSystem'
import { roads, signals, jobStops as places, home, registerPump, nearest, Node, isRed, nodes } from './NavigationSystem'
import { CollisionSystem } from './MotorcyclePhysics'
const plain = mat(0xffffff),
  unlit = new T.MeshBasicMaterial({ color: 0xffffff }),
  roof = new T.ConeGeometry(1, 1, 4),
  crown = new T.IcosahedronGeometry(1, 1),
  cone = new T.ConeGeometry(1, 1, 10)
const leaf = palmLeaf()
function createLandscape() {
  const g = new T.BufferGeometry(),
    pos = [],
    colors = [],
    indices = [],
    uv = [],
    c = new T.Color()
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++) {
      const k = j * NX + i,
        h = heights[k],
        x = i * DX,
        z = j * DX
      pos.push(x, h, z)
      uv.push(i * 0.14, j * 0.14)
      c.set(h < 2.24 ? 0xf5d496 : h > 91 ? 0x78766c : h > 38 ? 0x526835 : h > 9 ? 0x6a843c : 0x8ca84e)
      if (x > 945 * S && h < 6) c.set(0xf7d69a)
      c.multiplyScalar(0.91 + 0.07 * Math.sin(x * 0.046) * Math.cos(z * 0.056) + Math.random() * 0.08)
      colors.push(c.r, c.g, c.b)
      if (i < NX - 1 && j < NZ - 1) indices.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1)
    }
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const land = new T.Group(),
    material = new T.MeshStandardMaterial({ vertexColors: true, map: grain('#e9e6d9', 53) })
  // Terrain patches share vertex buffers. Each patch swaps to a coarse index buffer in the distance.
  for (let z = 0; z < NZ - 1; z += 40)
    for (let x = 0; x < NX - 1; x += 40) {
      const patch = new T.LOD()
      for (const stride of [1, 4]) {
        const part = new T.BufferGeometry(),
          ids: number[] = []
        for (const [key, attr] of Object.entries(g.attributes)) part.setAttribute(key, attr)
        const endZ = Math.min(z + 40, NZ - 1),
          endX = Math.min(x + 40, NX - 1)
        for (let row = z; row < endZ; row += stride)
          for (let col = x; col < endX; col += stride) {
            const k = row * NX + col,
              b = k + stride * NX
            ids.push(k, b, k + stride, k + stride, b, b + stride)
          }
        part.setIndex(ids)
        const mesh = new T.Mesh(part, material)
        mesh.receiveShadow = true
        mesh.position.set(-(x + 20) * DX, 0, -(z + 20) * DX)
        part.boundingSphere = new T.Sphere(new T.Vector3((x + 20) * DX, 74, (z + 20) * DX), 195)
        patch.addLevel(mesh, stride === 1 ? 0 : 440)
      }
      patch.position.set((x + 20) * DX, 0, (z + 20) * DX)
      land.add(patch)
    }
  return land
}
export class WorldEnvironment {
  root = new T.Group()
  collision = new CollisionSystem()
  lamp = mat(0xf2eee0)
  lit = mat(0xe4dbb6)
  windows = mat(0xffffff, 0.27, 0.35)
  asphalt = mat(0xffffff)
  sea = mat(0x159794, 0.29, 0.21)
  lights: T.Vector3[] = []
  chunks = new Map<number, { x: number; z: number; b: Batch; mesh: T.Group; ready: boolean }>()
  signalBulbs: T.Mesh[] = []
  constructor() {
    this.root.add(createLandscape())
    const rng = random(705),
      wave = grain('#d1e7e1', 116)
    wave.repeat.set(261, 650)
    this.sea.map = this.sea.bumpMap = wave
    this.sea.bumpScale = 0.26
    const ocean = piece(this.root, this.sea, 1500, -0.126, 850, 6500, 0.236, 5800)
    ocean.castShadow = false
    const asphalt = grain('#45474a', 39)
    this.asphalt.map = asphalt
    asphalt.repeat.set(2, 1)
    this.asphalt.polygonOffset = true
    this.asphalt.polygonOffsetFactor = -1
    this.asphalt.polygonOffsetUnits = -1
    const glass = tex(512, 512, (c) => {
      for (let x = 0; x < 512; x += 64)
        for (let y = 0; y < 512; y += 64) {
          c.fillStyle = ['#5c8490', '#496374', '#396173', '#7697a2', '#3b5662'][Math.floor(rng() * 5)]
          c.fillRect(x, y, 64, 64)
          c.fillStyle = '#b2bdbe'
          c.fillRect(x, y, 4, 64)
          c.fillRect(x, y, 64, 6)
          c.fillStyle = '#243841'
          c.fillRect(x, y + 7, 64, 6)
          c.fillRect(x + 33, y, 2, 64)
          c.fillStyle = '#ffffff1c'
          c.fillRect(x + 5, y + 15, 28, 41)
        }
    })
    this.windows.map = glass
    this.windows.emissiveMap = tex(512, 512, (c) => {
      c.fillStyle = 'black'
      c.fillRect(0, 0, 512, 512)
      for (let x = 0; x < 512; x += 64)
        for (let y = 0; y < 512; y += 64)
          if (rng() < 0.36) {
            c.fillStyle = rng() < 0.45 ? '#ffffcf' : '#846336'
            c.fillRect(x + 5, y + 12, 57, 50)
          }
    })
    const signs = [
      'BAZAAR',
      'COFFEE',
      'MART',
      'SAPPHIRE',
      'CHEF CLUB',
      'SUNDOWN',
      'PHARMACY',
      'FUEL',
      'BUS STOP',
      'CITY HOSPITAL',
      'POLICE',
      'SCHOOL',
      'GROCERY',
      'MOTO GARAGE',
      'GRAND HOTEL',
      'PALM INN',
      'KITCHEN',
      'SILK HOUSE',
    ].map((s, i) => label(s, '#fff', ['#156761', '#963837', '#192f49', '#80503e'][i % 4]))
    const batch = (x: number, z: number) => {
      const a = Math.floor(x / 150),
        b = Math.floor(z / 150),
        k = a * 100 + b
      if (!this.chunks.has(k)) {
        const mesh = new T.Group()
        this.root.add(mesh)
        this.chunks.set(k, { x: a * 150 + 75, z: b * 150 + 75, b: new Batch(), mesh, ready: false })
      }
      return this.chunks.get(k)!.b
    }
    const tree = (x: number, z: number, palm = false) => {
      const y = ground(x, z)
      if (y < 0.26) return
      const b = batch(x, z),
        h = 4.1 + rng() * 5.5
      b.add(plain, x, y + h * 0.5, z, 0.17, h, 0.17, 0x70563c, 0, 0, tube)
      if (palm) {
        for (let i = 0; i < 13; i++) {
          const size = 2.7 + rng() * 1.7
          b.add(
            leaf.m,
            x,
            y + h,
            z,
            size,
            size,
            size,
            i < 6 ? 0xe1e7b2 : 0xffffff,
            i * 2.4,
            i < 5 ? 0.3 + rng() * 0.57 : -rng() * 0.42,
            leaf.g,
          )
        }
      } else if (z < 170 * S) {
        const radius = 1.45 + rng() * 1.24
        for (let i = 0; i < 6; i++) {
          const size = radius * (1 - i * 0.135)
          b.add(
            plain,
            x + 0.23 * Math.sin(i * 4),
            y + h * 0.5 + i * h * 0.123,
            z + 0.15 * Math.cos(i),
            size,
            h * 0.51,
            size,
            [0x284b34, 0x2f5c39, 0x476934, 0x3c6942][i % 4],
            i * 0.47,
            0.08,
            cone,
          )
        }
      } else
        for (let i = 0; i < 4; i++)
          b.add(
            plain,
            x + Math.cos(i * 2) * 1.24,
            y + h - 0.73 * i,
            z + Math.sin(i * 2),
            2.65,
            2.54,
            2.36,
            [0x567934, 0x42662b, 0x6b912f, 0x36562a][i],
            i,
            0,
            crown,
          )
      this.collision.add(x, z, 0.24)
    }
    const building = (
      x: number,
      z: number,
      angle: number,
      city: boolean,
      home: boolean,
      sign?: T.Material,
    ) => {
      const y = ground(x, z)
      if (y < 0.45) return
      const b = batch(x, z),
        w = city ? 14 : 10,
        d = city ? 13 : 9,
        h = city ? (home ? 9 + rng() * 9 : 14 + rng() ** 2 * 63) : 5 + rng() * 3
      const tint = [0xf6dca8, 0xfff1df, 0xb6d8d6, 0xe8c0bc, 0xdfe2d5, 0xebae7a][Math.floor(rng() * 6)]
      const box = (
        u: number,
        v: number,
        f: number,
        W: number,
        H: number,
        D: number,
        col: number,
        m: T.Material = plain,
        g: T.BufferGeometry = cube,
        rot = 0,
      ) =>
        b.add(
          m,
          x + u * Math.cos(angle) + f * Math.sin(angle),
          y + v,
          z + f * Math.cos(angle) - u * Math.sin(angle),
          W,
          H,
          D,
          col,
          angle + rot,
          0,
          g,
        )
      box(0, h / 2 - 1.5, 0, w, h + 3, d, tint)
      if (h > 20) {
        const tiers = Math.ceil((h - 4) / 19)
        for (let j = 0; j < tiers; j++)
          box(
            0,
            3.8 + ((j + 0.5) * (h - 4)) / tiers,
            0,
            w + 0.24,
            (h - 4) / tiers - 0.21,
            d + 0.25,
            0xffffff,
            this.windows,
          )
        box(0, h + 1, 0, 8, 2, 8, 0xb7c7c6)
        for (let s of [-1, 1]) box(s * (w / 2 - 0.45), h / 2, 0, 1, h + 1, d + 0.6, tint)
      } else {
        for (let j = 4.7; j < h - 0.55; j += 3.06) {
          for (let k = -1; k <= 1; k++)
            box(k * w * 0.29, j, 0, w * 0.205, 1.86, d + 0.25, 0xffffff, this.windows)
          box(0, j + 1.11, 0, w + 0.69, 0.21, d + 1.54, 0xfff4eb)
        }
        if (!city) box(0, h + 1.2, 0, w * 0.82, 2.55, d * 0.85, 0x9a4631, plain, roof, Math.PI / 4)
      }
      box(0, h, 0, w + 0.7, 0.3, d + 0.72, 0xfff8ee)
      box(0, 1.5, d / 2 + 0.03, w * 0.93, 2.92, 0.34, 0x314853)
      for (let k = -2; k <= 2; k++) box(k * w * 0.226, 1.55, d / 2 + 0.22, 0.18, 3.13, 0.27, 0xdaddd7)
      box(0, 3.07, d / 2 + 0.78, w, 0.24, 1.93, 0xffecdf)
      if (city || sign) {
        const m = sign ?? signs[Math.floor(rng() * signs.length)]
        box(0, 3.73, d / 2 + 0.33, w * 0.68, 1.29, 0.21, 0xffffff, m)
        for (let k = -4; k <= 4; k++)
          box(k * w * 0.106, 2.92, d / 2 + 1.64, w * 0.105, 0.43, 0.21, k % 2 ? 0xf7efca : 0x1c7978)
      }
      this.collision.add(x, z, w * 0.49)
    }
    const pos: number[] = [],
      uv: number[] = [],
      ind: number[] = []
    const junctions = nodes.filter((v) => v.edges.length > 2)
    const assignedSigns = new Set<number>()
    const street = new Batch(),
      mark = mat(0xffffff)
    mark.userData.shadow = false
    const rail = (
      b: Batch,
      a: Point & { y: number },
      n: Point & { y: number },
      thick: number,
      color: number,
    ) => {
      const dx = n.x - a.x,
        dz = n.z - a.z,
        dy = n.y - a.y
      b.add(
        plain,
        (a.x + n.x) / 2,
        (a.y + n.y) / 2,
        (a.z + n.z) / 2,
        thick,
        thick,
        Math.hypot(dx, dz, dy) + 0.02,
        color,
        Math.atan2(dx, dz),
        0,
        cube,
        -Math.atan2(dy, Math.hypot(dx, dz)),
      )
    }
    for (const road of roads) {
      const line = road.points,
        w = road.width
      let total = 0,
        lastProp = -100,
        lastHouse = -45,
        lastTree = -22
      for (let j = 0; j < line.length; j++) {
        const p = line[j],
          prev = line[Math.max(0, j - 1)],
          n = line[Math.min(j + 1, line.length - 1)],
          length = dist(p, prev)
        total += length
        const angle = Math.atan2(n.x - prev.x, n.z - prev.z),
          cs = Math.cos(angle),
          sn = Math.sin(angle)
        const side = (r: number) => ({ x: p.x + cs * r, z: p.z - sn * r })
        const count = pos.length / 3
        for (let s of [-1, 1]) {
          const q = side(s * w)
          pos.push(q.x, p.y, q.z)
          uv.push((s + 1) * 0.5, total / 6)
        }
        if (j) ind.push(count - 2, count, count - 1, count - 1, count, count + 1)
        if (!j) continue
        const x = (prev.x + p.x) * 0.5,
          z = (prev.z + p.z) * 0.5,
          y = (prev.y + p.y) * 0.5,
          a = Math.atan2(p.x - prev.x, p.z - prev.z),
          slope = -Math.atan2(p.y - prev.y, length)
        const len = Math.hypot(length, p.y - prev.y),
          b = batch(x, z),
          city = x > 655 * S && z > 225 * S && z < 483 * S && !road.bridge,
          coast = x > 948 * S,
          urban = city || (x < 300 * S && z > 184 * S && z < 320 * S)
        const strip = (
          offset: number,
          h: number,
          width: number,
          height: number,
          color: number,
          m: T.Material = mark,
        ) =>
          b.add(
            m,
            x + Math.cos(a) * offset,
            y + h,
            z - Math.sin(a) * offset,
            width,
            height,
            len + 0.037,
            color,
            a,
            0,
            cube,
            slope,
          )
        const junction = junctions.some((v) => Math.abs(v.x - x) < 10 && Math.abs(v.z - z) < 10)
        if (!junction) {
          if (j % 3 !== 0) strip(0, 0.027, 0.145, 0.018, 0xffedb4)
          for (const s of [-1, 1]) {
            strip((w - 0.26) * s, 0.03, 0.1, 0.018, 0xf7f1d8)
            if (urban && w >= 6 && j % 3 === 0) strip(s * w * 0.52, 0.03, 0.088, 0.017, 0xfffff1)
            if (urban) strip((w + 1.23) * s, -0.034, 2.46, 0.245, 0xccc5b3)
          }
        }
        if (road.bridge) {
          strip(0, -0.52, w * 2 + 0.76, 0.98, 0x858e94, plain)
          for (const s of [-1, 1]) {
            strip((w - 0.025) * s, 0.31, 0.34, 0.61, 0xd9dbce, plain)
            strip(w * s, 1.04, 0.103, 0.11, 0x678396, plain)
            if (j % 2 === 0)
              b.add(plain, side(w * s).x, p.y + 0.8, side(w * s).z, 0.113, 0.53, 0.113, 0x425565)
          }
          if (j % 7 === 0) b.add(plain, x, y * 0.5 - 1, z, 1.8, y + 2, 1.8, 0x9e9b8c, a, 0, tube)
          if (j % 62 === 31 && j + 23 < line.length) {
            for (const s of [-1, 1]) {
              const tower = side(s * (w + 0.38))
              b.add(plain, tower.x, p.y + 16, tower.z, 1.18, 36, 1.26, 0xe2ddd1, a)
              for (let k = -21; k <= 21; k += 3)
                if (k && line[j + k]) {
                  const v = line[j + k]
                  rail(
                    b,
                    { ...tower, y: p.y + 33 - Math.abs(k) * 0.36 },
                    { x: v.x + cs * s * w, y: v.y + 0.8, z: v.z - sn * s * w },
                    0.114,
                    0xf8ecdb,
                  )
                }
            }
            b.add(plain, x, p.y + 32, z, w * 2 + 2, 0.95, 1.24, 0xffffff, a)
          }
        }
        if (!junction && total - lastProp > 32 && (urban || road.bridge)) {
          lastProp = total
          for (const s of [-1, 1]) {
            const q = side(s * (w + 0.44))
            const lane = nearest(q)
            if (lane.distance < lane.edge.width + 0.17) continue
            b.add(plain, q.x, p.y + 3.56, q.z, 0.084, 7.16, 0.084, 0x4b5e63, 0, 0, tube)
            const arm = side(s * (w - 0.51)),
              lamp = side(s * (w - 1.6))
            b.add(plain, arm.x, p.y + 7.08, arm.z, 2.14, 0.093, 0.097, 0x5a6b6d, angle)
            b.add(this.lamp, lamp.x, p.y + 7.01, lamp.z, 1.09, 0.158, 0.38, 0xffffff, angle)
            this.lights.push(new T.Vector3(lamp.x, p.y + 6.9, lamp.z))
            this.collision.add(q.x, q.z, 0.16)
          }
        }
        if (road.bridge) continue
        if (total - lastHouse > (urban ? 21 : 53)) {
          lastHouse = total
          for (let s of [-1, 1]) {
            if ((!urban && rng() < 0.47) || (coast && s * cs > 0) || (z < 180 * S && rng() < 0.95))
              continue
            const q = side(s * (w + (urban ? 10.95 : 12.8)))
            if (nearest(q).distance < w + 8 || Math.abs(ground(q.x, q.z) - p.y) > 3) continue
            const sign = places.find((v) => v.food && dist(v.node, p) < 19 && !assignedSigns.has(v.id))
            if (sign) assignedSigns.add(sign.id)
            if (urban && !sign && Math.abs(q.x - 827 * S) < 49 && Math.abs(q.z - 305 * S) < 56) {
              const gy = ground(q.x, q.z)
              b.add(plain, q.x, gy + 0.026, q.z, 15, 0.16, 13, 0x82ad41, a)
              for (let k = -2; k <= 2; k++) {
                tree(q.x + cs * k * 2.9, q.z - sn * k * 2.9)
                b.add(
                  plain,
                  q.x + Math.sin(k) * 4,
                  gy + 0.57,
                  q.z + Math.cos(k) * 4,
                  1.47,
                  0.94,
                  1.6,
                  0x598637,
                  0,
                  0,
                  crown,
                )
              }
            } else if (urban && rng() < 0.086 && !sign) {
              registerPump(q,p)
              // Concrete forecourt, canopy, cashier shop, glowing dispenser screens & hoses
              b.add(plain, q.x, p.y + 0.05, q.z, 15, 0.12, 11, 0x525b62, a)
              b.add(plain, q.x, p.y + 4.5, q.z, 13, 0.72, 9, 0xf05430, a)
              b.add(plain, q.x, p.y + 4.9, q.z, 13.2, 0.14, 9.2, 0xfdf7eb, a)
              for (const k of [-4, 4]) {
                b.add(plain, q.x + cs * k, p.y + 2.1, q.z - sn * k, 0.55, 4.2, 0.55, 0xffefe1)
                b.add(plain, q.x + cs * k, p.y + 0.95, q.z - sn * k, 1.25, 1.9, 1.1, 0x1e6f73, a)
                b.add(this.lamp, q.x + cs * k, p.y + 1.35, q.z - sn * k, 0.65, 0.42, 1.16, 0x44ffaa, a)
                b.add(plain, q.x + cs * (k + 0.7), p.y + 1.0, q.z - sn * (k + 0.7), 0.08, 1.2, 0.08, 0x16181d)
                this.collision.add(q.x + cs * k, q.z - sn * k, 0.87)
              }
              b.add(plain, q.x - sn * 4.4, p.y + 1.6, q.z - cs * 4.4, 5.2, 3.2, 3.2, 0x263845, a)
              b.add(this.windows, q.x - sn * 2.75, p.y + 1.5, q.z - cs * 2.75, 4.2, 1.8, 0.14, 0xffffff, a)
              b.add(
                signs[7],
                q.x - sn * 4.6,
                p.y + 4.54,
                q.z - cs * 4.6,
                4.4,
                1.0,
                0.1,
                0xffffff,
                a + Math.PI,
              )
            } else {
              building(
                q.x,
                q.z,
                angle - (s * Math.PI) / 2,
                urban,
                z < 304 * S || x < 730 * S,
                sign ? label(sign.name.toUpperCase(), '#ecffca', '#164549') : undefined,
              )
              if (sign) {
                const fx = q.x - sn * 4.8,
                  fz = q.z - cs * 4.8
                b.add(plain, fx, p.y + 0.55, fz, 2.8, 1.0, 0.8, 0x854d27, a)
                b.add(plain, fx, p.y + 2.25, fz, 3.2, 0.16, 1.6, 0xf97316, a)
                for (const tOff of [-2.2, 2.2]) {
                  b.add(plain, fx + cs * tOff, p.y + 0.42, fz - sn * tOff, 0.8, 0.72, 0.8, 0xe2d5be, a)
                  b.add(plain, fx + cs * tOff, p.y + 0.25, fz - sn * (tOff + 0.7), 0.4, 0.45, 0.4, 0x9c4a32, a)
                }
              }
            }
          }
        }
        if (total - lastTree > (urban ? 16 : 10)) {
          lastTree = total
          const s = j % 2 ? 1 : -1
          const q = side((w + 3.14) * s)
          if (nearest(q).distance > Math.max(7.8, w + 1)) tree(q.x, q.z, city || z > 504 * S)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(ind)
    g.computeVertexNormals()
    this.asphalt.side = T.DoubleSide
    const pavement = new T.Mesh(g, this.asphalt)
    pavement.receiveShadow = true
    this.root.add(pavement)
    for (const p of signals) {
      for (let axis = 0; axis < 2; axis++)
        for (const s of [-1, 1]) {
          const x = p.x + (axis ? 2.8 : 7.6) * s,
            z = p.z + (axis ? 7.6 : -2.8) * s
          street.add(plain, x, p.y + 4.97, z, axis ? 0.68 : 0.49, 1.68, axis ? 0.49 : 0.68, 0x202832)
          const px = p.x + 7.6 * s,
            pz = p.z + (axis ? 7.6 : -7.6) * s
          street.add(plain, px, p.y + 3, pz, 0.13, 6, 0.13, 0x27363c)
          street.add(
            plain,
            (x + px) / 2,
            p.y + 5.9,
            (z + pz) / 2,
            axis ? 5 : 0.17,
            0.17,
            axis ? 0.17 : 5,
            0x27363c,
          )
          for (let k = 0; k < 2; k++) {
            const bulb = piece(
              this.root,
              new T.MeshBasicMaterial(),
              x,
              p.y + 5.3 - k * 0.71,
              z,
              0.268,
              0.268,
              0.268,
              ball,
            )
            bulb.userData = { p, axis, k }
            this.signalBulbs.push(bulb)
          }
          for (let k = -5; k <= 5; k++)
            street.add(
              mark,
              p.x + (axis ? k : 9 * s),
              p.y + 0.097,
              p.z + (axis ? 9 * s : k),
              axis ? 0.47 : 2,
              0.023,
              axis ? 2 : 0.47,
              0xf5f0db,
            )
        }
    }
    street.finish(this.root)
    for (let i = 0; i < 5500; i++) {
      const x = 390 + rng() * 2140,
        z = 55 + rng() * 1420,
        h = ground(x, z)
      if (
        h < 1.1 ||
        nearest({ x, z }).distance < 16 ||
        (x > 665 * S && z > 220 * S && z < 505 * S && rng() > 0.18)
      )
        continue
      if (z > 295 * S && z < 458 * S && x > 320 * S && x < 615 * S && rng() < 0.17) {
        const b = batch(x, z)
        for (let k = -3; k <= 3; k++) b.add(plain, x + k * 1.76, h + 0.27, z, 1.05, 0.7, 11, 0xa0a534)
      } else tree(x, z, x > 950 * S || z > 500 * S)
    }
    for (let j = 0; j < 30; j++) {
      const x = 1013 * S + rng() * 44,
        z = (310 + j * 4) * S
      if (ground(x, z) < 0.4 || nearest({ x, z }).distance < 12) continue
      const b = batch(x, z),
        h = ground(x, z)
      b.add(plain, x, h + 2, z, 2, 0.79, 2, j % 2 ? 0xf97532 : 0x1c97a0, 0, 0, cone)
      b.add(plain, x, h + 1, z, 0.08, 2, 0.08, 0xfff1d9)
      for (const s of [-1, 1]) b.add(plain, x, h + 0.25, z + 1.15 * s, 2.18, 0.22, 0.84, 0xf6ecdb)
    }
    // Neighbourhood stalls, rest areas and small roadside parking bays.
    for (let k = 0; k < 5; k++) {
      const x = (170 + 17 * k) * S,
        z = (225 - k * 1.84) * S,
        h = ground(x, z)
      if (h < 0.4 || nearest({ x, z }).distance < 18) continue
      const b = batch(x, z)
      for (let j = 0; j < 6; j++)
        b.add(
          plain,
          x + (j % 3) * 3.18,
          h + 1.5 + Math.floor(j / 3) * 3.04,
          z,
          3,
          3,
          11,
          [0xcd552b, 0x306f81, 0xb7813c][(k + j) % 3],
        )
      b.add(plain, x, h + 12, z - 12, 1.2, 24, 1.2, 0xf69731)
      b.add(plain, x - 6, h + 23, z - 12, 34, 1.18, 1.17, 0xf69731)
      b.add(plain, x - 19, h + 16, z - 12, 0.136, 13, 0.136, 0x424246)
      this.collision.add(x + 3, z, 5.4)
    }
    const shop = label('FRESH FRUIT', '#fffadd', '#b73529')
    for (const [i, v] of places.entries()) {
      const n = v.node,
        next = n.edges[0].a === n ? n.edges[0].b : n.edges[0].a
      const a = Math.atan2(next.x - n.x, next.z - n.z),
        cs = Math.cos(a),
        sn = Math.sin(a)
      const x = n.x + cs * 9 - sn * 13,
        z = n.z - sn * 9 - cs * 13
      if (nearest({ x, z }).distance < 8 || ground(x, z) < 0.8) continue
      const b = batch(x, z),
        y = n.y + 0.11
      if (i % 3 === 1) {
        b.add(plain, x, y + 0.61, z, 1.05, 1.1, 2.4, 0x865432, a)
        b.add(plain, x, y + 2.28, z, 1.94, 0.19, 3, 0xff954c, a)
        b.add(shop, x - cs * 0.92, y + 2.16, z + sn * 0.92, 2.42, 0.48, 0.13, 0xffffff, a - Math.PI / 2)
        for (const s of [-1, 1])
          b.add(plain, x + sn * s, y + 1.22, z + cs * s, 0.08, 2.3, 0.08, 0xfff3da)
        for (let k = 0; k < 28; k++)
          b.add(
            plain,
            x + (rng() - 0.5) * 0.84,
            y + 1.23,
            z + (rng() - 0.5) * 2,
            0.126,
            0.117,
            0.125,
            k % 2 ? 0xef8823 : 0x8dbd38,
            0,
            0,
            crown,
          )
        this.collision.add(x, z, 0.67)
      }
    }
    for (const [u, v] of [
      [869, 317],
      [789, 367],
      [893, 367],
      [754, 365],
      [909, 278],
    ]) {
      const x = u * S,
        z = v * S,
        h = ground(x, z),
        b = batch(x, z)
      if (nearest({ x, z }).distance < 13) continue
      b.add(plain, x, h + 0.15, z, 22, 0.18, 15, 0x61686a)
      for (let k = -3; k <= 3; k++) b.add(plain, x + k * 3, h + 0.26, z, 0.12, 0.026, 6, 0xfef4db)
    }
    // Player Home exterior + balcony + windows + parking bay in residential area
    {
      const hn = home.node,
        hx = hn.x + 12.5,
        hz = hn.z - 10,
        hy = ground(hx, hz),
        hb = batch(hx, hz)
      hb.add(plain, hx, hy + 0.08, hz + 3.5, 9.5, 0.16, 13.5, 0x4b555c)
      hb.add(plain, hx, hy + 2.3, hz, 8.2, 4.4, 7.2, 0xf2e3c6)
      hb.add(plain, hx, hy + 4.85, hz, 9.2, 0.75, 8.2, 0xb84c2e)
      hb.add(plain, hx - 1.6, hy + 1.25, hz + 3.65, 1.3, 2.4, 0.18, 0x5c3621)
      hb.add(this.windows, hx + 1.8, hy + 2.9, hz + 3.65, 2.4, 1.2, 0.14, 0xffffff)
      hb.add(plain, hx + 1.8, hy + 2.15, hz + 4.2, 2.8, 0.15, 1.1, 0xd9cdb8)
      hb.add(plain, hx + 2.1, hy + 1.5, hz + 3.65, 2.4, 2.8, 0.18, 0x33404a)
      hb.add(label('RIDER HOME', '#fff8e2', '#1c3b47'), hx, hy + 3.9, hz + 3.72, 3.6, 0.78, 0.12, 0xffffff)
      this.collision.add(hx, hz, 4.2)
    }
  }
  update(p: Point, t: number, range: number) {
    this.sea.map!.offset.set(t * 0.018, t * 0.032)
    const chunks = Array.from(this.chunks.values())
      .filter((c) => {
        const d = dist(c, p)
        c.mesh.visible = d < range + 98
        return c.mesh.visible && !c.ready
      })
      .sort((a, b) => dist(a, p) - dist(b, p))
    for (const c of chunks.slice(0, 6)) {
      c.b.finish(c.mesh)
      c.ready = true
    }
    for (const bulb of this.signalBulbs) {
      const { p: n, axis, k } = bulb.userData
      bulb.visible = dist(p, n) < 165
      if (!bulb.visible) continue
      const on = isRed(n, t, !!axis) === !k
      bulb.position.x =
        n.x +
        (axis ? 2.8 : 7.6) * Math.sign(bulb.position.x - n.x) +
        (axis ? 0 : 0.12 * Math.sign(bulb.position.x - n.x))
      ;(bulb.material as T.MeshBasicMaterial).color.setHex(on ? (k ? 0x15ff94 : 0xff2410) : 0x212428)
    }
  }
}

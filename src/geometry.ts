import * as T from 'three'
export const cube = new T.BoxGeometry(),
  tube = new T.CylinderGeometry(1, 1, 1, 16),
  ball = new T.SphereGeometry(1, 20, 12)
export const mat = (color: T.ColorRepresentation, metalness = 0, roughness = 0.72) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export function piece(
  parent: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  g: T.BufferGeometry = cube,
) {
  const o = new T.Mesh(g, m)
  o.position.set(x, y, z)
  o.scale.set(w, h, d)
  o.castShadow = o.receiveShadow = true
  parent.add(o)
  return o
}
export function tex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const t = new T.CanvasTexture(canvas)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
export function label(text: string, color = '#fff', bg = '#163944', size = 66) {
  const t = tex(512, 128, (c) => {
    c.fillStyle = bg
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + size + 'px Arial'
    c.fillText(text, 256, 68, 480)
  })
  return new T.MeshBasicMaterial({ map: t })
}
export function path(parent: T.Object3D, m: T.Material, points: number[][], radius = 0.016) {
  const mesh = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))),
      Math.max(8, points.length * 2),
      radius,
      6,
    ),
    m,
  )
  parent.add(mesh)
  return mesh
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export class Batch {
  data = new Map<string, { g: T.BufferGeometry; m: T.Material; trans: T.Matrix4[]; colors: T.Color[] }>()
  obj = new T.Object3D()
  add(
    m: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: T.ColorRepresentation = 0xffffff,
    ry = 0,
    rz = 0,
    g: T.BufferGeometry = cube,
    rx = 0,
  ) {
    const key = m.uuid + '-' + g.id
    if (!this.data.has(key)) this.data.set(key, { g, m, trans: [], colors: [] })
    const a = this.data.get(key)!,
      o = this.obj
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.set(rx, ry, rz, 'YXZ')
    o.updateMatrix()
    a.trans.push(o.matrix.clone())
    a.colors.push(new T.Color(color))
  }
  finish(parent: T.Object3D) {
    this.data.forEach(({ g, m, trans, colors }) => {
      const mesh = new T.InstancedMesh(g, m, trans.length)
      trans.forEach((t, i) => {
        mesh.setMatrixAt(i, t)
        mesh.setColorAt(i, colors[i])
      })
      mesh.receiveShadow = true
      mesh.castShadow = m.userData.shadow !== false
      parent.add(mesh)
    })
    this.data.clear()
  }
}

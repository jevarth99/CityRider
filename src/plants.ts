import * as T from 'three'
import { tex } from './geometry'
export function grain(color: string, amount: number) {
  const t = tex(512, 512, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 512, 512)
    const img = c.getImageData(0, 0, 512, 512)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (Math.random() - 0.5) * amount
      for (let k = 0; k < 3; k++) img.data[i + k] += n
    }
    c.putImageData(img, 0, 0)
  })
  return t
}
export function palmLeaf() {
  const t = tex(512, 128, (c) => {
    c.fillStyle = '#eef7c7'
    c.fillRect(0, 62, 512, 4)
    for (let i = 0; i < 102; i++) {
      const u = i / 102,
        x = u * 512,
        h = 57 * Math.pow(Math.sin(u * Math.PI), 0.55)
      for (const s of [-1, 1]) {
        c.fillStyle = ['#6e9d34', '#598331', '#86a83e', '#3d7329'][i % 4]
        c.beginPath()
        c.moveTo(x, 64)
        c.lineTo(x + Math.min(512 - x, 18 + u * 42), 64 + s * h * (0.75 + 0.25 * Math.random()))
        c.lineTo(x + 10, 64)
        c.fill()
      }
    }
  })
  const m = new T.MeshStandardMaterial({ side: T.DoubleSide, map: t, alphaTest: 0.38, roughness: 0.8 })
  const g = new T.PlaneGeometry(1, 1, 10, 2),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = p.getY(i)
    p.setXYZ(i, u, Math.sin(u * Math.PI) * 0.245 - u * 0.21 - Math.abs(v) * 0.13, v * 0.32)
  }
  g.computeVertexNormals()
  return { g, m }
}

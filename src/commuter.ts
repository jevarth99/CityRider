import * as T from 'three'
import { Batch, mat, tube, ball } from './geometry'
const white = mat(0xffffff, 0.22, 0.38),
  dark = mat(0x171a20),
  alloy = mat(0x9299a1, 0.65, 0.31),
  glass = mat(0x273b49, 0.42, 0.19)
export function commuter(suv: boolean, color: number) {
  const b = new Batch(),
    group = new T.Group(),
    h = suv ? 1.66 : 1.4
  b.add(white, 0, 0.602, 0, 1.84, 0.675, 4.35, color)
  b.add(white, 0, 0.85, 0, 0.936, 0.27, 2.18, color, 0, 0, ball)
  b.add(glass, 0, 1.021, 0.19, 0.855, h - 1.016, 1.69, 0xffffff, 0, 0, ball)
  b.add(white, 0, h - 0.065, 0.27, 1.49, 0.13, suv ? 2.73 : 1.82, color)
  if (suv) b.add(glass, 0, 1.212, 0.42, 1.62, 0.61, 2.46)
  for (const a of [-1, 1]) {
    b.add(white, a * 0.785, 1.19, 0.25, 0.062, h - 0.92, 0.118, color)
    b.add(dark, 0, 0.29, a * 2.158, 1.83, 0.118, 0.087)
    b.add(dark, 0, 0.49, a * 2.19, 0.63, 0.177, 0.03)
    b.add(white, a * 0.62, 0.767, 2.181, 0.51, 0.15, 0.03, 0xf31812)
    b.add(white, a * 0.62, 0.767, -2.181, 0.51, 0.15, 0.03, 0xffffda)
    for (const s of [-1, 1]) {
      b.add(dark, a * 0.85, 0.351, s * 1.39, 0.351, 0.22, 0.351, 0xffffff, 0, Math.PI / 2, tube)
      b.add(alloy, a * 0.974, 0.351, s * 1.39, 0.219, 0.034, 0.219, 0xffffff, 0, Math.PI / 2, tube)
    }
  }
  b.finish(group)
  return group
}

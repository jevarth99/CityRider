import { CatmullRomCurve3, Vector3 } from 'three'
export type Point = { x: number; z: number }
export const S = 2.5
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const lerp = (a: number, b: number, f: number) => a + (b - a) * f
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const pt = (x: number, z: number) => ({ x: x * S, z: z * S })
export const coords = (s: string): Point[] =>
  s.split(' ').map((a) => pt(...(a.split(',').map(Number) as [number, number])))
export function spline(points: Point[], loop = false, spacing = 4) {
  const curve = new CatmullRomCurve3(
    points.map(({ x, z }) => new Vector3(x, 0, z)),
    loop,
  )
  return curve
    .getSpacedPoints(Math.max(3, Math.ceil(curve.getLength() / spacing)))
    .map(({ x, z }) => ({ x, z }))
}
const main =
  '186,25 292,51 383,22 515,14 602,25 688,9 850,21 969,12 1028,95 1012,177 988,223 1025,281 1054,361 1042,426 985,489 932,506 897,525 861,495 892,461 855,424 815,447 809,487 757,460 690,465 622,475 548,503 477,496 387,501 349,458 267,426 215,389 205,350 149,320 168,265 136,214 206,193 240,135 290,92 204,84'
const lake =
  '450,255 486,205 545,182 579,159 657,175 720,163 746,202 710,256 653,285 596,267 519,300 486,284'
const isle = '176,552 195,528 228,536 273,533 304,554 298,590 267,610 225,602 193,614 170,582'
const shoals = [
  '366,605 423,591 470,600 535,581 569,601 502,626 435,621',
  '628,570 683,538 713,562 675,593',
  '754,555 794,529 822,543 784,567',
  '88,410 121,434 132,470 98,457',
  '550,193 560,179 575,185 565,198',
]
export const outlines = [main, lake, isle, ...shoals].map((s) => spline(coords(s), true, 12))
export const polys = outlines.map((poly) => poly.map((p) => p.x / S + ',' + p.z / S).join(' '))
export function inside(p: Point, poly: Point[]) {
  let hit = false
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1],
      b = poly[i]
    if (a.z > p.z != b.z > p.z && p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x) hit = !hit
  }
  return hit
}
export const region = (p: Point) => {
  const x = p.x / S,
    z = p.z / S
  return z > 520
    ? x < 315
      ? 'Pearl Island'
      : 'Ocean Link'
    : z < 166
      ? 'Sahyadri Heights'
      : x < 318
        ? 'West Harbour'
        : x < 650
          ? 'Palm Valley'
          : x > 950
            ? 'Sunset Beach'
            : z < 305
              ? 'Garden Hills'
              : z > 450
                ? 'Marina Bay'
                : 'City Centre'
}
const peaks = [
  [350, 143, 78, 59],
  [438, 91, 132, 70],
  [562, 76, 168, 62],
  [640, 92, 118, 48],
  [744, 71, 156, 66],
  [827, 112, 140, 61],
  [902, 153, 116, 47],
  [508, 397, 46, 62],
  [390, 349, 36, 47],
]
function raw(x: number, z: number) {
  let h = 3.4 + Math.sin(x * 0.021) * 0.76 + Math.cos(z * 0.035) * 0.65
  for (const [cx, cz, alt, w] of peaks) {
    const d = ((x - cx) ** 2 + (z - cz) ** 2) / (w * w)
    if (d < 6)
      h +=
        alt *
        Math.exp(-d * 1.57) *
        (1 + 0.047 * Math.sin(x * 0.11 + z * 0.067) + 0.023 * Math.cos(z * 0.18))
  }
  return h
}
// Sample a signed coast field once. The same triangulated heights drive the tyres and scenery.
export const DX = 5,
  NX = 601,
  NZ = 341,
  heights = new Float32Array(NX * NZ)
const boundaries = outlines.flat()
const shore = new Float32Array(NX * NZ).fill(52)
for (const a of boundaries) {
  const u = Math.round(a.x / DX),
    v = Math.round(a.z / DX)
  for (let j = Math.max(0, v - 11); j <= Math.min(NZ - 1, v + 11); j++)
    for (let i = Math.max(0, u - 11); i <= Math.min(NX - 1, u + 11); i++) {
      const k = j * NX + i
      shore[k] = Math.min(shore[k], Math.hypot(i * DX - a.x, j * DX - a.z))
    }
}
for (let j = 0; j < NZ; j++) {
  const z = j * DX,
    cuts: number[] = []
  for (const poly of outlines)
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1],
        b = poly[i]
      if (a.z > z != b.z > z) cuts.push(a.x + ((z - a.z) * (b.x - a.x)) / (b.z - a.z))
    }
  cuts.sort((a, b) => a - b)
  let c = 0
  for (let i = 0; i < NX; i++) {
    const x = i * DX,
      k = j * NX + i
    while (c < cuts.length && x > cuts[c]) c++
    const d = shore[k],
      r = clamp(d / 52)
    heights[k] = c % 2 ? raw(x / S, z / S) * r - 0.13 : -0.15 - d * 0.15
  }
}
export function ground(x: number, z: number) {
  const i = clamp(x / DX, 0, NX - 1.001),
    j = clamp(z / DX, 0, NZ - 1.001),
    k = Math.floor(j) * NX + Math.floor(i),
    u = i % 1,
    v = j % 1
  const a = heights[k],
    b = heights[k + 1],
    c = heights[k + NX],
    d = heights[k + NX + 1]
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v)
}

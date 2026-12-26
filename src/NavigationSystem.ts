import {
  Point,
  pt,
  S,
  dist,
  heights,
  DX,
  NX,
  NZ,
  coords,
  spline,
  ground,
  lerp,
  clamp,
} from './TerrainSystem'
export type Node = Point & { id: number; y: number; edges: Edge[] }
export type Edge = { a: Node; b: Node; length: number; width: number; bridge: boolean }
export const nodes: Node[] = [],
  edges: Edge[] = [],
  roads: { points: Node[]; width: number; bridge: boolean }[] = []
const junctions = new Map<string, Node>()
const key = (x: number, z: number) => Math.floor(x / 35) * 1000 + Math.floor(z / 35)
const cells = new Map<number, Edge[]>()
export const at = (x: number, z: number) => junctions.get(x + ',' + z)!
function node(p: Point, name?: string) {
  if (name && junctions.has(name)) return junctions.get(name)!
  const n = { ...p, id: nodes.length, y: ground(p.x, p.z) + 0.16, edges: [] as Edge[] }
  nodes.push(n)
  if (name) junctions.set(name, n)
  return n
}
function road(s: string, width = 6.5, bridge = false) {
  const stops = s.split(' '),
    points: Node[] = [],
    line = coords(s)
  for (let i = 1; i < line.length; i++) {
    const a = node(line[i - 1], stops[i - 1]),
      b = node(line[i], stops[i])
    if (i === 1) points.push(a)
    const seg = spline([a, b], false, 4)
    for (let j = 1; j < seg.length; j++) {
      const n = j === seg.length - 1 ? b : node(seg[j]),
        prev = points.at(-1)!
      const t = j / (seg.length - 1)
      if (bridge)
        n.y = Math.max(n.y, lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * Math.min(8, dist(a, b) * 0.023))
      const e = { a: prev, b: n, length: Math.hypot(dist(prev, n), n.y - prev.y), width, bridge }
      prev.edges.push(e)
      n.edges.push(e)
      edges.push(e)
      points.push(n)
    }
  }
  roads.push({ points, width, bridge })
}
// Shared coordinates are real junctions. Long routes use interpolating splines between named stops.
function bend(s: string, width = 5.4, bridge = false) {
  const keys = s.split(' '),
    control = coords(s),
    points: Node[] = []
  const curve = spline(control, false, 3.8)
  let start = 0
  for (let i = 1; i < control.length; i++) {
    let end = start + 1
    while (end + 1 < curve.length && dist(curve[end + 1], control[i]) < dist(curve[end], control[i]))
      end++
    const a = node(control[i - 1], keys[i - 1]),
      b = node(control[i], keys[i])
    if (i === 1) points.push(a)
    for (let j = start + 1; j <= end; j++) {
      const prev = points.at(-1)!,
        n = j === end ? b : node(curve[j]),
        t = (j - start) / (end - start)
      if (bridge)
        n.y = Math.max(n.y, lerp(a.y, b.y, t) + Math.sin(t * Math.PI) * Math.min(10, dist(a, b) * 0.025))
      const e = { a: prev, b: n, length: Math.hypot(dist(prev, n), n.y - prev.y), bridge, width }
      edges.push(e)
      prev.edges.push(e)
      n.edges.push(e)
      points.push(n)
    }
    start = end
  }
  roads.push({ points, width, bridge })
}
road('945,425 945,398 945,375 945,345 945,311 945,285', 7.3)
bend(
  '945,425 915,451 884,414 847,402 813,417 771,450 737,428 693,431 681,390 695,350 720,322 759,307 789,272 832,248 873,247 911,257 945,285',
  7.2,
)
bend('945,425 978,416 1004,381 1007,342 990,300 945,285', 5.4)
bend('945,345 913,339 876,339 842,344 806,351 767,345 731,348 695,350', 7.3)
bend('945,398 904,391 864,381 830,380 794,387 758,395 722,389 681,390', 6.6)
bend('945,311 903,301 868,297 827,305 796,320 759,307', 5)
bend('911,257 903,301 913,339 904,391 884,414', 5.4)
bend('873,247 868,297 876,339 864,381 847,402', 5.5)
bend('832,248 827,305 842,344 830,380 813,417', 6)
bend('789,272 796,320 806,351 794,387 771,450', 5)
bend('759,307 767,345 758,395 737,428', 5)
bend('720,322 731,348 722,389 693,431', 4.7)
bend('945,345 1007,342', 5)
bend('945,375 1004,381', 5)
bend(
  '945,285 962,231 970,178 992,115 971,65 912,69 868,93 884,121 853,130 820,106 780,119 753,147 788,191 789,272',
  5,
)
bend(
  '753,147 704,132 657,147 598,134 558,151 518,178 475,187 425,219 372,214 322,235 271,243 211,238 182,273 231,304 288,294 322,235',
  5.6,
)
bend(
  '425,219 404,182 429,151 475,144 499,120 472,108 432,116 407,98 453,75 501,65 562,76 606,96 639,84 676,56 727,51 760,77 780,119',
  4.7,
)
bend('288,294 319,342 363,398 346,435 412,462 469,445 521,466 575,432 640,413 681,390', 5.5)
bend('322,235 365,264 429,274 457,316 518,330 580,318 629,343 695,350', 5)
bend('363,398 397,352 457,316', 4.2)
bend('518,330 543,377 575,432', 4.2)
bend('211,238 215,270 231,304', 4.2)
bend('346,435 274,557', 5.7, true)
bend('274,557 227,550 198,572 218,589 247,579 274,557', 4.6)
bend('247,579 406,606 530,599 680,567 794,550 915,451', 6.6, true)
bend('680,567 693,431', 6.2, true)
// Narrow streets connect residential blocks to the larger avenues.
bend('832,248 808,238 779,250 760,273 759,307', 4.1)
bend('873,247 880,226 920,222 941,235 962,231', 4.5)
bend('911,257 928,242 941,235', 4.2)
bend('945,311 963,319 980,319 990,300', 4.1)
bend('978,416 964,443 942,462 915,451', 4.4)
bend('693,431 665,424 651,400 659,374 695,350', 4.2)
bend('288,294 276,265 271,243', 4.3)
bend('198,572 210,560 233,563 247,579', 3.9)
bend('884,414 874,422 852,415 847,402', 4.5)
// Cut and fill the hillsides. Limit grades, then blend the terrain into a level road bed.
for (let pass = 0; pass < 22; pass++) {
  for (const e of edges) {
    const a = e.a,
      b = e.b,
      max = dist(a, b) * (e.bridge ? 0.09 : 0.162)
    if (a.y > b.y + max) a.y = b.y + max
    if (b.y > a.y + max) b.y = a.y + max
  }
  for (let j = edges.length - 1; j >= 0; j--) {
    const { a, b } = edges[j],
      max = dist(a, b) * 0.162
    a.y = Math.min(a.y, b.y + max)
    b.y = Math.min(b.y, a.y + max)
  }
}
for (let pass = 0; pass < 6; pass++)
  for (const n of nodes)
    if (n.edges.length === 2) {
      const [a, b] = n.edges.map((e) => (e.a === n ? e.b : e.a))
      n.y = (a.y + b.y + n.y * 4) / 6
    }
for (let pass = 0; pass < 8; pass++)
  for (const e of edges) {
    const grade = dist(e.a, e.b) * 0.17
    e.a.y = Math.min(e.a.y, e.b.y + grade)
    e.b.y = Math.min(e.b.y, e.a.y + grade)
  }
const mins = new Float32Array(heights.length).fill(99)
for (const n of nodes) {
  if (n.edges.every((e) => e.bridge)) continue
  for (let j = Math.floor(n.z / DX) - 6; j <= Math.ceil(n.z / DX) + 6; j++)
    for (let i = Math.floor(n.x / DX) - 6; i <= Math.ceil(n.x / DX) + 6; i++) {
      if (j < 0 || j >= NZ || i < 0 || i >= NX) continue
      const d = Math.hypot(i * DX - n.x, j * DX - n.z),
        k = j * NX + i
      if (d >= mins[k]) continue
      mins[k] = d
    }
}
const orig = heights.slice()
for (const n of nodes) {
  if (n.edges.every((e) => e.bridge)) continue
  for (let j = Math.floor(n.z / DX) - 6; j <= Math.ceil(n.z / DX) + 6; j++)
    for (let i = Math.floor(n.x / DX) - 6; i <= Math.ceil(n.x / DX) + 6; i++) {
      const d = Math.hypot(i * DX - n.x, j * DX - n.z),
        k = j * NX + i
      if (Math.abs(mins[k] - d) < 0.001) heights[k] = lerp(n.y - 0.46, orig[k], clamp((d - 11) / 18))
    }
}
for (const e of edges) {
  e.length = Math.hypot(dist(e.a, e.b), e.a.y - e.b.y)
  const k = key(e.a.x, e.a.z)
  if (!cells.has(k)) cells.set(k, [])
  cells.get(k)!.push(e)
}
export function nearest(p: Point, global = false) {
  let d = Infinity,
    edge = edges[0],
    f = 0,
    x = 0,
    z = 0
  function test(list: Edge[]) {
    for (const e of list) {
      const dx = e.b.x - e.a.x,
        dz = e.b.z - e.a.z,
        t = clamp(((p.x - e.a.x) * dx + (p.z - e.a.z) * dz) / (dx * dx + dz * dz))
      const u = e.a.x + dx * t,
        v = e.a.z + dz * t,
        r = (p.x - u) ** 2 + (p.z - v) ** 2
      if (r < d) {
        edge = e
        f = t
        d = r
        x = u
        z = v
      }
    }
  }
  const k = key(p.x, p.z)
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const a = cells.get(k + i * 1000 + j)
      if (a) test(a)
    }
  if (global && d > 900) test(edges)
  const h = lerp(edge.a.y, edge.b.y, f),
    distance = Math.sqrt(d)
  return { distance, edge, x, z, y: h, road: distance < edge.width, near: f < 0.5 ? edge.a : edge.b }
}
export type SurfaceKind = 'asphalt' | 'footpath' | 'offroad'
export function surfaceInfo(x: number, z: number): { y: number; kind: SurfaceKind } {
  const r = nearest({ x, z })
  if (r.distance < r.edge.width) return { y: r.y, kind: 'asphalt' }
  const urban = (x > 655 * S && z > 225 * S && z < 483 * S) || (x < 300 * S && z > 184 * S && z < 320 * S)
  if (!r.edge.bridge && urban && r.distance < r.edge.width + 2.55) {
    const curb = lerp(r.y, r.y + 0.09, clamp((r.distance - r.edge.width) / 0.28))
    return { y: curb, kind: 'footpath' }
  }
  if (!r.edge.bridge && r.distance < r.edge.width + 1.2) {
    return { y: lerp(r.y, ground(x, z), clamp((r.distance - r.edge.width) / 1.2)), kind: 'offroad' }
  }
  return { y: ground(x, z), kind: 'offroad' }
}
export function surface(x: number, z: number) {
  return surfaceInfo(x, z).y
}
export const cache = new Map<number, { next: Int32Array; cost: Float64Array }>()
export function route(p: Point, to: Node) {
  if (!cache.has(to.id)) {
    const cost = new Float64Array(nodes.length).fill(Infinity),
      next = new Int32Array(nodes.length).fill(-1),
      front = [to]
    cost[to.id] = 0
    while (front.length) {
      let k = 0
      for (let i = 1; i < front.length; i++) if (cost[front[i].id] < cost[front[k].id]) k = i
      const u = front.splice(k, 1)[0]
      for (const e of u.edges) {
        const v = e.a === u ? e.b : e.a,
          d = cost[u.id] + e.length
        if (d < cost[v.id]) {
          next[v.id] = u.id
          cost[v.id] = d
          front.push(v)
        }
      }
    }
    if (cache.size > 35) cache.clear()
    cache.set(to.id, { next, cost })
  }
  const { next, cost } = cache.get(to.id)!,
    first = nearest(p, true).near,
    line = [first]
  let n = first
  while (next[n.id] >= 0) {
    n = nodes[next[n.id]]
    line.push(n)
  }
  return { line, length: dist(p, first) + cost[first.id] }
}
export const places = [
  ['Lime Café', 945, 398],
  ['Marina Steps', 945, 375],
  ['Palm Plaza', 945, 345],
  ['Garden Gate', 945, 311],
  ['Coral Hotel', 945, 285],
  ['Harbour Chai', 915, 451],
  ['Coconut Kitchen', 876, 339],
  ['Station Square', 806, 351],
  ['Market Hall', 758, 395],
  ['Lotus Park', 827, 305],
  ['Sunset Beach', 1004, 381],
  ['West End', 693, 431],
  ['The Boardwalk', 904, 391],
  ['Banyan Bistro', 457, 316],
  ['Port Market', 231, 304],
  ['Hilltop Lodge', 562, 76],
  ['Pearl Pier', 247, 579],
  ['Sea View Café', 680, 567],
  ['Lagoon Point', 518, 178],
  ['Palm Farms', 575, 432],
  ['Hill Tea House', 780, 119],
  ['Bay Gardens', 873, 247],
  ['Ocean Diner', 990, 300],
  ['Cliff Point', 971, 65],
].map(([name, x, z], id) => ({
  name: String(name),
  node: at(+x, +z),
  id,
  food: [0, 5, 6, 13, 17, 20, 22].includes(id),
}))
export const start = pt(945, 416)
export const signals = nodes.filter((n) => n.edges.length >= 4 && n.x > 680 * S && n.z > 265 * S)
export const isRed = (node: Node, t: number, vertical: boolean) =>
  (t + (node.id % 9)) % 20 < 10 !== vertical

export const jobStops=places.slice()
export const home = { name: 'Rider Home', id: places.length, food: false, node: at(911, 257) }
places.push(home)
export const nearbyHome = (p: Point) => dist(p, home.node) < 14
export const nearbyFood = (p: Point) => jobStops.find((v) => v.food && dist(p, v.node) < 13)
export const pumps: Array<{id:number;forecourt:Point}>=[]
export function registerPump(forecourt:Point,road:Point){
  if(pumps.some(v=>dist(v.forecourt,forecourt)<1))return
  const id=places.length
  places.push({name:'Petrol · '+(pumps.length+1),id,food:false,node:nearest(road,true).near})
  pumps.push({id,forecourt})
}
export const nearbyPump=(p:Point)=>pumps.find(v=>dist(p,v.forecourt)<13||dist(p,places[v.id].node)<10)
export const closestPump=(p:Point)=>pumps.slice().sort((a,b)=>dist(p,places[a.id].node)-dist(p,places[b.id].node))[0]
export function curbPoint(n: Node): Point {
  const e = n.edges[0]
  if (!e) return n
  const other = e.a === n ? e.b : e.a,
    len = dist(n, other) || 1,
    nx = -(other.z - n.z) / len,
    nz = (other.x - n.x) / len,
    offset = Math.max(2.2, e.width - 0.7)
  return { x: n.x + nx * offset, z: n.z + nz * offset }
}

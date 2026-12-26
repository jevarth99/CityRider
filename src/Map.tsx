import { useEffect, useRef } from 'react'
import { pumps, places, home, roads, curbPoint, Node } from './NavigationSystem'
import { S, outlines, Point, ground } from './TerrainSystem'
import { random } from './geometry'
import type { Game } from './Game'
let atlas: HTMLCanvasElement, miniAtlas: HTMLCanvasElement
function line(c: CanvasRenderingContext2D, ps: Point[], width: number, color: string, fill?: string) {
  c.beginPath()
  for (const p of ps) c.lineTo(p.x / S, p.z / S)
  if (fill) {
    c.fillStyle = fill
    c.fill()
  }
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function drawAtlas() {
  atlas = document.createElement('canvas')
  atlas.width = 2400
  atlas.height = 1360
  const c = atlas.getContext('2d')!,
    rng = random(22)
  c.scale(2, 2)
  c.lineJoin = c.lineCap = 'round'
  c.fillStyle = '#075367'
  c.fillRect(0, 0, 1200, 680)
  for (const [i, shape] of outlines.entries()) {
    for (let k = 7; k > 0; k--) line(c, shape, k * 5, 'rgba(18,222,206,.135)')
    line(c, shape, 7, '#53ccc6', i === 1 ? '#0b8596' : '#d9b76b')
    line(c, shape, 2, '#fee2a5', i === 1 ? '#0b8596' : '#427b4d')
  }
  for (let j = 0; j < 33600; j++) {
    const x = rng() * 1040 + 65,
      z = rng() * 630,
      h = ground(x * S, z * S)
    if (h < 0.48) continue
    c.fillStyle =
      x > 650 && z > 218 && z < 486 && x < 996
        ? '#233947'
        : h < 1.52
          ? '#efd694'
          : h > 66
            ? '#777e60'
            : rng() > 0.44
              ? '#3e7746'
              : '#60924d'
    c.beginPath()
    c.arc(x, z, 2 + rng() * 5, 0, 7)
    c.fill()
  }
  for (let j = 0; j < 64; j++) {
    const x = 321 + rng() * 609,
      z = 48 + rng() * 120,
      h = ground(x * S, z * S)
    if (h < 17) continue
    const m = 11 + h * 0.24
    c.beginPath()
    c.moveTo(x - m, z + 8)
    c.lineTo(x, z - m)
    c.lineTo(x + m, z + 8)
    c.fillStyle = '#3a5141'
    c.fill()
    c.beginPath()
    c.moveTo(x - m, z + 8)
    c.lineTo(x, z - m)
    c.lineTo(x - 3, z - 4)
    c.fillStyle = '#b0ad74'
    c.fill()
    c.beginPath()
    c.moveTo(x - m * 0.34, z - m * 0.56)
    c.lineTo(x, z - m)
    c.lineTo(x + m * 0.18, z - m * 0.75)
    c.fillStyle = '#fff1ce'
    c.fill()
  }
  for (const r of roads) line(c, r.points, r.width * 0.86, '#102937')
  for (const [i, r] of roads.entries())
    line(
      c,
      r.points,
      r.width * 0.54,
      r.bridge ? '#77dfff' : i < 15 || i >= 26 ? ['#4ae1f4', '#ff86cf', '#ffd778'][i % 3] : '#ffdf9c',
    )
  miniAtlas = document.createElement('canvas')
  miniAtlas.width = 2400
  miniAtlas.height = 1360
  miniAtlas.getContext('2d')!.drawImage(atlas, 0, 0)
  for (const [text, x, z] of [
    ['SAHYADRI HEIGHTS', 622, 79],
    ['WEST HARBOUR', 217, 202],
    ['PALM VALLEY', 459, 387],
    ['PEARL ISLAND', 242, 629],
    ['CITY CENTRE', 825, 365],
    ['SUNSET BEACH', 1037, 263],
    ['GARDEN HILLS', 843, 225],
    ['LAGOON', 610, 228],
    ['OCEAN LINK', 603, 633],
  ] as const) {
    c.font = 'bold 16px Arial'
    c.textAlign = 'center'
    c.lineWidth = 4
    c.strokeStyle = '#132630'
    c.strokeText(text, x, z)
    c.fillStyle = '#fffce6'
    c.fillText(text, x, z)
  }
  return atlas
}
export function MapView({ g, mini = false, zoom = 1, onZoom }: { g: Game; mini?: boolean; zoom?: number; onZoom?: (z: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const pinchRef = useRef<number | null>(null)
  const p = g.p,
    c = g.career
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!,
      scale = (mini ? 3.45 : 1.5) * zoom
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#075367'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (mini) {
      ctx.translate(160, 160)
      ctx.rotate(-p.yaw)
    } else if (zoom > 1) {
      ctx.translate(900, 510)
    }
    ctx.scale(scale, scale)
    if (mini || zoom > 1) ctx.translate(-p.x / S, -p.z / S)
    ctx.lineCap = ctx.lineJoin = 'round'
    if (!atlas) drawAtlas()
    ctx.drawImage(mini ? miniAtlas : atlas, 0, 0, 1200, 680)
    const iconScale = mini ? 1 : 1 / Math.sqrt(zoom)
    const pin = (q: Point, color: string, rad: number, txt = '') => {
      ctx.beginPath()
      ctx.arc(q.x / S, q.z / S, rad * iconScale, 0, 7)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = '#10212c'
      ctx.lineWidth = 1.4 * iconScale
      ctx.stroke()
      if (txt) {
        ctx.fillStyle = '#101e22'
        ctx.textAlign = 'center'
        ctx.font = `bold ${Math.round(12 * iconScale)}px Arial`
        ctx.fillText(txt, q.x / S, q.z / S + 4 * iconScale)
      }
    }
    for (const place of places)
      if (place.food) pin(place.node, '#ff9b50', mini ? 2.6 : 7, mini ? '' : 'F')
    for(const pump of pumps)pin(places[pump.id].node,'#58dbff',mini?3:5,mini?'':'P')
    pin(home.node, '#a6ff4d', mini ? 3.2 : 8, mini ? '' : 'H')
    if (c.route.length) {
      const path = [p, ...c.route]
      line(ctx, path, (mini ? 4.1 : 8) * iconScale, '#172432')
      line(ctx, path, (mini ? 2.4 : 5) * iconScale, '#ffd60a')
    }
    if (c.job) {
      pin(curbPoint(places[c.job.from].node), '#92eeff', mini ? 3.3 : 11, mini ? '' : 'A')
      pin(curbPoint(places[c.job.to].node), '#c8fa2e', mini ? 3.3 : 11, mini ? '' : 'B')
    } else if (c.target) pin(c.target.node, '#caff31', mini ? 3.3 : 10)
    ctx.translate(p.x / S, p.z / S)
    ctx.rotate(p.yaw)
    ctx.scale((mini ? 0.59 : 1) * iconScale, (mini ? 0.59 : 1) * iconScale)
    ctx.beginPath()
    ctx.moveTo(0, -13)
    ctx.lineTo(9, 10)
    ctx.lineTo(0, 6)
    ctx.lineTo(-9, 10)
    ctx.closePath()
    ctx.fillStyle = '#fff'
    ctx.fill()
    ctx.strokeStyle = '#101929'
    ctx.lineWidth = 2
    ctx.stroke()
  })
  return (
    <canvas
      ref={ref}
      className={mini ? 'mini' : 'atlas'}
      width={mini ? 320 : 1800}
      height={mini ? 320 : 1020}
      onWheel={(e) => {
        if (mini || !onZoom) return
        e.preventDefault()
        onZoom(Math.min(4, Math.max(1, Math.round((zoom - Math.sign(e.deltaY) * 0.35) * 100) / 100)))
      }}
      onTouchStart={(e) => {
        if (mini || !onZoom || e.touches.length !== 2) return
        const dx = e.touches[0].clientX - e.touches[1].clientX,
          dy = e.touches[0].clientY - e.touches[1].clientY
        pinchRef.current = Math.hypot(dx, dy)
      }}
      onTouchMove={(e) => {
        if (mini || !onZoom || e.touches.length !== 2 || !pinchRef.current) return
        const dx = e.touches[0].clientX - e.touches[1].clientX,
          dy = e.touches[0].clientY - e.touches[1].clientY,
          d = Math.hypot(dx, dy)
        onZoom(Math.min(4, Math.max(1, Math.round(zoom * (d / pinchRef.current) * 100) / 100)))
        pinchRef.current = d
      }}
      onTouchEnd={() => (pinchRef.current = null)}
      onClick={(e) => {
        if (mini || c.job) return
        const r = e.currentTarget.getBoundingClientRect(),
          nx = (e.clientX - r.left) / r.width,
          ny = (e.clientY - r.top) / r.height,
          q =
            zoom > 1
              ? {
                  x: p.x + (nx - 0.5) * (1200 * S / zoom),
                  z: p.z + (ny - 0.5) * (680 * S / zoom),
                }
              : {
                  x: nx * 1200 * S,
                  z: ny * 680 * S,
                }
        const d = (v: Node) => Math.hypot(v.x - q.x, v.z - q.z)
        c.waypoint = [...places].sort((a, b) => d(a.node) - d(b.node))[0].id
        c.navigate(p)
        g.change()
      }}
    />
  )
}

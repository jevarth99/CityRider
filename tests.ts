import assert from 'node:assert/strict'
import { MotorcyclePhysics, bikes, CollisionSystem } from './src/MotorcyclePhysics'
import { edges, nodes, route, places, start, nearest } from './src/NavigationSystem'
import { dist, ground } from './src/TerrainSystem'
const scores = []
for (let j = 0; j < 5; j++) {
  const p = new MotorcyclePhysics()
  p.index = j
  for (let k = 0; k < 360; k++) p.step(1 / 120, { gas: true, brake: false, turn: 0, rear: false })
  scores.push(p.speed)
  assert(p.speed > 22)
  assert(Math.abs(p.lean) < 0.01)
  for (let k = 0; k < 45; k++) p.step(1 / 120, { gas: false, brake: false, turn: 1, rear: false })
  assert(p.lean > 0.2 && p.yaw > 0)
}
assert.equal(new Set(scores).size, 5)
const stop = (wet: number) => {
  const p = new MotorcyclePhysics()
  p.v = 20
  for (let k = 0; k < 160; k++) p.step(1 / 120, { gas: false, brake: true, rear: false, turn: 0 }, wet)
  return p.speed
}
assert(stop(1) > stop(0))
for (const place of places) assert(Number.isFinite(route(start, place.node).length))
const connections = route(start, places[0].node)
assert(connections.length < 55)
console.log(
  'Handling, grip, navigation passed',
  scores,
  'km/h after 3s',
  edges.length,
  'segments',
  Math.round(edges.reduce((s, e) => s + e.length, 0) / 1000),
  'km',
  Math.max(...edges.map((e) => Math.abs(e.a.y - e.b.y) / e.length)),
  'steepest slope',
)
console.log('Roads below water', edges.filter((e) => e.a.y < 0).length)

const crash = new MotorcyclePhysics(),
  walls = new CollisionSystem()
walls.add(crash.x, crash.z - 1.3, 1)
crash.v = 19
assert(walls.check(crash, []) && crash.fallen)
crash.recover()
assert(!crash.fallen && crash.speed === 0)
import { CameraController } from './src/MotorcycleController'
const camera = new CameraController()
for (let i = 0; i < 3; i++) {
  camera.update(crash, 0.016, 5, true)
  assert(camera.mode === i && isFinite(camera.camera.position.y))
  camera.switch()
}
console.log('Impact, fall, recovery and all cameras passed')
import { Career } from './src/Career'
for (const kind of ['Ride', 'Food'] as const) {
  const p = new MotorcyclePhysics(),
    career = new Career(),
    j = career.request(kind, p)
  career.accept(j, p)
  assert(!career.interact(p))
  const cruiseTo = (target: number) => {
    for (let i = 0; i < 3500; i++) {
      const gap = p.z - places[target].node.z
      if (gap < 5 && p.speed < 2.5) break
      const brake = gap < 4 + (p.v * p.v) / 12
      p.step(1 / 120, { gas: !brake && p.speed < 43, brake, rear: false, turn: 0 })
      career.step(p, i / 120, 1 / 120)
    }
    assert(career.canInteract(p))
    career.interact(p)
  }
  cruiseTo(j.from)
  assert(career.job?.loaded)
  assert.equal(p.loaded, kind === 'Ride')
  cruiseTo(j.to)
  assert(!career.job && career.data.balance > 65 && career.receipt)
  console.log(kind, 'pickup, navigation, physical braking, drop and payment passed', career.receipt)
}
import { isRed, signals } from './src/NavigationSystem'
assert(edges.every((e) => e.a.y > 0 && Math.abs(e.a.y - e.b.y) / e.length < 0.18))
const c = new Career(),
  person = new MotorcyclePhysics()
person.x = signals[0].x
person.z = signals[0].z
person.v = 9
const time = isRed(signals[0], 1, true) ? 1 : 11
c.step(person, time, 1 / 120)
c.step(person, time + 0.1, 1 / 120)
assert(c.data.violations === 1 && c.data.expenses === 8)
c.data.balance = 900
assert(!c.purchase(4))
c.data.rides = 6
assert(c.purchase(4) && c.data.balance === 80)
assert(c.upgrade() && c.data.upgrade[4] === 1)
assert(!c.upgrade())
const late = new Career(),
  bike = new MotorcyclePhysics(),
  order = late.request('Food', bike)
late.accept(order, bike)
for (const id of [order.from, order.to]) {
  bike.x = places[id].node.x
  bike.z = places[id].node.z
  late.step(bike, 0, 9999)
  assert(late.interact(bike))
}
assert(late.receipt?.bonus === 0 && late.receipt.tip === 0)
console.log('Terrain grades, red lights, purchases, engine tuning and late food passed')

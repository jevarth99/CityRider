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
import { Career,Kind } from './src/Career'
function offer(c:Career,k:Kind,p:MotorcyclePhysics){c.setOnline(true);c.dispatch(p,performance.now()+800);return c.offers[k]!}
for (const kind of ['Ride', 'Food'] as const) {
  const p = new MotorcyclePhysics(),
    career = new Career(),
    j = offer(career,kind,p)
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
  const paid=career.data.balance,r=career.data.completed[0]
  assert(r.id&&r.metres>30&&r.elapsed>0&&r.total===r.fare+r.bonus+r.tip)
  assert(!career.interact(p)&&!career.record('duplicate',r.total,r.id))
  assert.equal(career.data.balance,paid)
  assert.equal(career.data.history[0].ref,r.id)
  console.log(kind, 'pickup, navigation, physical braking, drop and payment passed', career.receipt.total)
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
assert(c.data.violations === 1 && c.data.expenses === 3)
c.data.balance = 900
assert(!c.purchase(4))
assert(!c.equip(4)&&!c.upgrade(4))
c.data.balance=100080
assert(c.purchase(4) && !c.purchase(4) && c.equip(4) && c.data.balance === 80)
assert(c.upgrade() && c.data.mods[4].engine === 1)
assert(!c.upgrade())
const late = new Career(),
  bike = new MotorcyclePhysics(),
  order = offer(late,'Food',bike)
late.accept(order, bike)
for (const id of [order.from, order.to]) {
  bike.x = places[id].node.x
  bike.z = places[id].node.z
  late.step(bike, 0, 9999)
  assert(late.interact(bike))
}
assert(late.receipt?.bonus === 0 && late.receipt.tip === 0)
console.log('Terrain grades, red lights, purchases, engine tuning and late food passed')

const runTuned=(engine:number,brakes=0,tyres=0,wet=0)=>{
 const p=new MotorcyclePhysics()
 p.upgrade=engine;p.brakes=brakes;p.tyres=tyres
 for(let i=0;i<360;i++)p.step(1/120,{gas:true,brake:false,turn:0,rear:false})
 const peak=p.speed
 for(let i=0;i<80;i++)p.step(1/120,{gas:false,brake:true,turn:0,rear:false},wet)
 return [peak,p.speed]
}
assert(runTuned(3)[0]>runTuned(0)[0])
assert(runTuned(0,3)[1]<runTuned(0)[1])
assert(runTuned(0,0,3,1)[1]<runTuned(0,0,0,1)[1])
console.log('Workshop acceleration, braking, rain grip passed')

import {registerPump} from './src/NavigationSystem'
const f=new Career(),fp=new MotorcyclePhysics()
registerPump(fp,fp)
fp.v=10;f.consume(fp,1000,0)
assert.equal(f.data.fuel[0],10-1/32)
f.consume(fp,400000,0);assert.equal(f.data.fuel[0],0)
fp.v=0;fp.powered=false; for(let i=0;i<240;i++)fp.step(1/120,{gas:true,brake:false,turn:0,rear:false})
assert(fp.rpm===0&&fp.speed<5)
fp.v=0;f.data.balance=65;assert(!f.refuel(fp,1));assert(f.refuel(fp,.5));assert.equal(f.data.balance,15);assert.equal(f.data.fuel[0],.5)
assert(!f.refuel(fp,-1));assert(!f.refuel(fp,10))
console.log('Fuel distance, empty engine, push, payment and overfill passed')

const dispatch=new Career(),dp=new MotorcyclePhysics()
dispatch.dispatch(dp);assert(!dispatch.offers.Ride)
const old=offer(dispatch,'Ride',dp)
dispatch.dispatch(dp,dispatch.expires+1)
assert(!dispatch.accept(old,dp)&&!dispatch.offers.Ride)
const fresh=offer(dispatch,'Food',dp)
assert(dispatch.accept(fresh,dp))
dispatch.dispatch(dp,performance.now()+60000);assert(!dispatch.offers.Food&&!dispatch.offers.Ride)
dispatch.setOnline(false);assert(dispatch.job?.kind==='Food')
console.log('Offline, online, expiry, active job exclusion, retained job passed')

import { SaveManager,saveName } from './src/Career'
const cache=new Map<string,string>()
Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>cache.get(k)??null,setItem:(k:string,v:string)=>cache.set(k,v),removeItem:(k:string)=>cache.delete(k)}})
const saves=new SaveManager()
const restore=()=>{const c=new Career(),p=new MotorcyclePhysics();assert(saves.load(c,p));return {c,p}}
cache.set(saveName,JSON.stringify({career:{balance:123.45,garage:[0,2],bike:2,upgrade:[1,0,2,0,0],history:[{desc:'Fuel',amount:-10}]},bike:{x:fp.x,z:fp.z,yaw:0,damage:.21}}))
const legacy=restore()
assert.equal(legacy.c.data.mods[2].engine,2)
assert.equal(legacy.p.damage,.21)
assert.equal(legacy.c.data.balance,123.45)
assert(legacy.c.data.history[0].id)
assert(saves.save(late,bike))
const reloaded=restore()
assert.deepEqual(reloaded.c.data.completed,late.data.completed)
assert.equal(reloaded.c.data.history[0].ref,late.data.completed[0].id)
assert(!reloaded.c.record('duplicate',30,late.data.completed[0].id))
console.log('Existing save migration, trip restoration and duplicate reward rejection passed')

const store=new Career(),sp=new MotorcyclePhysics()
store.data.balance=250
assert(store.buyBoost('money'));assert(!store.buyBoost('money'));assert.equal(store.data.balance,225)
assert(store.buyBoost('xp')&&store.buyBoost('discount'))
assert.equal(store.fuelCost(1),75)
const boostRide=offer(store,'Ride',sp);store.accept(boostRide,sp)
for(const id of [boostRide.from,boostRide.to]){sp.x=places[id].node.x;sp.z=places[id].node.z;assert(store.interact(sp))}
const jr=store.receipt!
assert.equal(jr.total,2*(jr.fare+jr.tip+jr.bonus));assert.equal(store.level,2)
assert(!store.interact(sp));assert.equal(store.data.earned,jr.total)
store.step(sp,299,299);assert.equal(store.status.data.boosts.money,1)
assert(saves.save(store,sp));const resumed=restore();assert.equal(resumed.c.status.data.boosts.money,1)
resumed.c.step(resumed.p,300,1);assert.equal(resumed.c.status.data.boosts.money,0);assert.equal(resumed.c.petrolPrice,100)
store.status.data.energy=100;assert(!store.buyFood('drink'));store.status.data.energy=10;assert(store.buyFood('drink'));assert.equal(store.status.data.energy,25)
console.log('Boost amount, XP, no stacking, saved 300s expiry, petrol discount, energy drink passed')

// Phase 6: Energy and Sleep tests
const es=new Career(),ep=new MotorcyclePhysics()
es.step(ep,100,100)
assert(es.status.data.energy<100&&es.status.data.sleep<100)
es.status.data.energy=100
es.status.eat(50)
assert.equal(es.status.data.energy,100)
es.status.data.energy=0
const blocked=offer(es,'Ride',ep)
assert(!es.accept(blocked,ep))
es.status.data.sleep=0
es.status.rest(4)
assert.equal(es.status.data.sleep,50)
assert.equal(es.status.data.energy,50)
es.status.rest(4)
assert.equal(es.status.data.sleep,100)
assert.equal(es.status.data.energy,100)
console.log('Energy drain, energy cap, exhausted job block, and sleep recovery passed')

// Phase 7: Food shops and Home sleep tests
import { home, nearbyHome, nearbyFood } from './src/NavigationSystem'
const life = new Career(), lp = new MotorcyclePhysics()
life.data.balance = 500
life.status.data.energy = 85
assert(life.buyCafe('tea', 'Lime Café'))
assert.equal(life.data.balance, 485)
assert.equal(life.status.data.energy, 95)
assert(life.buyCafe('meal', 'Lime Café'))
assert.equal(life.status.data.energy, 100)
assert(!life.buyCafe('coffee', 'Lime Café'))

lp.x = home.node.x; lp.z = home.node.z
assert(nearbyHome(lp))
lp.x = places[0].node.x; lp.z = places[0].node.z
assert(nearbyFood(lp)?.id === 0)

life.data.hour = 22; life.data.day = 1; life.data.daily = 120
life.status.data.sleep = 30; life.status.data.energy = 40
assert(life.sleepAtHome(4))
assert.equal(life.data.day, 2)
assert.equal(life.data.hour, 2)
assert.equal(life.data.daily, 0)
assert.equal(life.status.data.sleep, 80)
assert.equal(life.status.data.energy, 90)
const activeJob = offer(life, 'Food', lp)
assert(life.accept(activeJob, lp))
assert(!life.sleepAtHome(4))

// Phase 8: Save & reload preserves energy, sleep, day, hour
assert(saves.save(life, lp))
const fullReload = restore()
assert.equal(fullReload.c.status.data.sleep, 80)
assert.equal(fullReload.c.status.data.energy, 90)
assert.equal(fullReload.c.data.day, 2)
assert.equal(fullReload.c.data.hour, 2)
console.log('Food shops, home sleep, day rollover, active job sleep block, and full save/reload passed')

// Career 5-level progression, reputation, km and achievements
const prog = new Career(), pp = new MotorcyclePhysics()
assert.equal(prog.level, 1)
assert.equal(prog.levelInfo.title, 'Beginner Rider')
prog.data.xp = 6; prog.checkAchievements()
assert.equal(prog.level, 3)
assert.equal(prog.levelInfo.title, 'Professional Rider')
assert(prog.data.achievements.includes('pro_rider'))
prog.data.xp = 20; prog.checkAchievements()
assert.equal(prog.level, 5)
assert.equal(prog.levelInfo.title, 'Elite Rider')
assert(prog.data.achievements.includes('elite_rider'))
pp.v = 20
prog.step(pp, 1, 10)
assert(prog.data.km > 0.19)
console.log('Career 5-level progression, km tracking, and achievements passed')

// Maintenance, per-part wear, and soft crash recovery
const maint = new Career(), mp = new MotorcyclePhysics()
maint.data.balance = 500
maint.data.wear[0].tyres = 60
maint.data.wear[0].brakes = 70
assert(maint.partRepairCost(0, 'tyres') > 0)
assert(maint.repairPart(0, 'tyres'))
assert.equal(maint.data.wear[0].tyres, 100)
maint.data.wear[0].engine = 50
maint.data.damage[0] = 0.2
assert(maint.fullServiceCost(0) > 0)
assert(maint.fullService(0))
assert.equal(maint.data.wear[0].engine, 100)
assert.equal(maint.data.damage[0], 0)
mp.fallen = true
const balBefore = maint.data.balance
maint.softRecover(mp)
assert(maint.data.balance === balBefore && maint.data.wear[0].tyres < 100)
console.log('Maintenance, per-part wear, full service, and free soft recovery passed')

// Daily challenge, rider gear, and duplicate challenge prevention
const ch = new Career(), cp = new MotorcyclePhysics()
ch.data.balance = 100
ch.data.gear.helmet = 2
ch.updateChallenges(); ch.updateChallenges()
assert.equal(ch.data.balance, 100)
ch.updateChallenges()
assert.equal(ch.data.balance, 220)
assert(saves.save(ch, cp))
const chReload = restore()
assert.equal(chReload.c.data.gear.helmet, 2)
assert.equal(chReload.c.data.challenges.dailyJobs, 3)
console.log('Daily challenge payout, rider gear, and persistence passed')

// Priority 1: Brake input overrides gas (Space + W must decelerate, never accelerate)
const bp = new MotorcyclePhysics()
for (let i = 0; i < 240; i++) bp.step(1 / 120, { gas: true, brake: false, rear: false, turn: 0 })
const speedBeforeBrake = bp.speed
assert(speedBeforeBrake > 20)
for (let i = 0; i < 180; i++) bp.step(1 / 120, { gas: true, brake: false, rear: true, turn: 0 })
assert(bp.speed < speedBeforeBrake * 0.5, 'Rear brake (Space) must override gas (W)')
const bpZero = new MotorcyclePhysics()
for (let i = 0; i < 60; i++) bpZero.step(1 / 120, { gas: true, brake: false, rear: true, turn: 0 })
assert.equal(bpZero.speed, 0)
console.log('Priority 1: Brake input priority over throttle passed')

// Priority 3: Footpath surface height & curb climb
import { surfaceInfo } from './src/NavigationSystem'
const roadCenter = surfaceInfo(start.x, start.z)
const pathSurf = surfaceInfo(start.x + 8.5, start.z)
assert.equal(roadCenter.kind, 'asphalt')
assert.equal(pathSurf.kind, 'footpath')
assert(pathSurf.y > roadCenter.y && pathSurf.y < roadCenter.y + 0.12)
console.log('Priority 3: Footpath curb surface & height passed')

// Priorities 5, 6, 7: Initial ₹100, rating 0, gender persistence, route recalc & clear
const freshCareer = new Career(), freshBike = new MotorcyclePhysics()
assert.equal(freshCareer.data.balance, 100)
assert.equal(freshCareer.data.rating, 0)
assert.equal(freshCareer.data.gender, 'male')
freshCareer.data.gender = 'female'
assert(saves.save(freshCareer, freshBike))
const genderReload = restore()
assert.equal(genderReload.c.data.gender, 'female')
assert.equal(genderReload.c.data.balance, 100)
assert.equal(genderReload.c.data.rating, 0)

const navJob = offer(freshCareer, 'Food', freshBike)
assert(freshCareer.accept(navJob, freshBike))
assert(freshCareer.route.length > 0 && freshCareer.remaining > 0)
const prevRem = freshCareer.remaining
freshBike.x += 40
freshCareer.navigate(freshBike)
assert(freshCareer.route.length > 0 && freshCareer.remaining !== prevRem)
freshCareer.cancel(freshBike)
assert.equal(freshCareer.route.length, 0)
assert.equal(freshCareer.remaining, 0)
console.log('Priorities 5, 6, 7: Gender persistence, ₹100/0 rating, and route recalc/clear passed')

// Phase 1 (Update): S-key braking when moving, S-key reverse when stopped, and starter top speed (85-90 km/h)
const rev = new MotorcyclePhysics()
for (let i = 0; i < 240; i++) rev.step(1 / 120, { gas: true, brake: false, rear: false, turn: 0 })
const fwdSpeed = rev.speed
assert(fwdSpeed > 25)
for (let i = 0; i < 120; i++) rev.step(1 / 120, { gas: false, brake: true, rear: false, turn: 0 })
assert(rev.speed < fwdSpeed * 0.5)
rev.v = 0
for (let i = 0; i < 120; i++) rev.step(1 / 120, { gas: false, brake: true, rear: false, turn: 0 })
assert(rev.v < -0.8 && rev.speed >= 3 && rev.speed <= 5.5, 'S key must reverse at ~3-5 km/h when stopped')
for (let i = 0; i < 60; i++) rev.step(1 / 120, { gas: false, brake: false, rear: false, turn: 0 })
assert.equal(rev.v, 0)
const topTest = new MotorcyclePhysics()
for (let i = 0; i < 1200; i++) topTest.step(1 / 120, { gas: true, brake: false, rear: false, turn: 0 })
assert(topTest.speed >= 83 && topTest.speed <= 92, 'Starter bike should reach ~85-90 km/h, got ' + topTest.speed)
console.log('Phase 1: S-key reverse, braking, and starter bike speed passed:', topTest.speed.toFixed(1), 'km/h')

// Nearest-road R-key recovery (must recover near current location & avoid obstacles, not teleport to spawn)
const recBike = new MotorcyclePhysics(), recWalls = new CollisionSystem()
const farNode = places[10].node
recBike.x = farNode.x + 1.5; recBike.z = farNode.z + 1.5; recBike.fallen = true; recBike.v = 12
recWalls.add(farNode.x, farNode.z, 1.0)
recBike.recover(recWalls)
assert(!recBike.fallen && recBike.speed === 0)
assert(dist(recBike, farNode) < 12, 'Recovery must stay near current location, not teleport to start')
assert(!recWalls.hasHit(recBike.x, recBike.z, 0.8), 'Recovery must avoid obstacles')

// Right-click camera look & smooth return without changing bike yaw
const lookCam = new CameraController(), lookBike = new MotorcyclePhysics()
const origYaw = lookBike.yaw
lookCam.looking = true
lookCam.lookYaw = 1.1
lookCam.lookPitch = 0.25
lookCam.update(lookBike, 0.016, 5)
assert.equal(lookBike.yaw, origYaw)
lookCam.looking = false
for (let i = 0; i < 60; i++) lookCam.update(lookBike, 0.016, 5)
assert(Math.abs(lookCam.lookYaw) < 0.05 && Math.abs(lookCam.lookPitch) < 0.05)
console.log('Nearest-road R-recovery and right-click camera look passed')

// AssetManager registry, QC validator, and BehaviorSystem state machines
import * as T from 'three'
import { AssetManager, validateAsset } from './src/AssetManager'
import { resolveNpcSchedule, resolveAnimalBehavior, resolveVehicleState } from './src/BehaviorSystem'
const am = new AssetManager()
assert(am.list('characters').length >= 7)
assert(am.list('vehicles').length >= 5)
assert(am.list('animals').length >= 3)
const dummyMesh = new T.Mesh(new T.BoxGeometry(1, 1.75, 0.5))
const qc = validateAsset('test_char', dummyMesh, [], 'characters')
assert(!qc.valid && qc.issues.some((s) => s.includes('no skeleton bones')))
assert.equal(resolveNpcSchedule('doctor', 23, 1).state, 'working')
assert.equal(resolveNpcSchedule('office', 8, 1).state, 'commute')
assert.equal(resolveAnimalBehavior('cat', 3, 10, 0), 'flee')
assert.equal(resolveVehicleState(true, 50, start), 'brake_signal')
console.log('AssetManager registry, QC validation, and BehaviorSystem passed')

// Phases 3-5: TrafficAI & GLB LOD configuration
import { TrafficAI } from './src/Life'
import { DEFAULT_LOD } from './src/AssetManager'
const traffic = new TrafficAI()
const tp = new MotorcyclePhysics()
traffic.update(tp, 1, 1 / 60, 0.72)
assert(traffic.actors.length === 156)
assert(DEFAULT_LOD.characters.full < DEFAULT_LOD.characters.medium && DEFAULT_LOD.characters.medium < DEFAULT_LOD.characters.cull)
console.log('Phases 3-5: TrafficAI, LOD tiers, and GLB pooling hooks passed')

// Tutorial persistence & Career Missions tests
import { isTutorialDone, setTutorialDone, tutorialKey } from './src/Career'
assert.equal(isTutorialDone(), false)
setTutorialDone(true)
assert.equal(isTutorialDone(), true)
assert.equal(cache.get(tutorialKey), '1')
setTutorialDone(false)
assert.equal(isTutorialDone(), false)

const mc = new Career(), mBike = new MotorcyclePhysics()
mc.data.balance = 500
mc.data.orders = 10
mc.data.rides = 20
mc.data.km = 25
mc.data.missionStats.refuels = 3
mc.data.missionStats.modCount = 1
mc.data.missionStats.safeRides = 5
assert.equal(mc.missionProgress('food_10'), 10)
assert.equal(mc.missionProgress('ride_20'), 20)
assert.equal(mc.missionProgress('dist_25'), 25)
assert.equal(mc.missionProgress('fuel_3'), 3)
assert.equal(mc.missionProgress('mod_1'), 1)
assert.equal(mc.missionProgress('safe_5'), 5)
const balBeforeMission = mc.data.balance
assert(mc.claimMission('food_10'))
assert.equal(mc.data.balance, balBeforeMission + 150)
assert(!mc.claimMission('food_10'), 'Mission reward must not be claimed twice')
assert(!mc.claimMission('food_50'), 'Incomplete mission must not be claimable')
assert(saves.save(mc, mBike))
const mcReload = restore()
assert(mcReload.c.data.claimedMissions.includes('food_10'))
assert.equal(mcReload.c.missionProgress('ride_20'), 20)
console.log('Tutorial persistence and Career Missions tracking/claiming/save passed')

import {PlayerStatusManager,newStatus,boosts,Boost,stockFood,cafeMenu,CafeItem} from './PlayerStatusManager'
import {stock,stockWear,wearParts,WearPart,parts,priceOf,Part} from './Workshop'
import { MotorcyclePhysics, bikes } from './MotorcyclePhysics'
import { jobStops, nearbyPump, places, route, nearest, signals, isRed, Node } from './NavigationSystem'
import { dist, Point, clamp } from './TerrainSystem'
export type Kind = 'Ride' | 'Food'
export const fares = {
  Ride: { base: 20, rate: 8, bonus: 15, tip: 50 },
  Food: { base: 15, rate: 7, bonus: 10, tip: 30 },
}
export const metrics = (m: number) => (m >= 1000 ? (m / 1000).toFixed(2) + ' km' : Math.round(m) + ' m')
export const eta = (m: number) => Math.max(1, Math.ceil(m / 9))
export function duration(s: number) {
  return Math.floor(Math.ceil(s) / 60) + ':' + String(Math.max(0, Math.ceil(s) % 60)).padStart(2, '0')
}
const tracking=()=>({id:'',accepted:0,picked:0,elapsed:0,metres:0,infractions:0,rough:0,damage:0})
export type Job = ReturnType<typeof tracking> & {
  kind: Kind
  from: number
  to: number
  fare: number
  length: number
  loaded: boolean
  time: number
  safe: boolean
  premium: boolean
}
export const careerLevels = [
  { level: 1, title: 'Beginner Rider', minXp: 0, info: 'Local deliveries & basic passenger rides' },
  { level: 2, title: 'City Rider', minXp: 2, info: 'Longer city rides & higher fares' },
  { level: 3, title: 'Professional Rider', minXp: 6, info: 'Mountain pass, island & premium passengers' },
  { level: 4, title: 'Expert Rider', minXp: 12, info: 'Urgent & mountain deliveries with higher payouts' },
  { level: 5, title: 'Elite Rider', minXp: 20, info: 'High-value clients & elite career missions' },
] as const
export const achievementDefs = {
  first_job: { name: 'First Shift', info: 'Complete your first ride or delivery' },
  earned_1000: { name: 'First ₹1,000', info: 'Earn ₹1,000 in total career income' },
  ten_jobs: { name: 'Road Regular', info: 'Complete 10 passenger rides or deliveries' },
  distance_25: { name: 'City Explorer', info: 'Ride 25 km across the open world' },
  second_bike: { name: 'Garage Upgrade', info: 'Purchase a new motorcycle' },
  pro_rider: { name: 'Going Pro', info: 'Reach Level 3 · Professional Rider' },
  elite_rider: { name: 'City Legend', info: 'Reach Level 5 · Elite Rider' },
} as const
export type AchievementId = keyof typeof achievementDefs
export const missionDefs = [
  { id: 'food_10', cat: 'Delivery', title: 'Street Courier', desc: 'Complete 10 food deliveries', target: 10, reward: 150 },
  { id: 'ride_20', cat: 'Delivery', title: 'City Chauffeur', desc: 'Complete 20 passenger rides', target: 20, reward: 250 },
  { id: 'food_50', cat: 'Delivery', title: 'Master Delivery', desc: 'Complete 50 food deliveries', target: 50, reward: 500 },
  { id: 'dist_10', cat: 'Distance', title: 'Warming Up', desc: 'Travel 10 kilometres', target: 10, reward: 100 },
  { id: 'dist_25', cat: 'Distance', title: 'City Explorer', desc: 'Travel 25 kilometres', target: 25, reward: 200 },
  { id: 'dist_50', cat: 'Distance', title: 'Highway Legend', desc: 'Travel 50 kilometres', target: 50, reward: 400 },
  { id: 'fuel_3', cat: 'Fuel', title: 'Pit Stop Pro', desc: 'Refuel the motorcycle 3 times', target: 3, reward: 100 },
  { id: 'pump_5', cat: 'Fuel', title: 'Regular Customer', desc: 'Visit petrol stations 5 times', target: 5, reward: 150 },
  { id: 'mod_1', cat: 'Bike', title: 'Custom Tuned', desc: 'Modify the motorcycle once', target: 1, reward: 150 },
  { id: 'bike_buy', cat: 'Bike', title: 'New Wheels', desc: 'Purchase a new motorcycle', target: 1, reward: 300 },
  { id: 'earn_300', cat: 'Earning', title: 'First Big Payday', desc: 'Earn ₹300 from completed rides', target: 300, reward: 100 },
  { id: 'earn_1000', cat: 'Earning', title: 'Thousand Club', desc: 'Earn ₹1,000 from completed jobs', target: 1000, reward: 250 },
  { id: 'safe_5', cat: 'Safe Riding', title: 'Smooth Operator', desc: 'Complete 5 rides without crashing', target: 5, reward: 100 },
  { id: 'safe_food_10', cat: 'Safe Riding', title: 'Careful Courier', desc: 'Complete 10 deliveries safely', target: 10, reward: 200 },
  { id: 'clean_5', cat: 'Safe Riding', title: 'Model Rider', desc: 'Complete 5 jobs without traffic violations', target: 5, reward: 150 },
] as const
export type MissionId = (typeof missionDefs)[number]['id']
export type Completed = Job & {end:number;bonus:number;tip:number;total:number;multiplier:number;xp:number;stars:number;score:number;reason:string}
export const initial = () => ({
  balance: 100, status:newStatus(),xp:0,
  earned: 0,
  tips: 0,
  expenses: 0,
  daily: 0,
  rides: 0,
  orders: 0,
  km: 0,
  reputation: 50,
  achievements: [] as AchievementId[],
  violations: 0,
  safety: 100,
  rating: 0,
  gender: 'male' as 'male' | 'female',
  garage: [0],
  bike: 0,
  coat: 5,
  gear: { helmet: 5, gloves: 5, pants: 5, shoes: 5 },
  challenges: { day: 1, dailyJobs: 0, week: 0, weeklyJobs: 0 },
  missionStats: {
    refuels: 0,
    pumpVisits: 0,
    modCount: 0,
    rideEarnings: 0,
    jobEarnings: 0,
    safeRides: 0,
    safeDeliveries: 0,
    cleanJobs: 0,
  },
  claimedMissions: [] as string[],
  colors: [0, 1, 3, 4, 2],
  fuel:bikes.map(b=>b.tank),
  mods: bikes.map(stock), wear: bikes.map(stockWear), damage: bikes.map(()=>0),
  sequence:0,completed:[] as Completed[],
  history: [] as { id:string; desc:string; amount:number;at:number;ref?:string }[],
  job: null as Job | null,
  day: 1,
  hour: 15.2,
  showIntro: true,
})
export class EconomyManager {
  data = initial()
  status=new PlayerStatusManager(()=>this.data.status)
  buyBoost(k:Boost){
    const item=boosts[k]
    if(!item||this.status.data.boosts[k]>0||!this.record(item.name,-item.cost))return false
    this.status.data.boosts[k]=item.seconds
    return true
  }
  buyFood(k:keyof typeof stockFood){
    const item=stockFood[k]
    if(!item||this.status.data.energy>=100||!this.record(item.name,-item.cost))return false
    this.status.eat(item.gain)
    return true
  }
  buyCafe(k: CafeItem, venue = 'Cafe') {
    const item = cafeMenu[k]
    if (!item || this.status.data.energy >= 100 || !this.record(venue + ' · ' + item.name, -item.cost))
      return false
    this.status.eat(item.gain)
    return true
  }
  sleepAtHome(hours: number) {
    if (this.data.job || hours <= 0) return false
    const total = this.data.hour + hours
    const days = Math.floor(total / 24)
    if (days > 0) {
      this.data.day += days
      this.data.daily = 0
    }
    this.data.hour = total % 24
    this.status.rest(hours)
    return true
  }
  get level() {
    const xp = this.data.xp
    for (let i = careerLevels.length - 1; i >= 0; i--) {
      if (xp >= careerLevels[i].minXp) return careerLevels[i].level
    }
    return 1
  }
  get levelInfo() {
    return careerLevels[Math.min(careerLevels.length - 1, this.level - 1)]
  }
  get nextLevelInfo() {
    return careerLevels.find((l) => l.level === this.level + 1) ?? null
  }
  get stamp(){return (this.data.day-1)*24+this.data.hour}
  nextId(prefix:string){return prefix+'-'+String(++this.data.sequence).padStart(6,'0')}
  record(desc: string, amount: number, ref?:string) {
    const d = this.data
    if(ref&&d.history.some(x=>x.ref===ref))return false
    if (!Number.isFinite(amount) || !amount || d.balance+amount<0) return false
    d.balance = Math.round((d.balance+amount)*100)/100
    if (amount < 0) d.expenses = Math.round((d.expenses-amount)*100)/100
    else {
      d.earned += amount
      d.daily += amount
    }
    d.history.unshift({id:this.nextId('TX'),desc,amount,ref,at:this.stamp})
    return true
  }
  get petrolPrice(){return this.status.data.boosts.discount>0?75:100}
  fuelCost(litres:number){return Math.ceil(litres*this.petrolPrice*100-1e-8)/100}
  refuel(p:MotorcyclePhysics,litres:number){
    const i=p.index,missing=p.spec.tank-this.data.fuel[i]
    if(i!==this.data.bike||!nearbyPump(p)||p.fallen||p.speed>=3||!Number.isFinite(litres)||litres<=0||litres>missing+1e-9)return false
    if(!this.record('Petrol · '+litres.toFixed(3)+' L',-this.fuelCost(litres)))return false
    this.data.fuel[i]=Math.min(p.spec.tank,this.data.fuel[i]+litres)
    this.data.missionStats.refuels++
    return true
  }
  consume(p:MotorcyclePhysics,metres:number,wet:number){
    const i=p.index, m=this.data.mods[i]
    if(metres<=0||p.v<=0||this.data.fuel[i]<=0)return
    const load=1+Math.max(0,p.ax)*.055+Math.max(0,p.speed-65)*.006+wet*.09+Math.max(0,p.slope)*1.6+(p.loaded?.09:0)
    const used=metres/1000/(p.spec.kmpl||20)*load*(1+m.engine*.035)/(1+m.economy*.08)
    this.data.fuel[i]=Math.max(0,this.data.fuel[i]-used)
  }
  owns(id:number){return Number.isInteger(id)&&!!bikes[id]&&this.data.garage.includes(id)}
  purchase(id:number){
    const b=bikes[id]
    if(!Number.isInteger(id)||!b||this.owns(id)||!this.record(b.name,-b.price))return false
    this.data.garage.push(id)
    return true
  }
  equip(id:number){
    if(!this.owns(id))return false
    this.data.bike=id
    return true
  }
  upgrade(id=this.data.bike,k:Part='engine'){
    const t=this.data.mods[id]
    if(!this.owns(id)||!Object.hasOwn(parts,k)||t[k]>=3||!this.record(bikes[id].name+' · '+parts[k][0],-priceOf(t,k)))return false
    t[k]++
    this.data.missionStats.modCount++
    return true
  }
  repaint(id:number,color:number){
    if(!this.owns(id)||!Number.isInteger(color)||color<0||color>6||this.data.colors[id]===color||!this.record('Repaint · '+bikes[id].name,-15))return false
    this.data.colors[id]=color
    return true
  }
  partRepairCost(id: number, part: WearPart) {
    const missing = Math.max(0, 100 - this.data.wear[id][part])
    if (missing < 0.5) return 0
    return Math.max(4, Math.round((bikes[id].service * missing) / 100))
  }
  fullServiceCost(id: number) {
    const partsSum = wearParts.reduce((s, k) => s + this.partRepairCost(id, k), 0)
    const dmgCost = this.data.damage[id] > 0.01 ? bikes[id].service : 0
    const raw = partsSum + dmgCost
    return raw > 0 ? Math.max(5, Math.round(raw * 0.85)) : 0
  }
  repairPart(id: number, part: WearPart) {
    const cost = this.partRepairCost(id, part)
    if (!this.owns(id) || cost <= 0 || !this.record(`Service ${part} · ${bikes[id].name}`, -cost))
      return false
    this.data.wear[id][part] = 100
    return true
  }
  fullService(id: number) {
    const cost = this.fullServiceCost(id)
    if (!this.owns(id) || cost <= 0 || !this.record(`Full service · ${bikes[id].name}`, -cost))
      return false
    for (const k of wearParts) this.data.wear[id][k] = 100
    this.data.damage[id] = 0
    return true
  }
}
export class Career extends EconomyManager {

  expires=0
  searchAt=0
  offers: Partial<Record<Kind, Job>> = {}
  message = ''
  noticeTime = 0
  lastSignal = -1
  speeding = 0
  lastFine = -100
  unsafe = 0
  route: Node[] = []
  remaining = 0
  waypoint: number | null = null
  receipt: Completed|null=null
  override purchase(id: number) {
    const ok = super.purchase(id)
    if (ok) this.checkAchievements()
    return ok
  }
  get job() {
    return this.data.job
  }
  get target() {
    const j = this.job
    return j ? places[j.loaded ? j.to : j.from] : this.waypoint !== null ? places[this.waypoint] : null
  }
  notify(s: string) {
    this.message = s
    this.noticeTime = 3.4
  }
  navigate(p: Point) {
    const target = this.target
    if (!target) {
      this.route = []
      this.remaining = 0
      return
    }
    const path = route(p, target.node)
    this.route = path.line
    this.remaining = path.length
    if (!this.job && dist(p, target.node) < 10) {
      this.waypoint = null
      this.notify('Arrived at ' + target.name)
    }
  }
  setOnline(value:boolean,now=performance.now()){
    this.status.online=value
    this.offers={}
    this.searchAt=now+750
    this.expires=0
  }
  dispatch(p:Point,now=performance.now()){
    if(!this.status.online||this.job)return
    if(this.expires&&now>=this.expires){this.decline(now);return}
    if(!this.expires&&now>=this.searchAt){
      this.expires=now+45000
      this.request('Ride',p,this.refresh)
      this.request('Food',p,this.refresh)
      this.notify('New ride & food offers · P')
    }
  }
  refresh=false
  decline(now=performance.now()){
    this.offers={}
    this.refresh=true
    this.expires=0
    this.searchAt=now+1500
  }
  private request(kind: Kind, p: Point, refresh = false) {
    if (!refresh && this.offers[kind]) return this.offers[kind]!
    const data = this.data,
      first = !refresh && (kind === 'Ride' ? data.rides === 0 : data.orders === 0)
    const options = jobStops
      .filter(
        (l) =>
          (kind === 'Ride' || l.food) && (this.level >= 3 || l.id < 13 || l.id === 21 || l.id === 22),
      )
      .sort((a, b) => dist(p, a.node) - dist(p, b.node))
    let from = options[Math.floor(Math.random() * (refresh ? 4 : 2))].id
    let to = 0
    if (first && dist(p, places[0].node) < 80 && p.z > places[0].node.z - 5) {
      from = 0
      to = kind === 'Food' ? 2 : 1
    } else {
      const max = this.level === 1 ? 730 : this.level === 2 ? 1650 : Infinity
      let targets = jobStops.filter(
        (a) =>
          (this.level >= 3 || a.id < 13 || a.id === 21 || a.id === 22) &&
          a.id !== from &&
          route(places[from].node, a.node).length < max,
      )
      if (!targets.length)
        targets = jobStops
          .filter((a) => a.id !== from)
          .sort((a, b) => dist(a.node, places[from].node) - dist(b.node, places[from].node))
          .slice(0, 3)
      if (refresh && targets.length > 1) targets = targets.filter((a) => a.id !== this.offers[kind]?.to)
      to = targets[Math.floor(Math.random() * targets.length)].id
    }
    const length = route(places[from].node, places[to].node).length,
      rate = fares[kind],
      premium = kind === 'Ride' && this.level >= 3 && Math.random() < (this.level >= 5 ? 0.65 : 0.45),
      special = this.data.hour >= 20 || this.data.hour < 5.5 || (to >= 15 && to <= 20),
      levelMult = [1, 1.08, 1.15, 1.22, 1.3][this.level - 1] ?? 1
    const fare = Math.round((rate.base + (length / 1000) * rate.rate) * levelMult * (premium ? 1.65 : 1) * (special ? 1.18 : 1))
    const job = { ...tracking(),kind, from, to, length, fare, premium, time: 0, safe: true, loaded: false }
    this.offers[kind] = job
    return job
  }
  accept(job: Job, p: MotorcyclePhysics) {
    if (this.status.data.energy <= 0) {
      this.notify('Exhausted! Eat or sleep to recover energy')
      return false
    }
    if (this.job||!this.status.online||this.offers[job.kind]!==job||performance.now()>=this.expires)return false
    this.refresh=false
    this.expires=0
    this.receipt=null
    this.data.job = { ...job,id:this.nextId(job.kind==='Ride'?'R':'F'),accepted:this.stamp,damage:p.damage }
    this.data.showIntro = false
    this.waypoint = null
    this.offers = {}
    this.navigate(p)
    this.notify('Head to ' + this.target!.name)
    return true
  }
  cancel(p: MotorcyclePhysics) {
    p.loaded = false
    this.searchAt=performance.now()+1500
    this.data.job = null
    this.navigate(p)
    this.notify('Job cancelled')
  }
  canInteract(p: MotorcyclePhysics) {
    return !!this.job && !!this.target && dist(p, this.target.node) < 12 && p.speed < 3 && !p.fallen
  }
  interact(p: MotorcyclePhysics) {
    const j = this.job
    if (!j) return false
    if (!this.canInteract(p)) {
      this.notify('Stop inside the pickup or drop zone')
      return false
    }
    if (!j.loaded) {
      j.loaded = true
      j.picked=this.stamp
      j.time = 45 + Math.ceil(j.length / 6.4)
      p.loaded = j.kind === 'Ride'
      this.navigate(p)
      this.notify(p.loaded ? 'Passenger on board' : 'Order collected')
      return true
    }
    const d = this.data,
      policy = fares[j.kind],
      isRide = j.kind === 'Ride',
      score=Math.round(clamp(100-j.infractions*25-Math.min(30,j.rough*12)-Math.max(0,p.damage-j.damage)*120-(j.time<=0?24:0),0,100)),
      success=score>=85&&j.safe&&j.time>0,
      bonus=success?policy.bonus:0,
      tip=j.time>0&&Math.random()<(success?.68:score>=60?.26:.04)?5+Math.floor(Math.random()*(policy.tip-4)*(.4+.6*score/100)):0,
      stars=Math.round((1+score*.04)*10)/10,
      multiplier=this.status.data.boosts.money>0?2:1,
      xp=this.status.data.boosts.xp>0?2:1,
      total=(j.fare+tip+bonus)*multiplier
    if(!this.record((isRide?'Ride':'Delivery')+' · '+places[j.to].name,total,j.id))return false
    d.tips += tip*multiplier
    d.xp+=xp
    d.safety = clamp(d.safety + (j.safe ? 2 : 0), 0, 100)
    d.reputation = clamp(d.reputation + (j.safe && j.time > 0 ? 3 : -2), 0, 100)
    d.rating=(d.rating*(d.rides+d.orders)+stars)/(d.rides+d.orders+1)
    if (isRide) {
      d.rides++
      d.missionStats.rideEarnings += total
      if (j.safe && p.damage - j.damage < 0.01) d.missionStats.safeRides++
    } else {
      d.orders++
      if (j.safe) d.missionStats.safeDeliveries++
    }
    d.missionStats.jobEarnings += total
    if (j.infractions === 0) d.missionStats.cleanJobs++
    this.updateChallenges()
    this.checkAchievements()
    this.receipt={...j,end:this.stamp,bonus,tip,stars,score,total,multiplier,xp,reason:isRide?'Safe riding':'Safe & on time'}
    d.completed.unshift(this.receipt)
    this.searchAt=performance.now()+1500
    d.job = null
    p.loaded = false
    this.navigate(p)
    return true
  }
  penalty(desc: string, cost: number, t: number) {
    if (t - this.lastFine < 1.5) return
    this.lastFine = t
    this.data.violations++
    this.data.safety = Math.max(0, this.data.safety - 4)
    if(this.job){this.job.safe=false;this.job.infractions++}
    const charged = Math.min(cost, this.data.balance)
    if (charged) this.record(desc, -charged)
    this.notify(desc + '  −₹' + charged)
  }
  updateChallenges() {
    const d = this.data,
      ch = d.challenges,
      week = Math.floor((d.day - 1) / 7)
    if (ch.day !== d.day) {
      ch.day = d.day
      ch.dailyJobs = 0
    }
    if (ch.week !== week) {
      ch.week = week
      ch.weeklyJobs = 0
    }
    ch.dailyJobs++
    ch.weeklyJobs++
    if (ch.dailyJobs === 3 && this.record('Daily challenge · 3 jobs', 120, 'DAILY-' + d.day)) {
      d.xp += 2
      this.notify('Daily challenge complete! +₹120')
    }
    if (ch.weeklyJobs === 15 && this.record('Weekly challenge · 15 jobs', 500, 'WEEKLY-' + week)) {
      d.xp += 5
      this.notify('Weekly challenge complete! +₹500')
    }
  }
  unlockAchievement(id: AchievementId) {
    if (this.data.achievements.includes(id)) return false
    this.data.achievements.push(id)
    this.notify('Achievement: ' + achievementDefs[id].name)
    return true
  }
  checkAchievements() {
    const d = this.data,
      jobs = d.rides + d.orders
    if (jobs >= 1) this.unlockAchievement('first_job')
    if (jobs >= 10) this.unlockAchievement('ten_jobs')
    if (d.earned >= 1000) this.unlockAchievement('earned_1000')
    if (d.km >= 25) this.unlockAchievement('distance_25')
    if (d.garage.length >= 2) this.unlockAchievement('second_bike')
    if (this.level >= 3) this.unlockAchievement('pro_rider')
    if (this.level >= 5) this.unlockAchievement('elite_rider')
  }
  softRecover(p: MotorcyclePhysics) {
    if (!p.fallen) return
    const w = this.data.wear[p.index]
    w.tyres = Math.max(10, w.tyres - 3)
    w.suspension = Math.max(10, w.suspension - 3)
    if (this.job) {
      this.job.elapsed += 10
      if (this.job.loaded) this.job.time = Math.max(0, this.job.time - 8)
    }
    this.notify('Bike recovered')
  }
  missionProgress(id: MissionId): number {
    const d = this.data,
      s = d.missionStats
    switch (id) {
      case 'food_10':
      case 'food_50':
        return d.orders
      case 'ride_20':
        return d.rides
      case 'dist_10':
      case 'dist_25':
      case 'dist_50':
        return d.km
      case 'fuel_3':
        return s.refuels
      case 'pump_5':
        return s.pumpVisits
      case 'mod_1':
        return s.modCount
      case 'bike_buy':
        return Math.max(0, d.garage.length - 1)
      case 'earn_300':
        return s.rideEarnings
      case 'earn_1000':
        return s.jobEarnings
      case 'safe_5':
        return s.safeRides
      case 'safe_food_10':
        return s.safeDeliveries
      case 'clean_5':
        return s.cleanJobs
    }
  }
  claimMission(id: MissionId) {
    const def = missionDefs.find((m) => m.id === id)
    if (!def || this.data.claimedMissions.includes(id)) return false
    if (this.missionProgress(id) < def.target) return false
    if (!this.record('Mission · ' + def.title, def.reward, 'MISSION-' + id)) return false
    this.data.claimedMissions.push(id)
    this.notify(`Mission claimed! +₹${def.reward}`)
    return true
  }
  lastPumpVisitId = -1
  lastTiredNotice = -100
  step(p: MotorcyclePhysics, t: number, dt: number) {
    const pump = nearbyPump(p)
    if (pump && this.lastPumpVisitId !== pump.id) {
      this.lastPumpVisitId = pump.id
      this.data.missionStats.pumpVisits++
    } else if (!pump) {
      this.lastPumpVisitId = -1
    }
    const stepKm = (Math.abs(p.v) * dt) / 1000
    this.data.km += stepKm
    if (stepKm > 0) {
      const w = this.data.wear[p.index]
      w.engine = Math.max(15, w.engine - stepKm * 0.25)
      w.tyres = Math.max(15, w.tyres - stepKm * (0.35 + (p.slip > 0.4 ? 0.35 : 0)))
      w.brakes = Math.max(15, w.brakes - stepKm * (p.braking ? 0.65 : 0.15))
      w.suspension = Math.max(15, w.suspension - stepKm * (0.28 + Math.abs(p.slope) * 0.8))
    }
    if (this.data.km >= 25 && !this.data.achievements.includes('distance_25')) this.checkAchievements()
    this.status.tick(dt)
    const prevE = this.status.data.energy,
      prevS = this.status.data.sleep
    this.status.drain(dt, p.speed, p.loaded, !!this.job)
    const curE = this.status.data.energy,
      curS = this.status.data.sleep
    if (t - this.lastTiredNotice > 18) {
      if (prevE > 0 && curE <= 0) {
        this.notify('Exhausted! Pull over & eat or sleep')
        this.lastTiredNotice = t
      } else if (prevE >= 20 && curE < 20) {
        this.notify('Very tired! Performance reduced — find food')
        this.lastTiredNotice = t
      } else if (prevE >= 50 && curE < 50) {
        this.notify('Getting tired — grab a snack or coffee')
        this.lastTiredNotice = t
      } else if (prevS >= 20 && curS < 20) {
        this.notify('Sleepy! Head home to rest')
        this.lastTiredNotice = t
      }
    }
    this.noticeTime -= dt
    const j=this.job
    if(j){
      j.elapsed+=dt
      if(j.loaded){j.time=Math.max(0,j.time-dt);j.metres+=Math.abs(p.v)*dt}
      if(p.slip>.6||p.ax< -8.8||p.speed>90)j.rough+=dt
    }
    if (p.speed > 90) {
      this.speeding += dt
      if (this.speeding > 4) {
        this.penalty('Speeding', 5, t)
        this.speeding = -6
      }
    } else this.speeding = 0
    if (this.job && (p.slip > 0.6 || p.ax < -8.8)) this.unsafe += dt
    else this.unsafe = 0
    if (this.job && this.unsafe > 0.55) this.job.safe = false
    const n = signals.find((a) => Math.abs(p.x - a.x) < 6 && Math.abs(p.z - a.z) < 6)
    if (n && this.lastSignal !== n.id && p.speed > 6 && isRed(n, t, Math.abs(Math.cos(p.yaw)) > 0.707))
      this.penalty('Red light', 3, t)
    this.lastSignal = n?.id ?? -1
  }
}
export const saveName = 'city-rider-v1'
export const tutorialKey = 'cityRider_tutorial_completed'
export function isTutorialDone() {
  try {
    return localStorage.getItem(tutorialKey) === '1'
  } catch {
    return false
  }
}
export function setTutorialDone(done: boolean) {
  try {
    if (done) localStorage.setItem(tutorialKey, '1')
    else localStorage.removeItem(tutorialKey)
  } catch {}
}
export const settings = {
  quality: typeof innerWidth !== 'undefined' && innerWidth < 840 ? 1 : 2,
  sound: 0.42,
  weather: 0,
  cycle: true,
  distance: 5.3,
  steering: 1,
  traffic: 0.72,
}
export class SaveManager {
  available = false
  save(c: Career, p: MotorcyclePhysics) {
    try {
      localStorage.setItem(
        saveName,
        JSON.stringify({
          career: c.data,
          bike: { x: p.x, z: p.z, yaw: p.yaw, damage: p.damage },
          settings,
        }),
      )
      this.available = true
      return true
    } catch {
      return false
    }
  }
  load(c: Career, p: MotorcyclePhysics) {
    try {
      const s = JSON.parse(localStorage.getItem(saveName) || 'null')
      if (!s) return false
      Object.assign(c.data, s.career)
      const d=c.data
      if(s.career.xp===undefined)d.xp=d.rides+d.orders
      if(d.km===undefined)d.km=0
      if(d.reputation===undefined)d.reputation=50
      if(!d.gender)d.gender='male'
      if(!Array.isArray(d.achievements))d.achievements=[]
      d.gear = { helmet: 5, gloves: 5, pants: 5, shoes: 5, ...s.career.gear }
      d.challenges = { day: d.day, dailyJobs: 0, week: Math.floor((d.day - 1) / 7), weeklyJobs: 0, ...s.career.challenges }
      d.missionStats = {
        refuels: 0,
        pumpVisits: 0,
        modCount: 0,
        rideEarnings: 0,
        jobEarnings: 0,
        safeRides: 0,
        safeDeliveries: 0,
        cleanJobs: 0,
        ...s.career.missionStats,
      }
      if (!Array.isArray(d.claimedMissions)) d.claimedMissions = []
      if(d.status.sleep===undefined)d.status.sleep=100
      if(d.job&&!d.job.id)d.job={...tracking(),...d.job,id:c.nextId('J'),accepted:c.stamp,picked:d.job.loaded?c.stamp:0}
      for(const item of d.history)if(!item.id)item.id=c.nextId('TX')
      d.garage=[...new Set([0,...d.garage.filter(id=>Number.isInteger(id)&&!!bikes[id])])]
      if(!c.owns(d.bike))d.bike=0
      d.mods=bikes.map((_,i)=>({...stock(),engine:s.career.upgrade?.[i]??0,...s.career.mods?.[i]}))
      d.wear=bikes.map((_,i)=>({...stockWear(),...s.career.wear?.[i]}))
      if(!s.career.damage)d.damage[d.bike]=s.bike.damage||0
      Object.assign(settings, s.settings)
      Object.assign(p, {x:s.bike.x,z:s.bike.z,yaw:s.bike.yaw,damage:d.damage[d.bike]})
      p.y = nearest(p, true).y
      p.index = c.data.bike
      p.loaded = c.job?.kind === 'Ride' && c.job.loaded
      c.navigate(p)
      this.available = true
      return true
    } catch {
      return false
    }
  }
}

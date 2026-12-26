import * as T from 'three'
import { MotorcyclePhysics, bikes, paint } from './MotorcyclePhysics'
import { MotorcycleController, CameraController } from './MotorcycleController'
import { WorldEnvironment } from './WorldEnvironment'
import { TrafficAI, StreetLife } from './Life'
import { WeatherSystem, environment, atmosphere } from './WeatherSystem'
import { Sound } from './Sound'
import { Career, SaveManager, settings, Kind, isTutorialDone } from './Career'
import { closestPump, nearbyPump, nearbyFood, nearbyHome, nearest, places, curbPoint, Node } from './NavigationSystem'
import { assets } from './AssetManager'
import { dist, clamp } from './TerrainSystem'
import { piece, mat, ball } from './geometry'
export type Page =
  | 'menu'
  | 'tutorial'
  | 'drive'
  | 'pause'
  | 'garage'
  | 'character'
  | 'profile'
  | 'settings'
  | 'phone' | 'history' | 'store' | 'missions'
  | 'Ride'
  | 'Food'
  | 'map'
  | 'wallet' | 'fuel' | 'dine' | 'home' | 'home_inside'
  | 'receipt'
  | 'restart'
  | 'controls'
export class Game {
  page: Page = isTutorialDone() ? 'menu' : 'tutorial'
  backstack: Page[] = []
  change = () => {}
  p = new MotorcyclePhysics()
  career = new Career()
  save = new SaveManager()
  cam = new CameraController()
  sound = new Sound()
  keys = new Set<string>()
  time = 0
  last = 0
  acc = 0
  uiTime = -1
  navTime = -1
  autoSave = 0
  lights = false
  indicator = 0
  error = ''
  selected = 0
  spin = -0.81
  drag = false
  quality = -1
  started = false
  renderer?: T.WebGLRenderer
  scene = new T.Scene()
  garage = new T.Scene()
  garageCam = new T.PerspectiveCamera(33, 1, 0.04, 60)
  homeScene = new T.Scene()
  homeCam = new T.PerspectiveCamera(65, 1, 0.05, 30)
  homeBuilt = false
  homePlayer = { x: 0, z: 2.6, yaw: 0 }
  city!: WorldEnvironment
  weather!: WeatherSystem
  traffic!: TrafficAI
  life!: StreetLife
  bike!: MotorcycleController
  models: MotorcycleController[] = []
  marker = new T.Group()
  route = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xffd60a, transparent: true, opacity: 0.9, depthWrite: false }),
    110,
  )
  constructor() {
    this.save.load(this.career, this.p)
    window.setInterval(()=>{
      if(!this.career.status.online||this.career.job||!['drive','phone','Food','Ride'].includes(this.page))return
      this.career.dispatch(this.p)
      if(this.page!=='drive')this.change()
    },250)
    this.lights = atmosphere(settings.weather, this.career.data.hour).day < 0.44
    window.addEventListener('resize', () => this.resize())
    window.addEventListener('blur', () => {
      this.keys.clear()
      this.cam.looking = false
      if (this.page === 'drive') this.go('pause')
    })
    window.addEventListener('contextmenu', (e) => {
      if (this.page === 'drive') e.preventDefault()
    })
    window.addEventListener('pointerdown', (e) => {
      if (this.page === 'drive' && e.button === 2) {
        this.cam.looking = true
      }
    })
    window.addEventListener('pointermove', (e) => {
      if (this.page === 'drive' && this.cam.looking) {
        const sens = 0.0045 * this.cam.sensitivity
        this.cam.lookYaw = clamp(this.cam.lookYaw - e.movementX * sens, -2.35, 2.35)
        this.cam.lookPitch = clamp(this.cam.lookPitch + e.movementY * sens, -0.45, 0.75)
      }
    })
    window.addEventListener('pointerup', (e) => {
      if (e.button === 2) this.cam.looking = false
    })
    window.addEventListener('pagehide', () => {
      if (this.started) this.persist()
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        if (!e.repeat) this.back()
        return
      }
      if (this.page === 'menu' && e.code === 'Enter' && !(e.target instanceof HTMLButtonElement))
        this.go('drive')
      if ((e.code === 'KeyP' && this.page === 'phone') || (e.code === 'KeyM' && this.page === 'map')) {
        if (!e.repeat) this.back()
        return
      }
      if (this.page !== 'drive' && this.page !== 'home_inside') return
      e.preventDefault()
      this.keys.add(e.code)
      if (!e.repeat) this.action(e.code)
    })
    window.addEventListener(
      'wheel',
      (e) => {
        if (this.page === 'drive')
          settings.distance = clamp(settings.distance + Math.sign(e.deltaY) * 0.45, 3.25, 8.5)
      },
      { passive: true },
    )
  }
  persist() {
    this.career.data.damage[this.p.index]=this.p.damage
    return this.save.save(this.career, this.p)
  }
  init() {
    if (this.renderer) return
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas: document.querySelector('#view')!,
      antialias: true,
      powerPreference: 'high-performance',
    }))
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.09
    renderer.shadowMap.type = T.PCFShadowMap
    this.garage.background = new T.Color(0x121f26)
    this.garage.fog = new T.Fog(0x121f26, 10, 30)
    this.garage.environment = environment()
    this.garage.environmentIntensity = 1.38
    const sun = new T.DirectionalLight(0xffedcc, 3.1)
    sun.position.set(3, 5, -2)
    sun.castShadow = true
    sun.shadow.normalBias = 0.02
    const rim = new T.DirectionalLight(0x60e9fe, 2.1)
    rim.position.set(-5, 3, 1)
    this.garage.add(sun, rim, new T.HemisphereLight(0xb7deff, 0xffd5b4, 1.78))
    const floor = piece(this.garage, mat(0x232e38, 0.46, 0.46), 0, -0.05, 0, 90, 0.1, 90)
    floor.castShadow = false
    const ring = new T.Mesh(
      new T.RingGeometry(1.59, 1.605, 96),
      new T.MeshBasicMaterial({ color: 0xc7f22b }),
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.006
    this.garage.add(ring)
    this.resize()
    requestAnimationFrame(this.loop)
  }
  initHome() {
    if (this.homeBuilt) return
    this.homeBuilt = true
    this.homeScene.background = new T.Color(0x1b1a1e)
    this.homeScene.add(new T.HemisphereLight(0xfff4df, 0x5c4738, 1.35))
    const lamp = new T.PointLight(0xffdca3, 18, 14, 1.3)
    lamp.position.set(1.8, 2.4, -1.8)
    const livingLight = new T.PointLight(0xfff2dc, 14, 14, 1.3)
    livingLight.position.set(-1.5, 2.6, 1.2)
    this.homeScene.add(lamp, livingLight)
    // Floor, ceiling, 4 walls
    piece(this.homeScene, mat(0x7c5838, 0.8), 0, -0.05, 0, 9, 0.1, 9)
    piece(this.homeScene, mat(0xece4d5), 0, 3.35, 0, 9, 0.1, 9)
    piece(this.homeScene, mat(0xf3ead8), 0, 1.65, -4.5, 9, 3.3, 0.15)
    piece(this.homeScene, mat(0xf3ead8), 0, 1.65, 4.5, 9, 3.3, 0.15)
    piece(this.homeScene, mat(0xeadfc8), -4.5, 1.65, 0, 0.15, 3.3, 9)
    piece(this.homeScene, mat(0xeadfc8), 4.5, 1.65, 0, 0.15, 3.3, 9)
    // Front door
    piece(this.homeScene, mat(0x5c3621), 0, 1.15, 4.38, 1.2, 2.3, 0.12)
    // Living room: rug, sofa, coffee table
    piece(this.homeScene, mat(0x9c4a32), -1.8, 0.01, 1.2, 2.8, 0.02, 2.2)
    piece(this.homeScene, mat(0x3b5c76), -3.2, 0.42, 1.2, 0.9, 0.78, 2.4)
    piece(this.homeScene, mat(0x593a24), -1.7, 0.25, 1.2, 0.9, 0.45, 1.3)
    // Bedroom: bed frame, mattress, blanket, pillow, nightstand & lamp
    piece(this.homeScene, mat(0x593a24), 2.3, 0.25, -2.5, 2.1, 0.42, 2.5)
    piece(this.homeScene, mat(0xf8fafc), 2.3, 0.52, -2.5, 1.9, 0.22, 2.3)
    piece(this.homeScene, mat(0x2563eb), 2.3, 0.56, -2.1, 1.92, 0.2, 1.45)
    piece(this.homeScene, mat(0xffffff), 2.3, 0.67, -3.3, 1.3, 0.12, 0.45)
    piece(this.homeScene, mat(0x593a24), 3.65, 0.35, -3.2, 0.65, 0.7, 0.65)
    piece(this.homeScene, new T.MeshBasicMaterial({ color: 0xffe4a0 }), 3.65, 0.92, -3.2, 0.28, 0.34, 0.28)
  }
  get homeZone(): 'bed' | 'door' | null {
    if (Math.hypot(this.homePlayer.x - 2.3, this.homePlayer.z + 2.3) < 2.2) return 'bed'
    if (this.homePlayer.z > 2.7 && Math.abs(this.homePlayer.x) < 1.8) return 'door'
    return null
  }
  initWorld() {
    if (this.city) return
    void assets.preloadCategory('characters')
    void assets.preloadCategory('vehicles')
    void assets.preloadCategory('animals')
    this.city = new WorldEnvironment()
    this.traffic = new TrafficAI()
    this.life = new StreetLife()
    this.scene.add(this.city.root, this.traffic.root, this.life.root, this.marker, this.route)
    this.weather = new WeatherSystem(this.scene, this.city)
    const material = new T.MeshBasicMaterial({
      color: 0xd0ff25,
      transparent: true,
      opacity: 0.8,
      side: T.DoubleSide,
    })
    const ring = new T.Mesh(new T.RingGeometry(4.45, 4.79, 54), material)
    ring.rotation.x = -Math.PI / 2
    this.marker.add(ring)
    const post = new T.Mesh(
      new T.CylinderGeometry(4.68, 4.68, 2, 36, 1, true),
      new T.MeshBasicMaterial({
        color: 0xc8fa27,
        transparent: true,
        opacity: 0.15,
        side: T.DoubleSide,
        depthWrite: false,
      }),
    )
    post.position.y = 1
    this.marker.add(post)
    const cone = new T.Mesh(new T.ConeGeometry(0.46, 1, 6), material)
    cone.rotation.z = Math.PI
    cone.position.y = 3.9
    this.marker.add(cone)
    this.route.frustumCulled = false
    this.resize()
  }
  resize() {
    if (!this.renderer) return
    const q = (this.quality = settings.quality)
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [0.78, 1, 1.3, 1.7][q]))
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.renderer.shadowMap.enabled = q > 0
    if (this.weather) {
      const sh = this.weather.sun.shadow
      sh.mapSize.setScalar([512, 1024, 2048, 3072][q])
      sh.map?.dispose()
      sh.map = null
    }
    this.cam.camera.aspect = this.garageCam.aspect = this.homeCam.aspect = innerWidth / innerHeight
    this.cam.camera.updateProjectionMatrix()
    this.garageCam.updateProjectionMatrix()
    this.homeCam.updateProjectionMatrix()
  }
  select(id: number) {
    if(!bikes[id]||(this.page!=='garage'&&this.page!=='character'&&!this.career.owns(id)))return
    this.selected = id
    this.bike?.root.removeFromParent()
    this.bike = this.models[id] ??= new MotorcycleController(id)
    this.bike.finish(paint[this.career.data.colors[id]],this.career.data.mods[id])
    if (this.page === 'garage' || this.page === 'character') {
      const p = new MotorcyclePhysics()
      p.index = id
      p.x = p.y = p.z = 0
      this.bike.update(p, 0, false, 0, 0, false, this.career.data.coat, this.career.data.gear, this.career.data.gender)
      this.garage.add(this.bike.root)
    } else {
      this.p.index = id
      this.p.damage=this.career.data.damage[id]
      this.scene.add(this.bike.root)
    }
    this.change()
  }
  go(page: Page, remember = true) {
    if (this.page === page) return
    if (this.page === 'drive') {
      this.sound.update(this.p, 0, 0, false)
      this.persist()
    }
    if (remember) this.backstack.push(this.page)
    if (page === 'drive' || page === 'menu') this.backstack = []
    this.page = page
    this.keys.clear()
    this.error = ''
    try {
      if (page === 'garage' || page === 'character' || page === 'drive' || page === 'home_inside') {
        this.init()
        if (page === 'home_inside') this.initHome()
        if (page === 'drive') {
          this.initWorld()
          this.started = true
          if (typeof AudioContext !== 'undefined') this.sound.start()
          this.cam.update(this.p, 0, settings.distance, true)
          this.navTime = -1
          this.career.navigate(this.p)
          this.persist()
        }
        this.select(this.career.data.bike)
      }
      if(page==='menu')this.career.setOnline(false)
    } catch (e) {
      this.error = String(e)
      console.error(e)
      this.page = 'menu'
    }
    this.last = performance.now()
    this.change()
  }
  back() {
    if (this.page === 'menu') return
    if (this.page === 'drive') this.go('pause')
    else this.go(this.backstack.pop() ?? 'drive', false)
  }
  fresh(gender: 'male' | 'female' = this.career.data.gender) {
    this.career = new Career()
    this.career.data.gender = gender
    this.p = new MotorcyclePhysics()
    this.time = 0
    this.autoSave = 0
    if (this.traffic) {
      this.scene.remove(this.traffic.root)
      this.traffic = new TrafficAI()
      this.scene.add(this.traffic.root)
    }
    this.cam.mode = 0
    this.indicator = 0
    this.lights = false
    this.go('drive')
  }
  action(code: string) {
    if (this.page === 'home_inside') {
      if (code === 'KeyF') {
        if (this.homeZone === 'bed') this.go('home')
        else if (this.homeZone === 'door') this.go('drive')
      }
      this.change()
      return
    }
    const c = this.career
    if (code === 'KeyP') {
      c.data.showIntro = false
      this.go('phone')
    }
    if (code === 'KeyM') this.go('map')
    if (code === 'KeyC') this.cam.switch()
    if (code === 'KeyL') this.lights = !this.lights
    if (code === 'KeyQ' || code === 'KeyE') {
      const s = code === 'KeyQ' ? -1 : 1
      this.indicator = this.indicator === s ? 0 : s
    }
    if(code==='KeyF'&&!c.canInteract(this.p)&&nearbyPump(this.p)&&this.p.speed<3&&!this.p.fallen){this.go('fuel');return}
    if(code==='KeyF'&&!c.canInteract(this.p)&&nearbyHome(this.p)&&this.p.speed<3&&!this.p.fallen){
      this.homePlayer = { x: 0, z: 2.6, yaw: 0 }
      this.go('home_inside')
      return
    }
    if(code==='KeyF'&&!c.canInteract(this.p)&&nearbyFood(this.p)&&this.p.speed<3&&!this.p.fallen){this.go('dine');return}
    if (code === 'KeyF' && c.interact(this.p)) {
      this.navTime = -1
      this.persist()
      if (c.receipt) this.go('receipt')
    }
    if (code === 'KeyR') {
      if (!this.p.fallen && nearest(this.p).distance < 6 && this.p.speed > 3 && c.data.fuel[this.p.index] > 0) {
        return
      }
      c.softRecover(this.p)
      if(!c.data.fuel[this.p.index]&&closestPump(this.p)){
        const n=places[closestPump(this.p).id].node
        this.p.x=n.x;this.p.z=n.z
        c.notify('At petrol station · F to refuel')
      }
      this.p.recover(this.city?.collision)
      this.cam.update(this.p, 0.01, settings.distance, true)
    }
    this.change()
  }
  drawRoute() {
    const c = this.career
    c.navigate(this.p)
    this.marker.visible = !!c.target
    if (c.target) {
      const q = c.target.node,
        spot = c.job ? curbPoint(q) : q
      this.marker.position.set(spot.x, q.y + 0.13, spot.z)
    }
    const dummy = new T.Object3D()
    this.route.count = 0
    for (let j = 1; j < c.route.length && j < 111; j++) {
      const a = c.route[j - 1],
        b = c.route[j],
        len = dist(a, b)
      dummy.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + 0.093, (a.z + b.z) / 2)
      dummy.rotation.set(-Math.atan2(b.y - a.y, len), Math.atan2(b.x - a.x, b.z - a.z), 0, 'YXZ')
      dummy.scale.set(0.34, 0.035, len * 0.82)
      dummy.updateMatrix()
      this.route.setMatrixAt(j - 1, dummy.matrix)
      this.route.count++
    }
    this.route.instanceMatrix.needsUpdate = true
  }
  loop = (now: number) => {
    requestAnimationFrame(this.loop)
    if (!this.renderer || (this.page !== 'drive' && this.page !== 'garage' && this.page !== 'character' && this.page !== 'home_inside')) return
    const dt = clamp((now - this.last) * 0.001, 0, 0.115)
    this.last = now
    if (this.quality !== settings.quality) this.resize()
    if (this.page === 'home_inside') {
      const down = (...list: string[]) => list.some((k) => this.keys.has(k)),
        fwd = +down('KeyW', 'ArrowUp') - +down('KeyS', 'ArrowDown'),
        turn = +down('KeyA', 'ArrowLeft') - +down('KeyD', 'ArrowRight')
      this.homePlayer.yaw += turn * dt * 2.4
      const spd = fwd * dt * 3.4
      this.homePlayer.x = clamp(this.homePlayer.x - Math.sin(this.homePlayer.yaw) * spd, -3.8, 3.8)
      this.homePlayer.z = clamp(this.homePlayer.z - Math.cos(this.homePlayer.yaw) * spd, -3.6, 3.9)
      this.homeCam.position.set(this.homePlayer.x, 1.65, this.homePlayer.z)
      this.homeCam.rotation.set(0, this.homePlayer.yaw, 0, 'YXZ')
      this.renderer.render(this.homeScene, this.homeCam)
      if (now - this.uiTime > 90) {
        this.uiTime = now
        this.change()
      }
      return
    }
    if (this.page === 'garage' || this.page === 'character') {
      if (!this.drag) this.spin += dt * 0.165
      this.bike.root.rotation.y = this.spin
      const portrait = innerWidth < innerHeight
      this.garageCam.position.set(
        0,
        1.24,
        portrait
          ? Math.max(4.1, 4.24 / this.garageCam.aspect)
          : Math.max(3.78, 5.8 / this.garageCam.aspect),
      )
      this.garageCam.lookAt(0, 0.68, 0)
      this.garageCam.setViewOffset(
        innerWidth,
        innerHeight,
        portrait ? 0 : -innerWidth * 0.139,
        innerHeight * (portrait ? 0.185 : 0.056),
        0 + innerWidth,
        innerHeight,
      )
      this.renderer.render(this.garage, this.garageCam)
      return
    }
    const p = this.p,
      c = this.career,
      d = c.data,
      down = (...list: string[]) => list.some((k) => this.keys.has(k))
    const brake = down('KeyS', 'ArrowDown'),
      rear = down('Space')
    const controls = {
      gas: !brake && !rear && down('KeyW', 'ArrowUp'),
      turn: +down('KeyD', 'ArrowRight') - +down('KeyA', 'ArrowLeft'),
      brake,
      rear,
      push: down('KeyB'),
    }
    const range = [245, 375, 570, 770][settings.quality]
    p.steering = settings.steering
    const tune=d.mods[p.index], w=d.wear[p.index]
    p.upgrade=tune.engine
    p.brakes=tune.brakes
    p.tyres=tune.tyres
    p.suspension=tune.suspension
    p.wear = {
      engine: w.engine / 100,
      tyres: w.tyres / 100,
      brakes: w.brakes / 100,
      suspension: w.suspension / 100,
    }
    this.traffic.update(p, this.time, dt, settings.traffic)
    this.acc += dt
    while (this.acc >= 1 / 120) {
      const step = 1 / 120
      this.acc -= step
      this.time += step
      const lastDistance=p.distance
      p.powered=d.fuel[p.index]>0&&d.status.energy>0
      p.fatigue=c.status.performanceFactor
      if (p.step(step, controls, this.weather.wet) || this.city.collision.check(p, this.traffic.near)) {
        if (c.job) c.job.safe = false
        c.notify(p.fallen ? 'Crashed · R to recover' : 'Impact')
      }
      c.consume(p,p.distance-lastDistance,this.weather.wet)
      c.step(p, this.time, step)
    }
    if (settings.cycle) {
      const h = d.hour
      d.hour += dt / 68
      if (h < 18.3 && d.hour >= 18.3) this.lights = true
      if (h < 6.5 && d.hour >= 6.5) this.lights = false
      if (d.hour >= 24) {
        d.day++
        d.daily = 0
        d.hour -= 24
      }
    }
    this.weather.update(p, this.time, dt, settings.weather, d.hour, range)
    this.city.update(p, this.time, range)
    this.life.update(p, this.time, c.job?.kind === 'Ride' && !c.job.loaded ? c.target!.node : null, d.hour)
    this.bike.update(
      p,
      this.time,
      this.lights,
      this.indicator,
      this.cam.mode,
      (c.job?.kind === 'Food' && c.job.loaded) || !c.job,
      d.coat,
      d.gear,
      d.gender,
    )
    this.cam.update(p, dt, settings.distance)
    if (this.time - this.navTime > 0.23) {
      this.navTime = this.time
      this.drawRoute()
    }
    this.marker.children[2].position.y = 3.66 + Math.sin(this.time * 3) * 0.22
    this.sound.update(p, settings.sound, this.weather.wet, controls.gas)
    this.renderer.render(this.scene, this.cam.camera)
    if (this.time - this.autoSave > 10) {
      this.autoSave = this.time
      this.persist()
    }
    if (now - this.uiTime > 80) {
      this.uiTime = now
      this.change()
    }
  }
}

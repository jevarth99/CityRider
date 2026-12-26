import * as T from 'three'
import { MotorcyclePhysics, bikes, paint } from './MotorcyclePhysics'
import { MotorcycleController, CameraController } from './MotorcycleController'
import { WorldEnvironment } from './WorldEnvironment'
import { TrafficAI, StreetLife } from './Life'
import { WeatherSystem, environment, atmosphere } from './WeatherSystem'
import { Sound } from './Sound'
import { Career, SaveSystem, settings, Kind } from './Career'
import { nearest, places, Node } from './NavigationSystem'
import { dist, clamp } from './TerrainSystem'
import { piece, mat, ball } from './geometry'
export type Page =
  | 'menu'
  | 'drive'
  | 'pause'
  | 'garage'
  | 'profile'
  | 'settings'
  | 'phone'
  | 'Ride'
  | 'Food'
  | 'map'
  | 'wallet'
  | 'receipt'
  | 'restart'
  | 'controls'
export class Game {
  page: Page = 'menu'
  backstack: Page[] = []
  change = () => {}
  p = new MotorcyclePhysics()
  career = new Career()
  save = new SaveSystem()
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
  city!: WorldEnvironment
  weather!: WeatherSystem
  traffic!: TrafficAI
  life!: StreetLife
  bike!: MotorcycleController
  models: MotorcycleController[] = []
  marker = new T.Group()
  route = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xd0fb28, transparent: true, opacity: 0.84, depthWrite: false }),
    110,
  )
  constructor() {
    this.save.load(this.career, this.p)
    this.lights = atmosphere(settings.weather, this.career.data.hour).day < 0.44
    window.addEventListener('resize', () => this.resize())
    window.addEventListener('blur', () => {
      this.keys.clear()
      if (this.page === 'drive') this.go('pause')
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
      if (this.page !== 'drive') return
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
  initWorld() {
    if (this.city) return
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
    this.cam.camera.aspect = this.garageCam.aspect = innerWidth / innerHeight
    this.cam.camera.updateProjectionMatrix()
    this.garageCam.updateProjectionMatrix()
  }
  select(id: number) {
    this.selected = id
    this.bike?.root.removeFromParent()
    this.bike = this.models[id] ??= new MotorcycleController(id)
    this.bike.body.color.set(paint[this.career.data.colors[id]])
    if (this.page === 'garage') {
      const p = new MotorcyclePhysics()
      p.index = id
      p.x = p.y = p.z = 0
      this.bike.update(p, 0, false, 0, 1, false, this.career.data.coat)
      this.garage.add(this.bike.root)
    } else {
      this.p.index = id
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
      if (page === 'garage' || page === 'drive') {
        this.init()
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
      if (page === 'Ride' || page === 'Food') this.career.request(page, this.p)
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
  fresh() {
    this.career = new Career()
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
    if (code === 'KeyF' && c.interact(this.p)) {
      this.navTime = -1
      this.persist()
      if (c.receipt) this.go('receipt')
    }
    if (code === 'KeyR') {
      this.p.recover()
      this.cam.update(this.p, 0.01, settings.distance, true)
    }
    this.change()
  }
  drawRoute() {
    const c = this.career
    c.navigate(this.p)
    this.marker.visible = !!c.target
    if (c.target) {
      const q = c.target.node
      this.marker.position.set(q.x, q.y + 0.13, q.z)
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
    if (!this.renderer || (this.page !== 'drive' && this.page !== 'garage')) return
    const dt = clamp((now - this.last) * 0.001, 0, 0.115)
    this.last = now
    if (this.quality !== settings.quality) this.resize()
    if (this.page === 'garage') {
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
    const controls = {
      gas: down('KeyW', 'ArrowUp'),
      turn: +down('KeyD', 'ArrowRight') - +down('KeyA', 'ArrowLeft'),
      brake: down('KeyS', 'ArrowDown'),
      rear: down('Space'),
      push: down('KeyB'),
    }
    const range = [245, 375, 570, 770][settings.quality]
    p.steering = settings.steering
    p.upgrade = d.upgrade[p.index]
    this.traffic.update(p, this.time, dt, settings.traffic)
    this.acc += dt
    while (this.acc >= 1 / 120) {
      const step = 1 / 120
      this.acc -= step
      this.time += step
      if (p.step(step, controls, this.weather.wet) || this.city.collision.check(p, this.traffic.near))
        c.penalty('Collision', p.fallen ? 12 : 5, this.time)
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
    this.life.update(p, this.time, c.job?.kind === 'Ride' && !c.job.loaded ? c.target!.node : null)
    this.bike.update(
      p,
      this.time,
      this.lights,
      this.indicator,
      this.cam.mode,
      (c.job?.kind === 'Food' && c.job.loaded) || !c.job,
      d.coat,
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

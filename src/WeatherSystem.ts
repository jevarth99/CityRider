import { clamp, lerp } from './TerrainSystem'
import * as T from 'three'
import { MotorcyclePhysics } from './MotorcyclePhysics'
import { WorldEnvironment } from './WorldEnvironment'
import { tex, random } from './geometry'
export const weathers = [
  'Sunny',
  'Cloudy',
  'Rain',
  'Heavy rain',
  'Thunderstorm',
  'Fog',
  'Night',
  'Sunrise',
  'Sunset',
]
export const rainFor = (id: number) => [0, 0, 0.44, 0.86, 1, 0, 0, 0, 0][id]
export const hourFor = (id: number) => [14, 13, 15, 14, 17, 8, 22, 6.35, 18.25][id]
export function clock(h: number) {
  const m = Math.round(h * 60) % 1440
  return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
}
export function atmosphere(id: number, h: number) {
  const rain = rainFor(id),
    cloud = id === 5 ? 0.97 : id === 1 ? 0.76 : rain * 0.42 + Math.min(0.57, rain * 2),
    day = clamp(Math.sin(((h - 6.15) * Math.PI) / 12.3) * 2.4 + 0.49),
    warm = clamp(1 - Math.abs(day - 0.53) * 2.12) * (1 - cloud)
  return { rain, cloud, day, warm, grip: 1 - rain * 0.38 }
}
export function environment() {
  const map = tex(1024, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512)
    for (const [offset, color] of [
      [0, '#79a6dc'],
      [0.35, '#c7e3ff'],
      [0.485, '#fff4d7'],
      [0.52, '#c6b7aa'],
      [0.58, '#726c65'],
      [1, '#38404b'],
    ] as const)
      g.addColorStop(offset, color)
    c.fillStyle = g
    c.fillRect(0, 0, 1024, 512)
    const rng = random(443)
    for (let j = 0; j < 85; j++) {
      const x = rng() * 1024,
        h = rng() * 80
      c.fillStyle = ['#2d424f', '#667d8b', '#414852'][j % 3]
      c.fillRect(x, 260 - h, 8 + rng() * 32, h)
      c.fillStyle = '#b8d1d8'
      c.fillRect(x + 1, 260 - h, 2, h)
    }
    c.fillStyle = '#fff'
    c.fillRect(130, 133, 222, 28)
    c.fillRect(610, 109, 340, 34)
  })
  map.mapping = T.EquirectangularReflectionMapping
  return map
}
const vertex = `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const fragment = `varying vec3 dir;uniform vec3 sky,horizon,sun;uniform float cloud,time,day;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
void main(){
 vec3 d=normalize(dir);float y=max(d.y,0.);vec3 col=mix(horizon,sky,pow(min(1.,y*1.45),.56));
 float glow=max(0.,dot(d,sun));col+=vec3(1.,.54,.28)*(pow(glow,13.)*.64+pow(glow,350.)*1.2+smoothstep(.99976,.99988,glow)*5.)*(1.-cloud)*day;
 vec2 p=d.xz/(y+.08)*2.+vec2(time*.01,0.);float n=0.;float f=.53;for(int i=0;i<5;i++){n+=noise(p)*f;p=p*2.12+3.5;f*=.49;}
 float a=smoothstep(.53-cloud*.44,.77-cloud*.3,n)*smoothstep(.0,.17,y);
 col=mix(col,mix(horizon,vec3(1.),day*.61)*(1.32-.65*n)*(1.-cloud*.43),a*.88);
 col+=step(.998,hash(floor(d.xy*740.)))*max(.0,1.-day*4.)*y;
 gl_FragColor=vec4(col,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export class WeatherSystem {
  sun = new T.DirectionalLight(0xffecd6, 2)
  ambient = new T.HemisphereLight(0xfffaff, 0xffddc2, 1.5)
  fog = new T.FogExp2(0xaccce0, 0.002)
  uniforms = {
    sky: { value: new T.Color() },
    horizon: { value: new T.Color() },
    sun: { value: new T.Vector3() },
    cloud: { value: 0 },
    time: { value: 0 },
    day: { value: 1 },
  }
  sky = new T.Mesh(
    new T.SphereGeometry(1300, 32, 18),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: this.uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
    }),
  )
  lamps = Array.from({ length: 6 }, () => new T.PointLight(0xffdb9d, 0, 28, 1.4))
  rain = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xc2e4ff, transparent: true, opacity: 0.53, depthWrite: false }),
  )
  streaks = new Float32Array(1600 * 6)
  particles = new Float32Array(90 * 3)
  smoke = new T.Points(
    new T.BufferGeometry(),
    new T.PointsMaterial({
      color: 0xd8dce0,
      size: 0.065,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      map: tex(32, 32, (c) => {
        const g = c.createRadialGradient(16, 16, 1, 16, 16, 15)
        g.addColorStop(0, 'rgba(255,255,255,0.9)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        c.fillStyle = g
        c.fillRect(0, 0, 32, 32)
      }),
    }),
  )
  wet = 0
  grip = 1
  night = false
  flash = 0
  lastLamp = -1
  constructor(
    public scene: T.Scene,
    public city: WorldEnvironment,
  ) {
    scene.fog = this.fog
    scene.environment = environment()
    scene.add(this.sky, this.sun, this.sun.target, this.ambient, this.rain, this.smoke, ...this.lamps)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, {
      left: -43,
      right: 43,
      top: 43,
      bottom: -43,
      near: 1,
      far: 235,
    })
    this.sun.shadow.normalBias = 0.039
    this.sun.shadow.bias = -0.00023
    this.rain.geometry.setAttribute('position', new T.BufferAttribute(this.streaks, 3))
    this.rain.frustumCulled = false
    this.smoke.geometry.setAttribute('position', new T.BufferAttribute(this.particles, 3))
    this.smoke.frustumCulled = false
  }
  update(p: MotorcyclePhysics, t: number, dt: number, id: number, h: number, range: number) {
    const { rain, cloud, day, warm, grip } = atmosphere(id, h),
      u = this.uniforms
    this.grip = grip
    this.wet = rain
    this.night = day < 0.4
    this.flash = id === 4 && (t % 8.2 < 0.1 || (t % 8.2 > 0.23 && t % 8.2 < 0.28)) ? 1 : 0
    this.sky.position.set(p.x, p.y, p.z)
    u.sky.value
      .set(0x07132e)
      .lerp(new T.Color(0x3184cc), day)
      .lerp(new T.Color(0x79699a), warm)
      .lerp(new T.Color(0x8896a8).multiplyScalar(day + 0.1), cloud)
    u.horizon.value
      .set(0x273153)
      .lerp(new T.Color(0xd2eafa), day)
      .lerp(new T.Color(0xff905a), warm)
      .lerp(new T.Color(0xabb4be).multiplyScalar(day + 0.16), cloud)
    this.fog.color.copy(u.horizon.value)
    this.fog.density = id === 5 ? 0.028 : Math.max(1.03 / range, 0.0015 + rain * 0.007)
    const angle = ((h - 6) * Math.PI) / 12
    u.sun.value.set(Math.cos(angle), Math.max(0.06, Math.sin(angle)), -0.42).normalize()
    u.day.value = day
    u.time.value = t
    u.cloud.value = cloud
    this.sun.position.copy(u.sun.value).multiplyScalar(105).add(this.sky.position)
    this.sun.target.position.copy(this.sky.position)
    this.sun.color.set(0xfff0d8).lerp(new T.Color(0xff9447), warm)
    this.sun.intensity = day * (1 - cloud) * 2.55 + this.flash * 5
    this.ambient.color.set(0x627cb3).lerp(new T.Color(0xe1efff), day).lerp(new T.Color(0xffb2aa), warm)
    this.ambient.groundColor.set(0x76685f)
    this.ambient.intensity = 0.28 + day * 1.63 + cloud * 0.32 + this.flash * 2
    this.scene.environmentIntensity = 0.12 + day * 0.78
    this.city.lamp.emissive.set(0xffdb9a).multiplyScalar((1 - day) * 2.8)
    this.city.lit.emissive.set(0xffcd84).multiplyScalar((1 - day) * 0.95)
    this.city.windows.emissive.set(0xffdfa3).multiplyScalar((1 - day) * 1.85)
    for (const m of [this.city.asphalt]) {
      m.roughness = lerp(0.89, 0.12, rain)
      m.metalness = rain * 0.44
      m.color.setScalar(1 - rain * 0.56)
    }
    if (t - this.lastLamp > 0.24 || t < this.lastLamp) {
      this.lastLamp = t
      const nearest = [...this.city.lights].sort(
        (a, b) => a.distanceToSquared(this.sky.position) - b.distanceToSquared(this.sky.position),
      )
      this.lamps.forEach((l, i) => l.position.copy(nearest[i]))
    }
    this.lamps.forEach((l) => (l.intensity = 78 * (1 - day)))
    this.rain.visible = rain > 0
    if (rain) {
      const a = this.streaks
      for (let i = 0; i < 1600 * rain; i++) {
        const k = i * 6,
          y = (((i * 17.313 - t * 19) % 16) + 16) % 16
        a[k] = p.x + ((i * 117.231) % 34) - 17 + y * 0.14
        a[k + 1] = y + p.y
        a[k + 2] = p.z + ((i * 77.731) % 34) - 17
        a[k + 3] = a[k] - 0.068
        a[k + 4] = y + p.y - 0.48
        a[k + 5] = a[k + 2] + 0.035
      }
      this.rain.geometry.setDrawRange(0, Math.floor(1600 * rain) * 2)
      this.rain.geometry.attributes.position.needsUpdate = true
    }
    const skid = p.slip > 0.35 ? (p.slip - 0.35) * 1.2 : 0,
      spray = rain > 0.25 && p.speed > 20 ? rain * Math.min(1, (p.speed - 20) / 55) : 0,
      dmg = p.damage > 0.65 && p.powered ? (p.damage - 0.65) * 0.8 : 0,
      amount = clamp(skid + spray + dmg)
    this.smoke.visible = amount > 0.12 && !p.fallen
    if (this.smoke.visible) {
      const a = this.particles,
        s = Math.sin(p.yaw),
        c = Math.cos(p.yaw),
        count = Math.floor(90 * amount)
      for (let j = 0; j < count; j++) {
        const age = (j * 0.618 + t * 1.6) % 1,
          x = (j % 2 ? 0.11 : -0.11) * (1 + age * 1.4),
          z = 1.15 + age * Math.min(3.5, Math.abs(p.v) * 0.22)
        a[3 * j] = p.x + x * c - z * s
        a[3 * j + 1] = p.y + 0.08 + age * 0.28
        a[3 * j + 2] = p.z + x * s + z * c
      }
      this.smoke.geometry.setDrawRange(0, count)
      this.smoke.geometry.attributes.position.needsUpdate = true
    }
  }
}

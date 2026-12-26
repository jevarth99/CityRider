import * as T from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

export type AssetCategory =
  | 'characters'
  | 'vehicles'
  | 'animals'
  | 'buildings'
  | 'environment'
  | 'animations'

export type LoadStatus = 'unloaded' | 'loading' | 'ready' | 'missing' | 'error'

export interface LodConfig {
  full: number
  medium: number
  cull: number
}

export interface AssetDefinition {
  id: string
  path: string
  category: AssetCategory
  scale: number
  animations: string[]
  lod: LodConfig
}

export interface AssetQCReport {
  id: string
  valid: boolean
  triangles: number
  bones: number
  clips: string[]
  height: number
  issues: string[]
}

export interface AssetRecord extends AssetDefinition {
  status: LoadStatus
  scene?: T.Object3D
  clips: T.AnimationClip[]
  qc?: AssetQCReport
  error?: string
}

export const DEFAULT_LOD: Record<AssetCategory, LodConfig> = {
  characters: { full: 28, medium: 70, cull: 120 },
  vehicles: { full: 45, medium: 100, cull: 150 },
  animals: { full: 22, medium: 55, cull: 95 },
  buildings: { full: 120, medium: 300, cull: 650 },
  environment: { full: 80, medium: 220, cull: 500 },
  animations: { full: 30, medium: 70, cull: 120 },
}

export const ASSET_CATALOG: AssetDefinition[] = [
  // Characters
  {
    id: 'rider_male',
    path: '/assets/characters/male/rider_male.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'ride', 'walk', 'run', 'mount', 'dismount', 'fall'],
    lod: DEFAULT_LOD.characters,
  },
  {
    id: 'rider_female',
    path: '/assets/characters/female/rider_female.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'ride', 'walk', 'run', 'mount', 'dismount', 'fall'],
    lod: DEFAULT_LOD.characters,
  },
  {
    id: 'npc_office',
    path: '/assets/characters/male/office_worker.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'walk', 'sit', 'talk', 'carry'],
    lod: DEFAULT_LOD.characters,
  },
  {
    id: 'npc_doctor',
    path: '/assets/characters/doctors/doctor.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'walk', 'talk', 'work'],
    lod: DEFAULT_LOD.characters,
  },
  {
    id: 'npc_police',
    path: '/assets/characters/police/police_officer.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'walk', 'run', 'talk'],
    lod: DEFAULT_LOD.characters,
  },
  {
    id: 'npc_worker',
    path: '/assets/characters/workers/construction_worker.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'walk', 'work', 'carry'],
    lod: DEFAULT_LOD.characters,
  },
  {
    id: 'npc_student',
    path: '/assets/characters/students/student.glb',
    category: 'characters',
    scale: 1,
    animations: ['idle', 'walk', 'run', 'sit', 'talk'],
    lod: DEFAULT_LOD.characters,
  },
  // Vehicles
  {
    id: 'car_sedan',
    path: '/assets/vehicles/cars/sedan.glb',
    category: 'vehicles',
    scale: 1,
    animations: [],
    lod: DEFAULT_LOD.vehicles,
  },
  {
    id: 'car_hatchback',
    path: '/assets/vehicles/cars/hatchback.glb',
    category: 'vehicles',
    scale: 1,
    animations: [],
    lod: DEFAULT_LOD.vehicles,
  },
  {
    id: 'car_suv',
    path: '/assets/vehicles/cars/suv.glb',
    category: 'vehicles',
    scale: 1,
    animations: [],
    lod: DEFAULT_LOD.vehicles,
  },
  {
    id: 'vehicle_bus',
    path: '/assets/vehicles/buses/city_bus.glb',
    category: 'vehicles',
    scale: 1,
    animations: [],
    lod: DEFAULT_LOD.vehicles,
  },
  {
    id: 'vehicle_van',
    path: '/assets/vehicles/trucks/delivery_van.glb',
    category: 'vehicles',
    scale: 1,
    animations: [],
    lod: DEFAULT_LOD.vehicles,
  },
  // Animals
  {
    id: 'animal_dog',
    path: '/assets/animals/dogs/street_dog.glb',
    category: 'animals',
    scale: 1,
    animations: ['idle', 'walk', 'run', 'sit', 'sleep'],
    lod: DEFAULT_LOD.animals,
  },
  {
    id: 'animal_cat',
    path: '/assets/animals/cats/street_cat.glb',
    category: 'animals',
    scale: 1,
    animations: ['idle', 'walk', 'run', 'sit', 'sleep'],
    lod: DEFAULT_LOD.animals,
  },
  {
    id: 'animal_bird',
    path: '/assets/animals/birds/pigeon.glb',
    category: 'animals',
    scale: 1,
    animations: ['fly', 'land', 'perch'],
    lod: DEFAULT_LOD.animals,
  },
]

export function validateAsset(id: string, root: T.Object3D, clips: T.AnimationClip[], category: AssetCategory): AssetQCReport {
  let triangles = 0
  let bones = 0
  const issues: string[] = []
  root.traverse((obj) => {
    if ((obj as T.Bone).isBone) bones++
    const mesh = obj as T.Mesh
    if (mesh.isMesh && mesh.geometry) {
      const idx = mesh.geometry.index
      const pos = mesh.geometry.attributes.position
      triangles += idx ? idx.count / 3 : pos ? pos.count / 3 : 0
    }
  })
  const box = new T.Box3().setFromObject(root)
  const height = box.isEmpty() ? 0 : box.max.y - box.min.y
  const maxTris = category === 'vehicles' ? 45000 : category === 'characters' ? 25000 : 18000
  if (triangles === 0) issues.push('No mesh triangles found')
  if (triangles > maxTris) issues.push(`High polygon count (${Math.round(triangles)} > ${maxTris})`)
  if ((category === 'characters' || category === 'animals') && bones === 0) {
    issues.push('Rigged character/animal has no skeleton bones')
  }
  if (height <= 0.05 || height > 25) issues.push(`Suspicious model height (${height.toFixed(2)}m)`)
  return {
    id,
    valid: issues.length === 0,
    triangles: Math.round(triangles),
    bones,
    clips: clips.map((c) => c.name),
    height,
    issues,
  }
}

export class AssetManager {
  private registry = new Map<string, AssetRecord>()
  private inflight = new Map<string, Promise<AssetRecord>>()
  private loader = typeof window !== 'undefined' ? new GLTFLoader() : null

  constructor(catalog: AssetDefinition[] = ASSET_CATALOG) {
    if (this.loader) {
      const draco = new DRACOLoader()
      draco.setDecoderPath('/draco/')
      this.loader.setDRACOLoader(draco)
    }
    for (const def of catalog) {
      this.registry.set(def.id, { ...def, status: 'unloaded', clips: [] })
    }
  }

  register(def: AssetDefinition) {
    this.registry.set(def.id, { ...def, status: 'unloaded', clips: [] })
  }

  get(id: string) {
    return this.registry.get(id)
  }

  list(category?: AssetCategory) {
    const all = Array.from(this.registry.values())
    return category ? all.filter((a) => a.category === category) : all
  }

  getStatusSummary() {
    const counts: Record<LoadStatus, number> = { unloaded: 0, loading: 0, ready: 0, missing: 0, error: 0 }
    for (const r of this.registry.values()) counts[r.status]++
    return counts
  }

  async load(id: string): Promise<AssetRecord | undefined> {
    const rec = this.registry.get(id)
    if (!rec) return undefined
    if (rec.status === 'ready' || rec.status === 'missing') return rec
    if (this.inflight.has(id)) return this.inflight.get(id)
    if (!this.loader) {
      rec.status = 'missing'
      return rec
    }
    rec.status = 'loading'
    const promise = new Promise<AssetRecord>((resolve) => {
      this.loader!.load(
        rec.path,
        (gltf: GLTF) => {
          gltf.scene.scale.setScalar(rec.scale)
          gltf.scene.traverse((obj) => {
            const mesh = obj as T.Mesh
            if (mesh.isMesh) {
              mesh.castShadow = true
              mesh.receiveShadow = true
              mesh.frustumCulled = true
            }
          })
          rec.scene = gltf.scene
          rec.clips = gltf.animations ?? []
          rec.qc = validateAsset(rec.id, gltf.scene, rec.clips, rec.category)
          rec.status = 'ready'
          this.inflight.delete(id)
          resolve(rec)
        },
        undefined,
        (err: unknown) => {
          const msg = String(err)
          rec.status = msg.includes('404') || msg.includes('Failed to fetch') ? 'missing' : 'error'
          rec.error = msg
          this.inflight.delete(id)
          resolve(rec)
        },
      )
    })
    this.inflight.set(id, promise)
    return promise
  }

  async preloadCategory(category: AssetCategory) {
    return Promise.all(this.list(category).map((a) => this.load(a.id)))
  }

  instantiate(id: string): { root: T.Object3D; mixer?: T.AnimationMixer; clips: T.AnimationClip[] } | null {
    const rec = this.registry.get(id)
    if (!rec || rec.status !== 'ready' || !rec.scene) return null
    const root = SkeletonUtils.clone(rec.scene)
    const mixer = rec.clips.length ? new T.AnimationMixer(root) : undefined
    return { root, mixer, clips: rec.clips }
  }

  crossFade(
    mixer: T.AnimationMixer,
    current: T.AnimationAction | null,
    nextClip: T.AnimationClip,
    duration = 0.25,
  ) {
    const next = mixer.clipAction(nextClip)
    next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).play()
    if (current && current !== next) current.crossFadeTo(next, duration, true)
    return next
  }
}

export const assets = new AssetManager()

export const parts = {
  engine: ['Engine',45,'Power & top speed'],
  brakes: ['Brakes',35,'Shorter stops'],
  tyres: ['Tyres',38,'Wet & dry grip'],
  suspension: ['Suspension',40,'Stability on slopes'],
  economy: ['Fuel mapping',50,'+8% range per level'],
  body: ['Bodywork',25,'Satin / gloss / chrome'],
  rims: ['Rims',20,'Copper / ice / gold'],
  mirrors: ['Mirrors',15,'Sport / wide / touring'],
  trim: ['Accessories',18,'Frame guards & accents']
} as const
export type Part = keyof typeof parts
export const stock = ()=>({engine:0,brakes:0,tyres:0,suspension:0,economy:0,body:0,rims:0,mirrors:0,trim:0})
export type Tuning = ReturnType<typeof stock>
export const wearParts = ['engine', 'tyres', 'brakes', 'suspension'] as const
export type WearPart = (typeof wearParts)[number]
export const stockWear = () => ({ engine: 100, tyres: 100, brakes: 100, suspension: 100 })
export type Wear = ReturnType<typeof stockWear>
export const priceOf=(t:Tuning,k:Part)=>parts[k][1]*(1+t[k])
export const inr=(n:number)=>'₹'+n.toLocaleString('en-IN',{maximumFractionDigits:2})


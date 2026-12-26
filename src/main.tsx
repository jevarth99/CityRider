import {boosts,boostKeys,stockFood,cafeMenu,CafeItem} from './PlayerStatusManager'
import {parts, wearParts, WearPart, priceOf, Part, inr} from './Workshop'
import React, { useReducer, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Analytics } from '@vercel/analytics/react'
import {
  ShoppingBag, History, Play,
  UserRound,
  Settings,
  Smartphone,
  Map as MapIcon,
  Wallet,
  Star,
  Utensils,
  Camera,
  Pause,
  Lightbulb,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Sun,
  Cloud,
  CloudRain,
  CloudRainWind,
  CloudFog,
  MapPin,
  Navigation,
  Check,
  Clock,
  ArrowLeft,
  Save,
  LogOut,
  MoveHorizontal,
  Lock,
  Keyboard,
  X,
  Bike,
  BriefcaseBusiness,
  PersonStanding,
  Flag,
  ShieldCheck,
  CornerDownLeft,
  Signal,
  BatteryFull,
  type LucideIcon,
} from 'lucide-react'
import { Game, Page } from './Game'
import { settings as opt, Kind, metrics, duration, eta, fares, achievementDefs, AchievementId, missionDefs, setTutorialDone } from './Career'
import { paint, bikes } from './MotorcyclePhysics'
import { region, dist } from './TerrainSystem'
import { places,home,nearbyPump,closestPump,nearbyFood,nearbyHome } from './NavigationSystem'
import { clock, atmosphere } from './WeatherSystem'
import { MapView } from './Map'
import '@fontsource/barlow/latin-500.css'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/barlow-condensed/latin-900.css'
import './style.css'
const g = new Game()
const weather = ['Sunny', 'Cloudy', 'Rain', 'Heavy rain', 'Storm', 'Fog'],
  icons = [Sun, Cloud, CloudRain, CloudRainWind, CloudRainWind, CloudFog]
function Moto() {
  return (
    <svg
      viewBox="0 0 26 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <circle cx="5.2" cy="16.5" r="3.6" />
      <circle cx="20.8" cy="16.5" r="3.6" />
      <path d="M2 8.5h5l3 2.1 4-2.6h3l-1.5-3h-3M17 8l3.8 8.5M5.2 16.5l3-5.8 3.4 5.8h2.3l3.6-6.8M9.4 16.5H5M18 6h2.8" />
    </svg>
  )
}
type IconType = LucideIcon | typeof Moto
function Icon({
  icon: I,
  title,
  on,
  active = false,
}: {
  icon: IconType
  title: string
  on: () => void
  active?: boolean
}) {
  return (
    <button title={title} aria-label={title} className={'icon ' + (active ? 'on' : '')} onClick={on}>
      <I />
    </button>
  )
}
const main: [Page, IconType, string][] = [
  ['garage', Moto, 'Garage'],
  ['profile', UserRound, 'Player Profile'],
  ['settings', Settings, 'Settings'],
]
function Menu({ pause = false }: { pause?: boolean }) {
  const saved = g.save.available
  const entries: [Page, IconType, string][] = pause
    ? [['phone', Smartphone, 'Smartphone'], ['map', MapIcon, 'Map'], main[0], main[2]]
    : main
  return (
    <div className={'home ' + (pause ? 'paused' : '')}>
      {!pause && (
        <div className="account">
          <button onClick={() => g.go('profile')}>
            <span>LV {g.career.level}</span>
            <strong>₹{g.career.data.balance}</strong>
          </button>
          <Icon
            icon={opt.sound ? Volume2 : VolumeX}
            title={opt.sound ? 'Mute audio' : 'Unmute audio'}
            on={() => {
              opt.sound = opt.sound ? 0 : 0.45
              g.change()
            }}
          />
        </div>
      )}
      <main>
        {pause ? (
          <h2>Paused</h2>
        ) : (
          <>
            <h1 aria-label="City Rider">
              <span>
                CITY
                <i />
                <i />
                <i />
              </span>
              <strong>RIDER</strong>
            </h1>
            <div className="by">
              Created by <b>Jevarth Patel</b>
            </div>
          </>
        )}
        <nav>
          <button className="primary" onClick={() => g.go(pause || saved ? 'drive' : 'character')}>
            <Play fill="currentColor" />
            {pause ? 'Resume' : saved ? 'Continue' : 'Start Game'}
            <kbd>
              <CornerDownLeft />
            </kbd>
          </button>
          {!pause && saved && (
            <button onClick={() => g.go('restart')}>
              <RotateCcw />
              New Game
            </button>
          )}
          {entries.map(([page, I, name]) => (
            <button key={page} onClick={() => g.go(page)}>
              <I />
              {name}
            </button>
          ))}
          {pause && (
            <>
              <button
                onClick={() => {
                  g.career.notify(g.persist() ? 'Game saved' : 'Storage unavailable')
                  g.go('drive')
                }}
              >
                <Save />
                Save Game
              </button>
              <button
                onClick={() => {
                  g.persist()
                  g.go('menu')
                }}
              >
                <LogOut />
                Exit to Menu
              </button>
            </>
          )}
        </nav>
      </main>
      {!pause && (
        <footer>
          <div>
            <MapPin /> {region(g.p)} <i /> Day {g.career.data.day}
          </div>
          <button onClick={() => g.go('controls')}>
            <Keyboard /> Controls
          </button>
        </footer>
      )}
      {g.error && <p className="error">{g.error}</p>}
    </div>
  )
}
function Top({ name }: { name: string }) {
  return (
    <header>
      <h2>{name}</h2>
      <Icon title="Close" icon={X} on={() => g.back()} />
    </header>
  )
}
const controls = [
  ['W / ↑', 'Throttle'],
  ['S / ↓', 'Front brake'],
  ['Space', 'Rear brake'],
  ['A D / ← →', 'Steer and lean'],
  ['B', 'Push backward'],
  ['P', 'Smartphone'],
  ['F', 'Pick up or drop off'],
  ['M', 'Map'],
  ['C', 'Change camera'],
  ['Q / E', 'Turn signals'],
  ['L', 'Headlight'],
  ['R', 'Recover bike'],
  ['Esc', 'Pause / back'],
]
function Slider({
  name,
  value,
  min = 0,
  max = 1,
  show,
  update,
}: {
  name: string
  value: number
  min?: number
  max?: number
  show?: string
  update: (v: number) => void
}) {
  return (
    <label className="slider">
      <span>
        {name}
        <b>{show ?? Math.round(value * 100) + '%'}</b>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step=".01"
        value={value}
        onChange={(e) => {
          update(+e.target.value)
          g.change()
        }}
      />
    </label>
  )
}
function Options() {
  const d = g.career.data
  return (
    <>
      <Top name="Settings" />
      <h4>Graphics quality</h4>
      <div className="choices">
        {['Low', 'Medium', 'High', 'Ultra'].map((q, i) => (
          <button
            className={opt.quality === i ? 'chosen' : ''}
            key={i}
            onClick={() => {
              opt.quality = i
              g.change()
            }}
          >
            {q}
          </button>
        ))}
      </div>
      <h4>Weather</h4>
      <div className="choices weather">
        {weather.slice(0, 5).map((v, i) => {
          const I = icons[i]
          return (
            <button
              key={v}
              className={opt.weather === i ? 'chosen' : ''}
              onClick={() => {
                opt.weather = i
                g.change()
              }}
            >
              <I />
              {v}
            </button>
          )
        })}
      </div>
      <p className="note">Day & night cycle runs automatically ({clock(d.hour)}). Sleep at home to advance time.</p>
      <Slider name="Traffic" value={opt.traffic} update={(v) => (opt.traffic = v)} />
      <Slider
        name="Steering sensitivity"
        value={opt.steering}
        min={0.55}
        max={1.35}
        update={(v) => (opt.steering = v)}
      />
      <Slider
        name="Chase distance"
        value={opt.distance}
        min={3.25}
        max={8.5}
        show={opt.distance.toFixed(1) + ' m'}
        update={(v) => (opt.distance = v)}
      />
      <Slider name="Sound" value={opt.sound} update={(v) => (opt.sound = v)} />
      <button
        onClick={() => {
          setTutorialDone(false)
          g.go('tutorial')
        }}
      >
        Replay Tutorial
      </button>
      <button
        className="primary"
        onClick={() => {
          if (g.started || g.save.available) g.persist()
          g.back()
        }}
      >
        Done
      </button>
    </>
  )
}
function Stats({ profile = false }: { profile?: boolean }) {
  const c = g.career,
    d = c.data,
    info = c.levelInfo,
    next = c.nextLevelInfo
  return (
    <>
      <div className="balance">
        <small>{profile ? `Level ${c.level} · ${info.title}` : 'Wallet balance'}</small>
        <strong>{profile ? `${d.xp} XP` : '₹' + d.balance}</strong>
        {profile && (
          <p>
            {next
              ? `${next.minXp - d.xp} XP to ${next.title} · ${info.info}`
              : 'Max level reached · Elite career unlocked'}
          </p>
        )}
      </div>
      <div className="rows">
        {(profile
          ? [
              ['Completed jobs', d.rides + d.orders + ` (${d.rides} rides · ${d.orders} food)`],
              ['Total distance', d.km.toFixed(2) + ' km'],
              ['Reputation', Math.round(d.reputation) + ' / 100'],
              ['Rating', d.rides + d.orders ? d.rating.toFixed(2) + ' / 5' : '0 / 5'],
              ['Safety score', d.safety + ' / 100'],
              ['Traffic violations', d.violations],
              ['Current bike', bikes[d.bike].name],
            ]
          : [
              ['Total earnings', '₹' + d.earned],
              ['Today', '₹' + d.daily],
              ['Tips included', '₹' + d.tips],
              ['Expenses', '₹' + d.expenses],
            ]
        ).map(([n, v]) => (
          <div key={n}>
            {n}
            <b>{v}</b>
          </div>
        ))}
      </div>
      {profile ? (
        <>
          <h4>Challenges</h4>
          <div className="rows">
            <div>
              <span>
                Daily · 3 jobs
                <small>Reward ₹120 + 2 XP</small>
              </span>
              <b>
                {Math.min(3, d.challenges.day === d.day ? d.challenges.dailyJobs : 0)} / 3
              </b>
            </div>
            <div>
              <span>
                Weekly · 15 jobs
                <small>Reward ₹500 + 5 XP</small>
              </span>
              <b>
                {Math.min(15, d.challenges.week === Math.floor((d.day - 1) / 7) ? d.challenges.weeklyJobs : 0)} / 15
              </b>
            </div>
          </div>
          <h4>Achievements ({d.achievements.length}/{Object.keys(achievementDefs).length})</h4>
          <div className="rows">
            {(Object.keys(achievementDefs) as AchievementId[]).map((id) => {
              const unlocked = d.achievements.includes(id)
              return (
                <div key={id} style={{ opacity: unlocked ? 1 : 0.45 }}>
                  <span>
                    {achievementDefs[id].name}
                    <small>{achievementDefs[id].info}</small>
                  </span>
                  <b>{unlocked ? 'Unlocked' : 'Locked'}</b>
                </div>
              )
            })}
          </div>
        </>
      ) : (
        <>
          <h4>Transactions</h4>
          <div className="rows">
            {d.history.slice(0,60).map((e, i) => (
              <div key={i}>
                <span>{e.desc}<small>{e.id} {e.ref}</small></span>
                <b>
                  {e.amount < 0 ? '−' : '+'}₹{Math.abs(e.amount)}
                </b>
              </div>
            ))}
            <div>
              Starting balance<b>₹100</b>
            </div>
          </div>
        </>
      )}
    </>
  )
}
function MapPanel() {
  const c = g.career,
    j = c.job,
    [zoom, setZoom] = React.useState(1)
  return (
    <>
      <Top name="City map" />
      <MapView g={g} zoom={zoom} onZoom={setZoom} />
      <div className="mapbar">
        {j ? (
          <span>
            A · {places[j.from].name} &nbsp; B · {places[j.to].name}
          </span>
        ) : (
          <span>{c.target?.name ?? 'Tap the map to route to a nearby stop'}</span>
        )}
        {c.target && (
          <b>
            {metrics(c.remaining)} · {duration(eta(c.remaining))}
          </b>
        )}
      </div>
      <div className="mapbar">
        <span>
          <b className="orange">F</b> Food · P Petrol · H Home · White · You
        </span>
        <button onClick={() => setZoom((z) => Math.max(1, Math.round((z - 0.5) * 100) / 100))}>−</button>
        <button onClick={() => setZoom(1)}>{zoom.toFixed(1)}×</button>
        <button onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.5) * 100) / 100))}>+</button>
        {!j&&<button onClick={()=>{c.waypoint=home.id;c.navigate(g.p);g.change()}}>Home</button>}
        {!j&&closestPump(g.p)&&<button onClick={()=>{c.waypoint=closestPump(g.p).id;c.navigate(g.p);g.change()}}>Nearest petrol</button>}
        {c.waypoint !== null && !j && (
          <button
            onClick={() => {
              c.waypoint = null
              c.navigate(g.p)
              g.change()
            }}
          >
            Clear route
          </button>
        )}
        <button className="primary" onClick={() => g.go('drive')}>
          Ride
        </button>
      </div>
    </>
  )
}
function Fuel(){
 const c=g.career,p=g.p,level=c.data.fuel[p.index],max=p.spec.tank-level
 const [amount,set]=React.useState(Math.min(max,1)),cost=c.fuelCost(amount)
 return <><Top name="Petrol station"/><div className="rows">
 <div>Tank <b>{level.toFixed(3)} / {p.spec.tank} L</b></div>
 <div>{inr(c.petrolPrice)} per litre <b>{inr(c.data.balance)} available</b></div>
 <div>Purchase (L) <input type="number" min={0} max={max} step=".01" value={amount||''} onChange={e=>set(Math.min(max,Math.max(0,Number(e.target.value))))}/></div>
 <div><button onClick={()=>set(max)}>Fill tank</button><b>{inr(cost)}</b></div></div>
 <button className="primary" disabled={!cost||cost>c.data.balance} onClick={()=>{if(c.refuel(p,amount)){g.persist();c.notify('Refuelled · '+inr(cost));g.go('drive')}}}>{max<=0?'Tank full':cost>c.data.balance?'Insufficient balance':'Pay '+inr(cost)}</button>
 <button className="sale" onClick={()=>g.back()}>Cancel</button></>
}
function Dine() {
  const c = g.career,
    spot = nearbyFood(g.p),
    venue = spot?.name ?? 'Roadside Cafe',
    [msg, say] = React.useState(''),
    [eating, setEating] = React.useState<string | null>(null)
  const order = (k: CafeItem) => {
    const item = cafeMenu[k]
    if (c.status.data.energy >= 100) {
      say('Energy is already full')
      return
    }
    if (c.data.balance < item.cost) {
      say('Insufficient balance')
      return
    }
    setEating(item.name)
    window.setTimeout(() => {
      if (c.buyCafe(k, venue)) {
        g.persist()
        say(`Enjoyed ${item.name} · Energy ${Math.ceil(c.status.data.energy)}%`)
      } else say('Unable to complete order')
      setEating(null)
      g.change()
    }, 650)
  }
  return (
    <>
      <Top name={venue} />
      <div className="rows">
        <div>
          Rider energy <b>{Math.ceil(c.status.data.energy)}%</b>
        </div>
        <div>
          Wallet balance <b>{inr(c.data.balance)}</b>
        </div>
      </div>
      <p className="lime" role="status">
        {eating ? `Dismounting & having ${eating}…` : msg}
      </p>
      {(Object.keys(cafeMenu) as CafeItem[]).map((k) => {
        const item = cafeMenu[k]
        return (
          <button
            className="sale"
            key={k}
            disabled={!!eating || c.status.data.energy >= 100 || c.data.balance < item.cost}
            onClick={() => order(k)}
          >
            <div>
              {item.name}
              <small>+{item.gain} energy</small>
            </div>
            <b>{inr(item.cost)}</b>
          </button>
        )
      })}
      <button className="primary" onClick={() => g.go('drive')}>
        Back to Bike
      </button>
    </>
  )
}
function HomePanel() {
  const c = g.career,
    d = c.data,
    [woke, setWoke] = React.useState('')
  const sleep = (hours: number) => {
    if (c.job) {
      setWoke('Finish or cancel your active job before sleeping')
      return
    }
    c.sleepAtHome(hours)
    g.lights = atmosphere(opt.weather, d.hour).day < 0.44
    g.persist()
    setWoke(`Slept ${hours}h · Woke up at ${clock(d.hour)} (Day ${d.day})`)
    g.change()
  }
  return (
    <>
      <Top name="Rider Home" />
      <div className="rows">
        <div>
          Time <b>Day {d.day} · {clock(d.hour)}</b>
        </div>
        <div>
          Sleep meter <b>{Math.ceil(d.status.sleep)}%</b>
        </div>
        <div>
          Energy meter <b>{Math.ceil(d.status.energy)}%</b>
        </div>
      </div>
      {woke && (
        <p className="lime" role="status">
          {woke}
        </p>
      )}
      {c.job && <p className="note">Active job in progress — complete or cancel before sleeping.</p>}
      <button className="sale" disabled={!!c.job} onClick={() => sleep(4)}>
        <div>
          Nap (4 hours)
          <small>+50 sleep & +50 energy</small>
        </div>
        <b>Rest</b>
      </button>
      <button className="sale" disabled={!!c.job} onClick={() => sleep(8)}>
        <div>
          Full Sleep (8 hours)
          <small>+100 sleep & +100 energy</small>
        </div>
        <b>Sleep</b>
      </button>
      <button className="sale" disabled={!!c.job} onClick={() => sleep(2)}>
        <div>
          Quick Rest (2 hours)
          <small>+25 sleep & +25 energy</small>
        </div>
        <b>+2h</b>
      </button>
      <button onClick={() => g.go('garage')}>Open Garage</button>
      <button className="primary" onClick={() => g.go('drive')}>
        Leave Home
      </button>
    </>
  )
}
const tutorialLessons = [
  {
    title: 'Lesson 1 · Basic Motorcycle Controls',
    points: [
      'W / ↑ : Accelerate forward',
      'A / D (or ← / →) : Steer and lean',
      'Space : Brake (priority over throttle)',
      'S / ↓ : Brake while moving, or hold when stopped to reverse',
      'R : Recover motorcycle safely onto the nearest road',
    ],
  },
  {
    title: 'Lesson 2 · Camera Controls',
    points: [
      'C : Switch between Third-Person, First-Person, and Close Chase views',
      'Right-click + Mouse Move : Look around freely without steering',
      'Scroll wheel : Adjust third-person camera distance',
    ],
  },
  {
    title: 'Lesson 3 · In-Game Smartphone',
    points: [
      'Press P to open your smartphone anytime',
      'Tap Go Online to start receiving passenger & delivery offers',
      'Accept or decline incoming jobs within the timer',
      'Check Ride History, Wallet, Store, and Career Missions',
    ],
  },
  {
    title: 'Lesson 4 · Passenger Rides & Food Deliveries',
    points: [
      'Accept a job and follow the bright yellow route on road & map',
      'Stop beside the pickup marker (A) and press F to pick up',
      'Ride safely to the roadside drop-off (B) and press F to complete',
      'Safe driving earns bonuses and higher tip chances',
    ],
  },
  {
    title: 'Lesson 5 · Fuel System',
    points: [
      'Watch the Fuel meter on your HUD — fuel drains with distance & speed',
      'Find Petrol Stations (P on Map) and press F when stopped to refuel',
      'If fuel hits 0 L, the engine stops; press R near a pump to recover',
    ],
  },
  {
    title: 'Lesson 6 · Energy & Sleep',
    points: [
      'Riding drains Energy and Sleep over time',
      'Visit Food Stalls & Cafes (F on Map) to buy tea, coffee, or meals',
      'Enter Rider Home (H on Map, press F at door), walk to the bed & press F to sleep',
    ],
  },
  {
    title: 'Lesson 7 · Bike Store & Modifications',
    points: [
      'Open Garage from the Menu or Home to browse 5 motorcycle classes',
      'Earn ₹ in-game to unlock faster bikes with better range',
      'Use the Workshop to upgrade Engine, Brakes, Tyres, Suspension & Fuel Mapping',
    ],
  },
]
function Tutorial() {
  const [step, setStep] = React.useState(0)
  const finish = () => {
    setTutorialDone(true)
    const prev = g.backstack.pop()
    g.go(prev && prev !== 'tutorial' ? prev : 'menu', false)
  }
  const lesson = step > 0 ? tutorialLessons[step - 1] : null
  return (
    <div className="veil">
      <section className="panel">
        {step === 0 ? (
          <>
            <h4 className="lime">FIRST-TIME ONBOARDING</h4>
            <h2>WELCOME TO CITY RIDER</h2>
            <p>
              Your journey starts here! Learn to ride, complete jobs, earn money and build your career.
            </p>
            <button className="primary" onClick={() => setStep(1)}>
              Start Tutorial
            </button>
            <button className="text" onClick={finish}>
              Skip Tutorial
            </button>
          </>
        ) : (
          <>
            <header>
              <h2>{lesson!.title}</h2>
              <small>
                {step} / {tutorialLessons.length}
              </small>
            </header>
            <div className="rows">
              {lesson!.points.map((pt) => (
                <div key={pt}>{pt}</div>
              ))}
            </div>
            <div className="mapbar">
              <button onClick={() => setStep(step - 1)}>Back</button>
              <button className="text" onClick={finish}>
                Skip
              </button>
              {step < tutorialLessons.length ? (
                <button className="primary" onClick={() => setStep(step + 1)}>
                  Next Lesson
                </button>
              ) : (
                <button className="primary" onClick={finish}>
                  Finish Tutorial
                </button>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}
function Overlay() {
  const page = g.page
  return (
    <div className="veil">
      <section className={page === 'map' ? 'panel mapPanel' : 'panel'}>
        {page==='fuel'?<Fuel/>:page==='dine'?<Dine/>:page==='home'?<HomePanel/>:page === 'map' ? (
          <MapPanel />
        ) : page === 'settings' ? (
          <Options />
        ) : page === 'controls' ? (
          <>
            <Top name="Controls" />
            <div className="rows">
              {controls.map(([k, n]) => (
                <div key={k}>
                  {n}
                  <kbd>{k}</kbd>
                </div>
              ))}
            </div>
          </>
        ) : page === 'restart' ? (
          <>
            <Top name="New career" />
            <p>Starting over will replace the career saved on this device.</p>
            <button className="primary" onClick={() => g.go('character')}>
              Choose Rider & Start
            </button>
          </>
        ) : page === 'receipt' ? (
          <Receipt />
        ) : (
          <>
            <Top name="Player profile" />
            <Stats profile />
          </>
        )}
      </section>
    </div>
  )
}
function Receipt() {
  const r = g.career.receipt!
  return (
    <>
      <h4 className="lime">{r.kind === 'Ride' ? 'Ride complete' : 'Order delivered'}</h4>
      <h2>+{inr(r.total)}</h2><p>+{r.xp} XP · {r.stars} ★ · Safety {r.score}/100 · {metrics(r.metres)} · {r.id}</p>
      <div className="rows">
        <div>
          Base and distance<b>₹{r.fare}</b>
        </div>
        <div>
          {r.reason} bonus<b>₹{r.bonus}</b>
        </div>
        <div>
          Tip<b>₹{r.tip}</b>
        </div>
        <div>
          {r.multiplier===2?'2× payout · ':''}Balance<b>₹{g.career.data.balance}</b>
        </div>
      </div>
      <button className="primary" onClick={() => g.go('drive')}>
        Keep Riding
      </button>
      <button
        className="text"
        onClick={() => {
          g.go('drive')
          g.go('phone')
        }}
      >
        Find another job
      </button>
    </>
  )
}
function Request({ kind }: { kind: Kind }) {
  const c = g.career,
    j = c.job ?? c.offers[kind]
  if(!j)return <div className="now"><b>{c.status.online?'Searching for requests…':'You’re offline'}</b><p>{c.status.online?'Nearby offers will appear here.':'Go online from your phone home screen to receive jobs.'}</p><button className="text" onClick={()=>g.back()}>Phone home</button></div>
  const food = j.kind === 'Food'
  return (
    <>
      {!c.job&&<p className="orange">Respond in {duration((c.expires-performance.now())/1000)} · Possible tip ₹5–{fares[kind].tip}</p>}
      <div className="fare">
        <small>{j.premium ? 'Premium passenger' : food ? 'Food delivery' : 'Passenger ride'}</small>
        <strong>₹{j.fare}</strong>
        <span>
          + ₹{fares[j.kind].bonus} {food ? 'on-time' : 'safe riding'} bonus
        </span>
      </div>
      <div className="itinerary">
        {[j.from, j.to].map((id, k) => (
          <div key={id}>
            <i>{k ? 'B' : 'A'}</i>
            <div>
              <small>
                {k ? (food ? 'Customer' : 'Drop-off') : food ? 'Restaurant' : 'Passenger pickup'}
              </small>
              <b>{places[id].name}</b>
              <span>{region(places[id].node)}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mapbar">
        <b>{metrics(j.length)}</b>
        <span>Est. {duration(eta(j.length))}</span>
      </div>
      {food && (
        <p className="note">
          {j.loaded ? duration(j.time) + ' remaining' : 'Delivery timer starts at collection.'}
        </p>
      )}
      {c.job ? (
        <>
          <button className="primary" onClick={() => g.go('drive')}>
            Resume Job
          </button>
          <button
            className="text"
            onClick={() => {
              c.cancel(g.p)
              g.persist()
              g.back()
            }}
          >
            Cancel Job
          </button>
        </>
      ) : (
        <>
          <button
            className="primary"
            onClick={() => {
              if(c.accept(j,g.p))g.go('drive')
              else {c.dispatch(g.p);g.change()}
            }}
          >
            Accept {food ? 'Order' : 'Ride'}
          </button>
          <button
            className="text"
            onClick={() => {
              c.decline()
              g.change()
            }}
          >
            Decline & search again
          </button>
        </>
      )}
    </>
  )
}
function Store(){
 const c=g.career, [msg,say]=React.useState('')
 const buy=(ok:boolean)=>{if(ok){say(g.persist()?'Purchased':'Storage unavailable');g.change()}else say('Insufficient balance')}
 return <><b>Wallet · {inr(c.data.balance)}</b>
 <p className="note">Boosts run while riding or idling in the world. Menus and closing the game pause the timer.</p>
 <p className="lime" role="status">{msg}</p>
 {boostKeys.map(k=>{const item=boosts[k],left=c.status.data.boosts[k];return <button className="sale" key={k} disabled={left>0} onClick={()=>buy(c.buyBoost(k))}><div>{item.name}<small>{item.info} · {duration(item.seconds)}</small></div><b>{left?duration(left):inr(item.cost)}</b></button>})}
 <h4>Refuel your rider · {Math.ceil(c.status.data.energy)}%</h4>
 {(Object.keys(stockFood) as (keyof typeof stockFood)[]).map(k=>{const item=stockFood[k];return <button className="sale" key={k} disabled={c.status.data.energy>=100} onClick={()=>buy(c.buyFood(k))}><div>{item.name}<small>+{item.gain} energy</small></div><b>{inr(item.cost)}</b></button>})}</>
}
function TripHistory(){
 const d=g.career.data
 const stamp=(t:number)=>'Day '+(1+Math.floor(t/24))+' · '+clock(t%24)
 return <><div className="rows">
 <div>{d.rides} rides · {d.orders} deliveries<b>{d.rides+d.orders?d.rating.toFixed(2)+' ★':'—'}</b></div>
 <div>Job distance<b>{(d.completed.reduce((n,j)=>n+j.metres,0)/1000).toFixed(2)} km</b></div>
 <div>{inr(d.earned)} earned<b>{inr(d.tips)} tips</b></div></div>
 {!d.completed.length&&<p className="note">Finish a job to see an itemised trip here.</p>}
 {d.completed.map(j=><details className="trip" key={j.id}><summary><b>{j.kind} · {inr(j.total)} · {j.stars} ★</b><small>{places[j.from].name} to {places[j.to].name}</small></summary>
 <small>{j.id} · {metrics(j.metres)} · {duration(j.elapsed)}</small>
 <p>Accepted {stamp(j.accepted)}<br/>{j.kind==='Food'?'Collected':'Picked up'} {stamp(j.picked)}<br/>Completed {stamp(j.end)}</p>
 <p>Fare {inr(j.fare)} · Bonus {inr(j.bonus)} · Tip {inr(j.tip)}{j.multiplier===2?" · 2× payout":""} · +{j.xp} XP</p>
 <small>Safety {j.score}/100 · {j.infractions} violations</small></details>)}</>
}
function MissionsPanel() {
  const c = g.career,
    d = c.data
  return (
    <>
      <b>CITY RIDER CAREER MISSIONS</b>
      <p className="note">Complete career milestones and claim rewards directly to your wallet.</p>
      {missionDefs.map((m) => {
        const prog = Math.min(m.target, c.missionProgress(m.id)),
          claimed = d.claimedMissions.includes(m.id),
          done = prog >= m.target,
          pct = Math.round((prog / m.target) * 100)
        return (
          <div
            key={m.id}
            className="trip"
            style={{
              padding: '10px 12px',
              borderRadius: '10px',
              background: done && !claimed ? '#c6fc321a' : '#ffffff0a',
              border: done && !claimed ? '1px solid #c6fc3266' : '1px solid #ffffff12',
              marginBottom: '8px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <b>{m.title}</b>
              <small className={claimed ? '' : done ? 'lime' : ''}>
                {claimed ? 'Reward claimed' : done ? 'Completed' : 'Active'}
              </small>
            </div>
            <small>
              {m.cat} · {m.desc}
            </small>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
              <meter value={prog} max={m.target} style={{ flex: 1, height: '8px' }} />
              <small>
                {m.id.startsWith('dist_') ? prog.toFixed(1) : Math.floor(prog)}/{m.target} · {pct}%
              </small>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
              <b>Reward: {inr(m.reward)}</b>
              {done && !claimed && (
                <button
                  className="primary"
                  style={{ padding: '4px 10px', fontSize: '13px' }}
                  onClick={() => {
                    if (c.claimMission(m.id)) {
                      g.persist()
                      g.change()
                    }
                  }}
                >
                  Claim Reward
                </button>
              )}
            </div>
          </div>
        )
      })}
    </>
  )
}
function Phone() {
  const c = g.career,
    page = g.page
  const apps: [Page, IconType, string, string][] = [
    ['Ride', Moto, 'Rider', '#c6fc32'],
    ['Food', Utensils, 'Food', '#ff945e'],
    ['missions', Flag, 'Missions', '#ffd60a'],
    ['map', MapIcon, 'Map', '#7de1e4'],
    ['wallet', Wallet, 'Wallet', '#a69aff'],
    ['store', ShoppingBag, 'Store','#ffbc74'],
    ['history', History, 'Ride History','#82d7b9'],
    ['profile', UserRound, 'Profile', '#efc379'],
  ]
  return (
    <div className="veil phoneveil">
      <section className="phone">
        <div className="phonebar">
          <b>{clock(c.data.hour)}</b>
          <i />
          <span>
            <Signal />
            <BatteryFull />
          </span>
        </div>
        <header>
          {page !== 'phone' && <Icon title="Back" icon={ArrowLeft} on={() => g.back()} />}
          <h3>
            {page === 'phone'
              ? 'Rider phone'
              : page === 'missions'
                ? 'Career Missions'
                : page==='store'?'Store':page==='history'?'Ride History': page === 'wallet'
                ? 'Wallet'
                : page === 'profile'
                  ? 'Profile'
                  : page === 'Food'
                    ? 'Food orders'
                    : 'Ride requests'}
          </h3>
          <Icon title="Close phone" icon={X} on={() => g.go('drive')} />
        </header>
        <div className="phonebody">
          {page === 'phone' ? (
            <>
              <button className="walletCard" onClick={() => g.go('wallet')}>
                <small>Available balance</small>
                <strong>₹{c.data.balance}</strong>
                <span>
                  Day {c.data.day} &nbsp; · &nbsp; ₹{c.data.daily} earned today
                </span>
              </button>
              <div className="dispatch"><div><b>{c.status.online?'Online':'Offline'} · Lv {c.level}</b><small>{c.job?'Job in progress':!c.status.online?'Free roam':c.expires?'Offers · '+duration(Math.max(0,c.expires-performance.now())/1000):'Searching…'}</small></div>
              <button onClick={()=>{c.setOnline(!c.status.online);g.change()}}>{c.status.online?'Go Offline':'Go Online'}</button></div>
              <div className="apps">
                {apps.map(([key, I, name, bg]) => (
                  <button key={name} onClick={() => g.go(key)}>
                    <span style={{ background: bg }}>
                      <I />
                    </span>
                    {name}
                  </button>
                ))}
              </div>
              <div className="now">
                <b>{c.job ? 'Current job' : 'Ready to ride?'}</b>
                <p>
                  {c.job
                    ? (c.job.loaded ? 'Drop-off at ' : 'Pick up at ') + c.target?.name
                    : c.status.online?'Open Rider or Food to review nearby jobs.':'Go online for job offers or explore at your own pace.'}
                </p>
                {c.job && (
                  <button className="primary" onClick={() => g.go(c.job!.kind)}>
                    View Job
                  </button>
                )}
              </div>
            </>
          ) : page==='missions'?<MissionsPanel/>:page==='store'?<Store/>:page==='history'?<TripHistory/>: page === 'Ride' || page === 'Food' ? (
            <Request kind={page} />
          ) : (
            <Stats profile={page === 'profile'} />
          )}
        </div>
        <button className="swipe" aria-label="Return to riding" onClick={() => g.go('drive')}>
          <i />
        </button>
      </section>
    </div>
  )
}
function Swatches({ value, update }: { value: number; update: (v: number) => void }) {
  return (
    <div className="swatches">
      {paint.map((v, i) => (
        <button
          key={i}
          aria-label={['Lime', 'Orange', 'Blue', 'Red', 'White', 'Graphite', 'Teal'][i]}
          style={{ background: v }}
          className={i === value ? 'picked' : ''}
          onClick={() => update(i)}
        />
      ))}
    </div>
  )
}
function CharacterSelect() {
  const c = g.career,
    d = c.data,
    pointer = useRef(0),
    isNew = !g.save.available || g.backstack.includes('restart')
  const choose = (gender: 'male' | 'female') => {
    d.gender = gender
    g.select(d.bike)
    g.change()
  }
  return (
    <div className="garage">
      <div
        className="orbit"
        onPointerDown={(e) => {
          pointer.current = e.clientX
          g.drag = true
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (g.drag) {
            g.spin += (e.clientX - pointer.current) * 0.012
            pointer.current = e.clientX
          }
        }}
        onLostPointerCapture={() => (g.drag = false)}
      />
      <header>
        <h2>SELECT YOUR RIDER</h2>
        <Icon title="Close" icon={X} on={() => g.back()} />
      </header>
      <aside>
        <button
          className={d.gender === 'male' ? 'selected' : ''}
          onClick={() => choose('male')}
        >
          <div>
            Male Rider
            <small>Standard riding gear</small>
          </div>
          {d.gender === 'male' && <Check />}
        </button>
        <button
          className={d.gender === 'female' ? 'selected' : ''}
          onClick={() => choose('female')}
        >
          <div>
            Female Rider
            <small>Custom fit & helmet</small>
          </div>
          {d.gender === 'female' && <Check />}
        </button>
      </aside>
      <div className="inspect">
        <MoveHorizontal /> Drag to rotate
      </div>
      <div className="garageBottom">
        <div className="purchase">
          <button
            className="primary"
            onClick={() => {
              if (isNew) g.fresh(d.gender)
              else {
                g.persist()
                g.go('drive')
              }
            }}
          >
            {isNew ? 'Start Career' : 'Save & Ride'}
          </button>
        </div>
      </div>
    </div>
  )
}
function Garage() {
  const c = g.career,
    d = c.data,
    id = g.selected,
    b = bikes[id],
    owned = d.garage.includes(id),
    pointer = useRef(0),
    t=d.mods[id], [workshop,setWorkshop]=React.useState(false), [msg,say]=React.useState(""), [gearSlot, setGearSlot] = React.useState<'coat' | 'helmet' | 'pants' | 'gloves' | 'shoes'>('coat')
  function save() {
    g.select(id)
    if(!g.persist())say("Storage unavailable · progress not saved")
    g.change()
  }
  return (
    <div className="garage">
      <div
        className="orbit"
        onPointerDown={(e) => {
          pointer.current = e.clientX
          g.drag = true
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          if (g.drag) {
            g.spin += (e.clientX - pointer.current) * 0.012
            pointer.current = e.clientX
          }
        }}
        onLostPointerCapture={() => (g.drag = false)}
      />
      <header>
        <h2>Garage</h2>
        <b>₹{d.balance}</b>
        <Icon title="Close" icon={X} on={() => g.back()} />
      </header>
      <aside>
        {bikes.map((v, i) => (
          <button key={i} className={id === i ? 'selected' : ''} onClick={() => {say("");setWorkshop(false);g.select(i)}}>
            <div>
              {v.name}
              <small>
                {v.style} · {d.garage.includes(i) ? 'Owned' : inr(v.price)}
              </small>
            </div>
            {i === d.bike ? <Check /> : !c.owns(i) ? <Lock /> : null}
          </button>
        ))}
      </aside>
      <div className="inspect">
        <MoveHorizontal /> Drag to rotate
      </div>
      <div className="garageBottom">
        <div className="paints">
        <div>
          <small>
            {owned
              ? (
                  <>
                    Rider gear:{' '}
                    {(['coat', 'helmet', 'pants', 'gloves', 'shoes'] as const).map((slot) => (
                      <button
                        key={slot}
                        style={{
                          display: 'inline',
                          padding: '2px 6px',
                          fontSize: '12px',
                          background: gearSlot === slot ? '#ffffff28' : 'transparent',
                        }}
                        onClick={() => setGearSlot(slot)}
                      >
                        {slot === 'coat' ? 'Jacket' : slot[0].toUpperCase() + slot.slice(1)}
                      </button>
                    ))}
                  </>
                )
              : 'Locked'}
          </small>
          {owned ? (
            <Swatches
              value={gearSlot === 'coat' ? d.coat : d.gear[gearSlot]}
              update={(i) => {
                if (gearSlot === 'coat') d.coat = i
                else d.gear[gearSlot] = i
                save()
              }}
            />
          ) : (
            <b>{inr(b.price)}</b>
          )}
        </div>
        </div>
        <div className="specs">
          <div>{(b.acceleration*(1+t.engine*.08)).toFixed(1)}<small>m/s²</small></div>
          <div>{(b.kmpl*(1+t.economy*.08)/(1+t.engine*.035)).toFixed(1)}<small>km/L</small></div>
          <div>
            {Math.round(b.hp * (1 + t.engine * 0.095))}
            <small>HP</small>
          </div>
          <div>
            {Math.round(b.top * (1 + t.engine * 0.02))}
            <small>KM/H</small>
          </div>
          <div>
            {b.mass}
            <small>KG</small>
          </div>
        </div>
        <div className="purchase">
          {msg&&<span role="status">{msg}</span>}
          {owned ? <>
          <button onClick={()=>g.go('character')}>Rider: {d.gender === 'female' ? 'Female' : 'Male'}</button>
          <button onClick={()=>{say("");setWorkshop(true)}}>Workshop</button>
          <button className="primary" onClick={()=>{if(c.equip(id)){save();g.go('drive')}}}>{id===d.bike?'Ride Bike':'Select & ride'}</button>
          </>:<button className="primary" onClick={()=>{if(c.purchase(id)){say("Purchased · "+b.name);save()}else say("Insufficient balance · need "+inr(b.price-d.balance))}}>Buy · {inr(b.price)}</button>}
        </div>
      </div>
      {workshop&&owned&&<div className="workshop">
        <header><h3>{b.name}</h3><Icon title="Close workshop" icon={X} on={()=>setWorkshop(false)}/></header>
        <b>{inr(d.balance)} · Paint {inr(15)}</b>
        <Swatches value={d.colors[id]} update={i=>{if(c.repaint(id,i)){say("Paint applied");save()}else if(i!==d.colors[id])say("Insufficient balance")}}/>
        <p role="status">{msg||"Choose a paid modification"}</p>
        {c.fullServiceCost(id) > 0 && (
          <button
            className="primary"
            onClick={() => {
              if (c.fullService(id)) {
                if (g.p.index === id) g.p.damage = 0
                save()
                say('Full service completed')
              } else say('Insufficient balance')
            }}
          >
            <div>
              Full Service
              <small>Restore all parts & body</small>
            </div>
            <b>{inr(c.fullServiceCost(id))}</b>
          </button>
        )}
        {wearParts.map((k: WearPart) => {
          const cond = Math.round(d.wear[id][k]),
            cost = c.partRepairCost(id, k)
          return (
            <button
              key={'wear-' + k}
              disabled={cost <= 0}
              onClick={() => {
                if (c.repairPart(id, k)) {
                  save()
                  say(parts[k][0] + ' serviced')
                } else say('Insufficient balance')
              }}
            >
              <div>
                {parts[k][0]} condition · {cond}%<small>Maintenance</small>
              </div>
              <b>{cost <= 0 ? 'GOOD' : inr(cost)}</b>
            </button>
          )
        })}
        {d.damage[id]>.01&&<button onClick={()=>{if(c.record('Repairs',-b.service)){d.damage[id]=0;if(g.p.index===id)g.p.damage=0;save();say("Repaired")}else say("Insufficient balance")}}>Repair body · {inr(b.service)}</button>}
        {(Object.keys(parts) as Part[]).map(k=><button key={k} disabled={t[k]>=3} onClick={()=>{if(c.upgrade(id,k)){say(parts[k][0]+" fitted");save()}else say("Insufficient balance")}}><div>{parts[k][0]} · {t[k]}/3<small>{parts[k][2]}</small></div><b>{t[k]>=3?"MAX":inr(priceOf(t,k))}</b></button>)}
      </div>}
    </div>
  )
}
function Hold({ code, children }: { code: string; children: React.ReactNode }) {
  return (
    <button
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        g.keys.add(code)
      }}
      onLostPointerCapture={() => g.keys.delete(code)}
      onPointerUp={() => g.keys.delete(code)}
      onPointerCancel={() => g.keys.delete(code)}
    >
      {children}
    </button>
  )
}
function HUD() {
  const p = g.p,
    c = g.career,
    d = c.data,
    j = c.job,
    q = c.target,
    W = icons[opt.weather]
  const near = q && dist(q.node, p) < 12
  const tired = d.status.energy < 20 || d.status.sleep < 20
  return (
    <div className={'hud' + (tired ? ' tired' : '')}>
      <div className="lefttop">
        <Icon title="Pause" icon={Pause} on={() => g.go('pause')} />
        <button className="readout" onClick={() => g.go('wallet')}>
          ₹{d.balance}
        </button>
        <button className="readout" onClick={() => g.go('settings')}>
          <W />
          {clock(d.hour)}
        </button>
      </div>
      <div className="tools">
        <Icon icon={Camera} title="Change camera" on={() => g.action('KeyC')} />
        <Icon icon={Lightbulb} title="Headlight" active={g.lights} on={() => g.action('KeyL')} />
        <Icon icon={RotateCcw} title="Recover" on={() => g.action('KeyR')} />
        <button className="mobile" onClick={() => g.action('KeyP')} title="Smartphone">
          <Smartphone />
          <kbd>P</kbd>
        </button>
      </div>
      {q && (
        <button className="jobbar" onClick={() => g.go('map')}>
          <Navigation />
          <div>
            <small>{j ? (j.loaded ? 'Drop off' : 'Pick up') : 'Navigate to'}</small>
            <b>{q.name}</b>
          </div>
          <div>
            <b>{metrics(c.remaining)}</b>
            <small>{duration(eta(c.remaining))} ETA</small>
          </div>
          {j?.loaded && <b className="orange">{duration(j.time)}</b>}
        </button>
      )}
      <div className="alerts">
        {p.fallen ? (
          <button onClick={() => g.action('KeyR')}>Recover bike · R</button>
        ) : near && j ? (
          <button onClick={() => g.action('KeyF')}>
            {p.speed >= 3
              ? 'Brake to a stop'
              : (j.loaded
                  ? j.kind === 'Food'
                    ? 'Deliver food'
                    : 'Drop off passenger'
                  : j.kind === 'Food'
                    ? 'Collect food'
                    : 'Pick up passenger') + ' · F'}
          </button>
        ) : nearbyPump(p)&&p.speed<3 ? <button onClick={()=>g.action("KeyF")}>Refuel · F</button> : nearbyHome(p)&&p.speed<3 ? <button onClick={()=>g.action("KeyF")}>Enter Home · F</button> : nearbyFood(p)&&p.speed<3 ? <button onClick={()=>g.action("KeyF")}>Eat / Drink · F</button> : !d.fuel[p.index]?<button onClick={()=>g.action("KeyR")}>Empty · Recover to petrol station · R</button> : d.status.energy<=0 ? <button onClick={()=>g.go("store")}>Exhausted · Open Store to recover</button> : c.noticeTime > 0 ? (
          <b>{c.message}</b>
        ) : (
          (d.showIntro || !!c.expires) &&
          !j && (
            <button onClick={() => g.action('KeyP')}>
              <Smartphone />
              {c.expires?'Incoming jobs · '+duration(Math.max(0,c.expires-performance.now())/1000):'Open your phone to find a job'} <kbd>P</kbd>
            </button>
          )
        )}
      </div>
      <button className="radar" aria-label="Open map" onClick={() => g.go('map')}>
        <MapView g={g} mini />
        <span>{region(p)}</span>
      </button>
      <div className="instruments">
        {boostKeys.map(k=>d.status.boosts[k]>0&&<div key={k} className="boost"><small>{boosts[k].name}</small><small>{duration(d.status.boosts[k])}</small></div>)}
        <div className="meters"><small>Fuel {d.fuel[p.index].toFixed(2)} L</small><meter low={.15} value={d.fuel[p.index]/p.spec.tank}/></div>
        <div className="meters"><small>Energy {Math.ceil(d.status.energy)}%</small><meter low={.2} optimum={.8} value={d.status.energy/100}/></div>
        <div className="meters"><small>Sleep {Math.ceil(d.status.sleep)}%</small><meter low={.2} optimum={.8} value={d.status.sleep/100}/></div>
        <div className="rpm">
          {Array.from({ length: 29 }, (_, i) => (
            <i
              key={i}
              style={{
                background: i / 29 < p.rpm / p.spec.rpm ? (i > 24 ? '#ff7b43' : '#cbfb39') : '#ffffff38',
              }}
            />
          ))}
        </div>
        <div>
          <strong>{String(Math.round(p.speed)).padStart(3, '0')}</strong>
          <small>KM/H</small>
          <b>{p.v < -0.1 ? 'R' : p.gear}</b>
        </div>
        <div>
          <small>{Math.round(p.rpm)} RPM</small>
          <small>{p.damage > 0.01 ? Math.round(p.damage * 100) + '% damage' : p.spec.name}</small>
        </div>
      </div>
      <div className="signals">
        <button
          className={g.indicator === -1 ? 'blink' : ''}
          onClick={() => g.action('KeyQ')}
          aria-label="Left indicator"
        >
          <ChevronLeft />
        </button>
        <button
          aria-label="Right indicator"
          className={g.indicator === 1 ? 'blink' : ''}
          onClick={() => g.action('KeyE')}
        >
          <ChevronRight />
        </button>
      </div>
      <div className="touch">
        <div>
          <Hold code="KeyA">
            <ChevronLeft />
          </Hold>
          <Hold code="KeyD">
            <ChevronRight />
          </Hold>
          <Hold code="KeyB">Back</Hold>
        </div>
        <div>
          <Hold code="Space">Rear</Hold>
          <Hold code="KeyS">Brake</Hold>
          <Hold code="KeyW">Gas</Hold>
        </div>
      </div>
    </div>
  )
}
function HomeInside() {
  const zone = g.homeZone
  return (
    <div className="hud">
      <div className="lefttop">
        <button className="readout" onClick={() => g.go('drive')}>
          Exit Home
        </button>
        <button className="readout" onClick={() => g.go('home')}>
          Sleep Menu
        </button>
      </div>
      <div className="alerts">
        {zone === 'bed' ? (
          <button onClick={() => g.go('home')}>Bed · Press F to Sleep</button>
        ) : zone === 'door' ? (
          <button onClick={() => g.go('drive')}>Front Door · Press F to Exit Home</button>
        ) : (
          <b>Rider Home · Walk with W A S D to Bed or Door</b>
        )}
      </div>
      <div className="touch">
        <div>
          <Hold code="KeyA">
            <ChevronLeft />
          </Hold>
          <Hold code="KeyD">
            <ChevronRight />
          </Hold>
        </div>
        <div>
          <Hold code="KeyS">Back</Hold>
          <Hold code="KeyW">Walk</Hold>
        </div>
      </div>
    </div>
  )
}
function App() {
  const [, draw] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    g.change = draw
  }, [])
  const page = g.page,
    cover = page === 'menu' || (!g.started && page !== 'garage' && page !== 'character' && page !== 'home_inside')
  return (
    <>
      <canvas id="view" style={{ visibility: cover ? 'hidden' : 'visible' }} />
      {cover && <div className="cover" />}
      {page === 'menu' || page === 'pause' ? (
        <Menu pause={page === 'pause'} />
      ) : page === 'tutorial' ? (
        <Tutorial />
      ) : page === 'garage' ? (
        <Garage />
      ) : page === 'character' ? (
        <CharacterSelect />
      ) : page === 'home_inside' ? (
        <HomeInside />
      ) : page === 'drive' ? (
        <HUD />
      ) : ['phone', 'Ride', 'Food', 'wallet','history','store','missions'].includes(page) ||
        (page === 'profile' && g.backstack.at(-1) === 'phone') ? (
        <Phone />
      ) : (
        <Overlay />
      )}
      <Analytics />
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

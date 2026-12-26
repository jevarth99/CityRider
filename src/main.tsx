import React, { useReducer, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Play,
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
import { settings as opt, Kind, metrics, duration, eta, fares } from './Career'
import { paint, bikes } from './MotorcyclePhysics'
import { region, dist } from './TerrainSystem'
import { places } from './NavigationSystem'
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
          <button className="primary" onClick={() => g.go('drive')}>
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
        {weather.map((v, i) => {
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
      <Slider
        name="Time of day"
        value={d.hour}
        max={23.99}
        show={clock(d.hour)}
        update={(v) => {
          d.hour = v
          g.lights = atmosphere(opt.weather, v).day < 0.45
        }}
      />
      <label className="check">
        <input
          type="checkbox"
          checked={opt.cycle}
          onChange={() => {
            opt.cycle = !opt.cycle
            g.change()
          }}
        />
        Day and night cycle
      </label>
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
    d = c.data
  return (
    <>
      <div className="balance">
        <small>{profile ? 'Rider level' : 'Wallet balance'}</small>
        <strong>{profile ? 'Level ' + c.level : '₹' + d.balance}</strong>
        {profile && (
          <p>
            {c.level < 4
              ? 2 - ((d.rides + d.orders) % 2) + ' more jobs to level up'
              : 'Premium rides unlocked'}
          </p>
        )}
      </div>
      <div className="rows">
        {(profile
          ? [
              ['Passenger rides', d.rides],
              ['Food deliveries', d.orders],
              ['Rating', d.rating.toFixed(2) + ' / 5'],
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
        <p className="note">
          Level 2 opens regional jobs. At level 3, destinations across the mountain pass and island join
          the full job pool. Free riding is always open.
        </p>
      ) : (
        <>
          <h4>Transactions</h4>
          <div className="rows">
            {d.history.map((e, i) => (
              <div key={i}>
                {e.desc}
                <b>
                  {e.amount < 0 ? '−' : '+'}₹{Math.abs(e.amount)}
                </b>
              </div>
            ))}
            <div>
              Starting balance<b>₹65</b>
            </div>
          </div>
        </>
      )}
    </>
  )
}
function MapPanel() {
  const c = g.career,
    j = c.job
  return (
    <>
      <Top name="City map" />
      <MapView g={g} />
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
          <b className="orange">F</b> Restaurant &nbsp; · &nbsp; White marker · You
        </span>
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
function Overlay() {
  const page = g.page
  return (
    <div className="veil">
      <section className={page === 'map' ? 'panel mapPanel' : 'panel'}>
        {page === 'map' ? (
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
            <button className="primary" onClick={() => g.fresh()}>
              Start New Game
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
      <h2>+₹{r.fare + r.bonus + r.tip}</h2>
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
          Balance<b>₹{g.career.data.balance}</b>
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
    j = c.job ?? c.offers[kind]!,
    food = j.kind === 'Food'
  return (
    <>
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
              c.accept(j, g.p)
              g.go('drive')
            }}
          >
            Accept {food ? 'Order' : 'Ride'}
          </button>
          <button
            className="text"
            onClick={() => {
              c.request(kind, g.p, true)
              g.change()
            }}
          >
            Reject & Find Next
          </button>
        </>
      )}
    </>
  )
}
function Phone() {
  const c = g.career,
    page = g.page
  const apps: [Page, IconType, string, string][] = [
    ['Ride', Moto, 'Rider', '#c6fc32'],
    ['Food', Utensils, 'Food', '#ff945e'],
    ['map', MapIcon, 'Map', '#7de1e4'],
    ['wallet', Wallet, 'Wallet', '#a69aff'],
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
              : page === 'wallet'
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
                    : 'Open Rider for a passenger request or Food for a delivery.'}
                </p>
                {c.job && (
                  <button className="primary" onClick={() => g.go(c.job!.kind)}>
                    View Job
                  </button>
                )}
              </div>
            </>
          ) : page === 'Ride' || page === 'Food' ? (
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
function Garage() {
  const c = g.career,
    d = c.data,
    id = g.selected,
    b = bikes[id],
    owned = d.garage.includes(id),
    pointer = useRef(0),
    cost = (1 + d.upgrade[id]) * 45
  function save() {
    if (g.started || g.save.available) g.persist()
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
          <button key={i} className={id === i ? 'selected' : ''} onClick={() => g.select(i)}>
            <div>
              {v.name}
              <small>
                {v.style} · {d.garage.includes(i) ? 'Owned' : '₹' + v.price}
              </small>
            </div>
            {i === d.bike ? <Check /> : v.level > c.level ? <Lock /> : null}
          </button>
        ))}
      </aside>
      <div className="inspect">
        <MoveHorizontal /> Drag to rotate
      </div>
      <div className="garageBottom">
        <div className="paints">
          <div>
            <small>Bike paint</small>
            <Swatches
              value={d.colors[id]}
              update={(i) => {
                d.colors[id] = i
                g.select(id)
                save()
              }}
            />
          </div>
          <div>
            <small>Rider jacket</small>
            <Swatches
              value={d.coat}
              update={(i) => {
                d.coat = i
                save()
              }}
            />
          </div>
        </div>
        <div className="specs">
          <div>
            {Math.round(b.hp * (1 + d.upgrade[id] * 0.095))}
            <small>HP</small>
          </div>
          <div>
            {Math.round(b.top * (1 + d.upgrade[id] * 0.02))}
            <small>KM/H</small>
          </div>
          <div>
            {b.mass}
            <small>KG</small>
          </div>
        </div>
        <div className="purchase">
          {owned && (
            <button
              disabled={d.upgrade[id] === 3 || d.balance < cost}
              onClick={() => {
                c.purchase(id)
                c.upgrade()
                save()
              }}
            >
              {d.upgrade[id] === 3 ? 'Engine maxed' : 'Engine +1 · ₹' + cost}
            </button>
          )}
          {owned && g.p.damage > 0.01 && id === d.bike && (
            <button
              disabled={d.balance < 5}
              onClick={() => {
                c.record('Bike repairs', -5)
                g.p.damage = 0
                save()
              }}
            >
              Repair · ₹5
            </button>
          )}
          <button
            className="primary"
            disabled={!owned && (c.level < b.level || d.balance < b.price)}
            onClick={() => {
              if (c.purchase(id)) {
                save()
                if (owned) g.go('drive')
              }
            }}
          >
            {owned
              ? 'Ride Bike'
              : c.level < b.level
                ? 'Unlock at level ' + b.level
                : 'Buy · ₹' + b.price}
          </button>
        </div>
      </div>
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
  return (
    <div className="hud">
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
          {j?.kind === 'Food' && j.loaded && <b className="orange">{duration(j.time)}</b>}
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
        ) : c.noticeTime > 0 ? (
          <b>{c.message}</b>
        ) : (
          d.showIntro &&
          !j && (
            <button onClick={() => g.action('KeyP')}>
              <Smartphone />
              Open your phone to find a job <kbd>P</kbd>
            </button>
          )
        )}
      </div>
      <button className="radar" aria-label="Open map" onClick={() => g.go('map')}>
        <MapView g={g} mini />
        <span>{region(p)}</span>
      </button>
      <div className="instruments">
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
function App() {
  const [, draw] = useReducer((n) => n + 1, 0)
  useEffect(() => {
    g.change = draw
  }, [])
  const page = g.page,
    cover = page === 'menu' || (!g.started && page !== 'garage')
  return (
    <>
      <canvas id="view" style={{ visibility: cover ? 'hidden' : 'visible' }} />
      {cover && <div className="cover" />}
      {page === 'menu' || page === 'pause' ? (
        <Menu pause={page === 'pause'} />
      ) : page === 'garage' ? (
        <Garage />
      ) : page === 'drive' ? (
        <HUD />
      ) : ['phone', 'Ride', 'Food', 'wallet'].includes(page) ||
        (page === 'profile' && g.backstack.at(-1) === 'phone') ? (
        <Phone />
      ) : (
        <Overlay />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

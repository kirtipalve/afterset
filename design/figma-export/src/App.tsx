import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, FormEvent, ReactNode } from 'react'

export type AftersetScreen = 'landing' | 'signin' | 'onboarding' | 'home' | 'diary' | 'stats' | 'settings' | 'profile'
export type AftersetShow = {
  id: string
  artist: string
  date: string
  city: string
  venue?: string
  dateLabel?: string
  image?: string
  title?: string
  color?: string
  size?: number
  rating?: number
  favourite?: boolean
  status: 'attended' | 'going' | 'wishlist'
}
export type AftersetProps = {
  initialScreen?: AftersetScreen
  initialName?: string
  initialShows?: readonly AftersetShow[]
  initialDiaryView?: 'grid' | 'timeline' | 'calendar'
  assetPathPrefix?: string
  ambientAudioSrc?: string
  onGoogleSignIn?: () => void | Promise<void>
  onNavigate?: (screen: AftersetScreen) => void
  onShowsChange?: (shows: AftersetShow[]) => void
  onDisplayNameChange?: (name: string) => void
}

const artwork = {
  jamie: '5c97a04b06bfed8e.png', glasto: '30001d658c38f407.png', kay: 'f051abc24af9b1b7.png',
  dek: '72521bc7742102fb.png', fred: '87d29ebc1bd86e2c.png', fka: '49de39af1b071106.png',
  floating: '21bcb11f961ed18b.png', four: 'd17d43ee61b79f06.png', bicep: 'a367a99c112291a3.png', overmono: '68a7596d25c4ec11.png',
}
const fixture: AftersetShow[] = [
  { id: 'fred', artist: 'Fred again..', date: '2026-06-06', dateLabel: '06 Jun', city: 'London', venue: 'The O2', title: 'fred again..', color: '#fff0df', rating: 5, favourite: true, status: 'attended', image: artwork.fred },
  { id: 'fka', artist: 'FKA twigs', date: '2026-05-28', city: 'London', venue: 'Alexandra Palace', title: 'EUSEXUA', color: '#f0e3f0', rating: 5, favourite: true, status: 'attended', image: artwork.fka },
  { id: 'floating', artist: 'Floating Points', date: '2026-05-16', city: 'London', venue: 'Printworks', title: 'FLOATING POINTS', color: '#dbffd9', size: 24, rating: 4, status: 'attended', image: artwork.floating },
  { id: 'four', artist: 'Four Tet', date: '2026-05-09', city: 'London', venue: 'Troxy', title: 'FOUR TET', color: '#ffdab5', rating: 4, status: 'attended', image: artwork.four },
  { id: 'bicep', artist: 'Bicep', date: '2026-04-18', city: 'London', rating: 4, status: 'attended', image: artwork.bicep },
  { id: 'overmono', artist: 'Overmono', date: '2026-04-02', city: 'London', rating: 4, status: 'attended', image: artwork.overmono },
  { id: 'kay', artist: 'Kaytranada', date: '2026-07-03', city: 'London', venue: 'Gunnersbury Park', title: 'KAYTRANADA', size: 22, color: '#ffc5a6', status: 'going', image: artwork.kay },
  { id: 'dek', artist: 'Dekmantel', date: '2026-07-29', dateLabel: '29 Jul–2 Aug', city: 'Amsterdam', venue: 'Amsterdamse Bos', title: 'DEKMANTEL', color: '#c7d9ff', status: 'going', image: artwork.dek },
  { id: 'jamie', artist: 'Jamie xx', date: '2026-06-19', city: 'London', venue: 'Alexandra Palace', title: 'JAMIE XX', color: '#ddf090', status: 'going', image: artwork.jamie },
  { id: 'glasto', artist: 'Glastonbury', date: '2026-06-24', dateLabel: '24–28 Jun', city: 'Pilton', venue: 'Worthy Farm', title: 'GLASTONBURY', size: 22, color: '#fde6a9', status: 'going', image: artwork.glasto },
  { id: 'glasto-25', artist: 'Glastonbury', date: '2025-06-24', dateLabel: '24–28 Jun', city: 'Pilton', status: 'attended', image: artwork.glasto },
  { id: 'bicep-25', artist: 'Bicep', date: '2025-04-18', city: 'London', rating: 4, status: 'attended', image: artwork.bicep },
  { id: 'overmono-25', artist: 'Overmono', date: '2025-04-02', city: 'London', rating: 4, status: 'attended', image: artwork.overmono },
  { id: 'four-25', artist: 'Four Tet', date: '2025-05-09', city: 'London', rating: 4, status: 'attended', image: artwork.four },
]
const archive = [
  ['JAMIE XX', artwork.jamie, '#e6f3a8', 29, 15, false],
  ['GLASTONBURY', artwork.glasto, '#f9d594', 23, 2, true],
  ['FRED AGAIN..', artwork.fred, '#fae5ce', 23, 24, false],
  ['EUSEXUA', artwork.fka, '#fed8ee', 29, 0, false],
  ['DEKMANTEL', artwork.dek, '#d9d6fc', 29, 13, true],
  ['FLOATING POINTS', artwork.floating, '#dbffd9', 19, 27, false],
] as const
const icon = {
  wave: '0a09ba8ebbce717d.svg', sideWave: '63cdde67c94155ce.svg', log: '7421cc10ff3eec41.svg',
  home: '02ecbbd525de69b9.svg', diary: 'a459265f72ec9822.svg', stats: 'cf7d34e311648489.svg',
  settings: '8853d8c411c41197.svg', profile: '42ee6c72f10aaea0.svg', portrait: 'fa764d69ac48626c.png',
  search: '64e270e2379e406d.svg', filter: 'c09dfcab9c40ec5f.svg', grid: 'fae0d61935fb3a5d.svg',
  gridOff: '4b364f07fce18298.svg', timeline: 'e390829c04816ae8.svg',
  calendar: 'b21e882465054643.svg', calendarOn: '4586a7b8aa4e34ca.svg',
}
const light = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[9px] border border-[#8dafb991] bg-[#f0f5f4] px-3.5 text-[13px] font-heavy font-extrabold whitespace-nowrap text-[#2b2130] transition-colors duration-180 hover:border-[#e8a6c484] hover:bg-[#f6dde9]'
const dark = 'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg border border-[#49404d] bg-[#252027] px-3.5 font-strong text-[13px] font-bold whitespace-nowrap text-ink hover:bg-[#342a38]'
const field = 'min-h-11 w-full rounded-lg bg-[#121e2b] px-3.5 text-sm text-ink outline-offset-[-2px]'
const sec = 'font-heavy text-[24px] font-extrabold leading-[1.25] tracking-[-.25px] lg:text-[25px]'
const toolbar = 'grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-panel aria-pressed:bg-panel'
const format = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('en-GB', options)
const toDate = (date: string) => new Date(`${date}T12:00:00`)
const isoDay = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
const shortDate = (show: AftersetShow) => show.dateLabel || format(toDate(show.date), { day: 'numeric', month: 'short' })
const diaryDate = (show: AftersetShow) => show.dateLabel || format(toDate(show.date), { day: '2-digit', month: 'short' })
const venueLabel = (show: AftersetShow) => [show.venue, show.city].filter(Boolean).join(', ')
const orderDate = (a: AftersetShow, b: AftersetShow) => a.date.localeCompare(b.date)
const isImageUrl = (file: string) => /^(https?:|data:|blob:|\/)/.test(file)
const source = (prefix: string, file: string) => isImageUrl(file) ? file : `${prefix.replace(/\/$/, '')}/${file}`

function Image({ prefix, file, className, fallback, eager }: { prefix: string; file?: string; className?: string; fallback?: string; eager?: boolean }) {
  const [failed, setFailed] = useState<string>()
  const url = file && source(prefix, file)
  if (!url || failed === url) return fallback ? <span className={`grid place-items-center bg-panel px-2 text-center text-sm text-muted ${className ?? ''}`}>{fallback}</span> : null
  return <img alt="" src={url} loading={eager ? 'eager' : undefined} className={className} onError={() => setFailed(url)} />
}

const auraX = [
  [0,75.6,130.943,151.2,130.943,75.6,0,-75.6,-130.943,-151.2,-130.943,-75.6,0],
  [0,-55.652,-131.365,-206.85,-261.882,-281.715,-261.035,-205.382,-129.67,-54.185,.847,20.68,0],
  [0,-19.408,1.695,57.655,133.477,208.845,263.565,282.973,261.87,205.91,130.087,54.719,0],
]
const auraY = [
  [0,-12.058,-45,-90,-135,-167.942,-180,-167.942,-135,-90,-45,-12.058,0],
  [0,-32.757,-44.562,-32.253,.874,45.941,90.872,123.629,135.435,123.125,89.999,44.932,0],
  [0,45.132,89.994,122.565,134.118,121.556,88.247,43.115,-1.747,-34.318,-45.871,-33.309,0],
]
const glows = [
  { rgb: '53 107 184', public: [13.96,-33.33,107.64,161.11,.73], home: [19.03,-60.1,93.75,164.53,.72], motion: '22:2486' },
  { rgb: '38 135 138', public: [-35.42,5.89,101.39,140,.61], home: [-25.14,-68.97,75,158.13,.46], motion: '22:2513' },
  { rgb: '102 140 220', public: [37.85,-21.56,69.44,134.44,.34], home: [51.81,-70.2,68.75,151.97,.37], motion: '22:2540' },
]
const publicVeil = 'linear-gradient(180deg,#1019242e 0%,#10192405 27%,#1019240f 58%,#1019244f 100%)'
const homeVeil = 'linear-gradient(180deg,transparent 0%,#10192405 36%,#101924f2 85%,#101924 100%)'

function Aura({ home, reveal }: { home?: boolean; reveal?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const desktop = matchMedia('(min-width: 1024px)')
    const mobile = matchMedia('(max-width: 639px)')
    let animations: Animation[] = []
    const sync = () => {
      animations.forEach(animation => animation.cancel())
      animations = []
      if (reduced.matches || (home && (desktop.matches || reveal))) return
      const sx = home ? (mobile.matches ? .16766 : .33016) : 1
      const sy = home ? (mobile.matches ? .29067 : .38667) : 1
      ref.current?.querySelectorAll('[data-aura-layer]').forEach((layer, i) => {
        animations.push(layer.animate(auraX[i].map((x, k) => ({ translate: `${x * sx}px ${auraY[i][k] * sy}px`, offset: k / 12 })), { duration: 18000, iterations: Infinity, fill: 'both' }))
      })
    }
    sync()
    const queries = [reduced, desktop, mobile]
    queries.forEach(query => query.addEventListener('change', sync))
    return () => {
      queries.forEach(query => query.removeEventListener('change', sync))
      animations.forEach(animation => animation.cancel())
    }
  }, [home, reveal])
  return <div ref={ref} aria-hidden="true" data-reveal-motion={reveal ? '34:1168' : undefined}
    className={`pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${home ? 'h-[218px] sm:h-[290px] lg:h-[340px]' : 'h-full'}`}>
    {glows.map(glow => {
      const [left, top, width, height, alpha] = home ? glow.home : glow.public
      const tone = (a: number) => `rgb(${glow.rgb} / ${a})`
      return <div key={glow.motion} data-aura-layer="" data-home-motion={home && !reveal ? glow.motion : undefined} className="absolute"
        style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%`, backgroundImage: `radial-gradient(ellipse closest-side, ${tone(alpha)}, ${tone(alpha * .66)} 43%, ${tone(alpha * .2)} 75%, ${tone(0)})` }} />
    })}
    <div className="absolute inset-0" style={{ backgroundImage: home ? homeVeil : publicVeil }} />
  </div>
}

function Archive({ prefix }: { prefix: string }) {
  return <section aria-label="The live archive" className="mx-auto mt-[clamp(44px,5.7vw,82px)] grid w-full max-w-[1308px] grid-cols-2 gap-4 [container-type:inline-size] min-[500px]:grid-cols-3 lg:grid-cols-6 lg:gap-[1.45%]">
    {archive.map(([title, image, color, fontSize, offset, festival], i) => <figure key={title}
      className="group relative aspect-[202/254] overflow-hidden rounded-lg bg-panel lg:mt-(--offset)"
      style={{ '--offset': `${offset}px`, '--poster-size': `${fontSize / 13.08}cqw`, color } as CSSProperties}>
      <Image prefix={prefix} file={image} fallback="Artwork unavailable" eager className="absolute inset-0 size-full object-cover transition-transform duration-180 ease-out group-hover:-translate-y-[.42%] group-hover:scale-[1.02083]" />
      <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-[#1413160a] to-[#141316d1]" />
      <figcaption className="absolute inset-x-[6.4%] inset-y-[5%] flex flex-col justify-between font-strong font-bold">
        <span className="text-[9px] tracking-[1.08px] whitespace-pre">{`LIVE ARCHIVE   /   0${i + 1}`}</span>
        <span><strong className="block font-heavy text-[clamp(13px,var(--poster-size),29px)] leading-none font-extrabold">{title}</strong>
          <span className="mt-0.5 block text-[8px] tracking-[.8px]">{festival ? 'FESTIVAL EDITION' : 'AFTERSET LIVE SERIES'}</span></span>
      </figcaption>
    </figure>)}
  </section>
}

function Stars({ rating }: { rating?: number }) {
  return rating ? <span className="shrink-0 font-symbols text-[11px] tracking-[.3px] text-ice" aria-label={`${rating} out of 5 stars`}>{'★'.repeat(rating)}{'☆'.repeat(5 - rating)}</span> : null
}

function Poster({ show, prefix, variant, number }: { show: AftersetShow; prefix: string; variant: 'upcoming' | 'recent' | 'grid' | 'timeline'; number?: number }) {
  const landscape = variant === 'upcoming' || variant === 'recent'
  return <div className={`relative isolate overflow-hidden rounded-[7px] bg-panel ${variant === 'upcoming' ? 'aspect-[240/126] sm:max-lg:aspect-[144/98]' : variant === 'recent' ? 'aspect-[170/91] sm:max-lg:aspect-[144/112] lg:aspect-[240/134]' : variant === 'timeline' ? 'aspect-square w-16 shrink-0' : 'aspect-[185/242] rounded-[5px]'}`}>
    <Image prefix={prefix} file={show.image} eager className="absolute inset-0 size-full object-cover transition-transform duration-180 ease-out group-hover:-translate-y-[.42%] group-hover:scale-[1.02083] group-focus-visible:scale-[1.02083]" fallback="Artwork unavailable" />
    {landscape && <>
      <div className="absolute inset-0 bg-linear-to-b from-[#14131612] to-[#141316c9]" />
      <span className="absolute inset-x-[11px] top-[10px] hidden font-strong text-[8px] font-bold tracking-[.7px] lg:block" style={{ color: show.color }}>{variant === 'upcoming' ? 'LIVE SERIES' : 'AFTERSET ARCHIVE'} &nbsp;/&nbsp; {String(number ?? 1).padStart(2, '0')}</span>
      <span className="absolute inset-x-2 bottom-2 font-heavy text-[13px] leading-tight font-extrabold tracking-[-.01em] lg:inset-x-[11px] lg:bottom-3 lg:text-(length:--show-size)" style={{ color: show.color, '--show-size': `${show.size ?? 28}px` } as CSSProperties}>{show.title || show.artist}</span>
    </>}
  </div>
}

function ShowCard({ show, prefix, variant, index, revealId, open, relative }: { show: AftersetShow; prefix: string; variant: 'upcoming' | 'recent' | 'grid' | 'timeline'; index?: number; revealId?: string; open: (show: AftersetShow) => void; relative?: string }) {
  const timeline = variant === 'timeline'
  const upcoming = variant === 'upcoming'
  return <button type="button" onClick={() => open(show)} data-reveal-motion={revealId}
    className={`group min-w-0 cursor-pointer text-left font-strong font-bold ${timeline ? 'flex w-full items-center gap-4 rounded-lg bg-panel p-3' : 'block w-full rounded-[7px]'}`}>
    <Poster show={show} prefix={prefix} variant={variant} number={(index ?? 0) + 1} />
    {upcoming ? <div className="mt-1 space-y-0.5">
      <div className="flex flex-wrap items-center gap-x-2 text-[13px] tracking-[.35px]"><time dateTime={show.date}>{shortDate(show)}</time>{relative && <span className="text-[11px] tracking-normal text-ice">{relative}</span>}</div>
      <div className="font-regular text-[11px] font-normal tracking-[-.1px] text-muted">{venueLabel(show)}</div>
      <div className="text-[14px] tracking-[-.14px]">{show.artist}</div>
    </div> : <div className={timeline ? 'min-w-0 flex-1' : 'mt-1.5'}>
      <div className={`flex flex-wrap items-center justify-between gap-x-1 text-[14px] leading-tight tracking-[-.14px] ${variant === 'recent' ? 'lg:text-[15px]' : ''}`}><span>{show.artist}</span>{variant !== 'recent' && <Stars rating={show.rating} />}</div>
      <div className="mt-0.5 font-regular text-[11px] font-normal tracking-[.4px] text-muted"><time dateTime={show.date}>{diaryDate(show)}</time> · {variant === 'recent' ? <><span className="hidden lg:inline">{show.venue && `${show.venue}, `}</span>{show.city}</> : show.city}</div>
      {variant === 'recent' && <Stars rating={show.rating} />}
    </div>}
  </button>
}

const navItems = ['home', 'diary', 'stats', 'settings', 'profile'] as const
const nameOf = (word: string) => word.slice(0, 1).toUpperCase() + word.slice(1)
type Navigate = (screen: AftersetScreen) => void
function Navigation({ prefix, screen, go, reveal }: { prefix: string; screen: AftersetScreen; go: Navigate; reveal: boolean }) {
  return <nav aria-label="Afterset" data-reveal-motion={reveal ? '34:1416' : undefined}
    className="group fixed inset-x-0 bottom-0 z-20 flex h-[calc(68px+env(safe-area-inset-bottom))] bg-[#131f2b] pb-[env(safe-area-inset-bottom)] sm:inset-y-0 sm:right-auto sm:h-dvh sm:w-16 sm:flex-col sm:overflow-hidden sm:pt-5 sm:pb-4 lg:transition-[width] lg:duration-250 lg:ease-out lg:focus-within:w-[180px] lg:hover:w-[180px]">
    <div className="mb-5 ml-5 hidden h-9 shrink-0 items-center gap-3 sm:flex"><picture className="shrink-0"><source media="(min-width: 1024px)" srcSet={source(prefix, icon.sideWave)} /><img alt="" src={source(prefix, icon.wave)} /></picture><span className="font-heavy text-[20px] font-extrabold opacity-0 transition-opacity lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">afterset</span></div>
    {navItems.map(item => <button key={item} type="button" aria-label={nameOf(item)} aria-current={screen === item ? 'page' : undefined} onClick={() => go(item)}
      className={`${item === 'settings' ? 'hidden sm:mt-auto sm:flex' : 'flex'} group/nav relative min-h-11 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-[7px] aria-[current=page]:bg-[#302634] sm:mx-2.5 sm:my-1 sm:flex-none sm:flex-row sm:justify-start sm:gap-4 sm:rounded-lg sm:pl-3 lg:aria-[current=page]:bg-transparent`}>
      {screen === item && <span aria-hidden="true" data-reveal-motion={reveal ? '34:1417' : undefined} className="absolute -left-2.5 hidden h-6 w-[3px] rounded-r bg-ice lg:block" />}
      {item === 'profile' ? <><Image prefix={prefix} file={icon.profile} className="sm:hidden" /><Image prefix={prefix} file={icon.portrait} fallback="N" className="hidden size-[30px] rounded-full object-cover sm:block sm:-ml-[5px]" /></> : <Image prefix={prefix} file={icon[item]} className="shrink-0" />}
      <span className="font-strong text-[10px] font-bold tracking-[.7px] text-muted group-aria-[current=page]/nav:text-ice sm:opacity-0 lg:text-[14px] lg:tracking-normal lg:transition-opacity lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">{nameOf(item)}</span>
    </button>)}
  </nav>
}

function Orbit({ prefix, reveal }: { prefix: string; reveal: boolean }) {
  return <div aria-hidden="true" data-reveal-motion={reveal ? '34:1276' : undefined} data-home-motion={reveal ? undefined : '2:140'} className="pointer-events-none absolute right-[134px] top-3 hidden h-[160px] w-[278px] overflow-hidden lg:block">
    {reveal ? <Image prefix={prefix} file="1a4e387d1dbb2438.svg" /> : <>
      <Image prefix={prefix} file="bdce98906de7423e.svg" className="absolute -top-[23.9px] left-[4.95px] max-w-none" />
      <Image prefix={prefix} file="c575d1bf298fdad0.svg" className="absolute top-[47px] left-[215px]" />
      <Image prefix={prefix} file="cfbb133f59aa7428.svg" className="absolute top-[104.5px] left-[63.5px]" />
      <span className="absolute top-[76px] left-[234px]" data-home-motion="22:2577"><Image prefix={prefix} file="d36aed5adf8e94e7.svg" /></span>
    </>}
  </div>
}

function LogButton({ prefix, onClick, revealId }: { prefix: string; onClick: () => void; revealId?: string }) {
  return <button type="button" data-reveal-motion={revealId} onClick={onClick} className={`${light} w-[130px] shrink-0`}><Image prefix={prefix} file={icon.log} />Log a show</button>
}

function Metrics({ metrics, revealId }: { metrics: number[]; revealId?: string }) {
  return <dl data-reveal-motion={revealId} className="flex gap-8 sm:gap-10 lg:gap-[34px]">
    {['Shows', 'Artists', 'Cities'].map((label, i) => <div key={label} className="flex min-w-[46px] flex-col-reverse">
      <dt className="font-strong text-[11px] font-bold tracking-[.6px] text-muted lg:font-regular lg:text-xs lg:font-normal lg:tracking-[-.12px]">{label}</dt>
      <dd className="font-strong text-[25px] leading-tight font-bold lg:text-[29px]">{metrics[i]}</dd>
    </div>)}
  </dl>
}

function Home({ name, prefix, go, open, log, shows, metrics, reveal }: {
  name: string; prefix: string; go: Navigate; open: (show: AftersetShow) => void; log: () => void; shows: AftersetShow[]; metrics: number[]; reveal: boolean
}) {
  const now = new Date()
  const upcoming = shows.filter(show => show.status === 'going').sort(orderDate).slice(0, 4)
  const recent = shows.filter(show => show.status === 'attended').sort((a, b) => orderDate(b, a)).slice(0, 4)
  const rid = (id: string) => reveal ? `34:${id}` : undefined
  const nextMilestone = (Math.floor(metrics[0] / 10) + 1) * 10
  const still = upcoming[0]
  const insights = [
    ['ON THIS DAY', 'Bicep at Field Day', '12 June 2024 · London'],
    ['STILL GOING?', still ? `${still.artist}${still.venue ? ` at ${still.venue}` : ''}` : 'No upcoming shows', still ? 'Confirm attendance →' : 'Log a show to make plans.'],
    ['PERSONAL MILESTONE', `${metrics[0]} shows logged`, metrics[0] === 48 ? 'Two more to reach 50.' : `${nextMilestone - metrics[0]} more to reach ${nextMilestone}.`],
  ]
  return <div data-node-id={reveal ? '34:1166' : '2:21'} className="space-y-6 sm:space-y-12 lg:space-y-5">
    <header className="relative mb-9 sm:mb-11 lg:mb-5 lg:min-h-[174px]">
      <time data-reveal-motion={rid('1254')} dateTime={isoDay(now)} className="block font-strong text-[11px] font-bold tracking-[.77px] text-ice uppercase">{format(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</time>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-2 sm:mt-4 lg:mt-1 lg:items-start">
        <h1 data-reveal-motion={rid('1255')} className="min-w-0 font-heavy text-[clamp(30px,11vw,43px)] leading-[1.1] font-extrabold tracking-[-.05em] break-words sm:text-[55px] lg:text-[64px] lg:leading-[1.3]">Hey, {name.trim().split(/\s+/)[0] || 'Noor'}.</h1>
        <LogButton prefix={prefix} onClick={log} revealId={rid('1256')} />
      </div>
      <div className="mt-4 sm:mt-2 lg:mt-0"><Metrics metrics={metrics} revealId={rid('1257')} /></div>
      <Orbit prefix={prefix} reveal={reveal} />
    </header>
    <section aria-label="Coming up">
      <h2 data-reveal-motion={rid('1318')} className={`${sec} mb-2.5 lg:mb-[13px]`}>Coming up</h2>
      {upcoming.length ? <div className="grid grid-cols-2 gap-x-2.5 gap-y-1.5 sm:grid-cols-4 sm:gap-x-[18px] lg:gap-x-6">
        {upcoming.map((show, i) => {
          const days = Math.round((toDate(show.date).getTime() - toDate(isoDay(now)).getTime()) / 86400000)
          return <ShowCard key={show.id} prefix={prefix} show={show} variant="upcoming" index={i} open={open} revealId={rid(['1321','1332','1342','1352'][i])}
            relative={i === 0 && days >= 0 && days <= 14 ? (days === 0 ? 'Today' : `In ${days} ${days === 1 ? 'day' : 'days'}`) : undefined} />
        })}
      </div> : <p className="text-sm text-muted">No upcoming shows yet.</p>}
    </section>
    <section aria-label="Recently attended">
      <div data-reveal-motion={rid('1363')} className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
        <h2 className={sec}>Recently attended</h2>
        <button type="button" className="min-h-11 cursor-pointer font-strong text-[12px] font-bold text-ice hover:underline" onClick={() => go('diary')}>Open diary ↗</button>
      </div>
      {recent.length ? <div className="grid grid-cols-2 gap-x-2.5 gap-y-4 sm:grid-cols-4 sm:gap-x-[18px] lg:gap-x-6">
        {recent.map((show, i) => <ShowCard key={show.id} prefix={prefix} show={show} variant="recent" index={i} open={open} revealId={rid(['1367','1376','1385','1394'][i])} />)}
      </div> : <p className="text-sm text-muted">No attended shows yet.</p>}
    </section>
    <section aria-label="Diary highlights" className="grid gap-4 sm:grid-cols-3 lg:gap-6">
      {insights.map(([label, title, note], i) => {
        const content = <><span className="hidden font-strong text-[10px] font-bold tracking-[.55px] text-ice lg:block">{label}</span>
          <span className="font-strong text-[15px] font-bold lg:hidden">{label === 'ON THIS DAY' ? 'On this day' : label === 'STILL GOING?' ? 'Still going?' : 'Personal milestone'}</span>
          <span className="hidden font-strong text-[19px] font-bold lg:mt-2 lg:block">{title}</span>
          <span className="font-regular text-[12px] text-muted lg:mt-1"><span className="lg:hidden">{i === 0 ? 'Bicep at Field Day · 2024' : i === 1 && still ? `Confirm ${still.artist} →` : i === 2 ? title : note}</span><span className="hidden lg:inline">{note}</span></span></>
        const classes = 'flex min-h-[76px] flex-col justify-center rounded-[10px] bg-[#27222c] px-4 py-3 text-left lg:min-h-[126px] lg:justify-start lg:bg-panel lg:py-4'
        return i === 1 && still ? <button key={label} type="button" data-reveal-motion={rid('1408')} onClick={() => open(still)} className={`${classes} cursor-pointer hover:bg-[#342a38]`}>{content}</button>
          : <article key={label} data-reveal-motion={rid(i === 0 ? '1404' : '1412')} className={classes}>{content}</article>
      })}
    </section>
  </div>
}

type DiaryView = NonNullable<AftersetProps['initialDiaryView']>
type DiaryTab = 'All shows' | 'Favourites' | 'Lists' | 'Want to see'
type Filters = { year: string; city: string; artist: string; venue: string; rating: string }
const emptyFilters: Filters = { year: '', city: '', artist: '', venue: '', rating: '' }
const tabs: DiaryTab[] = ['All shows', 'Favourites', 'Lists', 'Want to see']
const views = ['grid', 'timeline', 'calendar'] as const

function Calendar({ month, setMonth, shows, open }: { month: Date; setMonth: (date: Date) => void; shows: AftersetShow[]; open: (show: AftersetShow) => void }) {
  const start = (new Date(month.getFullYear(), month.getMonth(), 1).getDay() + 6) % 7
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const monthLabel = format(month, { month: 'long', year: 'numeric' })
  return <section aria-label="Diary calendar" className="mt-8 lg:mt-12">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
      <div className="flex items-center gap-1">
        <button className={toolbar} aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}>‹</button>
        <h2 className="font-heavy text-[20px] font-extrabold lg:text-[23px]" aria-live="polite">{monthLabel}</h2>
        <button className={toolbar} aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}>›</button>
      </div>
      <span className="font-strong text-[10px] font-bold tracking-[.6px] text-ice">ATTENDED ● &nbsp; GOING ◇</span>
    </div>
    <div className="grid grid-cols-7 gap-1">
      {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => <span key={day} className="p-1 text-center font-strong text-[11px] font-bold text-muted sm:px-2 sm:text-left">{day}</span>)}
      {Array.from({ length: Math.ceil((count + start) / 7) * 7 }, (_, i) => {
        const day = new Date(month.getFullYear(), month.getMonth(), i - start + 1)
        const iso = isoDay(day)
        const entries = shows.filter(show => show.date === iso)
        return <div key={iso} className={`min-h-14 min-w-0 rounded-[5px] sm:min-h-[75px] ${entries.length ? 'bg-[#342a38]' : 'bg-panel'} ${day.getMonth() !== month.getMonth() ? 'text-muted' : ''}`}>
          <time dateTime={iso} className="block px-1 pt-1 font-strong text-xs font-bold sm:px-2 sm:pt-2">{day.getDate()}</time>
          {entries.map(show => <button key={show.id} type="button" onClick={() => open(show)} aria-label={`${show.artist}, ${format(day, { day: 'numeric', month: 'long' })}, ${show.status}`}
            className="block min-h-11 w-full cursor-pointer break-words px-1 text-left font-strong text-[10px] font-bold text-ice hover:underline sm:px-2 sm:text-[12px]">{show.artist}</button>)}
        </div>
      })}
    </div>
    {!shows.some(show => show.date.startsWith(isoDay(month).slice(0, 7))) && <p className="mt-4 text-sm text-muted">No matching shows this month.</p>}
  </section>
}

function Diary({ prefix, shows, view, setView, log, open, month, setMonth, lists }: {
  prefix: string; shows: AftersetShow[]; view: DiaryView; setView: (view: DiaryView) => void; log: () => void;
  open: (show: AftersetShow) => void; month: Date; setMonth: (month: Date) => void; lists: Record<string, string[]>
}) {
  const [tab, setTab] = useState<DiaryTab>('All shows')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const [filterOpen, setFilterOpen] = useState(false)
  const [list, setList] = useState('')
  const activeFilters = (Object.keys(filters) as (keyof Filters)[]).filter(key => filters[key])
  const visible = shows.filter(show => {
    if (tab === 'Favourites' && !show.favourite) return false
    if (tab === 'Want to see' && show.status !== 'wishlist' && show.status !== 'going') return false
    if (tab === 'Lists' && list && !lists[list]?.includes(show.id)) return false
    return [show.artist, show.city, show.venue, show.title].join(' ').toLowerCase().includes(query.trim().toLowerCase())
      && (!filters.city || show.city === filters.city) && (!filters.venue || show.venue === filters.venue)
      && (!filters.artist || show.artist === filters.artist) && (!filters.year || show.date.startsWith(filters.year))
      && (!filters.rating || show.rating === Number(filters.rating))
  })
  const years = [...new Set(visible.map(show => show.date.slice(0, 4)))].sort().reverse()
  const chooseTab = (item: DiaryTab) => { setTab(item); setList(''); if (view === 'calendar') setView('grid') }
  const filterOptions: Record<keyof Filters, string[]> = {
    year: [...new Set(shows.map(show => show.date.slice(0, 4)))].sort().reverse(),
    city: [...new Set(shows.map(show => show.city))].sort(),
    artist: [...new Set(shows.map(show => show.artist))].sort(),
    venue: [...new Set(shows.flatMap(show => show.venue ? [show.venue] : []))].sort(),
    rating: ['5', '4', '3', '2', '1'],
  }
  return <div data-node-id={view === 'calendar' ? '2:49' : '2:23'}>
    <header className="flex items-start justify-between gap-3">
      <h1 className="font-heavy text-[35px] leading-[1.15] font-extrabold tracking-[-.04em] lg:text-[43px]">Diary</h1>
      <LogButton prefix={prefix} onClick={log} />
    </header>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-x-8 lg:mt-4">
      <div role="group" aria-label="Diary collection" className="flex flex-wrap gap-x-[clamp(11px,5vw,32px)]">
        {tabs.map(item => <button key={item} type="button" aria-pressed={tab === item} onClick={() => chooseTab(item)}
          className="relative min-h-11 cursor-pointer font-regular text-[12px] whitespace-nowrap text-muted after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-transparent hover:text-ink aria-pressed:font-strong aria-pressed:font-bold aria-pressed:text-ink aria-pressed:after:bg-ice sm:text-[14px]">{item}</button>)}
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-between gap-1 sm:max-w-[368px]">
        <label className="flex min-w-0 flex-1 items-center gap-2 py-2 text-muted">
          <Image prefix={prefix} file={icon.search} className="shrink-0" /><input aria-label="Search diary" placeholder="Search diary" type="search" value={query} onChange={event => setQuery(event.target.value)} className="min-h-7 w-full min-w-0 font-regular text-[13px] text-ink placeholder:text-muted" />
        </label>
        <button type="button" className={toolbar} aria-label="Filters" aria-haspopup="dialog" aria-pressed={activeFilters.length > 0} onClick={() => setFilterOpen(true)}><Image prefix={prefix} file={icon.filter} /></button>
        <div role="group" aria-label="Diary view" className="flex">
          {views.map(item => <button key={item} type="button" aria-label={`${nameOf(item)} view`} aria-pressed={view === item} className={`${toolbar} max-[375px]:w-9 max-sm:w-10`} onClick={() => setView(item)}>
            <Image prefix={prefix} file={item === 'grid' ? view === 'grid' ? icon.grid : icon.gridOff : item === 'calendar' && view === 'calendar' ? icon.calendarOn : icon[item]} />
          </button>)}
        </div>
      </div>
    </div>
    {activeFilters.length > 0 && <div className="mt-3 flex flex-wrap gap-2">
      {activeFilters.map(key => <button key={key} type="button" className={dark} aria-label={`Remove ${key} filter: ${filters[key]}`} onClick={() => setFilters({ ...filters, [key]: '' })}>{filters[key]}{key === 'rating' ? ' stars' : ''} &nbsp;×</button>)}
    </div>}
    {tab === 'Lists' && <div className="mt-4 flex flex-wrap gap-2">
      {Object.keys(lists).map(item => <button key={item} type="button" className={list === item ? light : dark} aria-pressed={list === item} onClick={() => setList(item === list ? '' : item)}>{item}</button>)}
      {!Object.keys(lists).length && <p className="text-sm text-muted">Open a show to add it to a list.</p>}
    </div>}
    {view === 'calendar' ? <Calendar month={month} setMonth={setMonth} shows={visible} open={open} /> : <div className="mt-5 space-y-9">
      {years.map(year => {
        const entries = visible.filter(show => show.date.startsWith(year))
        const items = view === 'timeline' ? [...entries].sort((a, b) => orderDate(b, a)) : entries
        return <section key={year} aria-label={year}>
          <h2 className="mb-3 font-heavy text-[22px] font-extrabold lg:text-[23px]">{year}</h2>
          <div className={view === 'timeline' ? 'grid gap-2' : 'grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-x-[26px]'}>
            {items.map(show => <div key={show.id} className={view === 'grid' && ['jamie','glasto'].includes(show.id) ? 'order-[-1] max-sm:order-1 lg:order-1' : view === 'grid' ? 'order-[-2]' : ''}><ShowCard prefix={prefix} show={show} open={open} variant={view} /></div>)}
          </div>
        </section>
      })}
      {!years.length && <p className="rounded-lg bg-panel p-5 text-sm text-muted">No shows match this view or search.</p>}
    </div>}
    {filterOpen && <Dialog title="Filters" close={() => setFilterOpen(false)}>
      <form className="grid gap-4" onSubmit={event => { event.preventDefault(); setFilterOpen(false) }}>
        {(Object.entries(filterOptions) as [keyof Filters, string[]][]).map(([key, options]) => <label key={key} className="grid gap-1 text-sm">
          {nameOf(key)}<select className={field} value={filters[key]} onChange={event => setFilters({ ...filters, [key]: event.target.value })}><option value="">Any</option>
            {options.map(option => <option key={option} value={option}>{option}{key === 'rating' ? ' stars' : ''}</option>)}
          </select>
        </label>)}
        <div className="flex flex-wrap gap-2"><button className={light} type="submit">Done</button><button className={dark} type="button" onClick={() => setFilters(emptyFilters)}>Clear all filters</button></div>
      </form>
    </Dialog>}
  </div>
}

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = ref.current
    const previous = document.activeElement
    element?.showModal()
    return () => { element?.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus() }
  }, [])
  return <dialog ref={ref} aria-labelledby={id} onCancel={event => { event.preventDefault(); close() }}
    className="fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[min(480px,calc(100%-2rem))] overflow-auto rounded-[18px] bg-panel px-5 pt-4 pb-6 text-ink shadow-2xl backdrop:bg-[#0a1018b8] sm:px-7">
    <header className="mb-3 flex items-center justify-between gap-2"><h2 id={id} className={sec}>{title}</h2>
      <button type="button" className={`${toolbar} text-[23px]`} aria-label="Close" onClick={close}>×</button></header>
    {children}
  </dialog>
}

function LogForm({ save }: { save: (show: AftersetShow) => void }) {
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const value = (name: string) => String(values.get(name) ?? '').trim()
    if (!value('artist') || !value('city')) return
    save({ id: crypto.randomUUID(), artist: value('artist'), date: value('date'), city: value('city'), venue: value('venue'),
      status: value('status') as AftersetShow['status'], rating: value('rating') ? Number(value('rating')) : undefined })
  }
  return <form className="grid gap-3" onSubmit={submit}>
    <p className="text-sm text-muted">Add a show to your diary.</p>
    <label className="grid gap-1 text-sm">Artist or festival<input name="artist" className={field} required maxLength={100} /></label>
    <label className="grid gap-1 text-sm">Date<input name="date" type="date" className={field} defaultValue={isoDay(new Date())} required /></label>
    <label className="grid gap-1 text-sm">Venue<input name="venue" className={field} maxLength={100} /></label>
    <label className="grid gap-1 text-sm">City<input name="city" className={field} required maxLength={80} /></label>
    <div className="grid grid-cols-2 gap-3">
      <label className="grid gap-1 text-sm">Status<select name="status" className={field}><option value="attended">Attended</option><option value="going">Going</option><option value="wishlist">Want to see</option></select></label>
      <label className="grid gap-1 text-sm">Rating<select name="rating" className={field}><option value="">Unrated</option>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} {n === 1 ? 'star' : 'stars'}</option>)}</select></label>
    </div>
    <button type="submit" className={`${light} mt-2 justify-self-start`}>Save show</button>
  </form>
}

export default function App({
  initialScreen = 'landing', initialName = 'Noor Rahman', initialShows = fixture, initialDiaryView = 'grid',
  assetPathPrefix = '/assets', ambientAudioSrc, onGoogleSignIn, onNavigate, onShowsChange, onDisplayNameChange,
}: AftersetProps = {}) {
  const prefix = assetPathPrefix
  const [screen, setScreen] = useState<AftersetScreen>(initialScreen)
  const [shows, setShows] = useState(() => [...initialShows])
  const [name, setName] = useState(initialName)
  const [nameDraft, setNameDraft] = useState(initialName)
  const [view, setView] = useState<DiaryView>(initialDiaryView)
  const [month, setMonth] = useState(() => initialShows === fixture ? new Date(2026, 5, 1) : new Date())
  const [sound, setSound] = useState(false)
  const [soundMessage, setSoundMessage] = useState('')
  const [authPending, setAuthPending] = useState(false)
  const [authError, setAuthError] = useState('')
  const [reveal, setReveal] = useState(false)
  const revealed = useRef(false)
  const [dialog, setDialog] = useState<'log' | string | null>(null)
  const [lists, setLists] = useState<Record<string, string[]>>({})
  const audio = useRef<HTMLAudioElement>(null)
  const main = useRef<HTMLElement>(null)
  const currentScreen = useRef(screen)
  const go: Navigate = next => {
    if (next === 'home' && !revealed.current) { setReveal(true); revealed.current = true }
    if (next !== 'home') setReveal(false)
    setDialog(null)
    setScreen(next)
    if (next !== currentScreen.current) { currentScreen.current = next; onNavigate?.(next); window.scrollTo(0, 0) }
  }
  useEffect(() => { if (screen !== initialScreen || currentScreen.current !== initialScreen) main.current?.focus({ preventScroll: true }) }, [screen, initialScreen])
  useEffect(() => {
    if (!reveal) return
    const timeout = window.setTimeout(() => setReveal(false), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 4450)
    return () => window.clearTimeout(timeout)
  }, [reveal])
  const changeShows = (next: AftersetShow[]) => { setShows(next); onShowsChange?.(next) }
  const saveName = () => { const next = nameDraft.trim() || initialName; setName(next); onDisplayNameChange?.(next) }
  const log = () => setDialog('log')
  const open = (show: AftersetShow) => setDialog(show.id)
  const close = () => setDialog(null)
  const selected = shows.find(show => show.id === dialog)
  const signIn = async () => {
    setAuthError('')
    setAuthPending(true)
    try { await onGoogleSignIn?.(); go('onboarding') }
    catch { setAuthError('Could not sign in. Please try again.') }
    finally { setAuthPending(false) }
  }
  const toggleSound = async () => {
    if (!ambientAudioSrc || !audio.current) { setSoundMessage('No audio track is attached.'); return }
    if (sound) { audio.current.pause(); setSound(false); return }
    try { await audio.current.play(); setSound(true); setSoundMessage('') } catch { setSoundMessage('Audio is unavailable.'); setSound(false) }
  }
  const attended = shows.filter(show => show.status === 'attended')
  const unique = (collection: AftersetShow[], key: 'artist' | 'city') => new Set(collection.map(show => show[key].toLowerCase())).size
  const original = fixture.filter(show => show.status === 'attended')
  const sampleTotals = initialShows === fixture
  const metrics = [attended.length + (sampleTotals ? 48 - original.length : 0), unique(attended, 'artist') + (sampleTotals ? 36 - unique(original, 'artist') : 0), unique(attended, 'city') + (sampleTotals ? 12 - unique(original, 'city') : 0)]
  const publicScreen = screen === 'landing' || screen === 'signin' || screen === 'onboarding'

  return <div className="relative isolate min-h-dvh w-full bg-night font-regular text-ink [color-scheme:dark]">
    {(publicScreen || screen === 'home') && <Aura home={!publicScreen} reveal={reveal} />}
    {ambientAudioSrc && <audio ref={audio} src={ambientAudioSrc} loop preload="none" />}
    {publicScreen ? <>
      <header className="relative z-10 mx-auto flex w-full items-center justify-between px-[clamp(20px,3.8vw,55px)] pt-[clamp(18px,2.4vw,35px)]">
        <button type="button" onClick={() => go('landing')} className="flex min-h-11 cursor-pointer items-center gap-[9px] rounded-md font-heavy text-[26px] font-extrabold tracking-[-.26px]" aria-label="Afterset landing"><Image prefix={prefix} file={icon.wave} />afterset</button>
        {screen === 'landing' && <button type="button" className={dark} onClick={() => go('signin')}>Sign in</button>}
      </header>
      {screen === 'landing' ? <main ref={main} tabIndex={-1} data-node-id="2:15" className="relative mx-auto flex min-h-[calc(100dvh-80px)] max-w-[1600px] animate-[afterset-enter_180ms_ease-out] flex-col px-[clamp(20px,4.15vw,60px)] outline-none">
        <div className="mt-[clamp(44px,5.4vw,78px)] text-center">
          <p className="font-strong text-[11px] font-bold tracking-[1.32px] text-ice">YOUR LIVE MUSIC DIARY</p>
          <h1 className="mt-2.5 font-heavy text-[clamp(35px,5.07vw,73px)] leading-[1.2] font-extrabold tracking-[-.06em] sm:mt-3.5">Life sounds better live.</h1>
          <button type="button" className={`${light} mt-5 font-strong tracking-[-.13px]`} onClick={() => go('signin')}>Get started &nbsp;→</button>
        </div>
        <Archive prefix={prefix} />
        <footer className="mt-auto flex items-center justify-between gap-3 pt-8 pb-[clamp(24px,3.4vw,48px)]">
          <div className="flex flex-wrap items-center gap-3"><button type="button" className={dark} aria-pressed={sound} onClick={toggleSound}>♪ &nbsp;Sound {sound ? 'on' : 'off'}</button>{soundMessage && <span role="status" className="text-sm text-ink">{soundMessage}</span>}</div>
          <span className="text-right font-strong text-[10px] font-bold tracking-[1px] text-muted">01 / THE LIVE ARCHIVE</span>
        </footer>
      </main> : <main key={screen} ref={main} tabIndex={-1} data-node-id={screen === 'signin' ? '2:17' : '2:19'} className="relative mx-auto min-h-[calc(100dvh-80px)] animate-[afterset-enter_180ms_ease-out] px-5 outline-none">
        {screen === 'signin' ? <>
          <section className="mx-auto mt-[clamp(70px,21.8vh,198px)] flex min-h-[278px] w-full max-w-[484px] flex-col items-center rounded-[18px] bg-panel px-6 pt-[61px] pb-8 text-center">
            <h1 className="font-heavy text-[clamp(28px,5vw,37px)] font-extrabold tracking-[-.06em]">Welcome to Afterset.</h1>
            <button type="button" className={`${light} mt-8 font-strong`} onClick={signIn} disabled={authPending} aria-describedby={onGoogleSignIn ? undefined : 'afterset-demo-note'}>{authPending ? 'Connecting…' : 'G   Continue with Google'}</button>
            {!onGoogleSignIn && <p id="afterset-demo-note" className="sr-only">Preview only. No Google account is connected.</p>}
            {authError && <p role="alert" className="mt-2 text-sm text-[#f6dde9]">{authError}</p>}
          </section>
          <button type="button" className="fixed bottom-[5vh] left-[clamp(20px,4.1vw,59px)] min-h-11 cursor-pointer font-strong text-[13px] font-bold hover:underline max-sm:static max-sm:mt-5" onClick={() => go('landing')}>← &nbsp;Back</button>
        </> : <form onSubmit={event => { event.preventDefault(); saveName(); go('home'); log() }} className="mx-auto mt-[clamp(48px,17.5vh,158px)] w-full max-w-[486px] rounded-[18px] bg-panel px-[clamp(24px,5vw,57px)] pt-10 pb-9">
          <h1 className="mb-7 text-center font-heavy text-[clamp(30px,6vw,41px)] font-extrabold tracking-[-.06em]">Make it yours.</h1>
          <label className="grid gap-1.5 font-strong text-[10px] font-bold tracking-[1.2px] text-ice">DISPLAY NAME
            <input className={`${field} tracking-[-.14px]`} value={nameDraft} onChange={event => setNameDraft(event.target.value)} maxLength={60} />
          </label>
          <p className="mt-7 text-[14px] tracking-[-.14px] text-muted">First time here? Start with a show you remember.</p>
          <div className="mt-7 flex flex-col items-center gap-2"><button type="submit" className={`${light} font-strong`}>Log my first show &nbsp;→</button>
            <button type="button" className={dark} onClick={() => { saveName(); go('home') }}>Skip for now</button></div>
        </form>}
      </main>}
    </> : <>
      <Navigation prefix={prefix} screen={screen} go={go} reveal={reveal} />
      <main key={screen} ref={main} tabIndex={-1} className="relative animate-[afterset-enter_180ms_ease-out] px-5 pt-8 pb-[100px] outline-none sm:ml-16 sm:px-9 sm:pt-11 sm:pb-8 lg:px-12">
        <div className="mx-auto w-full max-w-[1032px]">
          {screen === 'home' && <Home name={name} prefix={prefix} shows={shows} go={go} log={log} open={open} metrics={metrics} reveal={reveal} />}
          {screen === 'diary' && <Diary prefix={prefix} shows={shows} view={view} setView={setView} log={log} open={open} month={month} setMonth={setMonth} lists={lists} />}
          {screen === 'stats' && <section><h1 className={`${sec} mb-5`}>Stats</h1><Metrics metrics={metrics} /></section>}
          {screen === 'profile' && <form className="grid max-w-sm gap-4" onSubmit={event => { event.preventDefault(); saveName() }}>
            <h1 className={sec}>Profile</h1><label className="grid gap-1 text-sm">Display name<input className={field} value={nameDraft} onChange={event => setNameDraft(event.target.value)} required maxLength={60} /></label><button type="submit" className={`${light} justify-self-start`}>Save profile</button><p className="text-sm text-muted">Current display name: {name}</p>
          </form>}
          {screen === 'settings' && <section className="grid justify-items-start gap-4"><h1 className={sec}>Settings</h1><p className="text-sm text-muted">This preview keeps changes in the current session.</p><button type="button" className={dark} onClick={() => go('landing')}>Sign out of preview</button></section>}
        </div>
      </main>
    </>}
    {dialog === 'log' && <Dialog title="Log a show" close={close}><LogForm save={show => { changeShows([show, ...shows]); setMonth(toDate(show.date)); go('diary') }} /></Dialog>}
    {selected && <Dialog title={selected.artist} close={close}>
      <Poster show={selected} prefix={prefix} variant="recent" />
      <p className="mt-3 text-sm text-muted">{diaryDate(selected)} · {venueLabel(selected)} · {nameOf(selected.status)}</p>
      <Stars rating={selected.rating} />
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" className={dark} aria-pressed={!!selected.favourite} onClick={() => changeShows(shows.map(show => show.id === selected.id ? { ...show, favourite: !show.favourite } : show))}>{selected.favourite ? 'Remove favourite' : 'Add to favourites'}</button>
        {selected.status !== 'attended' && <button type="button" className={light} onClick={() => changeShows(shows.map(show => show.id === selected.id ? { ...show, status: 'attended' } : show))}>Confirm attendance</button>}
      </div>
      <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault()
        const form = event.currentTarget
        const value = String(new FormData(form).get('list') ?? '').trim()
        if (value) setLists({ ...lists, [value]: [...new Set([...(lists[value] ?? []), selected.id])] })
        form.reset()
      }}><label className="grid min-w-0 flex-1 gap-1 text-sm">List name<input name="list" className={field} required maxLength={50} /></label><button type="submit" className={dark}>Add to list</button></form>
      <p aria-live="polite" className="mt-2 text-sm text-muted">{Object.entries(lists).filter(([, ids]) => ids.includes(selected.id)).map(([list]) => list).join(' · ')}</p>
    </Dialog>}
  </div>
}

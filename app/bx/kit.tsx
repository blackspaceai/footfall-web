'use client'

/* The BlackSpace app look, as parts: the frame (products on the left, a
   product's own pages along the top), panels, the day line and small controls.
   The same file lives in both repos (footfall-web/app/bx and
   website/app/components/bx): change both or neither. */

import './bx.css'
import Link from 'next/link'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'

export type Product = 'footfall' | 'orbit'
export const NAME: Record<Product, string> = { footfall: 'Footfall', orbit: 'Orbit' }
export const JOB: Record<Product, string> = {
  footfall: 'Takes your bookings on WhatsApp',
  orbit: 'Makes and publishes your posts',
}
export const DEFAULT_ACCENT = '#ff6a2b'
export const ACCENTS: [string, string][] = [
  ['#ff6a2b', 'Orange'],
  ['#35c98b', 'Green'],
  ['#6b93ff', 'Blue'],
  ['#ff5f73', 'Red'],
  ['#f4bd3a', 'Yellow'],
]

/* ---------- icons ---------- */

const PATHS: Record<string, ReactNode> = {
  today: <path d="M4 11 12 4.5 20 11v8.5H4z" />,
  calendar: <path d="M4 6h16v14H4zM8 3.5V8M16 3.5V8M4 11h16" />,
  photo: <path d="M4 4h16v16H4zM4 16l5-4.5 4 3.5 3-2 4 3" />,
  chat: <path d="M4 5h16v11.5h-8L8 20v-3.5H4z" />,
  shop: <path d="M5 20V5h9v15M14 10h5v10M3 20h18" />,
  x: <path d="m6 6 12 12M18 6 6 18" />,
  back: <path d="m14.5 5.5-6.5 6.5 6.5 6.5" />,
  next: <path d="m9.5 6 6 6-6 6" />,
  down: <path d="m6 9.5 6 6 6-6" />,
  tick: <path d="m5.5 12.5 4 4L18.5 8" />,
  send: <path d="M12 19V6M6.5 11 12 5.5l5.5 5.5" />,
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  bell: <path d="M6 17V10.5a6 6 0 0 1 12 0V17M4 17h16M10 20h4" />,
  search: <path d="M4.5 10.5a6 6 0 1 0 12 0 6 6 0 1 0-12 0M15 15l5 5" />,
  out: <path d="M14 4h6v16h-6M4 12h11M11 8l4 4-4 4" />,
  warn: <path d="M12 4 2.5 20h19zM12 10v4.5M12 17v.5" />,
  percent: (
    <>
      <path d="m6.5 17.5 11-11" />
      <circle cx="7.5" cy="7.5" r="2" />
      <circle cx="16.5" cy="16.5" r="2" />
    </>
  ),
}

export type IconName = keyof typeof PATHS

export function Ic({ name, size = 20, weight = 1.7 }: { name: string; size?: number; weight?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  )
}

export function Mark({ of, size = 17 }: { of: Product; size?: number }) {
  return of === 'footfall' ? (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <path d="M8 38V18a12 12 0 0 1 24 0v20z" fill="currentColor" />
      <circle cx="20" cy="20" r="4" fill="var(--hole)" />
      <path d="M14 38v-3a6 6 0 0 1 12 0v3z" fill="var(--hole)" />
    </svg>
  ) : (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="7.5" fill="currentColor" />
      <ellipse cx="20" cy="20" rx="18" ry="8" fill="none" stroke="currentColor" strokeWidth="3" transform="rotate(-32 20 20)" />
    </svg>
  )
}

export const By = ({ of }: { of: Product }) => (
  <span className="by">
    <Mark of={of} />
    {NAME[of]}
  </span>
)

/** Their first letter; for a bare phone number, its last two digits. */
export const Av = ({ name, style }: { name?: string | null; style?: CSSProperties }) => {
  const n = (name ?? '').trim()
  return (
    <span className="av" aria-hidden="true" style={style}>
      {/^[+\d]/.test(n) ? n.slice(-2) : (n[0]?.toUpperCase() ?? '?')}
    </span>
  )
}

/* ---------- small controls ---------- */

export function Switch({ on, label, onChange, disabled }: { on: boolean; label: string; onChange: (on: boolean) => void; disabled?: boolean }) {
  return (
    <button type="button" className="sw" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} />
  )
}

export function Seg<T extends string>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="group" aria-label={label} style={{ gridTemplateColumns: `repeat(${options.length},1fr)` }}>
      {options.map(([v, l]) => (
        <button key={v} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>
          {l}
        </button>
      ))}
    </div>
  )
}

/** A colour of theirs can be too dark to see on black, or to carry dark words:
 *  lighten it just enough. */
export function readable(hex: string): string {
  let c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  if (c.some(Number.isNaN)) return DEFAULT_ACCENT
  const light = () => 0.2126 * c[0] ** 2.2 + 0.7152 * c[1] ** 2.2 + 0.0722 * c[2] ** 2.2
  while (light() < 0.2) c = c.map((v) => v + (1 - v) * 0.06)
  return `#${c.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`
}

/** Five that always work, and any other. */
export function Swatches({ value, onPick }: { value: string; onPick: (hex: string) => unknown }) {
  const [own, setOwn] = useState<string | null>(null)
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(wait.current), [])
  const now = own ?? value
  const other = !ACCENTS.some(([hex]) => hex === now)
  const pick = (hex: string, after: number) => {
    setOwn(hex)
    clearTimeout(wait.current)
    // The picker reports every step of a drag; pass on the one they stop at.
    wait.current = setTimeout(async () => {
      // Show their pick while it saves, then whatever was really kept.
      await onPick(hex)
      setOwn((o) => (o === hex ? null : o))
    }, after)
  }
  return (
    <div className="swatches">
      {ACCENTS.map(([hex, name]) => (
        <button key={hex} type="button" aria-label={name} aria-pressed={hex === now} style={{ background: hex }} onClick={() => pick(hex, 0)} />
      ))}
      <label className={other ? 'on' : ''} style={other ? { background: now } : undefined}>
        {!other && <Ic name="plus" size={18} />}
        <input type="color" value={now} aria-label="Another colour" onChange={(e) => pick(e.target.value.toLowerCase(), 300)} />
      </label>
    </div>
  )
}

/** Big page title with its one line and its buttons. */
export function Hero({ title, sub, actions, big, children }: { title: ReactNode; sub?: ReactNode; actions?: ReactNode; big?: boolean; children?: ReactNode }) {
  return (
    <section className={`he ${big ? 'big' : ''}`}>
      <div>
        <h1>{title}</h1>
        {sub && <p>{sub}</p>}
        {big && actions && <div className="ac">{actions}</div>}
      </div>
      {!big && actions && <div className="ac">{actions}</div>}
      {children}
    </section>
  )
}

/** Something the owner has to do: the card on Today. */
export function Need({ of, title, text, children }: { of: Product; title: string; text?: ReactNode; children: ReactNode }) {
  return (
    <article className="cv pad need">
      <By of={of} />
      <h3>{title}</h3>
      {text && <p className="sm">{text}</p>}
      <div className="ac">{children}</div>
    </article>
  )
}

export const CaughtUp = () => (
  <div className="cv pad clear">
    <span>
      <Ic name="tick" size={24} weight={2} />
    </span>
    <div>
      <h3>You’re all caught up</h3>
      <p className="m" style={{ marginTop: 4 }}>
        Nothing is waiting for you.
      </p>
    </div>
  </div>
)

export const Loading = ({ rows = 3 }: { rows?: number }) => (
  <div className="cv rows" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }, (_, i) => (
      <div key={i}>
        <span className="sk" style={{ width: `${62 - i * 9}%` }} />
      </div>
    ))}
  </div>
)

/** A plain sentence for "couldn't load", with the button that tries again. */
export function Trouble({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return (
    <div className="cv pad trouble" role="alert">
      <span>{text}</span>
      {onRetry && (
        <button type="button" className="btn o s" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

/** What went wrong with the button just pressed. It comes into view by itself:
 *  on a phone it is often under the fixed button, or at the other end. */
export function Oops({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  const line = useRef<HTMLParagraphElement>(null)
  const said = useRef('')
  // Once for each new sentence, not every time the page draws itself again.
  useEffect(() => {
    const words = line.current?.textContent ?? ''
    if (words === said.current) return
    said.current = words
    line.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  })
  return (
    <p ref={line} className="msg" role="alert" style={style}>
      {children}
    </p>
  )
}

/* ---------- panels ---------- */

/** Slides in from the right on a computer and up from the bottom on a phone.
 *  Mount it to open it; unmount it to close it. */
export function Sheet({ title, onClose, children, foot }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (d && !d.open) d.showModal()
    const { overflow } = document.documentElement.style
    document.documentElement.style.overflow = 'hidden'
    return () => {
      document.documentElement.style.overflow = overflow
      d?.close()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // Only the dark area around the panel is the dialog itself.
      onMouseDown={(e) => e.target === ref.current && onClose()}
    >
      <div className="sh">
        <div className="sh-h">
          <h2>{title}</h2>
          <button type="button" className="ib" onClick={onClose} aria-label="Close">
            <Ic name="x" />
          </button>
        </div>
        {children}
        {foot && (
          <>
            <div className="sp" />
            <div className="ac foot">{foot}</div>
          </>
        )}
      </div>
      <ToastView />
    </dialog>
  )
}

/* ---------- toast ---------- */

type ToastOpts = { undo?: () => void; action?: [string, () => void]; bad?: boolean }
type Toast = ToastOpts & { id: number; text: string }
type Say = (text: string, opts?: ToastOpts) => void
const ToastCtx = createContext<{ toast: Toast | null; say: Say; clear: () => void }>({ toast: null, say: () => {}, clear: () => {} })
/** `say("Booked.", { undo })`: one line, gone after a few seconds. `action`
 *  puts another button there: `say("New booking", { action: ['Open', go] })`. */
export const useSay = () => useContext(ToastCtx).say

/** Drawn by the page and by every open panel: a panel covers the page and
 *  makes it unclickable, so the message has to be inside it to be undone.
 *  The page's own copy hides while a panel is open (bx.css). */
function ToastView() {
  const { toast, clear } = useContext(ToastCtx)
  const action = toast?.undo ? (['Undo', toast.undo] as const) : toast?.action
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toast && (
        <div key={toast.id} className={`toast on ${toast.bad ? 'bad' : ''}`}>
          <span>{toast.text}</span>
          {action && (
            <button
              type="button"
              onClick={() => {
                action[1]()
                clear()
              }}
            >
              {action[0]}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

function ToastHost({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const say = useCallback<Say>((text, opts = {}) => {
    clearTimeout(timer.current)
    setToast({ id: Date.now(), text, ...opts })
    timer.current = setTimeout(() => setToast(null), opts.undo || opts.action || opts.bad ? 7000 : 4000)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const value = useMemo(() => ({ toast, say, clear: () => setToast(null) }), [toast, say])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <ToastView />
    </ToastCtx.Provider>
  )
}

/* ---------- the frame ---------- */

export type Mood = 'today' | 'work' | 'airy' | 'sign' | 'set' | 'set s3' | 'none'

/** The page behind everything: the business's own photo, or its colour. */
export function Backdrop({ mood = 'work', photo: src, off }: { mood?: Mood; photo?: string | null; off?: boolean }) {
  // A photo that can't load leaves the plain look, never a broken picture.
  const [broken, setBroken] = useState<string | null>(null)
  const photo = src && src !== broken ? src : null
  return (
    <div className={`bg ${mood === 'today' ? 'tdy' : mood === 'airy' ? 'work airy' : mood} ${photo ? '' : 'plain'} ${off ? 'off' : ''}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {photo && <img src={photo} alt="" onError={() => setBroken(photo)} ref={(el) => void (el?.complete && !el.naturalWidth && setBroken(photo))} />}
      <div className="st1" />
    </div>
  )
}

/** Wrap a whole page (sign-in, setup) or let Frame do it. */
export function Bx({ accent, className = '', children }: { accent?: string | null; className?: string; children: ReactNode }) {
  return (
    <div className={`bx ${className}`} style={{ '--a': readable(accent || DEFAULT_ACCENT) } as CSSProperties}>
      <ToastHost>{children}</ToastHost>
    </div>
  )
}

const away = (href: string) => /^(https?:|\/auth\/)/.test(href)

function Go({ href, className, current, children, label, style }: { href: string; className?: string; current?: boolean; children: ReactNode; label?: string; style?: CSSProperties }) {
  const props = { className, style, 'aria-current': current ? ('page' as const) : undefined, 'aria-label': label }
  // Another product, or a sign-in hop: a real page load, never prefetched.
  return away(href) ? (
    <a href={href} {...props}>
      {children}
    </a>
  ) : (
    <Link href={href} {...props}>
      {children}
    </Link>
  )
}

export type RailProduct = { key: Product; href: string; count?: number }
export type Section = { key: string; label: string; href: string; count?: number }

export interface FrameProps {
  at: 'today' | 'business' | Product
  products: RailProduct[]
  hrefs: { today: string; business: string; add?: string }
  /** The current product's own pages, and which one is open. */
  sections?: Section[]
  section?: string
  shop: string
  /** Right side of the header on Today, e.g. the date. */
  note?: string
  accent?: string | null
  photo?: string | null
  /** One word on how it's doing. Leave out while unknown. */
  status?: { text: string; ok: boolean; href?: string }
  /** Buttons on the right of the header (pause, alerts, account). */
  tools?: ReactNode
  /** Under the header: paused, connect to go live. */
  notice?: ReactNode
  mood?: Mood
  children: ReactNode
}

export function Frame({ at, products, hrefs, sections = [], section, shop, note, accent, photo, status, tools, notice, mood, children }: FrameProps) {
  const tabs = useRef<HTMLElement>(null)
  const product = at === 'footfall' || at === 'orbit' ? at : null
  // A number arriving on a tab makes the row wider.
  const badges = sections.map((s) => s.count ?? 0).join()
  useEffect(() => {
    const box = tabs.current
    const on = box?.querySelector<HTMLElement>('.on')
    if (!box || !on) return
    const a = box.getBoundingClientRect()
    const b = on.getBoundingClientRect()
    if (b.left < a.left + 40 || b.right > a.right - 40) box.scrollLeft += b.left - a.left - 60
  }, [section, sections.length, badges])
  const item = (key: string, href: string, label: string, icon: ReactNode, count = 0) => (
    <Go key={key} href={href} current={key === at} className={`ri r-${key} ${key === at ? 'on' : ''}`}>
      {icon}
      <span>{label}</span>
      {count > 0 && <em aria-label={`${count} need you`}>{count > 9 ? '9+' : count}</em>}
    </Go>
  )
  return (
    <Bx accent={accent}>
      <Backdrop mood={mood ?? (at === 'today' ? 'today' : at === 'business' ? 'airy' : 'work')} photo={photo} off={status ? !status.ok : false} />
      <nav className="rail" aria-label="Products">
        <div className="lo" aria-hidden="true">
          b.
        </div>
        {item('today', hrefs.today, 'Today', <Ic name="today" size={22} />)}
        {products.map((p) => item(p.key, p.href, NAME[p.key], <Mark of={p.key} size={23} />, p.count))}
        {hrefs.add && item('more', hrefs.add, 'Add', <Ic name="plus" size={22} />)}
        {item('business', hrefs.business, 'Business', <Ic name="shop" size={22} />)}
      </nav>
      <main className="main">
        <header className={`hd ${product ? 'has' : ''}`}>
          {product ? (
            <>
              <span className="lg row" style={{ gap: 10 }}>
                <Mark of={product} size={20} />
                {NAME[product]}
              </span>
              <nav className="tabs" aria-label={NAME[product]} ref={tabs}>
                {sections.map((s) => (
                  <Go key={s.key} href={s.href} current={s.key === section} className={s.key === section ? 'on' : ''}>
                    {s.label}
                    {!!s.count && <em>{s.count}</em>}
                  </Go>
                ))}
              </nav>
            </>
          ) : (
            <>
              <span className="lg one">{shop}</span>
              {note && <span className="m ow">{note}</span>}
            </>
          )}
          <div className="st">
            {status &&
              (status.href ? (
                <Go href={status.href} className={`lv ${status.ok ? '' : 'off'}`}>
                  <i />
                  <span>{status.text}</span>
                </Go>
              ) : (
                <span className={`lv ${status.ok ? '' : 'off'}`}>
                  <i />
                  <span>{status.text}</span>
                </span>
              ))}
            {tools}
          </div>
        </header>
        {notice}
        {children}
      </main>
    </Bx>
  )
}

/** "Connect WhatsApp to go live": sits under the header until it's done. */
export function Notice({ title, text, children, warn }: { title: string; text?: string; children?: ReactNode; warn?: boolean }) {
  return (
    <div className={warn ? 'warnb' : 'cv join'} role={warn ? 'status' : undefined}>
      <span>
        <b>{title}</b>
        {text && (
          <>
            <br />
            <span className={warn ? '' : 'sm'}>{text}</span>
          </>
        )}
      </span>
      {children}
    </div>
  )
}

/* ---------- sign-in and setup ---------- */

/** Words on the left, a big picture on the right. On a phone only the words. */
export function Split({
  mood = 'set',
  photo,
  accent,
  step,
  onBack,
  foot,
  stage,
  stageMid,
  children,
  low,
}: {
  mood?: Mood
  photo?: string | null
  accent?: string | null
  /** [this step, how many] */
  step?: [number, number]
  onBack?: () => void
  foot?: ReactNode
  stage?: ReactNode
  /** Centre the picture side instead of sitting the words at the bottom. */
  stageMid?: boolean
  children: ReactNode
  /** Sign-in: the form sits at the bottom, the photo above it. */
  low?: boolean
}) {
  return (
    <Bx accent={accent}>
      <Backdrop mood={mood} photo={photo} />
      <main className="split">
        <section className={`pane ${low ? 'in' : ''}`}>
          {step ? (
            <div className="steps">
              {onBack && (
                <button type="button" className="ib" onClick={onBack} aria-label="Back">
                  <Ic name="back" />
                </button>
              )}
              {Array.from({ length: step[1] }, (_, i) => (
                <i key={i} className={i < step[0] ? 'on' : ''} />
              ))}
              <span className="sm" style={{ marginLeft: 8 }}>
                {step[0]} of {step[1]}
              </span>
            </div>
          ) : (
            <div className="logo">blackspace.ai</div>
          )}
          <div className={low ? '' : 'pbody'}>{children}</div>
          {foot && <div className="foot1">{foot}</div>}
        </section>
        <section className={`stage ${stageMid ? 'mid' : ''}`}>{stage}</section>
      </main>
    </Bx>
  )
}

export function Pick({ of, title, text, on, onClick }: { of: Product | 'both'; title: string; text: string; on?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`pick ${on ? 'on' : ''}`} aria-pressed={!!on} onClick={onClick}>
      {of === 'both' ? (
        <span className="mk two">
          <Mark of="footfall" size={18} />
          <Mark of="orbit" size={18} />
        </span>
      ) : (
        <span className="mk">
          <Mark of={of} size={24} />
        </span>
      )}
      <span className="grow">
        <b>{title}</b>
        <br />
        <span className="sm">{text}</span>
      </span>
      <Ic name={on ? 'tick' : 'next'} size={on ? 20 : 18} weight={on ? 2.2 : 1.7} />
    </button>
  )
}

/* ---------- the day ---------- */

export type DayBooking = {
  id: string
  name: string
  /** Minutes since midnight, in the shop's own time. */
  at: number
  /** Not coming: cancelled. Left off the line. */
  gone?: boolean
}

export const clock = (m: number) => `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')}\u00a0${m % 1440 < 720 ? 'am' : 'pm'}`
const short = (m: number) => (m % 60 ? clock(m).slice(0, -3) : String(Math.floor(m / 60) % 12 || 12))

/** Today as one line: a dot per booking, the next one lit. */
export function DayLine({
  bookings,
  now,
  opens,
  closes,
  right,
  onOpen,
  href,
}: {
  bookings: DayBooking[]
  now: number
  opens: number
  closes: number
  right?: ReactNode
  onOpen?: (id: string) => void
  href?: string
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const list = useMemo(() => bookings.filter((b) => !b.gone).sort((a, b) => a.at - b.at), [bookings])
  const from = Math.floor(Math.min(opens, list[0]?.at ?? opens) / 60) * 60
  const to = Math.max(Math.ceil((Math.max(closes, (list[list.length - 1]?.at ?? closes) + 45) - from) / 60) * 60 + from, from + 240)
  const x = (m: number) => ((m - from) / (to - from)) * 100
  const nowX = Math.min(100, Math.max(0, x(now)))
  const past = list.filter((b) => b.at < now)
  const left = list.filter((b) => b.at >= now)
  const next = left[0]
  const open = now >= from && now < to
  const quiet = open && (next?.at ?? to) - now >= 90

  useEffect(() => {
    const el = scroller.current
    if (el) el.scrollLeft = (nowX / 100) * el.scrollWidth - 30
  }, [nowX])

  // Names need room: one per hour or so, "+2" when several start together.
  const labels: { at: number; group: DayBooking[] }[] = []
  for (const b of left) {
    const last = labels[labels.length - 1]
    if (last && last.at === b.at) last.group.push(b)
    else if (!last || x(b.at) - x(last.at) >= 6.2) labels.push({ at: b.at, group: [b] })
  }
  const hours: number[] = []
  for (let h = from; h < to; h += (to - from) / 60 > 10 ? 120 : 60) hours.push(h)

  return (
    <section className="cv pad">
      <div className="ph2">
        <h2>Your day</h2>
        {right}
      </div>
      <div className="tw" ref={scroller}>
        <div className="ln" style={{ '--now': `${nowX}%` } as CSSProperties}>
          {hours.map((h) => (
            <span key={h} className="h" style={{ left: `${x(h)}%` }}>
              {Math.floor(h / 60) % 12 || 12} {h % 1440 < 720 ? 'am' : 'pm'}
            </span>
          ))}
          {open && <i className="nw" style={{ left: `${nowX}%` }} />}
          {[...new Set(list.map((b) => b.at))].map((t) => (
            <i key={t} className={`pt ${t >= now ? 'u' : ''} ${t === next?.at ? 'x' : ''}`} style={{ left: `${x(t)}%` }} />
          ))}
          {past.length > 0 && x(past[0].at) < nowX - 7 && (
            <span className="lb" style={{ left: `${x(past[0].at)}%` }}>
              <b>{past.length} so far</b>
              <span className="m">First at {clock(past[0].at)}</span>
            </span>
          )}
          {quiet && (
            <span className="lb" style={{ left: `calc(${nowX}% - 4px)` }}>
              {/* Only starts are known here, so it can't say who is free. */}
              <b>{next ? `Nobody due until ${short(next.at)}` : 'Nobody else today'}</b>
            </span>
          )}
          {labels.map(({ at, group }, i) => {
            const room = (i + 1 < labels.length ? x(labels[i + 1].at) : 112) - x(at)
            const style = { left: `calc(${x(at)}% - 6px)`, maxWidth: `calc(${room}% - 10px)` }
            const { name } = group[0]
            const inner = (
              <>
                <b>
                  {/* Close together, a first name says enough. */}
                  {room < 14 && !/^[+\d]/.test(name) ? name.split(' ')[0] : name}
                  {group.length > 1 && ` +${group.length - 1}`}
                </b>
                <span className="m">{clock(at)}</span>
              </>
            )
            return onOpen ? (
              <button key={at} type="button" className="lb" style={style} title={name} onClick={() => onOpen(group[0].id)}>
                {inner}
              </button>
            ) : href ? (
              <Go key={at} href={href} className="lb" style={style}>
                {inner}
              </Go>
            ) : (
              <span key={at} className="lb" style={style}>
                {inner}
              </span>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/** The headline on Today, from the day's bookings. */
export function dayWords(bookings: DayBooking[], now: number): { title: [string, string]; sub: string; next?: DayBooking } {
  const list = bookings.filter((b) => !b.gone).sort((a, b) => a.at - b.at)
  const left = list.filter((b) => b.at >= now)
  const past = list.length - left.length
  const next = left[0]
  if (next)
    return {
      title: [`${left.length} ${left.length > 1 ? 'people' : 'person'}`, 'still to come.'],
      sub: `${next.name} is next, at ${clock(next.at)}.${past ? ` ${past} ${past > 1 ? 'were' : 'was'} booked for earlier.` : ''}`,
      next,
    }
  if (list.length) return { title: ['That’s everyone', 'for today.'], sub: `${list.length} ${list.length > 1 ? 'were' : 'was'} booked today.` }
  return { title: ['Nobody booked', 'yet today.'], sub: 'New bookings show up here on their own.' }
}

/** Fills the empty corner on Today when there's no photo. */
export const Giant = ({ children }: { children: ReactNode }) => (
  <div className="giant n" aria-hidden="true">
    {children}
  </div>
)

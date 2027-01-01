'use client'

/* One shop, in Footfall and in Orbit: its kind, its opening hours, and the
   question "is this the same shop?". Used by both apps, so a detail looks and
   reads the same in both. */

import { useState } from 'react'
import { Ic, Mark, NAME, Oops, Sheet, Switch, type Product } from './kit'

export type DayHours = { weekday: number; opens_at: string; closes_at: string }
export type Price = { name: string; minor: number; starts: boolean }
export type ShopFacts = {
  name: string | null
  kind: string | null
  address: string | null
  /** Only the days it is open, 0 = Monday. Null: nobody said yet. */
  hours: DayHours[] | null
  website: string | null
  about: string | null
  /** Footfall's, and only changed there. */
  prices?: Price[] | null
}
/** A shop of theirs in the other product. */
export type OtherShop = { id: string; name: string; facts: ShopFacts; hoursNote?: string | null }

/* ---------- kinds ---------- */

/** The same kinds in both, as both APIs know them. */
export const SHOP_KINDS: [string, string][] = [
  ['clinic', 'Clinic or dentist'],
  ['salon', 'Salon or spa'],
  ['gym', 'Gym or studio'],
  ['services', 'Services'],
  ['cafe', 'Cafe or restaurant'],
  ['shop', 'Shop'],
  ['property', 'Property'],
  ['other', 'Something else'],
]
export const kindWords = (kind: string | null | undefined): string => {
  const known = SHOP_KINDS.find(([k]) => k === (kind === 'spa' ? 'salon' : kind))
  return known ? known[1] : kind ? kind[0].toUpperCase() + kind.slice(1) : ''
}

/* ---------- opening hours ---------- */

export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
export type Day = { open: boolean; opens_at: string; closes_at: string }

export const toDays = (rows: DayHours[]): Day[] =>
  DAY_NAMES.map((_, i) => {
    const r = rows.find((x) => x.weekday === i)
    return r ? { open: true, opens_at: r.opens_at, closes_at: r.closes_at } : { open: false, opens_at: '10:00', closes_at: '20:00' }
  })
export const toRows = (days: Day[]): DayHours[] => days.flatMap((d, weekday) => (d.open ? [{ weekday, opens_at: d.opens_at, closes_at: d.closes_at }] : []))

/** What is wrong with these hours, in words, or null. */
export const wrongHours = (rows: DayHours[]): string | null => {
  const bad = rows.find((d) => !(d.opens_at < d.closes_at))
  return bad ? `${DAY_NAMES[bad.weekday]}: the closing time has to be after the opening time.` : null
}

const shortClock = (hm: string) => {
  const [h, m] = [Number(hm.slice(0, 2)), hm.slice(3, 5)]
  return `${h % 12 || 12}${m === '00' ? '' : `:${m}`}${h < 12 ? 'am' : 'pm'}`
}
const dayRuns = (days: number[]) => {
  const runs: number[][] = []
  for (const d of days) {
    const last = runs[runs.length - 1]
    if (last && d === last[last.length - 1] + 1) last.push(d)
    else runs.push([d])
  }
  const s = (d: number) => DAY_NAMES[d].slice(0, 3)
  return runs.map((r) => (r.length > 2 ? `${s(r[0])} to ${s(r[r.length - 1])}` : r.map(s).join(' and '))).join(', ')
}
/** "10am to 8pm, Mon to Sat": the same words Orbit puts on a post. */
export function hoursWords(hours: DayHours[] | null | undefined): string | null {
  if (!hours?.length) return null
  const same = new Map<string, number[]>()
  for (const h of [...hours].sort((a, b) => a.weekday - b.weekday)) {
    const span = `${shortClock(h.opens_at)} to ${shortClock(h.closes_at)}`
    same.set(span, [...(same.get(span) ?? []), h.weekday])
  }
  return [...same].map(([span, days]) => `${span}, ${days.length === 7 ? 'every day' : dayRuns(days)}`).join('; ')
}

/** Every day on its own line: open or not, from and to. */
export function DaysEditor({ days, onChange, closedWord = 'Closed' }: { days: Day[]; onChange: (d: Day[]) => void; closedWord?: string }) {
  const set = (i: number, p: Partial<Day>) => onChange(days.map((d, j) => (j === i ? { ...d, ...p } : d)))
  return (
    <>
      <div className="cv rows">
        {days.map((d, i) => (
          <div key={i} className="hday">
            <b>{DAY_NAMES[i]}</b>
            {d.open ? (
              <span className="row times">
                <input className="field" type="time" aria-label={`${DAY_NAMES[i]} from`} value={d.opens_at} onChange={(e) => e.target.value && set(i, { opens_at: e.target.value })} />
                <span className="m">to</span>
                <input className="field" type="time" aria-label={`${DAY_NAMES[i]} until`} value={d.closes_at} onChange={(e) => e.target.value && set(i, { closes_at: e.target.value })} />
              </span>
            ) : (
              <span className="m">{closedWord}</span>
            )}
            <Switch on={d.open} label={`${DAY_NAMES[i]} open`} onChange={(open) => set(i, { open })} />
          </div>
        ))}
      </div>
      <button type="button" className="lk" style={{ marginTop: 6 }} onClick={() => onChange(days.map(() => ({ ...days[0] })))}>
        Make every day like Monday
      </button>
    </>
  )
}

/** The hours as one line in a form; the days open when they want to change them. */
export function HoursField({ hours, note, onChange }: { hours: DayHours[] | null; note?: string | null; onChange: (h: DayHours[]) => void }) {
  const [days, setDays] = useState<Day[] | null>(null)
  const change = (next: Day[]) => {
    setDays(next)
    onChange(toRows(next))
  }
  if (days) return <DaysEditor days={days} onChange={change} />
  const said = hoursWords(hours) ?? note
  return (
    <div className="field hline">
      <span className={said ? 'grow' : 'grow m'}>{said ?? 'Not set'}</span>
      <button
        type="button"
        className="ul"
        aria-label={said ? 'Change the opening hours' : 'Add the opening hours'}
        // A new week starts as most shops are: six days, ten to eight.
        onClick={() => (hours?.length ? setDays(toDays(hours)) : change(DAY_NAMES.map((_, i) => ({ open: i < 6, opens_at: '10:00', closes_at: '20:00' }))))}
      >
        {said ? 'Change' : 'Add'}
      </button>
    </div>
  )
}

/* ---------- is this the same shop? ---------- */

type Detail = 'name' | 'kind' | 'address' | 'hours' | 'website' | 'about'
const DETAILS: [Detail, string][] = [
  ['name', 'Name'],
  ['kind', 'Kind of place'],
  ['address', 'Address'],
  ['hours', 'Open'],
  ['website', 'Website'],
  ['about', 'About'],
]
const say = (facts: ShopFacts, d: Detail): string => (d === 'hours' ? hoursWords(facts.hours) : d === 'kind' ? kindWords(facts.kind) : facts[d]) ?? ''
const plain = (facts: ShopFacts, d: Detail) => {
  const said = say(facts, d).toLowerCase().replace(/\s+/g, ' ').trim()
  return d === 'website' ? said.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '') : said
}
const alike = (a: string, b: string) => {
  const [x, y] = [a, b].map((s) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''))
  return !!x && !!y && (x.includes(y) || y.includes(x))
}
/** The likeliest first, by name. Never decided for them. */
export const likeliest = (name: string, shops: OtherShop[]) => [...shops].sort((a, b) => Number(alike(name, b.name)) - Number(alike(name, a.name)))

/** Which details are right, where the two say different things. Then one set. */
function WhichIsRight({ here, mine, hoursNote, other, onShare, onClose, onBack }: { here: Product; mine: ShopFacts; hoursNote?: string | null; other: OtherShop; onShare: (facts: ShopFacts) => Promise<void>; onClose: () => void; onBack?: () => void }) {
  const there: Product = here === 'footfall' ? 'orbit' : 'footfall'
  const sides: Record<Product, ShopFacts> = { [here]: mine, [there]: other.facts } as Record<Product, ShopFacts>
  const [picked, setPicked] = useState<Partial<Record<Detail, Product>>>({})
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const both = DETAILS.filter(([d]) => say(sides.footfall, d) && say(sides.orbit, d))
  const differ = both.filter(([d]) => plain(sides.footfall, d) !== plain(sides.orbit, d))
  const alone = DETAILS.filter(([d]) => !!say(sides.footfall, d) !== !!say(sides.orbit, d))
  const from = (d: Detail): Product => picked[d] ?? (say(sides[here], d) ? here : there)
  const left = differ.filter(([d]) => !picked[d]).length
  const prices = sides.footfall.prices?.length ?? 0
  // Orbit's older hours, in the owner's own words: days and times replace them.
  const note = here === 'orbit' ? hoursNote : other.hoursNote

  async function share() {
    setBusy(true)
    setErr(null)
    try {
      await onShare(Object.fromEntries(DETAILS.map(([d]) => [d, sides[from(d)][d]])) as unknown as ShopFacts)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'That didn’t work. Try again.')
      setBusy(false)
    }
  }
  return (
    <Sheet
      title="One set of details"
      onClose={onClose}
      foot={
        <>
          {err && <Oops style={{ width: '100%' }}>{err}</Oops>}
          {onBack && (
            <button type="button" className="btn o" disabled={busy} onClick={onBack}>
              Back
            </button>
          )}
          <button type="button" className="btn" disabled={busy || left > 0} onClick={share}>
            {busy ? 'One moment…' : left ? `${left} more to pick` : 'Share them'}
          </button>
        </>
      }
    >
      <p className="m">
        {differ.length ? 'They say different things here. Tap the right one and both will have it.' : 'Nothing is different. From now on, change a detail in one and the other has it too.'}
      </p>
      {differ.map(([d, label]) => (
        <div key={d} role="group" aria-label={label}>
          <span className="lab">{label}</span>
          <div className="stack" style={{ gap: 8 }}>
            {(['footfall', 'orbit'] as const).map((p) => (
              <button key={p} type="button" className={`pick ${picked[d] === p ? 'on' : ''}`} aria-pressed={picked[d] === p} onClick={() => setPicked((x) => ({ ...x, [d]: p }))}>
                <span className="mk">
                  <Mark of={p} size={22} />
                </span>
                <span className="grow">
                  <b className="four-lines">{say(sides[p], d)}</b>
                  <span className="sm">In {NAME[p]} now</span>
                </span>
                {picked[d] === p ? <Ic name="tick" size={20} weight={2.2} /> : <i className="unpicked" />}
              </button>
            ))}
          </div>
        </div>
      ))}
      {(alone.length > 0 || prices > 0) && (
        <>
          <span className="lab">{differ.length ? 'These come along' : 'What they share'}</span>
          <div className="cv pad" style={{ paddingBlock: 10 }}>
            {alone.map(([d, label]) => (
              <div key={d} className="kv">
                <span className="m">{label}</span>
                <span className="val">
                  <span className="two-lines">{say(sides[from(d)], d)}</span>
                  <span className="sm">
                    from {NAME[from(d)]}
                    {d === 'hours' && from(d) === 'footfall' && note ? `, instead of “${note}”` : ''}
                  </span>
                </span>
              </div>
            ))}
            {prices > 0 && (
              <div className="kv">
                <span className="m">Services and prices</span>
                <span className="val">
                  {prices}
                  <span className="sm">from Footfall, for Orbit’s posts</span>
                </span>
              </div>
            )}
          </div>
        </>
      )}
    </Sheet>
  )
}

/** Asked once, and never answered for them: two shops of one owner can have
 *  the same name. `quiet`: they said no before, so it is only a small line. */
export function SameShop({
  here,
  mine,
  hoursNote,
  others,
  quiet,
  onSame,
  onDifferent,
}: {
  here: Product
  mine: ShopFacts
  /** Orbit's page: its hours when they are only words so far. */
  hoursNote?: string | null
  others: OtherShop[]
  quiet?: boolean
  onSame: (other: OtherShop, facts: ShopFacts) => Promise<void>
  onDifferent: (others: OtherShop[]) => Promise<void>
}) {
  const there = NAME[here === 'footfall' ? 'orbit' : 'footfall']
  const shops = likeliest(mine.name ?? '', others)
  const [open, setOpen] = useState<OtherShop | 'list' | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const one = shops.length === 1 ? shops[0] : null
  const place = (o: OtherShop) => o.facts.address || kindWords(o.facts.kind)

  async function different() {
    setBusy(true)
    setErr(null)
    try {
      await onDifferent(shops)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'That didn’t save. Try again.')
    }
    setBusy(false)
  }
  return (
    <>
      {quiet ? (
        <button type="button" className="lk" onClick={() => setOpen(one ?? 'list')}>
          Share these details with {there}
        </button>
      ) : (
        <section className="cv pad">
          <h2>{one ? `Is this ${one.name} in ${there}?` : `Is this shop in ${there} too?`}</h2>
          <p className="m" style={{ margin: '6px 0 14px' }}>
            {one && place(one) ? `${place(one)}. ` : ''}If it’s the same shop, its name, hours and other details only need typing once.
          </p>
          {err && <Oops>{err}</Oops>}
          <div className="ac">
            <button type="button" className="btn s" disabled={busy} onClick={() => setOpen(one ?? 'list')}>
              {one ? 'Yes, same shop' : 'Yes'}
            </button>
            <button type="button" className="btn o s" disabled={busy} onClick={different}>
              {one ? 'No, a different one' : 'No'}
            </button>
          </div>
        </section>
      )}
      {open === 'list' && (
        <Sheet title={`Which one in ${there}?`} onClose={() => setOpen(null)}>
          <div className="cv rows">
            {shops.map((o) => (
              <button key={o.id} type="button" onClick={() => setOpen(o)}>
                <span className="grow">
                  <b>{o.name}</b>
                  <span className="sm one">{place(o)}</span>
                </span>
                <Ic name="next" size={18} />
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {open && open !== 'list' && (
        <WhichIsRight
          here={here}
          mine={mine}
          hoursNote={hoursNote}
          other={open}
          onClose={() => setOpen(null)}
          onBack={one ? undefined : () => setOpen('list')}
          onShare={async (facts) => {
            await onSame(open, facts)
            setOpen(null)
          }}
        />
      )}
    </>
  )
}

/** Under the details, once they are shared. */
export function SharedWith({ there, name, waiting, onStop }: { there: Product; name: string; waiting: boolean; onStop?: () => Promise<void> }) {
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function stop() {
    setBusy(true)
    setErr(null)
    try {
      await onStop!()
      setAsking(false)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'That didn’t work. Try again.')
    }
    setBusy(false)
  }
  return (
    <div className="shared m">
      <span className="grow">
        {waiting
          ? `${NAME[there]} didn’t answer just now, so it still has the old details. It gets your change by itself in a few minutes.`
          : `Shared with ${name} in ${NAME[there]}. Change them in either one.`}
      </span>
      {onStop && (
        <button type="button" className="ul" onClick={() => setAsking(true)}>
          Stop sharing
        </button>
      )}
      {asking && (
        <Sheet
          title={`Stop sharing with ${NAME[there]}?`}
          onClose={() => setAsking(false)}
          foot={
            <>
              {err && <Oops style={{ width: '100%' }}>{err}</Oops>}
              <button type="button" className="btn o" disabled={busy} onClick={() => setAsking(false)}>
                Keep sharing
              </button>
              <button type="button" className="btn" disabled={busy} onClick={stop}>
                {busy ? 'One moment…' : 'Stop sharing'}
              </button>
            </>
          }
        >
          <p className="m">Both keep the details they have now. After that you change each one by itself, and Orbit’s posts stop using Footfall’s prices.</p>
        </Sheet>
      )}
    </div>
  )
}

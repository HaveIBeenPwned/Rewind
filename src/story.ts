export type Entry = { id: string; month: string | null; classes: string[] | null }
export type Audience = 'owner' | 'recipient' | 'catalogue'
export type Brand = { title:string; logo?:string; dark?:boolean }
type Insight =
  | { kind:'change'; name:string; first:number; latest:number; width:number }
  | { kind:'breadth'; singles:number; types:number; mixes:number; matches:number }
  | { kind:'peak'; years:number[]; count:number; asOf:string }
  | { kind:'gap'; length:number; intervals:string[][] }
  | { kind:'span'; length:number; first:string; latest:string }
  | { kind:'overlap'; common:number; total:number }
  | { kind:'clusters'; grouped:number; months:number; total:number }
export type Scene = { seconds:number } & (Insight | { kind:'companies' | 'first' | 'question' | 'answer' | 'growth' | 'race' | 'record' | 'summary' | 'catalogue' })

const monthIndex = (month:string) => Number(month.slice(0,4))*12 + Number(month.slice(5))-1
export const displayMonth = (month:string) => new Date(`${month}-01T00:00Z`).toLocaleDateString('en-AU',{month:'long', year:'numeric',timeZone:'UTC'})
export function describe(insight:Insight) {
  switch (insight.kind) {
    case 'change': return `${insight.name} appeared in ${insight.first} of the first ${insight.width} breaches and ${insight.latest} of the latest ${insight.width}.`
    case 'breadth': return insight.singles
      ? `${insight.singles} of ${insight.types} data types appeared in just one breach.`
      : `${insight.matches} breaches listed ${insight.mixes} distinct combinations of data types.`
    case 'peak': return `${insight.count} breaches ${insight.years.length>1?'each ':''}in ${insight.years.join(' and ')}. Counts through ${displayMonth(insight.asOf)}.`
    case 'gap': return `Longest gap: ${insight.length} complete months without a listed breach. ${insight.intervals.map(([a,b])=>`Between ${displayMonth(a)} and ${displayMonth(b)}`).join('; ')}.`
    case 'span': return `${insight.length} months from ${displayMonth(insight.first)} to ${displayMonth(insight.latest)}.`
    case 'overlap': return `Both breaches listed ${insight.common} of the ${insight.total} data types.`
    case 'clusters': return `${insight.grouped} of ${insight.total} breaches shared a month with another breach, across ${insight.months} months.`
  }
}

export function normalise(raw: unknown): Entry[] {
  if (!Array.isArray(raw)) throw Error('Expected a list of breaches.')
  const entries = new Map<string, Entry>()
  for (const row of raw) {
    const { id, month, classes } = row ?? {}
    if (typeof id !== 'string' || !id.trim() ||
      !(month === null || (typeof month === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month))) ||
      !(classes === null || (Array.isArray(classes) && classes.every(c => typeof c === 'string' && c.trim()))))
      throw Error('Invalid breach metadata. Check the source and try again.')
    const item = { id, month, classes: classes && [...new Set<string>(classes)].sort() }
    if (entries.has(id) && JSON.stringify(entries.get(id)) !== JSON.stringify(item))
      throw Error('Conflicting entries for the same breach.')
    entries.set(id, item)
  }
  return [...entries.values()].sort((a,b) => (a.month ?? '~').localeCompare(b.month ?? '~') || a.id.localeCompare(b.id))
}

export function catalogue(raw: unknown, names: string[]) {
  if (!Array.isArray(raw) || !names.length) throw Error('Catalogue or selection unavailable.')
  const index = new Map(raw.map(row => [row?.Name, row]))
  const missing = names.filter(name => !index.has(name))
  if (missing.length) throw Error(`Unresolved breaches: ${missing.length}. Check the public catalogue.`)
  return normalise(names.map(id => {
    const { BreachDate, DataClasses } = index.get(id)
    if (BreachDate != null && (typeof BreachDate !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(BreachDate)
      || !Number.isFinite(Date.parse(BreachDate)) || new Date(BreachDate).toISOString().slice(0,10) !== BreachDate))
      throw Error('Invalid catalogue date.')
    return { id, month: BreachDate?.slice(0,7) ?? null, classes: DataClasses ?? null }
  }))
}

function counts(events: Entry[]) {
  const result = new Map<string, number>()
  for (const event of events) for (const name of event.classes ?? [])
    result.set(name, (result.get(name) ?? 0) + 1)
  return result
}

function runs(years: number[]) {
  const groups: number[][] = []
  for (const year of years) {
    const last = groups.at(-1)
    if (last && last.at(-1)! + 1 === year) last.push(year)
    else groups.push([year])
  }
  const best = Math.max(0, ...groups.map(g => g.length))
  return groups.filter(g => g.length === best)
}

export function plan(raw: unknown, asOf: string, audience: Audience = 'owner', approved = new Map<string,Brand>(), publicExample = false) {
  const events = normalise(raw)
  const brands = events.flatMap(event=>{
    const brand = approved.get(event.id)
    return brand && (brand.logo===undefined || /^data:image\/(?:png|webp);base64,[a-z0-9+/]+=*$/i.test(brand.logo)) ? [{...brand,id:event.id}] : []
  })
  const n = events.length
  const byId = new Map(brands.map(brand=>[brand.id,brand]))
  const matches = events.map(({id,month,classes},i)=>{
    const brand = byId.get(id)
    return {month,classes,brand,title:brand?.title ?? `Breach ${i+1}`}
  })
  const dated = events.every(e => e.month !== null)
  if (events.some(e => e.month && e.month > asOf)) throw Error('A breach is later than the snapshot.')
  const complete = events.every(e => e.classes !== null)
  const months = dated ? [...new Set(events.map(e => e.month!))] : []
  const years = [...new Set(months.map(m => Number(m.slice(0,4))))]
  const streaks = runs(years)
  const streak = streaks[0]?.length ?? 0
  const frequency = complete ? counts(events) : new Map<string,number>()
  const ranked = [...frequency].sort(([a,x],[b,y]) => y-x || a.localeCompare(b,'en'))
  const leaders = ranked.filter(([name]) => name !== 'Email addresses')
  const windowSize = n >= 20 ? 10 : 5
  const windowOk = dated && complete && n >= 2*windowSize && events[windowSize-1].month !== events[windowSize].month
  const early = counts(windowOk ? events.slice(0,windowSize) : [])
  const shared = leaders.find(([name,total]) => early.get(name) === windowSize && total < n)
  const [a,b] = leaders
  const race = windowOk && a && b && a[1] === b[1] && a[1] > 1 && leaders[2]?.[1] !== a[1]
    && (early.get(a[0]) ?? 0) !== (early.get(b[0]) ?? 0)
    ? [a,b].sort(([x],[y]) => (early.get(y) ?? 0) - (early.get(x) ?? 0)) : null
  const overlap = race ? events.filter(e=>race.every(([name])=>e.classes?.includes(name))).length : null
  const annual = years.map(year => events.filter(e=>e.month?.startsWith(String(year))).length)
  const extras: Insight[] = []
  if (windowOk && events[n-windowSize-1].month!==events[n-windowSize].month) {
    const late = counts(events.slice(-windowSize))
    const changes = leaders.map(([name])=>({name,first:early.get(name) ?? 0,latest:late.get(name) ?? 0}))
      .filter(c=>c.name.length<=24 && Math.abs(c.first-c.latest)>=2)
      .sort((x,y)=>Math.abs(y.first-y.latest)-Math.abs(x.first-x.latest))
    if (changes.length) extras.push({kind:'change',width:windowSize,...changes[0]})
  }
  if (complete && n>1 && ranked.length>1) {
    const singles = ranked.filter(([,v])=>v===1).length
    const mixes = new Set(events.map(e=>JSON.stringify(e.classes))).size
    if (n===2) extras.push({kind:'overlap',common:ranked.length-singles,total:ranked.length})
    else extras.push({kind:'breadth',singles,types:ranked.length,mixes,matches:n})
  }
  if (!windowOk && dated && months.length>1 && months.length<n) {
    const totals = new Map<string,number>()
    for (const {month} of events) totals.set(month!,(totals.get(month!) ?? 0)+1)
    const clusters = [...totals.values()].filter(size=>size>1)
    extras.push({kind:'clusters',grouped:clusters.reduce((a,b)=>a+b,0),months:clusters.length,total:n})
  }
  const peak = Math.max(...annual)
  const peakYears = years.filter((_,i)=>annual[i]===peak)
  if (peak>=3 && peakYears.length<years.length && peakYears.length<=2)
    extras.push({kind:'peak',count:peak,years:peakYears,asOf})
  if (months.length>1) {
    const gaps = months.slice(1).map((end,i)=>({length:monthIndex(end)-monthIndex(months[i])-1,interval:[months[i],end]}))
    const longest = Math.max(...gaps.map(g=>g.length))
    const intervals = gaps.filter(g=>g.length===longest).map(g=>g.interval)
    if (longest>=3 && intervals.length<=3 && months.length>2)
      extras.push({kind:'gap',length:longest,intervals})
    else {
      const first = months[0], latest = months.at(-1)!
      extras.push({kind:'span',length:monthIndex(latest)-monthIndex(first),first,latest})
    }
  }
  let scenes: Scene[] = []
  if (n) scenes.push({kind:'companies',seconds:n===1 ? 3 : n<10 ? 5 : 9})
  if (n) scenes.push({kind:'growth',seconds:!ranked.length ? 3 : n === 1 ? 6 : n < 10 ? 7 : n < 25 ? 9 : 12})
  if (n && dated) scenes.push({kind:'first',seconds:4})
  if (shared) scenes.push({kind:'question',seconds:4},{kind:'answer',seconds:4})
  if (race) scenes.push({kind:'race',seconds:9})
  for (const insight of extras) scenes.push({...insight,seconds:6})
  if (streak >= 3 || years.length > 1) scenes.push({kind:'record',seconds:6})
  // Give each fact reading time, but don't hold a sparse result on screen for a minute.
  const total = scenes.reduce((sum,s)=>sum+s.seconds,0)
  const scale = total ? Math.min(60/total,1.6) : 1
  for (const scene of scenes) scene.seconds = Math.round(scene.seconds*scale*10)/10
  if (audience==='catalogue') scenes = [{kind:'catalogue',seconds:60}]
  scenes.push({kind:'summary',seconds:0})
  const batches: { size: number; month:string|null; totals: Map<string,number>; brands: Brand[] }[] = []
  if (n) {
    const step = audience==='catalogue' ? 1 : Math.ceil(n / 40)
    const totals = new Map<string,number>()
    for (let i=0; i<n;) {
      const start = i
      i = Math.min(n, i+step)
      while (i<n && events[i-1].month === events[i].month) i++
      const arrivals = events.slice(start,i)
      for (const [name,count] of counts(arrivals)) totals.set(name,(totals.get(name) ?? 0)+count)
      const batchBrands = arrivals.flatMap(e=>byId.get(e.id) ?? [])
      batches.push({size:i, month:events[i-1].month, totals:new Map(totals),brands:batchBrands})
    }
  }
  const evidence = [
    shared ? `Common type: ${shared[0]} in ${windowSize}/${windowSize}` : 'Question skipped: no distinct shared type or clean window.',
    race ? `Joint leaders: ${race.map(([name]) => `${name} ${early.get(name) ?? 0} to ${frequency.get(name)}`).join(', ')}` : 'Race skipped: no clear early lead ending in a two-way tie.',
    streak >= 3 ? `Longest runs: ${streaks.map(g => g.join(', ')).join('; ')}` : 'Streak skipped: fewer than three consecutive known years.',
  ]
  const highlights = []
  if (shared) highlights.push(`The first ${windowSize} breaches all included ${shared[0].toLowerCase()}.`)
  if (race) highlights.push(`${race.map(([name])=>`${name}: ${early.get(name) ?? 0} after ${windowSize}, ${frequency.get(name)} overall`).join('. ')}. ${overlap} included both.`)
  if (streak>=3) highlights.push(`Longest run: ${streak} years (${streaks.map(run=>`${run[0]}–${run.at(-1)}`).join(', ')}).`)
  highlights.push(...extras.map(describe))
  evidence.push(...extras.map(describe))
  return {n, audience, asOf, matches, months, years, annual, complete, streaks, streak, ranked, windowSize, shared, early, race, overlap, scenes, batches, evidence, highlights, brands, publicExample}
}
export type Story = ReturnType<typeof plan>

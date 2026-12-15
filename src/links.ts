import { approved } from './public-demo'
import { catalogue, plan, type Brand } from './story'

const encoder = new TextEncoder()

export async function breachId(name:string) {
  const digest = await crypto.subtle.digest('SHA-256',encoder.encode(name))
  return btoa(String.fromCharCode(...new Uint8Array(digest,0,5)))
    .slice(0,6).replaceAll('+','-').replaceAll('/','_')
}

export async function storyFragment(names:string[]) {
  if (!names.length || names.some(name=>!name.trim())) throw Error('Select at least one valid breach.')
  const ids = await Promise.all(names.map(breachId))
  if (new Set(ids).size!==ids.length) throw Error('Duplicate or ambiguous breach ID.')
  return `#v1.${ids.join('')}`
}

class LinkError extends Error {}

function parse(fragment:string) {
  const payload = fragment.slice(4)
  if (!fragment.startsWith('#v1.') || !payload || payload.length%6 || /[^A-Za-z0-9_-]/.test(payload))
    throw new LinkError('This Rewind link is incomplete or unsupported.')
  const ids = payload.match(/.{6}/g)!
  if (new Set(ids).size!==ids.length) throw new LinkError('This Rewind link contains duplicate breaches.')
  return ids
}

type Logos = Map<string,Pick<Brand,'logo'|'dark'>>

export async function resolveStory(ids:string[],raw:unknown,logos:Logos=approved) {
  if (!Array.isArray(raw) || !raw.length || raw.some(row=>typeof row?.Name!=='string' || !row.Name.trim()))
    throw Error('Invalid catalogue.')
  const keys = await Promise.all(raw.map(row=>breachId(row.Name)))
  const index = new Map<string,number>()
  keys.forEach((key,i)=>index.set(key,index.has(key)?-1:i))
  const selected = new Map<string,Brand>()
  const included:string[] = []
  for (const id of ids) {
    const i = index.get(id)
    if (i===undefined || i<0)
      throw new LinkError('A breach in this link is missing or ambiguous. The story cannot be shown.')
    const row = raw[i]
    if (row.IsSensitive===true || row.IsRetired===true) continue
    if (row.IsSensitive!==false || row.IsRetired!==false) throw Error('Missing breach status.')
    if (typeof row.Title!=='string' || !row.Title.trim()) throw Error('Missing breach title.')
    selected.set(row.Name,{...logos.get(row.Name),title:row.Title})
    included.push(id)
  }
  if (!included.length) throw new LinkError('All breaches in this link are unavailable for public sharing.')
  const story = plan(catalogue(raw,[...selected.keys()]),new Date().toISOString().slice(0,7),'recipient',selected)
  return {...story,fragment:`#v1.${included.join('')}`}
}

export function catalogueStory(raw:unknown,asOf:string,logos:Logos=approved) {
  if (!Array.isArray(raw) || !raw.length) throw new LinkError('The public catalogue is empty or unavailable.')
  const brands = new Map<string,Brand>()
  for (const row of raw) {
    if (typeof row?.Name!=='string' || !row.Name.trim() || typeof row.Title!=='string' || !row.Title.trim() ||
        !row.BreachDate || !Array.isArray(row.DataClasses) || brands.has(row.Name))
      throw new LinkError('The public catalogue is incomplete. Please try again later.')
    brands.set(row.Name,{...logos.get(row.Name),title:row.Title})
  }
  return plan(catalogue(raw,[...brands.keys()]),asOf,'catalogue',brands)
}

async function fetchCatalogue(signal:AbortSignal):Promise<unknown> {
  const response = await fetch('https://haveibeenpwned.com/api/v3/breaches',{
    signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
  })
  if (!response.ok) {
    const retry = response.headers.get('Retry-After')
    if (retry) throw new LinkError(`Catalogue unavailable. Retry after ${/^\d+$/.test(retry)?`${retry} seconds`:retry}.`)
    throw Error(`Catalogue unavailable (${response.status}).`)
  }
  return response.json()
}

async function loadLogos(signal:AbortSignal):Promise<Logos> {
  try {
    const response = await fetch('/catalogue-logos.json',{signal,referrerPolicy:'no-referrer'})
    if (!response.ok) throw Error('Logo pack unavailable')
    const pack:Record<string,Required<Pick<Brand,'logo'|'dark'>>> = await response.json()
    const logos:Logos = new Map(approved)
    for (const [name,mark] of Object.entries(pack)) {
      if (!logos.has(name) && typeof mark?.logo==='string' && /^data:image\/webp;base64,[a-z0-9+/]+=*$/i.test(mark.logo))
        logos.set(name,{logo:mark.logo,dark:mark.dark===true})
    }
    return logos
  } catch (error) {
    if (signal.aborted) throw error
    console.warn('Catalogue logos unavailable. Using bundled examples and initials.')
    return approved
  }
}

export async function loadLink(fragment:string,signal:AbortSignal) {
  const ids = parse(fragment)
  const [rows,logos] = await Promise.all([fetchCatalogue(signal),loadLogos(signal)])
  return resolveStory(ids,rows,logos)
}

export async function loadCatalogue(signal:AbortSignal) {
  const [rows,logos] = await Promise.all([fetchCatalogue(signal),loadLogos(signal)])
  return catalogueStory(rows,new Date().toISOString().slice(0,7),logos)
}

export function linkMessage(error:unknown) {
  return error instanceof LinkError ? error.message : 'Could not load the HIBP catalogue. Reload to retry.'
}

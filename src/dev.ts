import { catalogue, plan, type Brand, type Story } from './story'

type Example = {Name:string; Title:string; logo:string}
const examples = import.meta.glob<Example[]>('./public-example.json',{eager:true,import:'default'})['./public-example.json']
const reverseMarks = new Set(['MySpace','Tumblr','imgur','Canva','Zynga'])
const approved = new Map((examples ?? []).map(row=>[row.Name,{title:row.Title,logo:row.logo,dark:reverseMarks.has(row.Name)}]))

const types = ['Names','Phone numbers','Usernames','Dates of birth','IP addresses','Physical addresses','Geographic locations','Job titles','Purchases']
export function synthetic(n: number) {
  return Array.from({length:n}, (_,i) => {
    const month = Math.floor(i*148/Math.max(1,n-1))
    return {
      id:`demo-${i}`, month:`${2013+Math.floor(month/12)}-${String(month%12+1).padStart(2,'0')}`,
      classes:['Email addresses', ...(i<Math.ceil(n/2) ? ['Passwords'] : []),
        ...(i>=Math.floor(n/2) ? ['Names'] : []), types[1+i%8], types[1+(i*3+2)%8]],
    }
  })
}

export function setup(load:(story:Story)=>void, jump:(index:number)=>void, speed:(rate:number)=>void) {
  const panel = document.createElement('dialog')
  panel.id = 'studio'
  panel.setAttribute('aria-label','Story settings')
  panel.innerHTML = `<form method="dialog"><button class="close">Close</button></form>
    <h2>Story settings</h2>
    <button id="logos">Public story with company logos</button>
    <label>Synthetic breaches <select id="fixture">${[0,1,2,10,35,100,250].map(n=>`<option ${n===35?'selected':''}>${n}</option>`).join('')}</select></label>
    <button id="demo">Load synthetic story</button>
    <button id="recipient">Preview recipient (separate demo)</button>
    <label>Private JSON · stays in this tab<input type="file" accept=".json" id="private"></label>
    <button id="api">Try public catalogue · Adobe + Dropbox</button>
    <p role="status"></p>
    <label>Scene<select id="jump"></select></label>
    <label>Speed<select id="speed"><option>0.5</option><option selected>1</option><option>2</option><option>5</option></select></label>
    <details><summary>Story evidence</summary><p id="evidence"></p></details>`
  document.body.append(panel)
  const button = document.createElement('button')
  button.textContent = 'Demo settings'
  button.id = 'settings'
  document.querySelector('footer')!.prepend(button)
  button.onclick = () => panel.showModal()
  const status = panel.querySelector('p')!
  const select = panel.querySelector<HTMLSelectElement>('#jump')!
  const file = panel.querySelector<HTMLInputElement>('#private')!
  let request: AbortController | undefined
  panel.onclose = () => { request?.abort(); status.textContent = '' }
  const snapshot = new Date().toISOString().slice(0,7)
  function set(story:Story, source:string) {
    select.replaceChildren(new Option('Choose a scene',''), ...story.scenes.map((s,i)=>new Option(s.kind,String(i))))
    panel.querySelector('#evidence')!.textContent = story.evidence.join('\n')
    button.textContent = `${source} · Settings`
    load(story)
    panel.close()
  }
  async function attempt(run:(signal:AbortSignal)=>Promise<Story>, source:string) {
    request?.abort()
    request = new AbortController()
    const {signal} = request
    status.textContent = 'Loading…'
    try {
      const result = await run(signal)
      if (!signal.aborted) set(result,source)
    } catch (error) {
      if (!signal.aborted) status.textContent = `${error instanceof SyntaxError ? 'Invalid JSON.' : error instanceof Error ? error.message : 'Unavailable.'} Previous story unchanged. Please retry.`
    }
  }
  file.onchange = () => {
    const selected = file.files?.[0]
    file.value = ''
    if (selected) void attempt(async()=>{
      const rows:unknown = JSON.parse(await selected.text())
      const mapped = new Map<string,Brand>()
      if (Array.isArray(rows)) for (const row of rows) {
        if (!row?.approvedName) continue
        const brand = approved.get(row.approvedName)
        if (!brand) throw Error('An approved logo is not available in the local example pack.')
        mapped.set(row.id,brand)
      }
      return plan(rows,snapshot,'owner',mapped)
    },'Private')
  }
  const publicStory = () => attempt(async()=>{
    if (!examples) throw Error('Run npm run logos to cache the public examples.')
    return plan(catalogue(examples,examples.map(row=>row.Name)),snapshot,'recipient',approved,true)
  },'Public demo')
  panel.querySelector<HTMLButtonElement>('#logos')!.onclick = publicStory
  const api = panel.querySelector<HTMLButtonElement>('#api')!
  let retryAt = 0
  api.onclick = () => void attempt(async signal=>{
    if (Date.now() < retryAt) throw Error(`Wait ${Math.ceil((retryAt-Date.now())/1000)} seconds before retrying.`)
    const response = await fetch('https://haveibeenpwned.com/api/v3/breaches',{signal,referrerPolicy:'no-referrer'})
    if (!response.ok) {
      const wait = Number(response.headers.get('Retry-After')) || (response.status===429 ? 60 : 0)
      retryAt = Date.now() + wait*1000
      throw Error(`Catalogue unavailable (${response.status}).${wait ? ` Wait ${wait} seconds.` : ''}`)
    }
    return plan(catalogue(await response.json(),['Adobe','Dropbox']),snapshot,'recipient',approved,true)
  },'Public metadata')
  const demo = () => set(plan(synthetic(Number(panel.querySelector<HTMLSelectElement>('#fixture')!.value)),snapshot),'Demo')
  panel.querySelector<HTMLButtonElement>('#demo')!.onclick = demo
  panel.querySelector<HTMLButtonElement>('#recipient')!.onclick = () => set(plan(synthetic(10),snapshot,'recipient'),'Recipient')
  const rate = panel.querySelector<HTMLSelectElement>('#speed')!
  rate.onchange = () => speed(Number(rate.value))
  select.onchange = () => {
    if (select.value === '') return
    jump(Number(select.value))
    select.value = ''
    panel.close()
  }
  demo()
  if (new URLSearchParams(location.search).get('demo')==='logos') {
    panel.showModal()
    void publicStory()
  }
}

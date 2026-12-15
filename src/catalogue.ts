import type { Score } from './audio'
import { displayMonth, type Brand, type Story } from './story'

export function drawCatalogue(stage:HTMLElement,story:Story,classIcon:(name:string)=>HTMLElement,logo:(brand:Brand)=>HTMLElement) {
  const {batches,matches,n,ranked} = story
  stage.innerHTML = `<div class="chronicle">
    <p>All HIBP breaches</p>
    <h2><strong></strong> <span>of ${n.toLocaleString('en-AU')}</span></h2>
    <p class="period"></p>
    <div class="reel" aria-hidden="true"><div class="logos"></div></div>
  </div>
  <div class="tally">
    <h3><span></span> <small>Breaches</small></h3>
    <dl class="catalogue-counts" tabindex="0" aria-label="Breaches listing each data type"></dl>
  </div>`
  const count = stage.querySelector('strong')!
  const period = stage.querySelector('.period')!
  const reel = stage.querySelector<HTMLElement>('.reel > div')!
  const heading = stage.querySelector('h3 span')!
  const list = stage.querySelector('dl')!
  const rows = ranked.map(([name])=>{
    const row = document.createElement('div')
    const term = document.createElement('dt')
    const value = document.createElement('dd')
    term.append(classIcon(name),name)
    row.append(term,value)
    row.hidden = true
    list.append(row)
    return {name,row,value}
  })
  // Reserve time for sparse months as well as each title, then hold the final totals.
  const ends = batches.map(({size},i)=>.6*size/n+.4*(i+1)/batches.length)
  let month = -1
  let lastTitle = -1
  const lines:HTMLElement[] = []
  return (progress:number,score?:Score)=>{
    const time = Math.min(1,progress*60/58)
    const index = ends.findIndex(end=>time<=end)
    const batch = batches[index]
    if (month!==index) {
      month = index
      period.textContent = displayMonth(batch.month!)
      count.textContent = batch.size.toLocaleString('en-AU')
      heading.textContent = `${batch.totals.size} data ${batch.totals.size===1?'type':'types'}`
      for (const {name,row,value} of rows) {
        const total = batch.totals.get(name) ?? 0
        row.hidden = !total
        if (!total) continue
        value.textContent = total.toLocaleString('en-AU')
        row.style.order = String(-total)
        row.style.setProperty('--share',String(total/n))
      }
      score?.accent('arrival',index)
    }
    const start = ends[index-1] ?? 0
    const before = batches[index-1]?.size ?? 0
    const position = before+(batch.size-before)*(time-start)/(ends[index]-start)
    const title = Math.min(n-1,Math.floor(position))
    // Keep only the visible stretch of the roll mounted, even after a large seek.
    if (lastTitle!==title) {
      lastTitle = title
      const first = Math.max(0,title-10)
      // Decode a few tiles ahead of the playhead, including after a backwards seek.
      for (let i=first;i<Math.min(n,title+6);i++) {
        if (lines[i]) continue
        const match = matches[i]
        const line = document.createElement('div')
        const label = document.createElement('span')
        label.textContent = match.title
        line.append(logo(match.brand ?? {title:match.title}),label)
        lines[i] = line
      }
      reel.replaceChildren(...lines.slice(first,title+1))
    }
    reel.style.transform = `translateY(${position<1?0:(1-position+title)*1.55}em)`
  }
}

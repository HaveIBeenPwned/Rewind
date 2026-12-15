import { gsap } from 'gsap'
import { describe, displayMonth as date, type Brand, type Story } from './story'
import type { Score } from './audio'
import icons from './class-icons.json'
import { references, type Reference } from './references'
import { drawCatalogue } from './catalogue'

const classIcons = new Map(Object.entries(icons.classes))
export function classIcon(name:string) {
  const mark = document.createElement('i')
  mark.className = 'class-icon'
  mark.setAttribute('aria-hidden','true')
  mark.style.maskImage = `url("${classIcons.get(name) ?? icons.fallback}")`
  return mark
}

function batchIndex(progress:number,length:number) {
  return Math.min(length-1,Math.floor((progress/.84)**1.55*length))
}

const paths = {
  play:'M6 4 20 12 6 20Z', pause:'M8 5V19M16 5V19', prev:'M15 5 8 12 15 19', next:'M9 5 16 12 9 19',
  sound:'M3 9H6L11 5V19L6 15H3ZM15 9Q18 12 15 15M18 6Q24 12 18 18',
  mute:'M3 9H6L11 5V19L6 15H3ZM16 10L21 15M21 10L16 15',
  replay:'M4 11A8 8 0 1 1 6 18M4 5V11H10', arrow:'M3 12H21M14 5L21 12L14 19',
  summary:'M4 19V12M12 19V4M20 19V8',
}
export const icon = (name:keyof typeof paths) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22" fill="${name==='play'?'currentColor':'none'}" stroke="currentColor" stroke-width="${name==='pause'?4:2}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`

const breaches = (n:number) => n===1 ? 'breach' : 'breaches'
const types = (n:number) => n===1 ? 'data type' : 'data types'
const note = '<p class="note">Counts describe breaches. Individual records vary.</p>'
const createRewind = `<button data-action="create" aria-haspopup="dialog">Create Your Own Rewind ${icon('arrow')}</button>`
const artwork = `<div class="art" aria-hidden="true">
  <div class="dial"></div><div class="orbit"></div><div class="orbit second"></div>
  <img src="/at.svg" alt=""><div class="orbit front"></div>
</div>`
const range = (years:number[]) => years.length===1 ? years[0] : `${years[0]}–${years.at(-1)}`

function yearChart(years:number[], counts?:number[], highlight=false) {
  const peak = counts ? Math.max(...counts) : 1
  const columns = years.map((year,i)=>{
    const value = counts?.[i] ?? 1
    const label = counts ? `${year}: ${value} ${breaches(value)}` : String(year)
    return `<div class="year" title="${label}">
      <i class="${highlight && value===peak?'lit':''}" style="height:${100*value/peak}%"></i>
      <span>${year}</span>${counts?`<span class="sr">: ${value} ${breaches(value)}</span>`:''}</div>`
  })
  return `<div class="years ${counts?'history':'run'}">${columns.join('')}</div>`
}

function logo({title,logo:src,dark}:Brand) {
  if (!src) {
    const mark = document.createElement('i')
    mark.title = title
    mark.textContent = Array.from(title)[0]?.toUpperCase() ?? '?'
    return mark
  }
  const image = new Image()
  image.classList.toggle('dark',!!dark)
  image.src = src
  image.alt = image.title = title
  image.onerror = () => image.replaceWith(logo({title}))
  return image
}

function logoStrip(brands:Brand[]) {
  const strip = document.createElement('div')
  strip.className = 'logos'
  strip.append(...brands.map(logo))
  return strip
}

export function referenceList(rows:Reference[]) {
  const list = document.createElement('ul')
  list.className = 'references logos'
  list.setAttribute('aria-label','Breaches behind this figure')
  for (const {match,caption,types,shared} of rows) {
    const item = document.createElement('li')
    if (match.brand) {
      const image = logo(match.brand)
      image.setAttribute('alt','')
      item.append(image)
    }
    const copy = document.createElement('div')
    const title = document.createElement('b')
    title.textContent = match.title
    const when = document.createElement('small')
    when.textContent = [caption,match.month ? date(match.month) : 'Date unavailable'].filter(Boolean).join(' · ')
    copy.append(title,when)
    if (types) {
      const labels = document.createElement('div')
      if (!types.length) labels.textContent = 'Not listed'
      for (const name of types) {
        const label = document.createElement('span')
        label.append(classIcon(name),name,shared?.includes(name)?' (both)':'')
        labels.append(label)
      }
      copy.append(labels)
    }
    item.append(copy)
    list.append(item)
  }
  return list
}

export function draw(stage:HTMLElement, story:Story, index:number, reduced:boolean) {
  const {n,months,years,ranked,streak,streaks,shared,windowSize,race,early,batches} = story
  const scene = index < 0 ? {kind:'intro' as const} : story.scenes[index]
  const {kind} = scene
  const personal = story.audience === 'owner'
  const record = streak >= 3 ? `${streak} years in a row` : ''
  const periods = streaks.map(g=>range(g)).join(' · ')
  const timeline = gsap.timeline({paused:true})
  const el = <T extends HTMLElement = HTMLElement>(selector:string) => stage.querySelector<T>(selector)!
  stage.className = kind
  let update = (_progress:number,_score?:Score) => {}
  let fact = ''
  switch (kind) {
    case 'intro':
      stage.innerHTML = `<div class="copy"><h1>Rewind</h1>
        <p>${story.publicExample?'Your breach history,<br>visualised.':personal?'One email address.<br>How many breaches?':'Shared breaches.<br>What did they reveal?'}</p>
        <div class="actions"><button class="primary" data-action="start">${icon('play')}Play story</button>
        <button data-action="summary">${icon('summary')}View summary</button>
        <div class="secondary-actions"><button data-action="catalogue">All HIBP breaches</button>${createRewind}</div>
        </div></div>${artwork}`
      el('h1').setAttribute('aria-label',document.title)
      fact = `${document.title}. ${el('p').innerText}`
      if (story.brands.length) {
        const shown = story.brands.slice(0,18)
        const strip = logoStrip(shown)
        strip.classList.add('ring')
        Array.from(strip.children).forEach((img,i)=>{
          const angle = i*2*Math.PI/shown.length
          img.setAttribute('style',`left:${50+50*Math.cos(angle)}%;top:${50+50*Math.sin(angle)}%`)
        })
        el('.art').append(strip)
      }
      break
    case 'catalogue':
      fact = `All ${n} breaches in the public HIBP catalogue. ${ranked.length} data types.`
      update = drawCatalogue(stage,story,classIcon,logo)
      break
    case 'companies': {
      stage.innerHTML = `<div class="copy"><p class="when"></p><h2><strong></strong> <span></span></h2>
        <p class="latest-name"></p></div>`
      const named = story.brands.length>0 && story.brands.length<=18
      const wall = logoStrip(named?story.brands:[])
      if (!named) {
        wall.classList.add('anonymous')
        wall.append(...batches.map(()=>document.createElement('i')))
      }
      wall.style.setProperty('--columns',String(Math.min(named?6:8,wall.children.length)))
      wall.setAttribute('aria-hidden','true')
      stage.append(wall)
      fact = `${n} ${breaches(n)}. ${story.brands.map(b=>b.title).join(', ')}`
      let last = -1
      update = (p,score)=>{
        const i = batchIndex(p,batches.length)
        if (last===i) return
        last = i
        const {size,month,brands} = batches[i]
        score?.accent('arrival',i)
        el('strong').textContent = String(size)
        el('h2 span').textContent = breaches(size)
        el('.when').textContent = month ? date(month) : 'Date unavailable'
        el('.latest-name').textContent = brands.length ? brands.map(b=>b.title).join(', ') : 'Company names unavailable'
        const arrived = named ? batches.slice(0,i+1).reduce((sum,b)=>sum+b.brands.length,0) : i+1
        Array.from(wall.children).forEach((item,j)=>{
          item.classList.toggle('arrived',j<arrived)
          item.classList.toggle('latest',j<arrived && j>=arrived-(named?brands.length:1))
        })
      }
      break
    }
    case 'first': {
      const first = date(months[0])
      const month = Number(months[0].slice(5))-1
      const labels = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
      fact = `Earliest listed breach: ${first}.`
      stage.innerHTML = `<div class="centre"><p>The earliest listed breach</p>
        <h2>${first.split(' ')[0]}<br><strong>${first.split(' ')[1]}</strong></h2>
        <div class="months" aria-hidden="true">${labels.map((label,i)=>
          `<div class="${i===month?'lit':''}"><i></i><span>${label}</span></div>`).join('')}</div></div>`
      timeline.from(stage.querySelectorAll('.months i'), {scaleY:0, stagger:.025,duration:.45},.12)
      timeline.from(el('strong'),{opacity:0,scale:1.32,duration:.22,ease:'power3.out'},.14)
      let arrived = false
      update = (p,score)=>{
        if (!arrived && p>=.14) score?.accent('reveal',0)
        arrived = p>=.14
      }
      break
    }
    case 'question':
      fact = `What did the first ${windowSize} breaches have in common?`
      stage.innerHTML = `<div class="centre"><div class="stars" aria-hidden="true">${'∗'.repeat(windowSize)}</div>
        <h2>${fact}</h2></div>`
      break
    case 'answer': {
      fact = `All ${windowSize} breaches included ${shared![0].toLowerCase()}.`
      stage.innerHTML = `<div class="centre">${shared![0]==='Passwords'?'<img src="/lock.svg" alt="">':''}
        <p>All ${windowSize} breaches included</p><h2 class="shine"></h2>${note}</div>`
      el('h2').textContent = shared![0]
      if (!stage.querySelector('img')) el('h2').prepend(classIcon(shared![0]))
      if (stage.querySelector('img')) timeline.from(el('img'),{scale:.55,rotation:-18,duration:.24,ease:'back.out(1.5)'},0)
      timeline.from(el('h2'),{opacity:0,y:25,scale:.87,duration:.14,ease:'back.out(2)'},.18)
      let revealed = false
      update = (p,score)=>{
        if (!revealed && p>=.18) score?.accent('reveal',1)
        revealed = p>=.18
      }
      break
    }
    case 'growth': {
      if (!ranked.length) {
        fact = story.complete ? 'No data types listed.' : 'Data type information is incomplete.'
        stage.innerHTML = `<div class="centre"><h2>${fact}</h2><p>Across ${n} ${breaches(n)}</p></div>`
        break
      }
      const visible = ranked.filter(([label])=>label.length<=24).slice(0,6).sort(([a],[b]) =>
        batches.findIndex(batch=>batch.totals.has(a))-batches.findIndex(batch=>batch.totals.has(b)))
      stage.innerHTML = `<div class="copy"><h2><strong></strong> <span></span></h2><p class="breadth"></p>${note}</div>
        <div class="cloud"><button data-action="references"></button></div>`
      const more = el('button')
      const items = visible.map(([name,total])=>{
        const word = document.createElement('div')
        const label = document.createElement('span')
        label.textContent = name
        label.prepend(classIcon(name))
        const count = document.createElement('sup')
        label.append(count)
        word.append(label)
        word.className = total >= (ranked[2]?.[1] ?? 1) ? 'leader' : ''
        el('.cloud').insertBefore(word,more)
        return {name,total,word,count}
      })
      const number = el('strong'), unit = el('h2 span'), breadth = el('.breadth')
      let last = -1
      update = (p,score)=>{
        const i = batchIndex(p,batches.length)
        if (last === i) return
        last = i
        const {size,totals} = batches[i]
        const newType = totals.size > (batches[i-1]?.totals.size ?? 0)
        score?.accent(newType?'new':'arrival',i)
        number.textContent = String(totals.size)
        unit.textContent = types(totals.size)
        breadth.textContent = `Across ${size} ${breaches(size)}`
        const extra = totals.size - items.filter(item=>totals.has(item.name)).length
        more.textContent = extra ? `${extra} more · View by breach` : 'View by breach'
        for (const {name,total,word,count} of items) {
          const value = totals.get(name) ?? 0
          count.textContent = String(value)
          word.style.opacity = value ? '1':'0'
          word.style.setProperty('--growth',String(.78+.22*value/total))
          word.style.setProperty('--fill',String(value/n))
          word.classList.toggle('lit', !reduced && i<batches.length-1 && value !== (batches[i-1]?.totals.get(name) ?? 0))
        }
      }
      fact = `${n} ${breaches(n)}. ${ranked.length} ${types(ranked.length)}. ${visible.map(([k,v])=>`${k}: ${v}`).join('. ')}.`
      break
    }
    case 'race': {
      const [[a,total],[b]] = race!
      stage.innerHTML = `<div class="centre"><h2></h2><div class="duel"></div><p class="both"></p>${note}</div>`
      const heading = el('h2')
      const rows = [a,b].map(name=>{
        const row = document.createElement('div')
        const label = document.createElement('span')
        label.append(classIcon(name),name)
        row.append(label)
        const value = document.createElement('strong')
        row.append(value)
        el('.duel').append(row)
        return {value, start:early.get(name) ?? 0}
      })
      let previous = -1
      update = (p,score)=>{
        const step = p < .38 ? 0 : p < .67 ? 1 : 2
        if (step === previous) return
        if (step) score?.accent(step===1?'reveal':'new',step)
        previous = step
        heading.textContent = step ? 'A tie at the finish.' : `After ${windowSize} breaches`
        for (const row of rows) row.value.textContent = String(step?total:row.start)
        el('.both').textContent = step===2 ? `${story.overlap} of the ${n} breaches included both.` : ''
      }
      timeline.fromTo(el('.duel'),{scale:1},{scale:.89,duration:.1},.28).to(el('.duel'),{scale:1,duration:.22,ease:'back.out(2)'},.38)
        .from(el('.both'),{opacity:0,y:14,duration:.09},.67)
      fact = `After ${windowSize} breaches: ${a} ${rows[0].start}, ${b} ${rows[1].start}. Both finished at ${total}. ${story.overlap} included both.`
      break
    }
    case 'overlap':
    case 'clusters': {
      fact = describe(scene)
      const pair = scene.kind==='overlap'
      const count = pair ? scene.common : scene.grouped
      stage.innerHTML = `<div class="centre"><p>${pair?'Data types listed in both breaches':'Breaches that shared a month with another'}</p>
        <h2><strong>${count}</strong> of ${scene.total}</h2>
        <p>${pair?`Across both breaches, ${scene.total-count} appeared in only one.`:`Across ${scene.months} ${scene.months===1?'month':'months'}.`}</p></div>`
      timeline.from(el('h2'),{opacity:0,y:20,duration:.18},.1)
      break
    }
    case 'change': {
      fact = describe(scene)
      stage.innerHTML = `<div class="centre"><p>Breaches that listed</p><h2></h2>
        <div class="duel"><div>First ${scene.width}<strong>${scene.first}</strong></div>
        <div>Latest ${scene.width}<strong>${scene.latest}</strong></div></div>${note}</div>`
      el('h2').textContent = scene.name
      el('h2').prepend(classIcon(scene.name))
      timeline.from(stage.querySelectorAll('.duel div'),{opacity:0,y:20,stagger:.29,duration:.12},.1)
      break
    }
    case 'breadth': {
      fact = describe(scene)
      const single = scene.singles>0
      const count = single ? scene.singles : scene.mixes
      const total = single ? scene.types : scene.matches
      stage.innerHTML = `<div class="centre"><p>${single?`Of ${total} data types`:`Across ${total} breaches`}</p>
        <h2><strong>${count}</strong> ${single?'appeared just once':`distinct ${count===1?'mix':'mixes'}`}</h2>
        <div class="dots" aria-hidden="true">${Array.from({length:Math.min(total,60)},(_,i)=>`<i class="${i<count?'lit':''}"></i>`).join('')}</div>
        <p>${single?'Listed in a single breach.':'Each mix is a different set of data types.'}</p></div>`
      if (total>60) el('.dots').remove()
      else timeline.from(stage.querySelectorAll('.dots i'),{scale:0,stagger:{amount:.45},duration:.1,ease:'back.out(2)'},.08)
      break
    }
    case 'peak': {
      fact = describe(scene)
      stage.innerHTML = `<div class="centre"><p>${scene.years.length===1?'Busiest year':'Joint busiest years'} through ${date(scene.asOf)}</p>
        <h2>${scene.years.join(' & ')}</h2>
        ${yearChart(years,story.annual,true)}
        <p>${scene.count} breaches${scene.years.length>1?' each':''}</p></div>`
      timeline.from(stage.querySelectorAll('.history i'),{scaleY:0,transformOrigin:'bottom',stagger:{amount:.36},duration:.16},.05)
      break
    }
    case 'span':
    case 'gap': {
      fact = describe(scene)
      const gap = scene.kind==='gap'
      const dates = gap ? scene.intervals.map(([a,b])=>`Between ${date(a)} and ${date(b)}`) : [`${date(scene.first)} – ${date(scene.latest)}`]
      stage.innerHTML = `<div class="centre"><p>${gap?'Longest gap without a listed breach':'From first to latest match'}</p>
        <h2><strong>${scene.length}</strong> ${scene.length===1?'month':'months'}</h2>
        <div class="intervals">${dates.map(text=>`<p>${text}</p>`).join('')}</div></div>`
      timeline.from(stage.querySelectorAll('.intervals p'),{opacity:0,y:12,duration:.16,stagger:.15},.17)
      break
    }
    case 'record': {
      const run = record ? streaks.flat() : years
      fact = record ? `${record}. ${periods}.` : `Listed breaches span ${range(years)}.`
      stage.innerHTML = `<div class="centre"><p>${record?'At least one breach every year':'First and latest breach years'}</p>
        <h2>${record?`<strong>${streak}</strong> years in a row`:range(years)}</h2>
        ${yearChart(run)}
        ${record ? (streaks.length>1?`<p>${periods}</p>`:'') : `<p>${years.length} calendar years with matches</p>`}</div>`
      timeline.from(stage.querySelectorAll('.year i'),{opacity:.1,scaleY:.2,transformOrigin:'bottom',stagger:{amount:.48},duration:.14},.08)
      let lastYear = -1
      update = (p,score)=>{
        const year = Math.min(run.length-1, Math.floor((p-.08)/.48*(run.length-1)))
        if (year>=0 && year!==lastYear) score?.accent('year',year)
        lastYear = year
      }
      break
    }
    case 'summary': {
      const span = months.length ? `${date(months[0])}${months.length>1?` – ${date(months.at(-1)!)}`:''}` : 'Dates unavailable'
      const breadth = story.complete ? `${ranked.length} ${types(ranked.length)}` : 'Data types incomplete'
      fact = n ? `${n} ${breaches(n)}. ${span}. ${breadth}. ${record}` : 'No matches found in this check.'
      const calendar = years.length > 1 && years.at(-1)!-years[0]<60
        ? Array.from({length:years.at(-1)!-years[0]+1},(_,i)=>years[0]+i) : []
      const chart = calendar.length ? yearChart(calendar,calendar.map(year=>story.annual[years.indexOf(year)] ?? 0)) : ''
      stage.innerHTML = `<div class="centre"><p class="snapshot">${story.audience==='catalogue'?'All HIBP breaches · ':''}As of ${date(story.asOf)}</p>
        ${n ? `<div><h2><strong>${n}</strong> ${breaches(n)}</h2><p>${span}</p></div>
          ${chart}
          <div class="recap">
            <span>${story.complete?`<b>${ranked.length}</b> ${types(ranked.length)}`:breadth}</span>
            ${record?`<span><b>${streak}</b> years in a row</span>`:''}
          </div>`
          : `<h2>${fact}</h2><p>This doesn't rule out exposure elsewhere.</p>`}
        <div class="actions"><button class="primary" data-action="${story.scenes.length===1?'home':'start'}">${icon('replay')}${story.scenes.length===1?'Back':'Replay'}</button>
        ${n?'<button data-action="detail">Full breakdown</button>':''}
        ${story.audience==='catalogue'?'<button data-action="home">Back to start</button>':createRewind}</div></div>`
      break
    }
  }
  if (scene.kind!=='intro' && scene.kind!=='summary' && scene.kind!=='growth') {
    const rows = references(story,scene,true)
    if (rows.length) {
      const aside = document.createElement('aside')
      const showRows = (items:Reference[])=>{
        const list = referenceList(items)
        list.tabIndex = 0
        const expand = document.createElement('button')
        expand.dataset.action = 'references'
        expand.append(`View ${items.length} ${breaches(items.length)}`)
        expand.insertAdjacentHTML('beforeend',icon('arrow'))
        aside.replaceChildren(list,expand)
      }
      showRows(rows)
      stage.append(aside)
      if (kind==='race') {
        const original = update
        let early = true
        update = (p,score)=>{
          original(p,score)
          if (early!==(p<.38)) {
            early = p<.38
            showRows(early?rows:references(story,scene))
          }
        }
      }
    }
  }
  if (index >= 0 && story.scenes[index].seconds)
    timeline.from(stage.children,{opacity:.72,y:24,duration:.09,ease:'power2.out'},0)
  return {
    fact,
    sources(progress:number) {
      if (scene.kind==='intro') return []
      const p = reduced ? 1 : progress
      const rows = references(story,scene,p<.38)
      return kind==='growth' ? rows.slice(0,batches[batchIndex(p,batches.length)].size) : rows
    },
    render(progress:number,score?:Score) {
      timeline.time(reduced ? 1 : progress)
      update(reduced ? 1 : progress,score)
    },
    dispose:()=>timeline.kill(),
  }
}

import type { Story } from './story'
import { classIcon, draw, icon, referenceList } from './scenes'
import { Score } from './audio'
import { publicDemo } from './public-demo'

const get = (id:string) => document.getElementById(id)!
const stage = get('stage')
const nav = document.querySelector('nav')!
const seek = document.querySelector<HTMLInputElement>('#seek')!
const music = get('music')
const trigger = document.querySelector<HTMLButtonElement>('.music')!
const tracks = music.querySelectorAll('button')
let track = tracks[0].value
const musicStatus = (message:string) => { get('music-error').textContent = message }
function placeMusic() {
  const rect = trigger.getBoundingClientRect()
  music.style.top = `${rect.bottom+8}px`
  music.style.left = `${Math.max(12,Math.min(rect.left,innerWidth-music.offsetWidth-12))}px`
}
music.ontoggle = () => {
  if (music.matches(':popover-open')) {
    placeMusic()
    music.querySelector<HTMLButtonElement>('[aria-pressed=true]')!.focus()
    window.addEventListener('resize',placeMusic)
  } else window.removeEventListener('resize',placeMusic)
}
music.onkeydown = event => {
  const delta = event.key==='ArrowDown' ? 1 : event.key==='ArrowUp' ? -1 : 0
  if (!delta) return
  event.preventDefault()
  const current = Array.from(tracks).findIndex(b=>b===document.activeElement)
  tracks[(current+delta+tracks.length)%tracks.length].focus()
}
tracks.forEach(button=>{
  button.onclick = () => {
    music.hidePopover()
    trigger.focus()
    if (track===button.value) return
    track = button.value
    tracks.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
    const title = button.querySelector('span')!.innerText
    get('track-name').textContent = title
    trigger.setAttribute('aria-label',`Soundtrack: ${title}`)
    musicStatus('')
    void score?.select(track)
  }
})
const detail = document.querySelector<HTMLDialogElement>('#detail')!
const preference = matchMedia('(prefers-reduced-motion: reduce)')
let reduced = preference.matches
let story: Story
let scene: ReturnType<typeof draw> | undefined
let index = -1
let paused = false
let speed = 1
let progress = 0
let frame = 0
let previous = 0
let announced = false
let soundEnabled = true
let score: Score | undefined
const clock = () => score?.context.state === 'running' ? score.context.currentTime : performance.now()/1000
const duration = () => story.scenes[index]?.seconds ?? 0
const blocked = () => document.hidden || !!document.querySelector('dialog[open]')
const active = () => duration() && !paused && !reduced && !blocked()

function render(playing=false) {
  scene?.render(progress,playing ? score : undefined)
  seek.value = String(Math.round(progress*1000))
  seek.style.setProperty('--progress', `${progress*100}%`)
  if (!announced && (!duration() || reduced || progress>=.86)) {
    get('announce').textContent = scene!.fact
    announced = true
  }
}

function tick() {
  if (!active()) return
  const now = clock()
  progress = Math.min(1, progress + Math.max(0,now-previous)*speed/duration())
  previous = now
  render(true)
  if (progress===1) show(index+1)
  else frame = requestAnimationFrame(tick)
}

function sync(ending = false) {
  cancelAnimationFrame(frame)
  previous = clock()
  document.body.classList.toggle('still',reduced || paused || blocked())
  get('pause').hidden = reduced || !duration()
  get('pause').setAttribute('aria-label', paused?'Resume':'Pause')
  get('pause').innerHTML = icon(paused?'play':'pause')
  seek.hidden = !duration() || reduced
  if (active()) {
    const elapsed = story.scenes.slice(0,index).reduce((sum,s)=>sum+s.seconds,0)+progress*duration()
    score?.start(elapsed/speed)
    frame = requestAnimationFrame(tick)
  } else if (!ending) score?.stop()
}

function show(target:number, at = 0) {
  if (target < -1 || target >= story.scenes.length) return
  const focus = stage.contains(document.activeElement) || nav.contains(document.activeElement)
  scene?.dispose()
  index = target
  progress = at
  announced = false
  get('announce').textContent = ''
  scene = draw(stage,story,index,reduced)
  updatePlayLabel()
  nav.hidden = index<0 || index===story.scenes.length-1
  get('position').textContent = `${index+1} / ${story.scenes.length}`
  stage.setAttribute('aria-label', index<0 ? 'Rewind' : `Scene ${index+1} of ${story.scenes.length}`)
  if (focus && (!document.activeElement?.matches('nav button, nav input') || nav.hidden || !duration())) stage.focus({preventScroll:true})
  render()
  const entering = index>=0 && !blocked() && !paused && at===0
  sync(entering && story.scenes[index].kind==='summary')
  if (entering) {
    const kind = story.scenes[index].kind
    if ((kind==='growth' || kind==='companies') && !reduced) score?.accent(kind==='growth'?'new':'arrival',0)
    else score?.entrance(kind)
  }
}

function load(value:Story) {
  story = value
  paused = false
  detail.querySelector('dl')!.replaceChildren()
  get('highlights').replaceChildren()
  show(-1)
}

function move(step:number) {
  if (!story || index+step >= story.scenes.length) return
  if (index===-1 && step===1) enableAudio()
  if(index+step < 0) paused = false
  show(index+step)
}
function pause() {
  if (!duration() || reduced) return
  paused = !paused
  sync()
}

const sources = document.querySelector<HTMLDialogElement>('#sources')!
sources.onclose = ()=>get('source-list').replaceChildren()
stage.addEventListener('scroll',event=>{
  if (event.target instanceof Element && event.target.matches('aside .references') && active()) pause()
},true)
stage.onclick = event => {
  if (!(event.target instanceof Element)) return
  switch(event.target.closest('button')?.dataset.action) {
    case 'home': show(-1); break
    case 'start': enableAudio(); paused = false; show(0); break
    case 'summary': show(story.scenes.length-1); break
    case 'references': {
      const rows = scene!.sources(progress)
      get('source-heading').textContent = story.scenes[index].kind==='growth' ? 'Data types by breach' : stage.querySelector('h2')!.innerText
      get('source-list').replaceChildren(referenceList(rows))
      sources.showModal()
      break
    }
    case 'detail': {
      const list = detail.querySelector('dl')!
      list.replaceChildren()
      const facts = [...story.highlights]
      if (story.years.length) facts.push('Breaches by year: '+story.years.map((year,i)=>
        `${year}${story.asOf.startsWith(String(year))?' to date':''}: ${story.annual[i]}`).join(', ')+'.')
      if (!story.complete) facts.push('Data type information is incomplete. Counts unavailable.')
      get('highlights').replaceChildren(...facts.map(text=>{
        const p = document.createElement('p')
        p.textContent = text
        return p
      }))
      get('highlights').append(referenceList(scene!.sources(progress)))
      for(const [label,count] of story.ranked) {
        const term = document.createElement('dt')
        const value = document.createElement('dd')
        term.textContent = label
        term.prepend(classIcon(label))
        value.textContent = String(count)
        list.append(term,value)
      }
      detail.showModal()
    }
  }
}
get('prev').innerHTML = icon('prev')
get('next').innerHTML = icon('next')
get('prev').onclick = () => move(-1)
get('next').onclick = () => move(1)
get('skip').onclick = () => show(story.scenes.length-1)
get('pause').onclick = pause
seek.oninput = () => {
  paused = true
  progress = Number(seek.value)/1000
  render()
  sync()
}
document.onkeydown = e=>{
  if (!story || blocked() || music.matches(':popover-open') || e.altKey || e.metaKey || e.ctrlKey || (e.target instanceof Element && e.target.closest('input,select,textarea,[contenteditable]'))) return
  if (e.key==='ArrowRight') move(1)
  else if (e.key==='ArrowLeft') move(-1)
  else if (e.code==='Space' && !(e.target instanceof Element && e.target.closest('button,a'))) {
    e.preventDefault()
    pause()
  }
}
function motion(value:boolean) {
  reduced = value
  get('motion').setAttribute('aria-pressed',String(reduced))
  get('motion').textContent = reduced?'Motion reduced':'Reduce motion'
  if (story) show(index,progress)
}
motion(reduced)
get('motion').onclick = () => motion(!reduced)
preference.onchange = () => motion(preference.matches)
const soundButton = get('sound')
function updatePlayLabel() {
  const start = stage.querySelector('.intro [data-action=start]')
  if (start) start.innerHTML = `${icon('play')}${soundEnabled?'Play with sound':'Play story'}`
}
function updateSoundControls() {
  soundButton.innerHTML = soundEnabled?`${icon('sound')}Sound on`:`${icon('mute')}Sound off`
  soundButton.setAttribute('aria-pressed',String(soundEnabled))
  updatePlayLabel()
}
updateSoundControls()
function audioUnavailable() {
  const old = score
  score = undefined
  if (old && old.context.state!=='closed') void old.context.close()
  soundEnabled = false
  updateSoundControls()
  soundButton.textContent = 'Audio unavailable'
  previous = clock()
}
function enableAudio() {
  if (!soundEnabled || score) return
  try {
    const context = new AudioContext()
    score = new Score(context,track,musicStatus)
    context.onstatechange = () => { if (score?.context === context) sync() }
    void context.resume().catch(()=>{
      if (score?.context === context) audioUnavailable()
    })
  } catch {
    audioUnavailable()
  }
}
soundButton.onclick = () => {
  soundEnabled = !soundEnabled
  updateSoundControls()
  if (!soundEnabled && score) {
    musicStatus('')
    score.stop()
    void score.context.close()
    score = undefined
  } else if (soundEnabled && index>=0) {
    enableAudio()
  }
  sync()
}
if (import.meta.env.DEV) {
  const {setup} = await import('./dev')
  setup(load,i=>{enableAudio(); show(i)},rate=>{speed=rate})
} else if (!location.hash && (!location.search || new URLSearchParams(location.search).get('demo')==='logos')) {
  load(publicDemo())
} else {
  stage.textContent = 'No story selected. Visit Have I Been Pwned to check an address.'
  document.querySelector('.options')!.remove()
}
const observer = new MutationObserver(()=>sync())
document.querySelectorAll('dialog').forEach(d=>observer.observe(d,{attributeFilter:['open']}))
document.onvisibilitychange = () => sync()

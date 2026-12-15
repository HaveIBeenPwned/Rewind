import type { Story } from './story'
import { classIcon, draw, icon, referenceList } from './scenes'
import { Score } from './audio'
import { publicDemo } from './public-demo'
import { linkMessage, loadCatalogue, loadLink } from './links'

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
let progress = 0
let frame = 0
let previous = 0
let announced = false
let soundEnabled = true
let score: Score | undefined
const clock = () => score?.context.state === 'running' ? score.context.currentTime : performance.now()/1000
const duration = () => story?.scenes[index]?.seconds ?? 0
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
  progress = Math.min(1, progress + Math.max(0,now-previous)/duration())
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
    score?.start(elapsed)
    frame = requestAnimationFrame(tick)
  } else if (!ending) score?.stop()
}

const share = get('share')
function show(target:number, at = 0) {
  if (target < -1 || target >= story.scenes.length) return
  if (target===-1) {
    story = original
  }
  const focus = stage.contains(document.activeElement) || nav.contains(document.activeElement)
  scene?.dispose()
  index = target
  progress = at
  announced = false
  get('announce').textContent = ''
  scene = draw(stage,story,index,reduced)
  if (index===-1) stage.querySelector('.secondary-actions')!.append(share)
  else get('how').after(share)
  share.hidden = !shareUrl || story.audience==='catalogue'
  updatePlayLabel()
  nav.hidden = index<0 || index===story.scenes.length-1
  get('position').textContent = `${index+1} / ${story.scenes.length}`
  stage.setAttribute('aria-label', index<0 ? document.title : `Scene ${index+1} of ${story.scenes.length}`)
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

const about = document.querySelector<HTMLDialogElement>('#about')!
const create = document.querySelector<HTMLDialogElement>('#create')!
get('how').textContent = get('about-heading').textContent = `How ${document.title} Works`
get('how').onclick = ()=>about.showModal()

const sharing = document.querySelector<HTMLDialogElement>('#sharing')!
const manualLink = document.querySelector<HTMLInputElement>('#manual-link')!
const nativeShare = get('native-share')
const status = get('share-status')
let shareUrl = ''
share.onclick = ()=>{
  if (!shareUrl) return
  get('sharing-heading').textContent = `Share ${document.title}`
  get('share-description').textContent = story.publicExample
    ? `This link shares only the ${story.n} public breaches in the demo. It includes no personal information.`
    : 'The link includes only breach identifiers, not your name, email address or personal records. ' +
      `Anyone with the link can see ${story.n===1?'this breach':`all ${story.n} breaches`} and forward it.`
  get('share-list').textContent = story.matches.map(({title})=>title).join(', ')
  nativeShare.hidden = typeof navigator.share!=='function' || navigator.canShare?.({url:shareUrl})===false
  status.textContent = ''
  manualLink.hidden = true
  sharing.showModal()
  sharing.scrollTop = 0
}
sharing.onclose = ()=>{
  manualLink.value = ''
  get('share-list').replaceChildren()
}
function platform(id:string,endpoint:string,params:(url:string)=>Record<string,string>) {
  get(`share-${id}`).onclick = ()=>{
    const query = new URLSearchParams(params(shareUrl))
    window.open(`${endpoint}?${query}`,'_blank','noopener,noreferrer')
  }
}
const message = (url:string)=>({text:`${document.title} ${url}`})
platform('x','https://twitter.com/intent/tweet',url=>({text:document.title,url}))
platform('bluesky','https://bsky.app/intent/compose',message)
platform('facebook','https://www.facebook.com/sharer/sharer.php',url=>({u:url}))
platform('linkedin','https://www.linkedin.com/sharing/share-offsite/',url=>({url}))
platform('threads','https://www.threads.com/intent/post',message)
platform('reddit','https://www.reddit.com/submit',url=>({url,title:document.title}))
platform('whatsapp','https://wa.me/',message)
platform('telegram','https://t.me/share/url',url=>({url,text:document.title}))
nativeShare.onclick = async()=>{
  try {
    await navigator.share({title:document.title,url:shareUrl})
    sharing.close()
  } catch (error) {
    if (!(error instanceof DOMException && error.name==='AbortError'))
      status.textContent = 'Sharing is unavailable. Copy the link instead.'
  }
}
get('copy-link').onclick = async()=>{
  manualLink.hidden = true
  try {
    await navigator.clipboard.writeText(shareUrl)
    status.textContent = 'Link copied.'
  } catch {
    status.textContent = 'Copy the selected link manually.'
    manualLink.value = shareUrl
    manualLink.hidden = false
    manualLink.select()
  }
  sharing.scrollTop = sharing.scrollHeight
}

let original:Story
let catalogue:Story | undefined
const requestDialog = document.querySelector<HTMLDialogElement>('#catalogue-request')!
const retry = get('catalogue-retry')
async function playCatalogue() {
  enableAudio()
  if (!catalogue) {
    const request = new AbortController()
    requestDialog.onclose = ()=>request.abort()
    retry.hidden = true
    get('catalogue-status').textContent = 'Loading the public breach catalogue…'
    if (!requestDialog.open) requestDialog.showModal()
    try {
      const result = await loadCatalogue(request.signal)
      if (request.signal.aborted || !requestDialog.open) return
      catalogue = result
    } catch (error) {
      if (request.signal.aborted) return
      get('catalogue-status').textContent = linkMessage(error)
      retry.hidden = false
      return
    }
    requestDialog.close()
  }
  story = catalogue
  paused = false
  show(0)
}
retry.onclick = playCatalogue

function load(value:Story,sharePath='') {
  original = value
  story = value
  shareUrl = sharePath ? `${location.origin}${location.pathname}${sharePath}` : ''
  paused = false
  for (const id of ['highlights','annual-counts','type-counts','breach-list']) get(id).replaceChildren()
  show(-1)
}

document.querySelector<HTMLAnchorElement>('.brand')!.onclick = event=>{
  if (!story || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  paused = false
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
  if (!paused) enableAudio()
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
    case 'create': create.showModal(); break
    case 'catalogue': void playCatalogue(); break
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
      const list = get('type-counts')
      list.replaceChildren()
      const facts = [...story.highlights]
      if (!story.complete) facts.push('Data type information is incomplete. Counts unavailable.')
      get('highlights').replaceChildren(...facts.map(text=>{
        const item = document.createElement('li')
        item.textContent = text
        return item
      }))
      get('annual-counts').replaceChildren(...story.years.map((year,i)=>{
        const row = document.createElement('div')
        const term = document.createElement('dt')
        term.textContent = `${year}${story.asOf.startsWith(String(year))?' to date':''}`
        const count = document.createElement('dd')
        count.textContent = String(story.annual[i])
        row.append(term,count)
        return row
      }))
      get('breach-list').replaceChildren(referenceList(scene!.sources(progress)))
      for(const [label,count] of story.ranked) {
        const term = document.createElement('dt')
        const value = document.createElement('dd')
        term.textContent = label
        term.prepend(classIcon(label))
        value.textContent = String(count)
        list.append(term,value)
      }
      detail.showModal()
      detail.scrollTop = 0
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
preference.onchange = ()=>{
  reduced = preference.matches
  if (story) show(index,progress)
}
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
function setAudioSession(type:'playback'|'auto') {
  // iOS can otherwise treat Web Audio as ambient sound and mute it in Silent Mode.
  const browser: Navigator & {audioSession?: {type:string}} = navigator
  try {
    if (browser.audioSession) browser.audioSession.type = type
  } catch (error) {
    console.warn('Could not change the audio session. Using browser defaults.',error)
  }
}
function audioUnavailable() {
  const old = score
  score = undefined
  if (old && old.context.state!=='closed') void old.context.close()
  setAudioSession('auto')
  soundEnabled = false
  updateSoundControls()
  soundButton.textContent = 'Audio unavailable'
  previous = clock()
}
function enableAudio() {
  if (!soundEnabled) return
  try {
    if (!score || score.context.state==='closed') {
      setAudioSession('playback')
      const context = new AudioContext()
      score = new Score(context,track,musicStatus)
      context.onstatechange = () => { if (score?.context === context) sync() }
    }
    const {context} = score
    if (context.state==='running') return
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
    setAudioSession('auto')
  } else if (soundEnabled && index>=0) {
    enableAudio()
  }
  sync()
}
window.addEventListener('hashchange',()=>location.reload())
if (location.href.includes('#')) {
  const request = new AbortController()
  window.addEventListener('pagehide',()=>request.abort(),{once:true})
  stage.textContent = 'Loading the public breach catalogue…'
  const linked = await loadLink(location.hash,request.signal).catch((error:unknown)=>{
    stage.textContent = linkMessage(error)
    get('announce').textContent = stage.textContent
    return null
  })
  if (linked) {
    if (linked.fragment!==location.hash) history.replaceState(history.state,'',linked.fragment)
    load(linked,linked.fragment)
  }
} else if (!location.search || new URLSearchParams(location.search).get('demo')==='logos') {
  load(publicDemo(),'?demo=logos')
} else {
  stage.textContent = 'No story selected. Visit Have I Been Pwned to check an address.'
  document.querySelector('.options')!.remove()
}
const observer = new MutationObserver(()=>sync())
document.querySelectorAll('dialog').forEach(d=>observer.observe(d,{attributeFilter:['open']}))
document.onvisibilitychange = () => {
  if (score && active()) enableAudio()
  sync()
}

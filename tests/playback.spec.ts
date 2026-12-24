import { test, expect, type Page } from '@playwright/test'
import { createHash } from 'node:crypto'
import { synthetic } from './synthetic'

async function openHistory(page:Page,history:ReturnType<typeof synthetic>) {
  const rows = history.map(({id,month,classes},i)=>({
    Name:id,Title:`Example ${i+1}`,BreachDate:`${month}-01`,DataClasses:classes,IsVerified:true,
    IsSensitive:false,IsSpamList:false,IsFabricated:false,IsRetired:false,IsMalware:false,IsStealerLog:false,
  }))
  await page.route('https://haveibeenpwned.com/api/v3/breaches',route=>route.fulfill({json:rows}))
  const ids = rows.map(row=>createHash('sha256').update(row.Name).digest('base64url').slice(0,6))
  await page.goto(`/#v1.${ids.join('')}`)
  await page.locator('h1').waitFor()
}

test('shared links resolve locally and changing the fragment cannot leave stale results',async({page})=>{
  const requests:string[] = []
  await page.route('https://haveibeenpwned.com/**',route=>{
    requests.push(route.request().url())
    return route.fulfill({json:['Example','Adobe'].map(Name=>({
      Name,Title:Name,BreachDate:'2021-05-01',DataClasses:['Names'],IsVerified:true,
      IsSensitive:false,IsSpamList:false,IsFabricated:false,IsRetired:false,IsMalware:false,IsStealerLog:false,
    }))})
  })
  await page.goto('/#v1.0Cn4fj')
  await expect(page.locator('.ring i')).toHaveText('E')
  await page.click('[data-action=start]')
  await expect(page.locator('.latest-name')).toHaveText('Example')
  await page.click('#skip')
  await expect(page.locator('.summary h2')).toHaveText('1 breach')
  await page.click('.brand')
  await expect(page.locator('.intro .ring i')).toHaveText('E')
  await expect(page).toHaveURL(/#v1\.0Cn4fj$/)
  expect(requests).toEqual(['https://haveibeenpwned.com/api/v3/breaches'])
  await page.evaluate(()=>location.hash='v1.bad')
  await expect(page.locator('#stage')).toContainText('incomplete or unsupported')
  await expect(page.locator('.summary')).toHaveCount(0)
})

test('a shared story restores logos and requires a deliberate sharing action',async({page})=>{
  await page.route('https://haveibeenpwned.com/api/v3/breaches',route=>route.fulfill({json:[
    {Name:'Adobe',Title:'Adobe Example',BreachDate:'2013-10-04',DataClasses:['Names'],IsVerified:false,
      IsSensitive:false,IsRetired:false},
    {Name:'Example',Title:'Excluded',IsSensitive:true,IsRetired:false},
  ]}))
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async(url:string)=>{document.body.dataset.copied=url}}})
    Object.defineProperty(navigator,'share',{value:async(data:ShareData)=>{document.body.dataset.shared=data.url}})
    Object.defineProperty(navigator,'canShare',{value:()=>true})
    window.open = url=>{document.body.dataset.compose=String(url);return null}
  })
  await page.goto('/?unused=discard#v1.0Cn4fjcv064H')
  await expect(page).toHaveURL(/#v1\.cv064H$/)
  await expect(page.locator('.ring img')).toHaveAttribute('alt','Adobe Example')
  await page.click('#how')
  await expect(page.locator('#about')).toContainText("aren't encrypted")
  await page.keyboard.press('Escape')
  await page.click('#share')
  await expect(page.locator('#share-list')).toHaveText('Adobe Example')
  await page.click('#sharing .close')
  expect(await page.locator('body').evaluate(body=>Object.keys(body.dataset))).toEqual([])
  await page.click('#share')
  const link = new URL('/#v1.cv064H',page.url()).href
  await expect(page.locator('.networks button')).toHaveCount(8)
  await page.click('#copy-link')
  await expect(page.locator('body')).toHaveAttribute('data-copied',link)
  for (const [id,key] of Object.entries({x:'url',bluesky:'text',facebook:'u',linkedin:'url',threads:'text',reddit:'url',whatsapp:'text',telegram:'url'})) {
    await page.click(`#share-${id}`)
    const compose = new URL((await page.locator('body').getAttribute('data-compose'))!)
    expect(compose.searchParams.get(key)).toBe(key==='text'?`Pwned Rewind ${link}`:link)
    expect(compose.hash).toBe('')
  }
  await page.click('#native-share')
  await expect(page.locator('body')).toHaveAttribute('data-shared',link)
})

test('creating a Rewind explains the HIBP handoff before leaving the story',async({page})=>{
  await page.goto('/')
  for (const screen of ['intro','summary']) {
    await page.locator(`.${screen} [data-action=create]`).press('Enter')
    const prompt = page.getByRole('dialog',{name:'Create Your Own Rewind'})
    await expect(prompt.getByRole('img',{name:'Rewind'})).toBeVisible()
    await expect(prompt.getByRole('link')).toHaveAttribute('href','https://haveibeenpwned.com/')
    await prompt.getByRole('button',{name:'Close'}).click()
    await expect(page.locator(`.${screen} [data-action=create]`)).toBeFocused()
    if (screen==='intro') await page.click('[data-action=summary]')
  }
})

test('scrolling the catalogue counts keeps playback running',async({page})=>{
  await page.route('https://haveibeenpwned.com/api/v3/breaches',route=>route.fulfill({json:[{
    Name:'Example',Title:'Example',BreachDate:'2020-01-01',
    DataClasses:Array.from({length:40},(_,i)=>`Type ${i}`),
  }]}))
  await page.goto('/')
  await page.click('[data-action=catalogue]')
  await page.locator('.catalogue-counts').evaluate(list=>new Promise<void>(resolve=>{
    list.addEventListener('scroll',()=>resolve(),{once:true})
    list.scrollTop = 200
  }))
  const seek = page.locator('#seek')
  const position = Number(await seek.inputValue())
  await expect.poll(async()=>Number(await seek.inputValue())).toBeGreaterThan(position)
})

test('all breaches retries, seeks by month and returns to the original story',async({page})=>{
  let requests = 0
  await page.route('https://haveibeenpwned.com/api/v3/breaches',route=>{
    if (++requests===1) return route.fulfill({status:503})
    return route.fulfill({json:[
      {Name:'123RF',Title:'Third',BreachDate:'2022-01-01',DataClasses:['Names','Passwords']},
      {Name:'A',Title:'First',BreachDate:'2020-01-01',DataClasses:['Names','Names']},
      {Name:'B',Title:'Second',BreachDate:'2020-01-03',DataClasses:['Names']},
    ]})
  })
  await page.goto('/')
  await page.click('[data-action=catalogue]')
  await page.click('#catalogue-retry')
  await expect(page.locator('#share')).toBeHidden()
  const seek = page.locator('#seek')
  await seek.fill('1000')
  await expect(page.locator('.reel span')).toHaveText(['First','Second','Third'])
  await expect(page.locator('.reel img')).toHaveAttribute('alt','Third')
  await expect.poll(()=>page.locator('.reel img').evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await expect(page.locator('.catalogue-counts dd')).toHaveText(['3','1'])
  await seek.fill('100')
  await expect(page.locator('.reel span')).toHaveText(['First'])
  await expect(page.locator('.catalogue-counts dd:visible')).toHaveText(['2'])
  await page.click('#skip')
  await expect(page.locator('.summary h2')).toHaveText('3 breaches')
  await page.click('[data-action=start]')
  await expect(page.locator('.catalogue')).toBeVisible()
  await page.click('#prev')
  await expect(page.locator('.intro .ring img')).toHaveCount(18)
  await expect(page.locator('#share')).toBeVisible()
  expect(requests).toBe(2)
})

test('the public logo demo plays the fixed examples without external requests',async({page})=>{
  const external:string[] = []
  page.on('request',request=>{
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.hostname!=='127.0.0.1') external.push(url.hostname)
  })
  await page.goto('/?demo=logos')
  await expect(page.locator('.intro .ring img')).toHaveCount(18)
  await page.click('#share')
  await expect(page.locator('#share-list')).toContainText('MySpace, Last.fm, LinkedIn')
  await page.keyboard.press('Escape')
  await page.click('[data-action=start]')
  await expect(page.locator('.companies .latest-name')).toHaveText('MySpace')
  await page.click('#skip')
  await expect(page.locator('.summary h2')).toHaveText('18 breaches')
  await page.click('[data-action=detail]')
  await expect(page.locator('#annual-counts dt').first()).toHaveText('2008')
  await expect(page.locator('#annual-counts dd').first()).toHaveText('1')
  await expect(page.locator('#breach-list li')).toHaveCount(18)
  expect(external).toEqual([])
})

test('evidence lists pair approved names and icons with one-off types and pause for reading',async({page})=>{
  await openHistory(page,[
    {id:'hidden-a',month:'2020-01',classes:['Names','Passwords']},
    {id:'hidden-b',month:'2020-02',classes:['Names']},
    {id:'hidden-c',month:'2020-03',classes:['Names','Usernames']},
  ])
  await page.click('[data-action=start]')
  for (let i=0;i<12 && !await page.locator('.breadth#stage').count();i++) await page.keyboard.press('ArrowRight')
  await expect(page.locator('#stage.breadth')).toBeVisible()
  const rows = page.locator('aside li')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('Example 1')
  await expect(rows.first().locator('span')).toHaveText('Passwords')
  await expect(rows.last().locator('span')).toHaveText('Usernames')
  await expect(page.locator('aside .class-icon')).toHaveCount(2)
  await page.click('aside button')
  await expect(page.locator('#sources li')).toHaveCount(2)
  await expect(page.locator('#sources')).not.toContainText('hidden-')
  const position = await page.locator('#seek').inputValue()
  await page.waitForTimeout(250)
  await expect(page.locator('#seek')).toHaveValue(position)
  await page.keyboard.press('Escape')
  await expect.poll(()=>page.locator('#seek').inputValue()).not.toBe(position)
})

test('Play requests media audio and Resume restarts a suspended context',async({page})=>{
  await page.addInitScript(()=>{
    if (typeof AudioContext==='undefined') return
    const session = {type:'auto'}
    Object.defineProperty(navigator,'audioSession',{value:session})
    window.AudioContext = new Proxy(AudioContext,{
      construct(Target) {
        const context = new Target()
        document.body.dataset.sessionAtStart = session.type
        context.addEventListener('statechange',()=>{document.body.dataset.audioState = context.state})
        document.addEventListener('interrupt',()=>void context.suspend())
        return context
      }
    })
  })
  await page.goto('/')
  test.skip(!await page.evaluate(()=>typeof AudioContext!=='undefined'),'Web Audio unavailable')
  const body = page.locator('body')
  await page.click('[data-action=start]')
  await expect(body).toHaveAttribute('data-session-at-start','playback')
  await page.click('#pause')
  await page.evaluate(()=>document.dispatchEvent(new Event('interrupt')))
  await expect(body).toHaveAttribute('data-audio-state','suspended')
  await page.click('#pause')
  await expect(body).toHaveAttribute('data-audio-state','running')
})

test('sound starts with playback and pauses on seek, or reports unavailable without blocking playback',async({page})=>{
  await page.addInitScript(()=>{
    if (typeof AudioContext === 'undefined') return
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function(...args) {
      const data = document.documentElement.dataset
      data.tracks = String(Number(data.tracks ?? 0)+1)
      data.duration = String(this.buffer?.duration)
      start.apply(this,args)
    }
  })
  await page.goto('/')
  const starts = async()=>Number(await page.locator('html').getAttribute('data-tracks'))
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true')
  expect(await starts()).toBe(0)
  await page.getByRole('button',{name:'Play with sound'}).click()
  if (!await page.evaluate(()=>typeof AudioContext !== 'undefined')) {
    await expect(page.locator('#sound')).toHaveText('Audio unavailable')
    await expect.poll(async()=>Number(await page.locator('#seek').inputValue())).toBeGreaterThan(100)
    return
  }
  await expect.poll(starts).toBe(1)
  const durations = new Set([await page.locator('html').getAttribute('data-duration')])
  for (const [i,name] of ['packet-rush','iron-signal'].entries()) {
    await page.click('.music')
    await page.click(`#music button[value="${name}"]`)
    await expect.poll(starts).toBe(i+2)
    durations.add(await page.locator('html').getAttribute('data-duration'))
    await expect(page.locator('.companies')).toBeVisible()
  }
  expect(durations.size).toBe(3)
  await page.locator('#seek').fill('400')
  const stopped = await starts()
  await page.click('.music')
  await page.click('#music button[value="packet-rush"]')
  await page.waitForTimeout(350)
  expect(await starts()).toBe(stopped)
  await page.click('#pause')
  await expect.poll(starts).toBeGreaterThan(stopped)
  await page.click('#sound')
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','false')
  const muted = await starts()
  await page.click('.music')
  await page.click('#music button[value="cache-money"]')
  await page.waitForTimeout(350)
  expect(await starts()).toBe(muted)
})

test('one click runs through the question and summary without cutting off notes',async({page})=>{
  test.setTimeout(90000)
  await page.addInitScript(()=>{
    if (typeof OscillatorNode === 'undefined') return
    const stop = OscillatorNode.prototype.stop
    const scheduled = new WeakSet<OscillatorNode>()
    OscillatorNode.prototype.stop = function(when) {
      if (scheduled.has(this)) document.documentElement.dataset.cut = 'true'
      scheduled.add(this)
      stop.call(this,when)
    }
  })
  await page.goto('/')
  await page.click('[data-action=start]')
  await expect(page.locator('.question')).toBeVisible({timeout:40000})
  await expect(page.locator('.answer')).toBeVisible({timeout:10000})
  await expect(page.locator('.summary')).toBeVisible({timeout:60000})
  await expect(page.locator('html')).not.toHaveAttribute('data-cut','true')
})

test('muting before play keeps the story silent',async({page})=>{
  await page.goto('/')
  await page.click('#sound')
  await page.getByRole('button',{name:'Play story'}).click()
  await expect(page.locator('.companies')).toBeVisible()
  await expect(page.locator('#sound')).toHaveText('Sound off')
})

test('pause, seek, resize, step and replay preserve the story',async({page})=>{
  await page.goto('/')
  await page.click('[data-action=start]')
  await page.click('#pause')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('.growth')).toBeVisible()
  await expect(page.locator('.growth .logos')).toHaveCount(0)
  const seek = page.locator('#seek')
  await seek.fill('500')
  const text = await page.locator('.growth').textContent()
  await page.setViewportSize({width:390,height:844})
  await expect(seek).toHaveValue('500')
  await seek.fill('990')
  await expect(page.locator('.growth .breadth')).toHaveText('Across 18 breaches')
  await expect(page.locator('.cloud .class-icon')).toHaveCount(6)
  await seek.fill('500')
  expect(await page.locator('.growth').textContent()).toBe(text)
  await page.click('#prev')
  await expect(page.locator('.companies')).toBeVisible()
  await page.click('#skip')
  await page.click('[data-action=detail]')
  await expect(page.locator('#type-counts dt').first()).toHaveText('Email addresses')
  await expect(page.locator('#type-counts dt .class-icon')).toHaveCount(await page.locator('#type-counts dt').count())
  await page.keyboard.press('Escape')
  await page.click('[data-action=start]')
  await expect(page.locator('.companies')).toBeVisible()
  await expect(page.locator('#pause')).toHaveAccessibleName('Pause')
})

test('the Rewind title fits on one line even when the stage stops growing',async({page})=>{
  await page.goto('/')
  const title = page.locator('.intro h1')
  await title.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  for (const [width,height] of [[390,844],[1920,1080],[2560,1440],[2880,1620],[3200,1800],[3840,2160]]) {
    await page.setViewportSize({width,height})
    const fits = await title.evaluate(heading=>{
      const text = document.createRange()
      text.selectNodeContents(heading)
      return text.getClientRects().length===1 && heading.scrollWidth<=heading.clientWidth
    })
    expect.soft(fits,`Rewind at ${width}×${height}`).toBe(true)
  }
})

test('reduced motion exposes settled scenes across screen sizes',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await openHistory(page,synthetic(35))
  await page.evaluate(()=>document.fonts.ready)
  for (const scene of ['intro','companies','growth','first','question','answer','race','change','breadth','span','record','summary']) {
    await expect(page.locator(`#stage.${scene}`)).toBeVisible()
    await expect(page.locator('#pause')).toBeHidden()
    if (scene==='first') {
      await expect(page.locator('.months span')).toHaveCount(12)
      await expect(page.locator('.months .lit span')).toHaveText('Jan')
    }
    if (scene==='record' || scene==='summary') {
      await expect(page.locator('.year > span:first-of-type')).toHaveText(
        Array.from({length:13},(_,i)=>String(2013+i)))
    }
    for (const [width,height] of [[320,568],[375,667],[390,844],[430,745],[440,956],[844,390],[768,1024],[1366,768],[1920,1080]]) {
      await page.setViewportSize({width,height})
      const size = await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight])
      expect.soft(size,`${scene} at ${width}`).toEqual([width,height])
    }
    await page.keyboard.press('ArrowRight')
  }
})

test('keyboard soundtrack selection stays inside a narrow viewport without changing scenes',async({page})=>{
  await page.setViewportSize({width:320,height:568})
  await page.goto('/')
  await page.locator('h1').waitFor()
  await page.click('.music')
  await expect(page.locator('#music')).toBeInViewport({ratio:1})
  await expect(page.locator('#music button').first()).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('.music')).toHaveAccessibleName('Soundtrack: Packet Rush')
  await expect(page.locator('.music')).toBeFocused()
  await expect(page.locator('.intro')).toBeVisible()
})

test('unavailable catalogue does not present a zero-match story',async({page})=>{
  await page.route('https://haveibeenpwned.com/api/v3/breaches',route=>route.fulfill({status:503}))
  await page.goto('/#v1.cv064H')
  await expect(page.locator('#stage')).toContainText('Could not load the HIBP catalogue')
  await expect(page.locator('#share')).toBeHidden()
  await expect(page.locator('.summary')).toHaveCount(0)
})

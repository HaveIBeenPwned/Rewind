import { test, expect } from '@playwright/test'

test('the public logo demo plays the fixed examples without external requests',async({page})=>{
  const external:string[] = []
  page.on('request',request=>{
    const url = new URL(request.url())
    if (url.protocol.startsWith('http') && url.hostname!=='127.0.0.1') external.push(url.hostname)
  })
  await page.goto('/?demo=logos')
  await expect(page.locator('.intro .ring img')).toHaveCount(18)
  await page.click('[data-action=start]')
  await expect(page.locator('.companies .latest-name')).toHaveText('MySpace')
  await page.click('#skip')
  await expect(page.locator('.summary h2')).toHaveText('18 breaches')
  expect(external).toEqual([])
})

test('evidence lists pair approved names and icons with one-off types and pause for reading',async({page})=>{
  await page.goto('/')
  await page.click('#settings')
  const history = [
    {id:'hidden-a',month:'2020-01',classes:['Names','Passwords']},
    {id:'hidden-b',month:'2020-02',classes:['Names']},
    {id:'hidden-c',month:'2020-03',classes:['Names','Usernames']},
  ]
  await page.setInputFiles('#private',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(history))})
  await page.click('#settings')
  await page.selectOption('#jump',{label:'breadth'})
  const rows = page.locator('aside li')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('Breach 1')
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
  await page.click('#settings')
  await page.selectOption('#speed','5')
  await page.click('#demo')
  await page.click('[data-action=start]')
  await expect(page.locator('.question')).toBeVisible({timeout:8000})
  await expect(page.locator('.answer')).toBeVisible()
  await expect(page.locator('.summary')).toBeVisible({timeout:15000})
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
  await expect(page.locator('.growth .breadth')).toHaveText('Across 35 breaches')
  await expect(page.locator('.cloud .class-icon')).toHaveCount(6)
  await seek.fill('500')
  expect(await page.locator('.growth').textContent()).toBe(text)
  await page.click('#prev')
  await expect(page.locator('.companies')).toBeVisible()
  await page.click('#skip')
  await page.click('[data-action=detail]')
  await expect(page.locator('#detail dt').first()).toHaveText('Email addresses')
  await expect(page.locator('#detail dt .class-icon')).toHaveCount(await page.locator('#detail dt').count())
  await page.keyboard.press('Escape')
  await page.click('[data-action=start]')
  await expect(page.locator('.companies')).toBeVisible()
  await expect(page.locator('#pause')).toHaveAccessibleName('Pause')
})

test('reduced motion exposes settled scenes across screen sizes',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('/')
  await page.locator('h1').waitFor()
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
    for (const [width,height] of [[320,568],[390,844],[844,390],[768,1024],[1366,768],[1920,1080]]) {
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

test('unavailable catalogue does not replace the current story with zero',async({page})=>{
  await page.route('https://haveibeenpwned.com/api/v3/breaches',route=>route.fulfill({status:503}))
  await page.goto('/')
  await page.click('#settings')
  await page.click('#api')
  await expect(page.locator('#studio [role=status]')).toContainText('Previous story unchanged')
  await page.keyboard.press('Escape')
  await page.click('[data-action=summary]')
  await expect(page.locator('.summary strong')).toHaveText('35')
})

import { expect, test } from 'vitest'
import { catalogue, plan } from '../src/story'
import { synthetic } from './synthetic'
import { references } from '../src/references'
import { catalogueStory, loadLink, resolveStory, storyFragment } from '../src/links'

const asOf = '2026-12'

test('the full catalogue covers every title and counts each class once per breach in monthly groups',()=>{
  const rows = synthetic(1200).map(({id,month,classes})=>({
    Name:id,Title:`Example ${id}`,BreachDate:`${month}-01`,DataClasses:[...classes,'Email addresses'],
  }))
  const story = catalogueStory(rows.reverse(),asOf)
  expect(story.scenes).toEqual([{kind:'catalogue',seconds:60},{kind:'summary',seconds:0}])
  expect(story.batches.map(b=>b.month)).toEqual(story.months)
  expect(story.batches.flatMap(b=>b.brands.map(brand=>brand.title))).toEqual(story.matches.map(m=>m.title))
  for (const batch of story.batches) expect(batch.totals.get('Email addresses')).toBe(batch.size)
  expect(story.batches.at(-1)?.totals).toEqual(new Map(story.ranked))
  expect(()=>catalogueStory([],asOf)).toThrow(/unavailable/)
  expect(()=>catalogueStory([...rows,{...rows[0],DataClasses:null}],asOf)).toThrow(/incomplete/)
})

test('link IDs use the exact UTF-8 name and the first six Base64URL digest characters',async()=>{
  expect(await storyFragment(['Adobe','adobe','Tést','Evite'])).toBe('#v1.cv064H7pAhyEQXRCayZwQoC-')
  await expect(storyFragment(['Example198153','Example72361'])).rejects.toThrow(/ambiguous/)
})

test('invalid fragments fail before a catalogue request',async()=>{
  for (const fragment of ['#v1.','#v2.cv064H','#v1.cv064','#v1.cv064+','#v1.cv064Hcv064H'])
    await expect(loadLink(fragment,new AbortController().signal)).rejects.toThrow(/link/)
})

test('resolution rejects partial, restricted and colliding selections without blocking unrelated IDs',async()=>{
  const rows = ['Example198153','Example72361','Example','Adobe'].map(Name=>({
    Name,Title:`Title: ${Name}`,BreachDate:'2020-01-01',DataClasses:['Names'],
    IsVerified:true,IsSensitive:Name==='Adobe',IsRetired:false,IsSpamList:false,
    IsFabricated:false,IsMalware:false,IsStealerLog:false,
  }))
  await expect(resolveStory(['0Cn4fj','HSre12'],rows)).rejects.toThrow(/ambiguous/)
  await expect(resolveStory(['0Cn4fj','0cn4fj'],rows)).rejects.toThrow(/missing/)
  await expect(resolveStory(['cv064H'],rows)).rejects.toThrow(/unavailable/)
  const story = await resolveStory(['0Cn4fj'],rows)
  expect(story.matches.map(m=>m.title)).toEqual(['Title: Example'])
})

test('personalised stories omit only sensitive and retired breaches before counting',async()=>{
  const base = {BreachDate:'2020-01-01',IsSensitive:false,IsRetired:false,DataClasses:['Names']}
  const rows = [
    {Name:'Unverified',IsVerified:false},{Name:'Spam',IsSpamList:true},{Name:'Fabricated',IsFabricated:true},
    {Name:'Malware',IsMalware:true},{Name:'Logs',IsStealerLog:true},
    {Name:'Sensitive',IsSensitive:true,DataClasses:['Passwords']},{Name:'Retired',IsRetired:true},
  ].map(row=>({...base,...row,Title:row.Name}))
  const ids = (await storyFragment(rows.map(row=>row.Name))).slice(4).match(/.{6}/g)!
  const story = await resolveStory(ids,rows)
  expect(story.ranked).toEqual([['Names',5]])
  expect(story.fragment).toBe(`#v1.${ids.slice(0,5).join('')}`)
  await expect(resolveStory(ids.slice(5),rows)).rejects.toThrow(/unavailable/)
  expect(catalogueStory(rows,asOf).n).toBe(7)
})

test('one-off types stay paired with their own breaches and tied endpoints stay together',()=>{
  const story = plan([
    {id:'secret-a',month:'2021-01',classes:['A','B','C']},
    {id:'secret-b',month:'2021-01',classes:['A']},
    {id:'secret-c',month:'2022-02',classes:['A','D']},
  ],asOf)
  const rows = (kind:string)=>references(story,story.scenes.find(s=>s.kind===kind)!)
  expect(rows('breadth').map(r=>[r.match.title,r.types])).toEqual([['Breach 1',['B','C']],['Breach 3',['D']]])
  expect(rows('first').map(r=>r.match.title)).toEqual(['Breach 1','Breach 2'])
  expect(rows('span')).toHaveLength(3)
  expect(JSON.stringify(rows('breadth'))).not.toContain('secret-')
})

test('the early window does not reveal later breaches and comparisons retain both groups',()=>{
  const story = plan(synthetic(35),asOf)
  const rows = (kind:string,early=false)=>references(story,story.scenes.find(s=>s.kind===kind)!,early)
  expect(rows('question')).toEqual(rows('answer'))
  expect(rows('answer').map(r=>r.match)).toEqual(story.matches.slice(0,10))
  expect(rows('race',true).map(r=>r.match)).toEqual(story.matches.slice(0,10))
  expect(rows('race').filter(r=>r.types?.length===2)).toHaveLength(story.overlap!)
  expect(rows('change').filter(r=>r.caption==='Latest 10')).toHaveLength(10)
})

test('logos follow scoped, tied batches, never a guessed match or remote image',()=>{
  const rows = ['a','b','c'].map(id=>({id,month:'2020-03',classes:['A']}))
  const local = {title:'Example',logo:'data:image/png;base64,AAAA'}
  const approved = new Map([['b',local],['a',local],['c',{title:'Remote',logo:'https://example.org/logo.png'}],['other',local]])
  const story = plan(rows,asOf,'owner',approved)
  expect(story.brands.map(b=>b.id)).toEqual(['a','b'])
  expect(story.batches.map(b=>b.brands.length)).toEqual([2])
  expect(plan(rows,asOf,'recipient').brands).toEqual([])
})

test('same-month groups are order independent and duplicates do not inflate counts',()=>{
  const rows = [
    {id:'a',month:'2020-03',classes:['A','A','B']},
    {id:'b',month:'2020-03',classes:['B']},
  ]
  const story = plan([...rows,rows[0]],asOf)
  expect(story).toEqual(plan(rows.reverse(),asOf))
  expect(story.ranked).toEqual([['B',2],['A',1]])
  expect(story.batches.map(b=>b.size)).toEqual([2])
  expect(()=>plan([...rows,{...rows[0],classes:[]}],asOf)).toThrow(/Conflicting/)
})

test('calendar gaps break streaks and ties are retained',()=>{
  const rows = [2001,2002,2003,2014,2015,2016].map(year=>({id:String(year),month:`${year}-01`,classes:[]}))
  expect(plan(rows,asOf).streaks).toEqual([[2001,2002,2003],[2014,2015,2016]])
  expect(plan([rows[0],rows.at(-1)],asOf).streak).toBe(1)
})

test('unknowns suppress unsupported scenes, not the breach count',()=>{
  const story = plan([{id:'a',month:null,classes:null}],asOf)
  expect(story.n).toBe(1)
  expect(story.complete).toBe(false)
  expect(story.scenes.map(s=>s.kind)).toEqual(['companies','growth','summary'])
  expect(()=>plan(null,asOf)).toThrow()
})

test('catalogue joins on Name and rejects missing IDs and impossible dates',()=>{
  const record = {Name:'key',Title:'other',BreachDate:'2020-02-29',DataClasses:['A']}
  expect(catalogue([record],['key'])[0].month).toBe('2020-02')
  expect(()=>catalogue([record],['other'])).toThrow(/Unresolved/)
  expect(()=>catalogue([{...record,BreachDate:'2021-02-29'}],['key'])).toThrow()
})

test('question cannot split a tied month',()=>{
  const rows = synthetic(35)
  expect(plan(rows,asOf).shared).toBeDefined()
  rows[10].month = rows[9].month
  expect(plan(rows,asOf).shared).toBeUndefined()
})

test.each([0,1,2,10,35,100,250])('keeps all %i events within budget',n=>{
  const story = plan(synthetic(n),asOf)
  expect(story.n).toBe(n)
  expect(story.scenes.slice(0,2).map(s=>s.kind)).toEqual(n?['companies','growth']:['summary'])
  expect(story.batches.length).toBeLessThanOrEqual(40)
  expect(story.batches.at(-1)?.size ?? 0).toBe(n)
  const duration = story.scenes.reduce((s,v)=>s+v.seconds,0)
  expect(duration).toBeLessThanOrEqual(61)
  if (n>=10) expect(duration).toBeGreaterThanOrEqual(59)
})

test('peak years and completed gaps preserve ties across calendar boundaries',()=>{
  const rows = ['2022-01','2022-01','2022-01','2023-02','2024-03','2024-03','2024-03']
    .map((month,i)=>({id:String(i),month,classes:['A',...(i===0?['B']:[])]}))
  const {scenes} = plan(rows,asOf)
  expect(scenes).toContainEqual(expect.objectContaining({kind:'peak',years:[2022,2024],count:3}))
  expect(scenes).toContainEqual(expect.objectContaining({kind:'gap',length:12,intervals:[['2022-01','2023-02'],['2023-02','2024-03']]}))
  expect(scenes).toContainEqual(expect.objectContaining({kind:'breadth',singles:1,types:2}))
})

test('a tie at the latest window boundary suppresses the change comparison',()=>{
  const rows = synthetic(35)
  expect(plan(rows,asOf).scenes.some(s=>s.kind==='change')).toBe(true)
  rows[25].month = rows[24].month
  expect(plan(rows,asOf).scenes.some(s=>s.kind==='change')).toBe(false)
})

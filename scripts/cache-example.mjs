import { writeFile } from 'node:fs/promises'

// Fixed public examples only. Never derive these requests from an imported history.
const names = ['MySpace','Lastfm','LinkedIn','Disqus','Dropbox','Tumblr','Evite','imgur',
  'Adobe','Kickstarter','Bitly','Patreon','MyFitnessPal','Deezer','Canva','Zynga','Wattpad','Gravatar']
async function get(url) {
  const response = await fetch(url, {headers:{'User-Agent':'RewindLocalPrototype'},redirect:'error'})
  if (!response.ok) throw Error(`${url}: ${response.status}`)
  return response
}
const rows = await (await get('https://haveibeenpwned.com/api/v3/breaches')).json()
const records = []
for (const name of names) {
  const row = rows.find(r=>r.Name===name)
  if (!row?.IsVerified || row.IsSensitive || row.IsRetired || row.IsSpamList || row.IsFabricated ||
      row.IsMalware || new URL(row.LogoPath).origin !== 'https://logos.haveibeenpwned.com')
    throw Error(`Review public example: ${name}`)
  const image = await get(row.LogoPath)
  const bytes = Buffer.from(await image.arrayBuffer())
  if (bytes.toString('hex',0,8)!=='89504e470d0a1a0a') throw Error(`Expected PNG for ${name}`)
  records.push({Name:name,Title:row.Title,BreachDate:row.BreachDate,DataClasses:row.DataClasses,
    logo:`data:image/png;base64,${bytes.toString('base64')}`})
}
await writeFile(new URL('../src/public-example.json',import.meta.url), JSON.stringify(records))
console.log(`Cached ${records.length} public examples for offline development.`)

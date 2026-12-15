import { copyFile, readFile, writeFile } from 'node:fs/promises'

const response = await fetch('https://haveibeenpwned.com/api/v3/dataClasses/descriptions', {
  headers:{'User-Agent':'RewindLocalPrototype'}, redirect:'error',
})
if (!response.ok) throw Error(`Data classes: ${response.status}`)
const rows = await response.json()
if (!Array.isArray(rows) || !rows.length) throw Error('Expected data class descriptions')
const icons = new Map()
async function svg(id) {
  const bytes = await readFile(`node_modules/bootstrap-icons/icons/${id}.svg`)
  return `data:image/svg+xml;base64,${bytes.toString('base64')}`
}
for (const {name,icons:ids} of rows) {
  if (typeof name!=='string' || !name.trim() || icons.has(name) ||
      typeof ids?.bi!=='string' || !/^bi:[a-z0-9-]+$/.test(ids.bi))
    throw Error(`Invalid data class icon: ${name}`)
  icons.set(name,await svg(ids.bi.slice(3)))
}
await copyFile('node_modules/bootstrap-icons/LICENSE','public/bootstrap-icons-LICENSE.txt')
await writeFile('src/class-icons.json',JSON.stringify({
  fallback:await svg('collection'), classes:Object.fromEntries(icons),
},null,2)+'\n')
console.log(`Cached ${icons.size} data class icons.`)

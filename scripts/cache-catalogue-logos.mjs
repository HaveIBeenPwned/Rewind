import { writeFile } from 'node:fs/promises'
import { chromium } from 'playwright'

async function get(url) {
  const response = await fetch(url,{redirect:'error',headers:{'User-Agent':'RewindLogoCache'}})
  if (!response.ok) throw Error(`${url}: ${response.status}`)
  return response
}

const rows = await (await get('https://haveibeenpwned.com/api/v3/breaches')).json()
const urls = new Set(rows.map(row=>row.LogoPath))
const pending = urls.values()
const images = new Map()
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  async function worker() {
    for (const url of pending) {
      if (new URL(url).origin!=='https://logos.haveibeenpwned.com') throw Error('Unexpected logo host')
      const bytes = Buffer.from(await (await get(url)).arrayBuffer())
      if (bytes.toString('hex',0,8)!=='89504e470d0a1a0a') throw Error(`Expected PNG: ${url}`)
      const mark = await page.evaluate(async src=>{
        const image = new Image()
        image.src = src
        await image.decode()
        const canvas = document.createElement('canvas')
        const scale = Math.min(1,64/Math.max(image.width,image.height))
        canvas.width = Math.max(1,Math.round(image.width*scale))
        canvas.height = Math.max(1,Math.round(image.height*scale))
        const ctx = canvas.getContext('2d')
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(image,0,0,canvas.width,canvas.height)
        // Give pale, transparent marks a contrasting tile.
        const pixels = ctx.getImageData(0,0,canvas.width,canvas.height).data
        let light = 0, weight = 0
        for (let i=0;i<pixels.length;i+=4) {
          light += pixels[i+3]*(.21*pixels[i]+.72*pixels[i+1]+.07*pixels[i+2])
          weight += pixels[i+3]
        }
        return {logo:canvas.toDataURL('image/webp',.92),dark:light>weight*190}
      },`data:image/png;base64,${bytes.toString('base64')}`)
      images.set(url,mark)
    }
  }
  await Promise.all(Array.from({length:6},worker))
} finally {
  await browser.close()
}
const pack = Object.fromEntries(rows.map(row=>[row.Name,images.get(row.LogoPath)]))
await writeFile(new URL('../public/catalogue-logos.json',import.meta.url),JSON.stringify(pack))
console.log(`Cached ${images.size} logos for ${rows.length} public breaches.`)

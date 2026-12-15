import type { Scene, Story } from './story'

type Match = Story['matches'][number]
export type Reference = {
  match:Match
  caption?:string
  types?:string[]
  shared?:string[]
}

export function references(story:Story, scene:Scene, early=false):Reference[] {
  const {matches,months,ranked,windowSize,streaks,streak} = story
  const dates = (values:string[])=>matches.filter(m=>m.month && values.includes(m.month)).map(match=>({match}))
  switch (scene.kind) {
    case 'first': return dates(months.slice(0,1))
    case 'question':
    case 'answer': return matches.slice(0,windowSize).map(match=>({match}))
    case 'change': {
      const window = (items:Match[],caption:string)=>items.map(match=>({
        match,caption:`${caption} ${scene.width}`,types:match.classes?.includes(scene.name)?[scene.name]:[],
      }))
      return [...window(matches.slice(0,scene.width),'First'),...window(matches.slice(-scene.width),'Latest')]
        .sort((a,b)=>b.types.length-a.types.length)
    }
    case 'race': {
      const names = story.race!.map(([name])=>name)
      const rows = (early?matches.slice(0,windowSize):matches).map(match=>({
        match,types:names.filter(name=>match.classes?.includes(name)),
      }))
      return early ? rows : rows.filter(row=>row.types.length).sort((a,b)=>b.types.length-a.types.length)
    }
    case 'breadth': {
      if (!scene.singles) return matches.map(match=>({match,types:match.classes ?? []}))
      const singles = new Set(ranked.filter(([,count])=>count===1).map(([name])=>name))
      return matches.map(match=>({match,types:match.classes?.filter(name=>singles.has(name)) ?? []}))
        .filter(row=>row.types.length)
    }
    case 'overlap': {
      const shared = ranked.filter(([,count])=>count===2).map(([name])=>name)
      return matches.map(match=>({match,types:match.classes ?? [],shared}))
    }
    case 'clusters': return dates(months.filter(month=>matches.filter(m=>m.month===month).length>1))
    case 'peak': return dates(months.filter(month=>scene.years.includes(Number(month.slice(0,4)))))
    case 'gap': return dates(scene.intervals.flat())
    case 'span': return dates([scene.first,scene.latest])
    case 'record': return streak>=3
      ? dates(months.filter(month=>streaks.some(run=>run.includes(Number(month.slice(0,4))))))
      : dates(months)
    case 'growth':
    case 'summary': return matches.map(match=>({match,types:match.classes ?? undefined,
      caption:match.classes===null?'Data types unavailable':undefined}))
    case 'catalogue':
    case 'companies': return []
  }
}

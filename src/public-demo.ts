import examples from './public-example.json'
import { catalogue, plan } from './story'

const reverseMarks = new Set(['MySpace','Tumblr','imgur','Canva','Zynga'])
export const approved = new Map(examples.map(row=>[row.Name,{
  title:row.Title, logo:row.logo, dark:reverseMarks.has(row.Name),
}]))

export function publicDemo() {
  const snapshot = new Date().toISOString().slice(0,7)
  return plan(catalogue(examples,examples.map(row=>row.Name)),snapshot,'recipient',approved,true)
}

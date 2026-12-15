const types = ['Names','Phone numbers','Usernames','Dates of birth','IP addresses','Physical addresses','Geographic locations','Job titles','Purchases']
export function synthetic(n: number) {
  return Array.from({length:n}, (_,i) => {
    const month = Math.floor(i*148/Math.max(1,n-1))
    return {
      id:`demo-${i}`, month:`${2013+Math.floor(month/12)}-${String(month%12+1).padStart(2,'0')}`,
      classes:['Email addresses', ...(i<Math.ceil(n/2) ? ['Passwords'] : []),
        ...(i>=Math.floor(n/2) ? ['Names'] : []), types[1+i%8], types[1+(i*3+2)%8]],
    }
  })
}

const specialScreens=new Set(['customize','lobby','map','journal','inventory','craft','worlds','world-new','settings','pause','multiplayer','dialogue','replay-result','ending']);

export function layoutFor(name:string){
  return specialScreens.has(name)?name:'utility';
}

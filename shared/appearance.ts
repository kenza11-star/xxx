export interface ChassisStyle {shell:number;coating:number;badge:number}
export const factoryStyle:ChassisStyle={shell:0,coating:0,badge:0};
export function readStyle(value:unknown):ChassisStyle{
  const input=(value&&typeof value==='object'?value:{}) as Partial<ChassisStyle>;
  const index=(n:number|undefined,max:number)=>Number.isInteger(n)&&n!>=0&&n!<=max?n!:0;
  return {shell:index(input.shell,3),coating:index(input.coating,2),badge:index(input.badge,2)};
}

export function callsign(value:unknown){
  return typeof value==='string'?Array.from(value.slice(0,96).trim().replace(/[^\p{L}\p{M}\p{N} _.-]/gu,'')).slice(0,20).join('').trim():'';
}

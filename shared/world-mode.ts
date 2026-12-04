export const modes=['story','sandbox','creative','exploration'] as const;
export type WorldMode=typeof modes[number];
export const difficulties=['relaxed','standard','hard'] as const;
export type Difficulty=typeof difficulties[number];
export const freeDistricts=[19,15,18,14,16,17] as const;
export interface FieldRules {mode:WorldMode;difficulty:Difficulty}
export function readField(value:unknown):FieldRules|undefined{
  if(!value||typeof value!=='object')return;
  const data=value as Partial<FieldRules>;
  if(!modes.includes(data.mode!)||!difficulties.includes(data.difficulty!))return;
  return {mode:data.mode!,difficulty:data.difficulty!};
}
export const freeField=(field?:FieldRules)=>!!field&&field.mode!=='story';

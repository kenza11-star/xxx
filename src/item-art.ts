import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, TorusGeometry } from 'three';
import type { BufferGeometry } from 'three';

const steel=new MeshStandardMaterial({color:0x91a6c4,metalness:.75,roughness:.3});
const dark=new MeshStandardMaterial({color:0x2a374e,metalness:.45,roughness:.49});
const copper=new MeshStandardMaterial({color:0xea976d,metalness:.75,roughness:.3});
const plastic=new MeshStandardMaterial({color:0x89bdf2,roughness:.37,metalness:.1});
const fabric=new MeshStandardMaterial({color:0xcecfb9,roughness:.91});
const board=new MeshStandardMaterial({color:0x408879,roughness:.56,metalness:.13});
const white=new MeshStandardMaterial({color:0xe4eefe,roughness:.35});
const red=new MeshStandardMaterial({color:0xf08b83,roughness:.35});

export const partIds=['a','f','c','w','b','g','e','r','p'] as const;
export function itemModel(id:string){
  const group=new Group();
  const local=new Map<MeshStandardMaterial,MeshStandardMaterial>();
  const add=(geo:BufferGeometry,mat:MeshStandardMaterial,x=0,y=0,z=0)=>{
    const material=local.get(mat)??mat.clone();
    local.set(mat,material);
    const part=new Mesh(geo,material);
    part.position.set(x,y,z);
    group.add(part);
    return part;
  };
  const block=(wx:number,h:number,d:number,m:MeshStandardMaterial,x=0,y=0,z=0)=>add(new BoxGeometry(wx,h,d),m,x,y,z);
  const coil=(r:number,t:number,m:MeshStandardMaterial,y=0,x=0,z=0)=>{
    const part=add(new TorusGeometry(r,t,9,30),m,x,y,z);
    part.rotation.x=Math.PI/2;
    return part;
  };
  if(id==='a'){
    for(let i=0;i<3;i++){
      const bar=block(.92,.14,.43,i===2?steel:dark,(i-1)*.11,(i-1)*.14,(i-1)*.09);
      bar.rotation.y=(i-1)*.19;
    }
    block(.56,.025,.038,white,0,.22,0);
  }else if(id==='f'){
    for(let i=0;i<5;i++){
      const roll=block(.76,.066,.58,fabric,Math.sin(i*3)*.08,(i-2)*.064,0);
      roll.rotation.y=i*.09;
    }
    block(.12,.36,.64,dark,0,0,.01);
  }else if(id==='w'){
    for(let i=0;i<6;i++)coil(.33,.044,copper,(i-2.5)*.062,Math.sin(i)*.028);
    const tail=block(.40,.055,.055,copper,.37,.135,.21);tail.rotation.y=.38;
  }else if(id==='g'){
    add(new CylinderGeometry(.33,.33,.22,24),steel);
    for(let i=0;i<12;i++){
      const angle=i*Math.PI/6;
      const tooth=block(.2,.23,.16,steel,Math.sin(angle)*.36,0,Math.cos(angle)*.36);
      tooth.rotation.y=angle;
    }
    add(new CylinderGeometry(.15,.15,.24,24),dark);coil(.125,.034,white,.122);
  }else if(id==='c'||id==='b'){
    block(.84,.08,.64,board);
    block(.42,.15,.31,dark,.02,.08,.01);
    for(let i=0;i<6;i++){
      block(.046,.038,.14,copper,(i-2.5)*.11,.069,.2);
      block(.046,.038,.14,copper,(i-2.5)*.11,.069,-.2);
    }
    if(id==='b'){
      add(new CylinderGeometry(.075,.075,.16,14),steel,-.31,.1,-.16);
      add(new CylinderGeometry(.075,.075,.16,14),copper,.31,.1,.15);
      block(.18,.11,.084,plastic,-.26,.08,.18);
    }
  }else if(id==='p'){
    block(.94,.14,.7,steel);block(.72,.08,.47,dark,0,.089);
    for(const x of [-.39,.39])for(const z of [-.265,.265])add(new CylinderGeometry(.046,.046,.037,8),white,x,.083,z);
    for(let i=0;i<5;i++)block(.5,.02,.035,plastic,0,.14,(i-2)*.08);
  }else{
    block(.81,.36,.58,id==='r'?red:plastic);
    block(.82,.12,.55,dark,0,-.076);
    if(id==='r'){
      block(.43,.033,.12,white,0,.194,.01);
      block(.13,.034,.39,white,0,.195,.01);
    }else{
      block(.09,.17,.28,steel,.44,.01);
      for(let i=0;i<3;i++)block(.092,.026,.32,i===2?white:board,(i-1)*.14,.185);
    }
  }
  return group;
}

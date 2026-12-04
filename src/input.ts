import type { Drive } from '../shared/rules.js';
import type { Prefs } from './storage.js';

export class Input {
  rotation=0;
  pitch=3.25;
  radius=6.5;
  private keys=new Set<string>();
  private movement={x:0,z:0};
  private moveId:number|null=null;
  private look=new Map<number,{x:number;y:number}>();
  private zoomId:number|null=null;
  private zoomY=0;
  private touchJump=false;
  private touchSprint=false;
  private jumpQueued=false;
  private padButtons:number[]=[];

  constructor(private prefs:Prefs,private active:()=>boolean,private command:(key:string)=>void) {
    window.addEventListener('keydown',event=>{
      if(event.target instanceof HTMLInputElement||event.target instanceof HTMLSelectElement||event.target instanceof HTMLButtonElement&&['Space','Enter'].includes(event.code)&&!this.active()) return;
      if(!event.repeat) {
        if(event.code===this.prefs.jump&&this.active()) this.jumpQueued=true;
        this.command(event.code);
      }
      if(!this.active()) return;
      this.keys.add(event.code);
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight',this.prefs.interact,this.prefs.jump].includes(event.code)) event.preventDefault();
    });
    window.addEventListener('keyup',event=>{this.keys.delete(event.code);});
    window.addEventListener('blur',()=>this.clear());
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear();});
    const joystick=document.querySelector<HTMLElement>('#joystick')!;
    const stick=document.querySelector<HTMLElement>('#stick')!;
    const move=(event:PointerEvent)=>{
      const {left,top,width,height}=joystick.getBoundingClientRect();
      const x=(event.clientX-left-width/2)/(width*.34),z=(event.clientY-top-height/2)/(height*.34);
      const length=Math.hypot(x,z), amount=Math.max(0,(Math.min(1,length)-this.prefs.deadzone)/(1-this.prefs.deadzone));
      this.movement=length>0?{x:x*amount/length,z:z*amount/length}:{x:0,z:0};
      stick.style.transform='translate('+this.movement.x*width*.33+'px,'+this.movement.z*height*.33+'px)';
    };
    joystick.addEventListener('pointerdown',event=>{
      if(!this.active()||this.moveId!==null) return;
      this.moveId=event.pointerId;joystick.setPointerCapture(event.pointerId);move(event);
    });
    joystick.addEventListener('pointermove',event=>{if(event.pointerId===this.moveId) move(event);});
    const release=(event:PointerEvent)=>{
      if(event.pointerId!==this.moveId) return;
      this.moveId=null;this.movement={x:0,z:0};stick.style.transform='';
    };
    for(const type of ['pointerup','pointercancel','lostpointercapture']) joystick.addEventListener(type,event=>release(event as PointerEvent));
    for(const selector of ['#world','#look']){
      const canvas=document.querySelector<HTMLElement>(selector)!;
      canvas.addEventListener('pointerdown',event=>{
        if(!this.active()||this.look.size>=2||(event.pointerType==='mouse'&&event.button!==0)) return;
        canvas.setPointerCapture(event.pointerId);
        this.look.set(event.pointerId,{x:event.clientX,y:event.clientY});
      });
      canvas.addEventListener('pointermove',event=>{
        const previous=this.look.get(event.pointerId);
        if(!this.active()||!previous)return;
        const x=event.clientX,y=event.clientY;
        if(this.look.size===2){
          const other=[...this.look.entries()].find(([id])=>id!==event.pointerId)![1];
          const before=Math.hypot(previous.x-other.x,previous.y-other.y);
          const after=Math.hypot(x-other.x,y-other.y);
          this.zoom((before-after)*.027);
        }else{
          this.rotation-=(x-previous.x)*.008*this.prefs.sensitivity;
          this.pitch=Math.min(7,Math.max(1.35,this.pitch+(y-previous.y)*.012*this.prefs.sensitivity));
        }
        this.look.set(event.pointerId,{x,y});
      });
      for(const type of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(type,event=>{
        this.look.delete((event as PointerEvent).pointerId);
      });
      canvas.addEventListener('wheel',event=>{
        if(!this.active())return;
        event.preventDefault();this.zoom(event.deltaY*.006);
      },{passive:false});
    }
    const zoom=document.querySelector<HTMLElement>('#touch-zoom')!;
    zoom.addEventListener('keydown',event=>{
      if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key)||!this.active())return;
      event.preventDefault();event.stopPropagation();
      this.zoom(event.key==='Home'?-10:event.key==='End'?10:event.key==='ArrowUp'?-.45:.45);
    });
    zoom.addEventListener('pointerdown',event=>{
      if(!this.active()||this.zoomId!==null)return;
      zoom.setPointerCapture(event.pointerId);
      this.zoomId=event.pointerId;this.zoomY=event.clientY;
    });
    zoom.addEventListener('pointermove',event=>{
      if(event.pointerId!==this.zoomId||!this.active())return;
      this.zoom((event.clientY-this.zoomY)*.046);
      this.zoomY=event.clientY;
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture']) zoom.addEventListener(type,event=>{
      if((event as PointerEvent).pointerId===this.zoomId)this.zoomId=null;
    });
    const bind=(id:string,update:(down:boolean)=>void)=>{
      const el=document.getElementById(id)!;
      el.addEventListener('pointerdown',event=>{if(this.active()){el.setPointerCapture(event.pointerId);update(true);}});
      for(const type of ['pointerup','pointercancel','lostpointercapture']) el.addEventListener(type,()=>update(false));
    };
    bind('touch-jump',down=>{this.touchJump=down;if(down)this.jumpQueued=true;});
    bind('touch-sprint',down=>{this.touchSprint=down;});
  }
  clear() {
    this.keys.clear();this.movement={x:0,z:0};this.moveId=null;this.look.clear();this.zoomId=null;
    this.touchJump=false;this.touchSprint=false;this.jumpQueued=false;
    document.querySelector<HTMLElement>('#stick')!.style.transform='';
  }
  zoom(delta:number){
    this.radius=Math.min(10,Math.max(3.1,this.radius+delta));
    document.getElementById('touch-zoom')?.setAttribute('aria-valuenow',this.radius.toFixed(2));
  }
  orient(){this.rotation=0;this.pitch=3.25;this.zoom(6.5-this.radius);}
  read():Drive {
    const k=(a:string,b:string)=>Number(this.keys.has(a)||this.keys.has(b));
    const pad=navigator.getGamepads?.().find(unit=>unit?.connected);
    const axis=(n:number)=>Math.abs(pad?.axes[n]??0)>.16?pad!.axes[n]:0;
    const commands:Record<number,string>={2:this.prefs.interact,3:'KeyI',9:'Escape'};
    const held=Object.keys(commands).map(Number).filter(index=>pad?.buttons[index]?.pressed);
    for(const index of held)if(!this.padButtons.includes(index))this.command(commands[index]);
    this.padButtons=held;
    this.rotation-=axis(2)*.062*this.prefs.sensitivity;
    this.pitch=Math.min(7,Math.max(1.35,this.pitch+axis(3)*.082*this.prefs.sensitivity));
    const localX=k('KeyD','ArrowRight')-k('KeyA','ArrowLeft')+this.movement.x+axis(0);
    const localZ=k('KeyS','ArrowDown')-k('KeyW','ArrowUp')+this.movement.z+axis(1);
    const sin=Math.sin(this.rotation),cos=Math.cos(this.rotation);
    const jump=this.keys.has(this.prefs.jump)||this.touchJump||this.jumpQueued||pad?.buttons[0]?.pressed;
    this.jumpQueued=false;
    return {x:localX*cos+localZ*sin,z:localZ*cos-localX*sin,jump:!!jump,
      sprint:this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.touchSprint||!!pad?.buttons[10]?.pressed};
  }
}

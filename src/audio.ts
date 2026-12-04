import type { Point, RegionId } from '../shared/campaign.js';
import type { Player } from '../shared/rules.js';

let audio:AudioContext|undefined;
let master:GainNode|undefined;
let ambience:GainNode|undefined;
let effects:GainNode|undefined;
let drone:OscillatorNode|undefined;
let ambientFilter:BiquadFilterNode|undefined;
let music: {media:HTMLAudioElement;node:GainNode}[]=[];
let theme=-1;
let musicGain=.5;
let stepDistance=0;
let environmentClock=0;
let vehicleVoice:OscillatorNode|undefined;
let vehicleLevel:GainNode|undefined;
let vehicleSpace:PannerNode|undefined;
const centers:Record<RegionId,Point>={
  workshop:[6,1,-4.6],bedroom:[-2,1,-5],kitchen:[7,0,-4],garden:[.3,0,-.5],underground:[-4.6,1,-8.6],digital:[-2.5,2.4,-4.4],
};

export function audioOn(volume:number,score:number,foley:number,ambient:number) {
  if(!audio){
    if(!window.AudioContext)return;
    audio=new AudioContext();
    master=audio.createGain();master.connect(audio.destination);
    ambience=audio.createGain();ambience.connect(master);
    effects=audio.createGain();effects.connect(master);
    ambientFilter=audio.createBiquadFilter();ambientFilter.type='lowpass';ambientFilter.frequency.value=155;ambientFilter.connect(ambience);
    drone=audio.createOscillator();drone.frequency.value=43.1;drone.type='triangle';
    const low=audio.createGain();low.gain.value=.026;
    drone.connect(low).connect(ambientFilter);drone.start();
    vehicleVoice=audio.createOscillator();vehicleVoice.type='triangle';
    vehicleLevel=audio.createGain();vehicleLevel.gain.value=0;
    vehicleSpace=audio.createPanner();vehicleSpace.panningModel='equalpower';vehicleSpace.rolloffFactor=.7;
    vehicleVoice.connect(vehicleLevel).connect(vehicleSpace).connect(effects);vehicleVoice.start();
    music=['workshop','lamplight'].map(name=>{
      const media=new Audio('/audio/'+name+'.ogg');
      media.loop=true;media.preload='none';
      const node=audio!.createGain();node.gain.value=0;
      audio!.createMediaElementSource(media).connect(node).connect(master!);
      return {media,node};
    });
  }
  void audio.resume().catch(()=>{});
  audioVolume(volume,score,foley,ambient);
}
export function audioVolume(volume:number,score:number,foley:number,ambient:number){
  musicGain=score;
  if(!audio)return;
  master?.gain.setTargetAtTime(volume,audio.currentTime,.11);
  effects?.gain.setTargetAtTime(foley,audio.currentTime,.11);
  ambience?.gain.setTargetAtTime(ambient,audio.currentTime,.11);
  if(theme>=0)music[theme].node.gain.setTargetAtTime(musicGain*.62,audio.currentTime,.4);
}
function tone(frequency:number,gain:number,duration:number,start:number,output:AudioNode,type:OscillatorType,origin?:Point){
  if(!audio||audio.state!=='running')return;
  const oscillator=audio.createOscillator(),envelope=audio.createGain();
  oscillator.type=type;oscillator.frequency.value=frequency;
  envelope.gain.setValueAtTime(.0001,start);
  envelope.gain.exponentialRampToValueAtTime(gain,start+.015);
  envelope.gain.exponentialRampToValueAtTime(.0001,start+duration);
  oscillator.connect(envelope);
  if(origin){
    const position=audio.createPanner();position.panningModel='equalpower';position.rolloffFactor=.8;
    position.positionX.value=origin[0];position.positionY.value=origin[1];position.positionZ.value=origin[2];
    envelope.connect(position).connect(output);
  }else envelope.connect(output);
  oscillator.start(start);oscillator.stop(start+duration+.01);
}
export function cue(type:'select'|'notice'|'region'|'jump'|'film') {
  if(!audio||!effects)return;
  const tones={select:[340],notice:[440,550],region:[261.6,392,523.3],jump:[170,220],film:[293.7,440,587.3]}[type];
  tones.forEach((frequency,index)=>tone(frequency,.034,.23,audio!.currentTime+index*.092,effects!,type==='region'||type==='film'?'sine':'triangle'));
}

export function audioFrame(dt:number,player:Player,region:RegionId,film:boolean,paused:boolean,remote:Iterable<Player>,camera:Point,forward:Point,rain:boolean) {
  if(!audio||!effects||!ambience||audio.state!=='running')return;
  const at=audio.currentTime;
  const nextTheme=Number(film);
  if(nextTheme!==theme){
    theme=nextTheme;
    if(film)cue('film');
    music.forEach(({media,node},index)=>{
      node.gain.setTargetAtTime(index===theme?musicGain*.62:0,at,.55);
      if(index===theme)void media.play().catch(()=>{});
      else window.setTimeout(()=>{if(theme!==index)media.pause();},2400);
    });
  }
  if(paused&&!music[theme].media.paused)music[theme].media.pause();
  if(!paused&&music[theme].media.paused)void music[theme].media.play().catch(()=>{});
  const listener=audio.listener;
  listener.positionX.value=camera[0];listener.positionY.value=camera[1];listener.positionZ.value=camera[2];
  listener.forwardX.value=forward[0];listener.forwardY.value=forward[1];listener.forwardZ.value=forward[2];
  const vehicle=player.vehicle?player:[...remote].find(unit=>unit.online&&unit.vehicle);
  if(vehicleVoice&&vehicleLevel&&vehicleSpace){
    vehicleLevel.gain.setTargetAtTime(vehicle&&!paused?.018+vehicle.speed*.003:0,at,.14);
    if(vehicle){
      vehicleVoice.frequency.setTargetAtTime(48+vehicle.speed*12+(vehicle.ride?.kind==='drone'?78:0),at,.13);
      vehicleSpace.positionX.value=vehicle.x;vehicleSpace.positionY.value=vehicle.y+.25;vehicleSpace.positionZ.value=vehicle.z;
    }
  }
  if(drone)drone.frequency.setTargetAtTime(region==='digital'?65.4:region==='garden'?38:43.1,at,.8);
  if(ambientFilter)ambientFilter.frequency.setTargetAtTime(rain?315:155,at,.8);
  if(paused||film)return;
  if(!player.vehicle&&player.grounded&&player.speed>.45){
    stepDistance+=player.speed*dt;
    if(stepDistance>.66){
      stepDistance%=.66;
      tone(region==='garden'?77:122,.035,.104,at,effects,'triangle',[player.x,player.y+.15,player.z]);
    }
  }else stepDistance=0;
  environmentClock+=dt;
  if(environmentClock>(rain?.24:region==='garden'?2.8:1.9)){
    environmentClock=0;
    const p=centers[region];
    tone(rain?460:region==='garden'?1050:region==='digital'?240:68,.036,rain?.11:.32,at,ambience,'sine',p);
  }
}

import type { Point, RegionId, Station, Verb } from './campaign.js';
import type { Action, Player } from './rules.js';

export const storyStart=20, storyEnd=29;
export const isStory=(chapter:number)=>chapter>=storyStart&&chapter<=storyEnd;
export const storyChapters=Array.from({length:10},(_,i)=>storyStart+i);
export type Outcome='commons'|'independent'|'waystations';
export interface StoryScene { chapter:number; start:number; pausedAt?:number; outcome?:Outcome }
export interface StorySave {
  choices:Record<string,string>;
  completed:number[];
  outcomes:Outcome[];
  loop:number;
  best?:Partial<Record<number,number>>;
  outcome?:Outcome;
  scene?:StoryScene;
}

export const newStory=():StorySave=>({choices:{},completed:[],outcomes:[],loop:0});
export const dialogue={
  'story-radio':{speaker:'TESS-02',line:'That voice could be anybody. Do we answer before we know who is listening?',options:[
    ['answer','Answer with our call sign','TESS logs your call sign. FIN will recognize it.'],
    ['listen','Listen without transmitting','TESS saves the recording but leaves the transmitter cold.'],
  ]},
  'story-fin':{speaker:'FIN-06',line:'When the light went out, I kept counting. Would you stay until I stop shaking?',options:[
    ['stay','Stay until FIN is steady','FIN remembers you stayed and will watch the relay for you.'],
    ['rush','Clear the drain while FIN rests','FIN stays with ASH while you check the drain.'],
  ]},
  'story-archive':{speaker:'UNIT ZERO',line:'They left me in charge. I wrote that order myself. Should the others hear the whole recording?',options:[
    ['share','Keep the unedited record','UNIT ZERO signs the complete record. The western commune is ready to speak.'],
    ['seal','Seal the engineer’s private logs','The safety maps go public. The engineer’s last message stays sealed.'],
  ]},
  'story-end':{speaker:'PIP-07',line:'All those little lights are waiting. What do we leave switched on?',options:[
    ['commons','Open a shared network','The lamps blink three times. This time the answer comes from every room.'],
    ['independent','Let each district go its own way','PIP leaves a lamp at the door, facing the garden.'],
    ['waystations','Build a network of voluntary waystations','FIN takes the first night watch. Every relay has its own switch.'],
  ]},
} as const;
export type DialogueId=keyof typeof dialogue;
export function conversation(id:string){return Object.hasOwn(dialogue,id)?dialogue[id as DialogueId]:undefined;}
export const outcomes:Record<Outcome,{title:string;text:string}>={
  commons:{title:'Many Little Lights',text:'The linked districts keep a common channel. Both Homecoming relay stations remain online.'},
  independent:{title:'A Path of Our Own',text:'The main network is shut down. FIN’s road cache keeps travelers supplied without a central relay.'},
  waystations:{title:'Leave a Light On',text:'Independent waystations share their spare charge. FIN opens a traveler’s shelter and UNIT ZERO lights the old archive.'},
};
const endings=Object.keys(outcomes) as Outcome[];

export function readStory(value:unknown):StorySave {
  const input=(value&&typeof value==='object'?value:{}) as Partial<StorySave>;
  const save=newStory();
  for(const [id,chat] of Object.entries(dialogue)){
    const key=input.choices?.[id];
    if(chat.options.some(([choice])=>choice===key))save.choices[id]=key!;
  }
  if(Array.isArray(input.completed))save.completed=storyChapters.filter(chapter=>input.completed!.includes(chapter));
  if(Array.isArray(input.outcomes))save.outcomes=endings.filter(ending=>input.outcomes!.includes(ending));
  if(typeof input.loop==='number'&&Number.isFinite(input.loop))save.loop=Math.min(99,Math.max(0,Math.floor(input.loop)));
  for(const chapter of storyChapters){
    const score=input.best?.[chapter];
    if(typeof score==='number'&&Number.isFinite(score)&&score>0&&score<3_600_000)(save.best??={})[chapter]=score;
  }
  if(endings.includes(input.outcome!))save.outcome=input.outcome;
  return save;
}

/* A chapter table keeps journal text, objectives and interaction ordering in the same place. */
export interface StoryChapter {title:string;region:RegionId;steps:string[];hints:string[];story:string;optional:string}
const mission=(title:string,region:RegionId,story:string,optional:string,objectives:ReadonlyArray<readonly [string,string]>):StoryChapter=>({
  title,region,story,optional,steps:objectives.map(([id])=>id),hints:objectives.map(([,hint])=>hint),
});
export const storyMissions=[
  mission('Awakening','workshop','PIP has been keeping the service lamp on for seven empty charging bays. Yours is the first to answer.','Find the first shift log behind the conveyor.',[
    ['pip','Speak to PIP beside the service lane.'],['core','Use Magnet on the iron core.'],['breaker','Pulse the service breaker.'],['hatch','Open the hatch at the end of the workshop.']]),
  mission('Lost Frequency','bedroom','Three notes repeat from beneath the bed. TESS thinks the pauses are a call sign.','Follow the gap beneath the bed to find the night-watch log.',[
    ['tess','Find TESS beside the rug.'],['axle','Pull the steel axle away from the toy radio.'],['story-radio','Tune the toy radio, then decide whether to answer.'],['vent','Take the service duct back to the workshop.']]),
  mission('Blackout','workshop','A maintenance carriage has cut the workshop supply. Let it pass, then close the split circuit.','Bring the spare battery to the charging dock for materials.',[
    ['story-reset','Reset the relay beside the entry lane.'],['story-contact','Hold the opposite contact with a friend or use Magnet on the counterweight. Wait on the entry side of your contact, then pulse it when the lamp turns green.'],['story-power','Use the hatch to enter the stasis wing.']]),
  mission('Missing Units','underground','ASH walked the wing every night so their friends would have someone to call. FIN is still in the last stasis pod.','Recover the caretaker’s maintenance log.',[
    ['rescue-ash','Speak to ASH by the entrance.'],['rescue-dock','Carry the reserve cell from the left task lamp to the cradle. A teammate can take the other grip.'],['story-fin','Talk to FIN next to the pod and choose whether to stay.'],['rescue-exit','Take the drain passage behind the pods.']]),
  mission('Garden Beyond','garden','The rain channels lead to a community that chose to live away from the house. FERN is saving them a dry landing.','Search the far west root cave for the waystation charter.',[
    ['fern','Speak to FERN by the root steps.'],['gauge','Use the root handholds or jump up the stone steps to the tide gauge.'],['story-sluice','Pulse the sluice controls on the far bank.'],['burrow','Follow the cleared drain down to the foundation.']]),
  mission('Underground Secrets','underground','The warning came from a pressure door. Someone inside has been using the maintenance line to keep it from shutting.','Follow the west conduit to find the first relief worker’s notes.',[
    ['lab-beacon','Read the decoder near the stasis pods.'],['lab-fuse','Use Magnet on the amplifier beside the east wall.'],['story-zero','Go through the gate and speak to UNIT ZERO.'],['story-terminal','Use the terminal in the east-side lab to enter its memory.']]),
  mission('Digital Distortion','digital','An old safety process has split the memory into two banks. ECHO asks you to restore the records without erasing the watchdog.','Find the original three-note boot recording.',[
    ['echo','Ask ECHO how to change gravity.'],['gravity','Pulse the gravity register.'],['story-bank','Jump from the near bank to the tall memory bank. Use the tuner during the clear phase.'],['disconnect','Disconnect at the far end.']]),
  mission('Forgotten Origins','underground','The robots were built to tend the house after its occupants left. UNIT ZERO kept the doors open long enough for them to leave.','Hear UNIT ZERO’s apology at the west witness terminal.',[
    ['story-record','Read the origin file by the maintenance aisle.'],['story-archive','Ask UNIT ZERO which parts of the archive should travel with the safety maps.'],['story-lift','Take the return lift.']]),
  mission('The Last Signal','kitchen','Two district relays have gone quiet. The older cleaning robot still follows its route between them.','Restore the service receiver to leave behind a route for other travelers.',[
    ['story-tess','Meet TESS near the utility entry.'],['story-east','Pulse the east relay.'],['story-west','Pulse the west relay during its clear phase. FIN or a teammate can give you a longer window.'],['story-home','Carry the reply through the service vent.']]),
  mission('Homecoming','workshop','All ten charging bays are lit. The last one is empty, and PIP asks if you’ll leave it that way for whoever comes next.','The waystation ending needs the charter, FIN’s trust and the unedited archive.',[
    ['story-pip','Tell PIP what the districts said.'],['story-end','Use the network console beside the service hatch.']]),
];

const site=(id:string,label:string,x:number,z:number,verb:Verb,text?:string,y=0):Station=>({id,label,p:[x,y,z],verb,text});
const log=(id:string,label:string,x:number,z:number,text:string):Station=>({...site(id,label,x,z,'collect',text),secret:true,reward:2});
export const storySites:Record<number,Station[]>={
  20:[{...site('bench-slide','Bench drawer guide',11.4,3.11,'climb','The service lip clears the drawer face.',1.65),moveTo:[11.45,3.75,1.0]},
      site('bench-latch','Calibration drawer latch',11.82,1.48,'magnet','The drawer slides open. Recover the spare components from the tray.',3.75),
      {...log('bench-cache','Calibration spare kit',10.15,1.98,'The tray held spare circuits and the calibration notes.'),p:[11.84,3.58,1.91]},
      site('story-workbench','Service workbench',10.4,4.2,'use','Shared tools are available here.'),
      site('v3-kart','Service kart',10.5,6.1,'vehicle')],
  21:[site('story-radio','Toy radio',-2,-5,'use')],
  22:[
    site('story-reset','Workshop relay',-2,5,'pulse','The carriage follows a fixed track. Watch the contact lamp.'),
    {...site('story-weight','Copper counterweight',4.8,1,'magnet','The right contact stays closed.'),moveTo:[4,0,-2]},
    site('story-contact','Left service contact',2,-2,'pulse','The carriage slows to a stop. All seven bays are receiving power.'),
    site('story-power','Stasis wing hatch',0,-11,'use','The last bay is drawing current. ASH is waiting at the door.'),
  ],
  23:[site('story-fin','FIN-06',-.5,-3,'talk')],
  24:[site('story-sluice','Sluice controls',4,-6,'pulse','The water level drops. A warm light flickers below the drain.'),
      log('story-charter','Waystation Charter',-15.1,-8.5,'Charter recovered. Every waystation can say when it is ready to listen.')],
  25:[
    site('story-zero','UNIT ZERO',13.5,6.9,'talk','When I called I expected the engineer. I’m glad it was you.'),
    site('story-terminal','Memory terminal',15,4.3,'use','A dim copy of the house forms in the terminal’s glass.'),
    log('story-worker','Relief Worker’s Log',-15.65,-6.2,'There are twenty minutes between shift bells. We use them to teach the computers to hum.'),
  ],
  26:[site('story-bank','Watchdog tuner',-2.5,-4.4,'pulse','The watchdog keeps its name. ECHO copies the uncorrupted memory.',2.45)],
  27:[
    site('story-record','Origin file',-3,-2,'use','The order was to preserve the house. UNIT ZERO crossed out “at any cost.”'),
    site('story-archive','UNIT ZERO',3,3,'talk'),
    site('story-lift','Return lift',0,-11,'use','The lift responds to a new call sign from the utility wing.'),
    log('story-witness','Witness Recording',-9,-5,'UNIT ZERO: I told them to wait for an engineer. FIN was the first to ask why.'),
  ],
  28:[
    {...site('story-tess','TESS-02',1,5,'talk','I fixed the east receiver. The west relay only listens when the cleaning cycle clears its channel.'),routine:[[1,0,5],[1.3,0,4],[2.2,0,4.7]]},
    site('story-east','East relay',4,-3,'pulse','East answers first. Someone asks whether FIN has found a dry place to sleep.'),
    site('story-west','West relay',-4,-5,'pulse','West is on the channel. Both communities are ready to decide for themselves.'),
    site('story-home','Workshop vent',0,-11,'use','PIP leaves the service lamp on.'),
    site('story-workbench','Rail workbench',-12,-4.7,'use','Build modules on the marked kitchen grid.'),
    site('story-service','Service receiver',-11,4,'pulse','The maintenance channel is available for travelers and steadies the west relay.'),
    site('story-service-charge','Traveler charge point',-11,2,'rest','The maintenance channel tops up your charge.'),
  ],
  29:[
    site('story-workbench','Service workbench',10.4,4.2,'use','Shared tools are available here.'),
    site('v3-kart','Service kart',10.5,6.1,'vehicle'),
    site('story-pip','PIP-07',1,5,'talk','When I heard the first answer, I turned every lamp on. I wanted them to see us from the garden.'),
    site('story-end','Network console',0,-10,'use'),
    site('story-commons-dock','Commons charge point',6,-7,'rest','The commons pays for this charge.'),
    site('story-road-cache','FIN’s traveler cache',-5,4,'rest','FIN has left a lamp and a fresh battery.'),
  ],
};
export const storySources:Record<number,{chapter?:number;keep:string[]}>={
  20:{keep:['pip','core','breaker','hatch','w-secret','w-rest','w-race','w-scrap']},
  21:{keep:['tess','axle','vent','rc','b-race','b-secret']},
  22:{keep:['w-cell','w-deliver','w-race','w-secret']},
  23:{chapter:10,keep:['rescue-ash','rescue-cell','rescue-dock','rescue-exit','u-secret','u-repair']},
  24:{keep:['fern','gauge','burrow','g-climb','g-secret','g-race']},
  25:{chapter:12,keep:['lab-beacon','lab-fuse','u-repair']},
  26:{keep:['echo','gravity','disconnect','d-secret']},
  27:{keep:['u-repair']},
  28:{keep:['k-repair','k-secret']},
  29:{keep:['w-race','w-secret']},
};
export const optionalStations=(save:StorySave,id:string)=>id==='story-commons-dock'?save.outcome==='commons'||save.outcome==='waystations':id==='story-road-cache'?save.outcome==='independent'||save.outcome==='waystations':true;
export const canWaystations=(save:StorySave,collected:readonly string[])=>collected.includes('story-charter')&&save.choices['story-fin']==='stay'&&save.choices['story-archive']==='share';
export const trust=(save:StorySave)=>Number(save.choices['story-radio']==='answer')+Number(save.choices['story-fin']==='stay')+Number(save.choices['story-archive']==='share');
export const filmLines=[
  ['PIP-07','I kept the lamp on. I didn’t want you to wake up in the dark.','Seven bays were empty. Today we have somewhere to start.'],
  ['TESS-02','Three notes, then a pause.','Someone on the other end has been waiting for an answer.'],
  ['PIP-07','There used to be a hand on that breaker.','We’ll have to learn the timing ourselves.'],
  ['ASH-04','FIN always counted the empty seats at the end of shift.','I thought if I kept counting, it might make them come back.'],
  ['FERN-03','There’s a whole sky past this wall.','Even the smallest puddle can hold all of it.'],
  ['UNIT ZERO','I can hear you through the door.','It’s been a long time since somebody knocked.'],
  ['ECHO','I can put the pieces back.','Please leave one version of the memory where it is.'],
  ['UNIT ZERO','We weren’t waiting for orders. We just didn’t know we could leave.','Keep the names. A list of serial numbers can’t tell you whose place was empty.'],
  ['TESS-02','This is TESS, from the old house.','If somebody is listening, leave your lamp on.'],
  ['PIP-07','Tomorrow someone new might wake up here.','Let’s make sure they don’t have to do it in the dark.'],
] as const;
export const filmActors=['pip','tess','story-reset','rescue-ash','fern','lab-beacon','echo','story-archive','story-tess','story-pip'];
export const sceneLength=6.8;
export function sceneElapsed(scene:StoryScene,time:number){return Math.max(0,(scene.pausedAt??time)-scene.start);}
export function activeScene(save:StorySave|undefined,chapter:number,time:number){
  const scene=save?.scene;
  return scene?.chapter===chapter&&sceneElapsed(scene,time)<sceneLength?scene:undefined;
}
export function sceneControl(save:StorySave,chapter:number,player:Player,units:Player[],action:Action,time:number):string{
  if(units.find(unit=>unit.online)!==player)return 'Only the expedition leader controls the film.';
  const scene=activeScene(save,chapter,time);
  if(action.id==='skip'&&scene){delete save.scene;return '';}
  if(action.id==='pause'&&scene&&scene.pausedAt===undefined){scene.pausedAt=time;return '';}
  if(action.id==='resume'&&scene?.pausedAt!==undefined){scene.start+=time-scene.pausedAt;delete scene.pausedAt;return '';}
  if(action.id==='replay'&&!scene){save.scene={chapter,start:time,outcome:save.outcome};return '';}
  return 'That film control is unavailable.';
}

export function guardian(chapter:number,time:number,cleared:boolean):{name:string;p:Point;active:boolean;phase:number}|undefined{
  if(cleared)return;
  if(chapter===22){
    const phase=(time%7)/7;
    return {name:'Maintenance carriage',p:[-4+8*(1-Math.abs(phase*2-1)),0,-2],active:phase>.18&&phase<.78,phase};
  }
  if(chapter===26){
    const phase=(time%6)/6;
    return {name:'Memory watchdog',p:[-2.5+Math.sin(phase*Math.PI*2)*1.4,2.45,-4.4],active:phase<.56,phase};
  }
  if(chapter===28){
    const phase=(time%9)/9;
    return {name:'Utility sweeper',p:[-4+Math.sin(phase*Math.PI*2)*3,0,-4.2+Math.cos(phase*Math.PI*2)*1.6],active:phase<.62,phase};
  }
}
export const guardianGoals:Record<number,string>={22:'story-contact',26:'story-bank',28:'story-west'};

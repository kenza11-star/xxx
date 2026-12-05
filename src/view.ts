import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { freeField } from '../shared/world-mode.js';
import { prepareWorkshop } from './workshop-art.js';
import type { Prefs } from './storage.js';
import { activeScene, filmActors, guardian, guardianGoals, isStory, optionalStations, sceneElapsed, storyStart } from '../shared/story.js';
import { filmCamera } from './cinematics.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { climate, isV3, vehicleDocks } from '../shared/expansion.js';
import { baseStations, constructionChapter, modules, onGrid } from '../shared/workshop.js';
import { rideModel } from './vehicles-view.js';
import { expansionTerrain, floorBounds, labChapter, labGate, labWalls, regionSolids } from '../shared/layout.js';
import * as T from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { challengeKinds, chapters, raceRoute, regions, stationsFor } from '../shared/campaign.js';
import type { RegionId, Station } from '../shared/campaign.js';
import { goal, liveStations, locationChapter, newPlayer, stationPosition } from '../shared/rules.js';
import type { Player, Progress } from '../shared/rules.js';
import { dropScenery, makeModule, makeScenery, makeStation } from './scenery.js';
import type { SetPiece } from './scenery.js';
import { Robot } from './robot.js';

const fullDpr=[.7,.92,1.24,1.55];
export class View {
  scene=new T.Scene();
  readonly audioForward=new T.Vector3();
  camera=new T.PerspectiveCamera(54,1,.065,70);
  renderer:T.WebGLRenderer;
  private key=new T.DirectionalLight(0xfff2de,3.6);
  private fill=new T.DirectionalLight(0xc2d7fb,1.5);
  private hemisphere=new T.HemisphereLight(0xe6efff,0x9b8b82,2);
  private composer:EffectComposer|null=null;
  private aaPass:ShaderPass|null=null;
  private bloom:UnrealBloomPass|null=null;
  private output:OutputPass|null=null;
  private depth:BokehPass|null=null;
  private filmPosition=new T.Vector3();
  private filmTarget=new T.Vector3();
  private env:T.Texture|null=null;
  private piece:SetPiece|null=null;
  private stationRoot=new T.Group();
  private stations=new Map<string,{obj:T.Object3D;site:Station}>();
  private npcs:Robot[]=[];
  private others=new Map<string,Robot>();
  private avatarPool:Robot[]=[];
  private sharedCell=makeStation({id:'team-cell',label:'',p:[0,0,0],verb:'carry'},0xf2bc78);
  private leader=new Robot();
  private studio?:{scene:T.Scene;camera:T.PerspectiveCamera;robot:Robot};
  private studioOrbit=.12;
  private studioDistance=3.35;
  private studioCameraOrbit=.12;
  private studioCameraDistance=3.35;
  moveStudio(turn:number,zoom:number){
    this.studioOrbit+=turn;this.studioDistance=T.MathUtils.clamp(this.studioDistance+zoom,1.65,4.9);
  }
  renderStudio(dt:number,player:Player,reducedMotion:boolean){
    if(!this.studio){
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.05,20),robot=new Robot();
      scene.background=new T.Color(0x202631);
      scene.fog=new T.FogExp2(0x202631,.105);
      scene.add(new T.HemisphereLight(0xe8eeff,0x747983,2.4),robot.root);
      for(const [color,strength,x,y,z] of [[0xffeee0,3.0,3,4,4],[0xb7d7ff,3.7,-2,2.7,-2]]){
        const light=new T.DirectionalLight(color,strength);light.position.set(x,y,z);scene.add(light);
      }
      const floor=new T.Mesh(new T.PlaneGeometry(60,60),new T.MeshStandardMaterial({color:0x414955,roughness:.82,metalness:.03}));
      floor.rotation.x=-Math.PI/2;floor.position.y=-.025;scene.add(floor);
      this.studio={scene,camera,robot};
    }
    const {scene,camera,robot}=this.studio;
    scene.environment=this.reflections?this.env:null;scene.environmentIntensity=.54;
    const frame=document.querySelector<HTMLElement>('.studio-framing')?.getBoundingClientRect();
    const center=frame?(frame.left+frame.width/2)/innerWidth:.28;
    camera.aspect=innerWidth/Math.max(1,innerHeight);
    camera.clearViewOffset();
    const centerY=frame?(frame.top+frame.height/2)/innerHeight:.5;
    camera.setViewOffset(innerWidth,innerHeight,Math.round((.5-center)*innerWidth),Math.round((.5-centerY)*innerHeight),innerWidth,innerHeight);
    const follow=reducedMotion?1:1-Math.exp(-13*dt);
    this.studioCameraOrbit=T.MathUtils.lerp(this.studioCameraOrbit,this.studioOrbit,follow);
    this.studioCameraDistance=T.MathUtils.lerp(this.studioCameraDistance,this.studioDistance,follow);
    const distance=this.studioCameraDistance*(frame&&frame.height<innerHeight*.55?1.45:1);
    camera.position.set(Math.sin(this.studioCameraOrbit)*distance,1.13,Math.cos(this.studioCameraOrbit)*distance);
    camera.lookAt(0,.79,0);
    robot.update({...player,x:0,y:0,z:0,yaw:0,motion:'idle',speed:0,grounded:true,vehicle:false,ride:undefined,cargo:false},dt,false,true);
    this.renderer.render(scene,camera);
  }
  private lobby?:{scene:T.Scene;camera:T.PerspectiveCamera;robots:Robot[]};
  renderLobby(dt:number,players:Player[],reducedMotion:boolean){
    if(!this.lobby){
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.1,30);
      scene.background=new T.Color(0x202936);
      scene.fog=new T.FogExp2(0x202936,.07);
      const key=new T.DirectionalLight(0xfff2df,3.5);
      key.position.set(-3,6,4);
      const rim=new T.DirectionalLight(0x9acbff,3.6);
      rim.position.set(4,3,-4);
      scene.add(new T.HemisphereLight(0xe7f1ff,0x4a5365,2.2),key,rim);
      const floor=new T.Mesh(new T.PlaneGeometry(100,100),new T.MeshStandardMaterial({color:0x303c4b,roughness:.82}));
      floor.rotation.x=-Math.PI/2;
      floor.position.y=-.085;
      scene.add(floor);
      const robots=Array.from({length:4},(_,i)=>{
        const robot=new Robot(i*.6);
        const mark=new T.Mesh(new T.CircleGeometry(.75,32),new T.MeshStandardMaterial({color:0x4a5f77,roughness:.93}));
        mark.rotation.x=-Math.PI/2;
        mark.position.x=(i-1.5)*2.2;
        scene.add(mark,robot.root);
        return robot;
      });
      this.lobby={scene,camera,robots};
    }
    const {scene,camera,robots}=this.lobby;
    const stage=document.querySelector<HTMLElement>('.lobby-space')?.getBoundingClientRect();
    const center=stage?(stage.top+stage.height/2)/innerHeight:.47;
    camera.clearViewOffset();
    camera.setViewOffset(innerWidth,innerHeight,0,Math.round((.5-center)*innerHeight),innerWidth,innerHeight);
    camera.position.set(0,1.6,Math.max(4.8,12/(innerWidth/innerHeight)));
    camera.lookAt(0,.67,0);
    scene.environment=this.reflections?this.env:null;
    scene.environmentIntensity=.47;
    robots.forEach((robot,i)=>{
      const player=players[i];
      robot.root.visible=!!player?.online;
      if(player?.online)robot.update({...player,x:(i-1.5)*2.2,y:0,z:0,yaw:(1.5-i)*.075,motion:'idle',speed:0,grounded:true,vehicle:false,ride:undefined,cargo:false},dt,false,!reducedMotion);
    });
    this.renderer.render(scene,camera);
  }
  private menuPlayer={...newPlayer(),x:3.1,z:4.75,yaw:-.08};
  private region:RegionId|null=null;
  private chapter=-1;
  private quality=1;
  private resolution=1;
  private post=true;
  private antialias=false;
  private texture:'auto'|'standard'|'high'='auto';
  private vegetation=true;
  private particles=true;
  private shadows=true;
  private reflections=true;
  private dprCeiling(){return Math.max(.3,Math.min(devicePixelRatio,fullDpr[this.quality])*this.resolution);}
  configure(prefs:Prefs){
    const refresh=this.quality!==prefs.quality||this.post!==prefs.post||this.shadows!==prefs.shadows||this.antialias!==prefs.antialias||this.texture!==prefs.texture;
    const resize=this.resolution!==prefs.resolution;
    this.resolution=prefs.resolution;this.post=prefs.post;this.shadows=prefs.shadows;this.antialias=prefs.antialias;this.texture=prefs.texture;
    this.particles=prefs.particles;this.vegetation=prefs.vegetation;this.reflections=prefs.reflections;
    this.scene.environment=this.reflections?this.env:null;
    if(refresh)this.setQuality(prefs.quality);
    else if(resize){
      this.currentDpr=this.dprCeiling();
      this.renderer.setPixelRatio(this.currentDpr);this.composer?.setPixelRatio(this.currentDpr);
      this.resize();
    }
  }
  private currentDpr=1;
  private fps=60;
  private samples=0;
  private ratioTime=0;
  private focus=new T.Vector3(0,1,0);
  private desired=new T.Vector3();
  private point=new T.Vector3();
  private cameraRay=new T.Ray();
  private cameraHit=new T.Vector3();
  private obstacles:T.Box3[]=[];
  private shelterBuilt=false;
  private labOpen=false;
  private moduleRoot=new T.Group();
  private dynamic=new Map<string,{obj:T.Object3D;site:Station}>();
  private parked=new Map<string,ReturnType<typeof rideModel>>();
  private modulesKey='';
  private football=new T.Mesh(new T.SphereGeometry(.23,14,10),new T.MeshStandardMaterial({color:0xf2d1a1,roughness:.65}));
  private baseLuminosity=3.7;
  private followRadius=6.5;
  private followPitch=3.25;
  private photoPending=false;
  private thumbnailPending?: (data:string)=>void;
  private activeSceneChapter=-1;
  private active=new Set<string>();
  private empty=new Set<string>();
  private lastActive:string[]=[];
  private raceRing=new T.Mesh(new T.TorusGeometry(1.05,.065,7,30),new T.MeshBasicMaterial({color:0xffc578,transparent:true,opacity:.85}));
  private stationPin=new T.Mesh(new T.OctahedronGeometry(.17),new T.MeshBasicMaterial({color:0xffd39a}));
  private dust:T.Points;

  constructor(canvas:HTMLCanvasElement,quality:number){
    if(!canvas.getContext('webgl2',{alpha:false,antialias:false})) throw new Error('LITTLE UNITS needs a browser with WebGL 2.');
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
    this.renderer.toneMapping=T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.15;
    this.renderer.shadowMap.type=T.PCFShadowMap;
    this.scene.fog=new T.FogExp2(0x48494a,.046);
    this.scene.background=new T.Color(0x5d5a4e);
    this.key.position.set(-7,10,-6);
    this.key.shadow.camera.left=-12;this.key.shadow.camera.right=12;
    this.key.shadow.camera.top=13;this.key.shadow.camera.bottom=-13;
    this.key.shadow.camera.near=.5;this.key.shadow.camera.far=33;
    this.key.shadow.normalBias=.065;this.key.shadow.bias=-.00024;this.key.shadow.radius=3;
    this.fill.position.set(6,4,8);
    this.scene.add(this.key,this.fill,this.hemisphere,this.key.target,this.stationRoot,this.leader.root,this.raceRing,this.stationPin,this.sharedCell,this.moduleRoot,this.football);
    const dustGeometry=new T.BufferGeometry();
    const coords=new Float32Array(100*3);
    for(let i=0;i<100;i++) coords.set([Math.sin(i*19.9)*12,(i*2.27)%6,Math.cos(i*14.04)*13],i*3);
    dustGeometry.setAttribute('position',new T.BufferAttribute(coords,3));
    this.dust=new T.Points(dustGeometry,new T.PointsMaterial({color:0xf7d99c,size:.036,transparent:true,opacity:.56,depthWrite:false}));
    this.scene.add(this.dust);
    this.setQuality(quality);
    new HDRLoader().load('/assets/studio.hdr',texture=>{
      const generator=new T.PMREMGenerator(this.renderer);
      this.env=generator.fromEquirectangular(texture).texture;
      this.scene.environment=this.reflections?this.env:null;
      this.scene.environmentIntensity=.66;
      generator.dispose();texture.dispose();
    });
    window.addEventListener('workshop-art',()=>{if(this.region==='workshop')this.region=null;});
    this.camera.position.set(4.25,2.8,9.15);
    window.addEventListener('resize',()=>this.resize());
  }
  resize() {
    const w=window.innerWidth,h=window.innerHeight;
    this.camera.aspect=w/Math.max(1,h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w,h,false);
    this.composer?.setSize(w,h);
    if(this.aaPass)this.aaPass.uniforms.resolution.value.set(1/(w*this.currentDpr),1/(h*this.currentDpr));
  }
  setQuality(quality:number) {
    this.quality=quality;
    this.currentDpr=this.dprCeiling();
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.shadowMap.enabled=quality>0&&this.shadows;
    this.key.castShadow=quality>0&&this.shadows;
    this.key.shadow.map?.dispose();this.key.shadow.map=null;
    this.key.shadow.mapSize.setScalar(quality>=2?2048:1024);
    this.composer?.dispose();this.composer=null;
    this.bloom?.dispose();this.bloom=null;
    this.output?.dispose();this.output=null;
    this.aaPass?.dispose();this.aaPass=null;
    this.depth?.dispose();this.depth=null;
    if((quality===3&&this.post)||this.antialias){
      this.composer=new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene,this.camera));
      if(quality===3&&this.post){
        this.bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.21,.28,1.25);
        this.depth=new BokehPass(this.scene,this.camera,{focus:4,aperture:.0045,maxblur:.006});
        this.depth.enabled=false;
        this.composer.addPass(this.depth);this.composer.addPass(this.bloom);
      }
      this.output=new OutputPass();this.composer.addPass(this.output);
      if(this.antialias){this.aaPass=new ShaderPass(FXAAShader);this.composer.addPass(this.aaPass);}
    }
    this.region=null;
    this.resize();
  }
  load(chapter:number,title:boolean) {
    const regionId=chapters[chapter].region;
    if(this.region===regionId&&this.chapter===chapter) return;
    const region=regions[regionId];
    if(this.region!==regionId||!this.piece||chapter!==this.activeSceneChapter&&(isStory(chapter)||isStory(this.activeSceneChapter)||isV3(chapter)||isV3(this.activeSceneChapter)||labChapter(chapter)!==labChapter(this.activeSceneChapter))) {
      if(this.piece) dropScenery(this.piece.stage);
      this.activeSceneChapter=chapter;
      this.labOpen=false;
      if(regionId==='workshop')void prepareWorkshop(this.quality<2).catch(error=>console.error('Workshop art failed to load',error));
      this.piece=makeScenery(regionId,this.quality,chapter,this.texture==='high'||this.texture==='auto'&&this.quality>=2);
      this.scene.add(this.piece.stage);
      this.scene.background=new T.Color(region.fog).lerp(new T.Color(region.tint),.12);
      this.scene.fog=new T.FogExp2(region.fog,regionId==='garden'?.049:.037);
      this.key.color.setHex(regionId==='workshop'?0xffecce:region.tint).lerp(new T.Color(0xfff5e8),.53);
      this.hemisphere.color.setHex(regionId==='workshop'?0xd9e8ff:region.tint).lerp(new T.Color(0xdce9f5),.64);
      if(regionId==='workshop'){
        this.scene.fog=new T.FogExp2(0xa7b8c9,.029);
        this.scene.background=new T.Color(0xb0bed0);
      }
      this.dust.visible=regionId!=='garden';
      this.region=regionId;
      this.refreshObstacles(regionId,false);
    }
    this.chapter=chapter;
    for(const model of this.parked.values())model.dispose();
    this.parked.clear();
    this.modulesKey='invalid';
    this.dynamic.clear();
    for(const npc of this.npcs) npc.dispose();
    this.npcs=[];
    dropScenery(this.stationRoot);
    this.stationRoot=new T.Group();
    this.scene.add(this.stationRoot);
    this.stations.clear();
    for(const site of stationsFor(chapter)) {
      let obj:T.Object3D;
      if(site.verb==='talk'){
        const npc=new Robot(1.25+this.npcs.length);
        obj=npc.root;this.npcs.push(npc);
      } else if(vehicleDocks[site.id]) {
        const model=rideModel(vehicleDocks[site.id]);
        this.parked.set(site.id,model);obj=model.root;
      } else obj=makeStation(site,region.tint);
      obj.position.set(...site.p);
      this.stationRoot.add(obj);
      this.stations.set(site.id,{obj,site});
    }
    if(title&&this.activeSceneChapter===chapter){this.camera.position.set(3.25,1.62,7.78);this.focus.set(2.23,.91,4.6);}
  }
  private refreshObstacles(region:RegionId,built:boolean) {
    this.shelterBuilt=built;
    this.obstacles=[...regionSolids(region,built),...(expansionTerrain[this.activeSceneChapter]??[]),...(labChapter(this.activeSceneChapter)?[...labWalls,...(this.labOpen?[]:[labGate])]:[])].map(({p,size,yaw})=>{
      const bounds=new T.Box3().setFromCenterAndSize(new T.Vector3(),new T.Vector3(...size));
      return bounds.applyMatrix4(new T.Matrix4().makeRotationY(yaw??0).setPosition(...p));
    });
  }
  private updateModules(progress:Progress,time:number,title:boolean){
    const active=title?0:locationChapter(progress);
    const state=constructionChapter(active)?progress.workshop:undefined;
    const event=!title&&isV3(active)&&climate(active,time,chapters[active].region).event;
    const key=active+':'+JSON.stringify(state?.pieces??[])+':'+event;
    if(key===this.modulesKey)return;
    this.modulesKey=key;
    for(const [id] of this.dynamic){
      this.parked.get(id)?.dispose();this.parked.delete(id);
    }
    this.dynamic.clear();
    dropScenery(this.moduleRoot);this.moduleRoot=new T.Group();this.scene.add(this.moduleRoot);
    for(const piece of state?.pieces??[])this.moduleRoot.add(makeModule(piece));
    const spare=liveStations(progress,time).filter(site=>site.id.startsWith('weather-'));
    const sites=[...baseStations(progress,active),...(!title?spare:[])];
    for(const site of sites){
      let obj:T.Object3D;
      if(site.verb==='vehicle'){
        const kart=rideModel('kart',state?.paint??0);
        this.parked.set(site.id,kart);obj=kart.root;
      }else if(site.id.startsWith('weather-'))obj=makeStation(site,0xe6b378);
      else continue;
      obj.position.set(...site.p);this.moduleRoot.add(obj);this.dynamic.set(site.id,{obj,site});
    }
    if(this.region)this.refreshObstacles(this.region,this.shelterBuilt);
    for(const piece of state?.pieces??[]){
      const [x,,z]=onGrid(piece),[w,h,d]=modules[piece.kind].size;
      this.obstacles.push(new T.Box3().setFromCenterAndSize(new T.Vector3(0,h/2,0),new T.Vector3(w,h,d))
        .applyMatrix4(new T.Matrix4().makeRotationY(piece.turn*Math.PI/2).setPosition(x,0,z)));
    }
  }
  capture(){this.photoPending=true;}
  thumbnail(callback:(data:string)=>void){this.thumbnailPending=callback;}
  private groundOffsets(player:Player):readonly number[] {
    if(!player.grounded||player.vehicle)return [0,0];
    const cos=Math.cos(player.yaw),sin=Math.sin(player.yaw);
    return [-.16,.16].map(side=>{
      const x=player.x+cos*side,z=player.z-sin*side;
      let top=0;
      for(const bound of this.obstacles) if(bound.max.y<=player.y+.19&&x>=bound.min.x&&x<=bound.max.x&&z>=bound.min.z&&z<=bound.max.z)top=Math.max(top,bound.max.y);
      return T.MathUtils.clamp(top-player.y,-.13,.13);
    });
  }
  render(dt:number,time:number,progress:Progress,player:Player,others:Map<string,Player>,radius:number,rotation:number,pitch:number,title:boolean,frameLimit:number,trackedStation='',reducedMotion=false,waypoint?:readonly [number,number]) {
    const chapter=title?0:locationChapter(progress);
    this.load(chapter,title);
    const film=!title?activeScene(progress.story,chapter,time):undefined;
    const lead=film?(film.outcome?'story-end':filmActors[film.chapter-storyStart]):'';
    const beat=film?sceneElapsed(film,time):0;
    const activeMachine=guardian(chapter,time,progress.activated.includes(guardianGoals[chapter]));
    const filmActor=lead?this.stations.get(lead)?.site:undefined;
    const built=this.region==='underground'&&progress.activated.includes('base');
    const open=progress.activated.includes('lab-fuse');
    if(this.region&&(built!==this.shelterBuilt||open!==this.labOpen)){
      this.labOpen=open;this.refreshObstacles(this.region,built);
    }
    this.updateModules(progress,time,title);
    if(!title&&(isV3(progress.chapter)||isStory(progress.chapter))&&this.region){
      const sky=climate(locationChapter(progress),time,this.region);
      this.key.intensity=this.baseLuminosity*(this.region==='garden'?sky.daylight:.78+sky.daylight*.22);
      if(this.scene.fog instanceof T.FogExp2)this.scene.fog.density=this.region==='garden'?sky.weather==='mist'?.078:sky.weather==='rain'?.056:.039:.037;
    }else this.key.intensity=this.baseLuminosity;
    const ball=locationChapter(progress)===18?progress.workshop?.football:undefined;
    this.football.visible=!title&&!!ball&&ball.remaining>0;
    if(ball){this.football.position.set(ball.x,.24,ball.z);this.football.rotation.z-=dt*ball.vx;}
    const hero=title?this.menuPlayer:film?{...player,expression:beat<3?4:1,action:beat>3.5?'Thanks':'',actionTime:beat>3.5?1:0}:player;
    const units=[player,...others.values()];
    const carriers=!title&&[10,23].includes(chapter)?units.filter(unit=>unit.online&&unit.cargo):[];
    this.sharedCell.visible=carriers.length===2;
    if(carriers.length===2) {
      const [a,b]=carriers;
      const center=this.point.set((a.x+b.x)/2,(a.y+b.y)/2+.32,(a.z+b.z)/2);
      this.sharedCell.position.lerp(center,1-Math.exp(-dt*16));
      this.sharedCell.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);
    }
    if(title){
      this.menuPlayer.yaw=-.10+(reducedMotion?0:Math.sin(time*.47)*.10);
      this.menuPlayer.color=player.color;this.menuPlayer.expression=player.expression;this.menuPlayer.style=player.style;
    }
    const cue=filmActor?.p??(!title?stationPosition(progress,goal(progress),time,units):undefined);
    const targetAim=cue&&(film||hero.actionTime>0||hero.grounded&&Math.hypot(cue[0]-hero.x,cue[2]-hero.z)<4.2)?cue:undefined;
    this.leader.update(hero,dt,false,title,targetAim?Math.atan2(targetAim[0]-hero.x,targetAim[2]-hero.z):undefined,this.groundOffsets(hero),carriers.length===2&&hero.cargo,hero.finish??progress.workshop?.finish,progress.workshop?.paint,progress.workshop?.gear.includes('scanner'));
    for(const [id,avatar] of this.others) if(!others.has(id)||title){
      this.others.delete(id);avatar.root.removeFromParent();
      if(this.avatarPool.length<3)this.avatarPool.push(avatar);else avatar.dispose();
    }
    if(!title) for(const [id,p] of others) {
      let avatar=this.others.get(id);
      if(!avatar){
        avatar=this.avatarPool.pop()??new Robot(2.1+this.others.size*.4);this.others.set(id,avatar);
        avatar.root.position.set(p.x,p.y,p.z);this.scene.add(avatar.root);
      }
      avatar.root.visible=p.online;
      avatar.update(p,dt,true,false,undefined,this.groundOffsets(p),carriers.length===2&&p.cargo,p.finish??progress.workshop?.finish,progress.workshop?.paint,progress.workshop?.gear.includes('scanner'));
    }
    if(!title&&chapter===22&&!progress.activated.includes('story-contact')){
      this.key.intensity*=.58+(Math.sin(time*1.3)*.025);
      this.fill.intensity=.61;
    }else this.fill.intensity=1.2;
    if(this.lastActive!==progress.activated||this.active.size!==progress.activated.length) {
      this.lastActive=progress.activated;
      this.active=new Set(progress.activated);
    }
    this.dust.visible=this.particles&&this.region!=='garden';
    this.piece?.animate(time,title?this.empty:this.active,this.vegetation,this.particles);
    let npcIndex=0;
    for(const {obj,site} of [...this.stations.values(),...this.dynamic.values()]){
      const [x,y,z]=!title?stationPosition(progress,site.id,time,units)??site.p:site.p;
      if(site.verb!=='talk'){
        obj.position.x=T.MathUtils.lerp(obj.position.x,x,1-Math.exp(-dt*5));
        obj.position.z=T.MathUtils.lerp(obj.position.z,z,1-Math.exp(-dt*5));
        obj.position.y=y+(site.verb==='collect'?Math.sin(time*2.8+x)*.085+.09:0);
      }
      obj.visible=(site.id!=='story-service-charge'||progress.activated.includes('story-service'))&&(site.id!=='bench-cache'||progress.activated.includes('bench-latch'))&&(!progress.story||optionalStations(progress.story,site.id))&&(!(site.secret||site.verb==='talk')||!title)&&!(progress.collected.includes(site.id)&&!title)
        && !(site.verb==='carry'&&!title&&(progress.activated.includes(site.id)||player.cargo||[...others.values()].some(p=>p.cargo)))
        && !(site.verb==='vehicle'&&!title&&units.some(unit=>unit.online&&unit.vehicle&&(unit.ride?unit.ride.id===site.id:!vehicleDocks[site.id])));
      this.parked.get(site.id)?.tint(progress.workshop?.paint??0);
      if(site.verb==='collect') obj.rotation.y=time*.8;
      if(site.verb==='talk'){
        const npc=this.npcs[npcIndex++];
        const viewer=units.reduce((closest,unit)=>Math.hypot(unit.x-x,unit.z-z)<Math.hypot(closest.x-x,closest.z-z)?unit:closest,player);
        const dx=viewer.x-x,dz=viewer.z-z,close=Math.hypot(dx,dz)<3.4;
        const asleep=(site.id==='rescue-fin'||site.id==='story-fin')&&!progress.activated.includes('rescue-dock');
        const acting=lead===site.id;
        const dest=asleep?site.p:[x,y,z];
        const vx=dest[0]-obj.position.x,vz=dest[2]-obj.position.z;
        const speed=Math.min(2.3,Math.hypot(vx,vz)/Math.max(.015,dt));
        const assisted=site.id==='blackout-assist'&&progress.activated.includes('blackout-assist');
        const avatar={...newPlayer(),x:dest[0],y:dest[1],z:dest[2],color:assisted||site.id==='echo'?2:1,
          yaw:speed>.13?Math.atan2(vx,vz):close?Math.atan2(dx,dz):.18,
          speed,motion:speed>.13?'walk':'idle',expression:asleep?6:acting?beat<3.4?2:1:close?1:0,
          action:asleep?'rest':acting&&beat>2&&beat<4?'Wave':close&&viewer.action==='Wave'?'Wave':'',actionTime:asleep||close||acting?1:0};
        npc.update(avatar,dt,true,false,close?Math.atan2(dx,dz):undefined);
      }
    }
    const markerSite=trackedStation||goal(progress);
    const target=waypoint?[waypoint[0],0,waypoint[1]] as const:stationPosition(progress,markerSite,time,units);
    this.stationPin.visible=!title&&!film&&(!progress.ending&&!freeField(progress.field)||Boolean(trackedStation)||!!waypoint)&&Boolean(target);
    this.stationPin.material.color.setHex(waypoint?0x92c9f6:trackedStation?0x99d5c1:0xffd39a);
    if(target) {
      this.stationPin.position.set(target[0],target[1]+1.95+Math.sin(time*3)*.11,target[2]);
      this.stationPin.rotation.y=time*1.1;
    }
    const race=player.race??units.find(unit=>unit.race?.mode==='relay')?.race;
    this.raceRing.visible=!title&&!film&&Boolean(race);
    if(race){
      const gate=raceRoute(race.station)[race.gate];
      const challenge=challengeKinds[race.station];
      this.raceRing.material.color.setHex(challenge==='puzzle'?0x99d5c1:challenge==='collect'?0xe8d0a3:0xffc578);
      this.raceRing.position.set(gate[0],gate[1]+1,gate[2]);
      this.raceRing.rotation.y=time*.22;
    }
    this.dust.rotation.y=time*.011;
    if(title){
      const narrow=this.camera.aspect<1.15;
      const drift=reducedMotion?0:Math.sin(time*.38)*.18;
      this.desired.set(3.25+drift,1.62,narrow?8.15:7.78);
      this.focus.lerp(this.point.set(narrow?3.0:2.23,.91,4.6),1-Math.exp(-dt*3.7));
      this.camera.fov=narrow?49:47;
    }else{
      const cameraMotion=reducedMotion?1:1-Math.exp(-dt*16);
      this.followRadius=T.MathUtils.lerp(this.followRadius,radius,cameraMotion);
      this.followPitch=T.MathUtils.lerp(this.followPitch,pitch,cameraMotion);
      const follow=this.followRadius+(hero.vehicle?1.05:0);
      this.desired.set(hero.x+Math.sin(rotation)*follow,hero.y+this.followPitch,hero.z+Math.cos(rotation)*follow);
      this.desired.x=T.MathUtils.clamp(this.desired.x,floorBounds.left+.25,floorBounds.right-.25);
      this.desired.z=T.MathUtils.clamp(this.desired.z,floorBounds.back+.25,floorBounds.front-.25);
      this.focus.lerp(this.point.set(hero.x-Math.sin(rotation)*1.4,hero.y+.8,hero.z-Math.cos(rotation)*1.4),1-Math.exp(-dt*8.5));
      const distance=this.desired.distanceTo(this.focus);
      this.cameraRay.origin.copy(this.focus);
      this.cameraRay.direction.subVectors(this.desired,this.focus).normalize();
      let nearest=distance;
      for(const bounds of this.obstacles) {
        if(!bounds.containsPoint(this.focus)&&this.cameraRay.intersectBox(bounds,this.cameraHit)) {
          nearest=Math.min(nearest,this.cameraHit.distanceTo(this.focus));
        }
      }
      if(nearest<distance) this.cameraRay.at(Math.max(.75,nearest-.31),this.desired);
      this.camera.fov=T.MathUtils.lerp(this.camera.fov,hero.motion==='sprint'?59:55,Math.min(1,dt*3));
    }
    if(film&&filmActor){
      const factor=filmCamera(film,time,filmActor.p,!reducedMotion,this.filmPosition,this.filmTarget);
      this.cameraRay.origin.copy(this.filmTarget);
      this.cameraRay.direction.subVectors(this.filmPosition,this.filmTarget).normalize();
      let far=this.filmTarget.distanceTo(this.filmPosition);
      for(const bounds of this.obstacles){
        if(!bounds.containsPoint(this.filmTarget)&&this.cameraRay.intersectBox(bounds,this.cameraHit))
          far=Math.min(far,Math.max(.8,this.cameraHit.distanceTo(this.filmTarget)-.28));
      }
      this.cameraRay.at(far,this.filmPosition);
      this.desired.lerp(this.filmPosition,factor);
      this.focus.lerp(this.filmTarget,factor);
      this.camera.fov=T.MathUtils.lerp(this.camera.fov,46,factor);
    }
    if(this.depth){
      this.depth.enabled=!!film;
      this.depth.materialBokeh.uniforms.focus.value=this.camera.position.distanceTo(this.focus);
    }
    const signalSite=guardianGoals[chapter]?this.stations.get(guardianGoals[chapter]):undefined;
    if(activeMachine&&signalSite)signalSite.obj.rotation.y=T.MathUtils.lerp(signalSite.obj.rotation.y,activeMachine.active?-.12:.12,Math.min(1,dt*5));
    this.camera.position.lerp(this.desired,1-Math.exp(-dt*(title?3.1:7.7)));
    if(!title){
      this.cameraRay.origin.copy(this.focus);
      const range=this.camera.position.distanceTo(this.focus);
      this.cameraRay.direction.subVectors(this.camera.position,this.focus).normalize();
      let clear=range;
      for(const collider of this.obstacles){
        if(!collider.containsPoint(this.focus)&&this.cameraRay.intersectBox(collider,this.cameraHit))
          clear=Math.min(clear,Math.max(.12,this.cameraHit.distanceTo(this.focus)-.18));
      }
      if(clear<range)this.cameraRay.at(clear,this.camera.position);
    }
    this.camera.lookAt(this.focus);
    this.camera.updateProjectionMatrix();
    if(this.composer) this.composer.render(dt);else this.renderer.render(this.scene,this.camera);
    if(this.thumbnailPending&&!title){
      const callback=this.thumbnailPending;this.thumbnailPending=undefined;
      const preview=document.createElement('canvas');preview.width=320;preview.height=180;
      const ctx=preview.getContext('2d');
      if(ctx){
        const canvas=this.renderer.domElement;
        const w=Math.min(canvas.width,canvas.height*16/9),h=w*9/16;
        ctx.drawImage(canvas,(canvas.width-w)/2,(canvas.height-h)/2,w,h,0,0,320,180);
        callback(preview.toDataURL('image/webp',.68));
      }
    }
    if(this.photoPending){
      this.photoPending=false;
      if(!navigator.userAgent.includes('; wv)'))this.renderer.domElement.toBlob(blob=>{
        if(!blob)return;
        const url=URL.createObjectURL(blob),link=document.createElement('a');
        link.href=url;link.download='little-units-photo.png';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
    }
    if(title)return;
    this.fps=T.MathUtils.lerp(this.fps,1/Math.max(dt,.008),.035);
    this.samples++;
    this.ratioTime+=dt;
    if(this.ratioTime>2.6&&this.samples>=8) {
      const ceiling=this.dprCeiling();
      const ratio=this.fps<(frameLimit===30?27:46)?Math.max(Math.min(ceiling,this.quality===0?.38:.49),this.currentDpr-.1):this.fps>(frameLimit===30?29:55)?Math.min(ceiling,this.currentDpr+.055):this.currentDpr;
      if(ratio!==this.currentDpr) {
        this.currentDpr=ratio;this.renderer.setPixelRatio(ratio);this.composer?.setPixelRatio(ratio);
        if(this.aaPass)this.aaPass.uniforms.resolution.value.set(1/(innerWidth*ratio),1/(innerHeight*ratio));
      }
      this.ratioTime=0;
    }
  }
}

import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import { sceneElapsed, sceneLength, storyStart } from '../shared/story.js';
import type { StoryScene } from '../shared/story.js';
import type { Point } from '../shared/campaign.js';

const paths=[
  [[3.5,2.65,5.8],[2.6,2.1,4.2],[1.9,1.6,3.1]],
  [[3.8,1.8,4.5],[2.7,1.59,3.2],[1.85,1.5,2.8]],
  [[2.5,2.3,5.6],[1.5,1.88,4.8],[.7,1.3,4.2]],
  [[-2.4,2.2,4.4],[-1.2,1.56,3.4],[.48,1.45,3.1]],
  [[3.5,2.8,5.5],[2.65,2.5,4.9],[1.5,2.25,4.35]],
  [[-2.2,2.7,6.5],[-1.5,2.1,4.6],[-.62,1.53,3.9]],
  [[-3.1,2,4.9],[-2.4,1.58,4.2],[-1.3,1.57,3.6]],
  [[3.7,2.7,4.9],[2.6,1.67,3.9],[1.9,1.41,3.15]],
  [[-2.8,2.8,5.4],[-1.95,2.28,4.65],[-1.2,1.49,4.1]],
  [[2.2,2.45,5.3],[1.5,1.68,4.25],[.86,1.43,3.53]],
].map(path=>new CatmullRomCurve3(path.map(([x,y,z])=>new Vector3(x,y,z))));
const epilogue=new CatmullRomCurve3([new Vector3(1.7,1.8,3.3),new Vector3(2.5,2.75,4.4),new Vector3(3.6,3.6,5.4)]);
export function filmCamera(scene:StoryScene,time:number,anchor:Point,motion:boolean,position:Vector3,target:Vector3) {
  const age=sceneElapsed(scene,time);
  const blend=MathUtils.smoothstep(age,0,.8)*MathUtils.smoothstep(sceneLength-age,0,.65);
  const path=scene.outcome?epilogue:paths[scene.chapter-storyStart];
  path.getPointAt(motion?MathUtils.smoothstep(age/sceneLength,0,1):.43,position);
  position.x+=anchor[0];position.y+=anchor[1];position.z+=anchor[2];
  target.set(anchor[0],anchor[1]+.94,anchor[2]);
  return blend;
}

import {chromium} from '@playwright/test';
import {mkdir,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';

const url=process.argv[2]??'http://127.0.0.1:3423';
const browser=await chromium.launch({executablePath:existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined,
  args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try{
  const page=await browser.newPage();
  await page.goto(url);
  const sprites=await page.evaluate(async()=>{
    const T=await import('/node_modules/.vite/deps/three.js');
    const {partIds,itemModel}=await import('/src/item-art.ts');
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
    renderer.setSize(96,96);renderer.setClearColor(0x000000,0);
    renderer.toneMapping=T.ACESFilmicToneMapping;
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-.64,.64,.64,-.64,.1,15);
    camera.position.set(2,2,3);camera.lookAt(0,0,0);
    const key=new T.DirectionalLight(0xffefe0,3.8);key.position.set(2,5,4);
    const rim=new T.DirectionalLight(0xa0cfff,3);rim.position.set(-3,1,-2);
    scene.add(key,rim,new T.HemisphereLight(0xe7f2ff,0x586b80,1.9));
    return partIds.map(id=>{
      const mesh=itemModel(id);
      scene.add(mesh);renderer.render(scene,camera);scene.remove(mesh);
      return [id,renderer.domElement.toDataURL('image/webp',.89).split(',')[1]];
    });
  });
  await mkdir('public/assets/items',{recursive:true});
  for(const [name,data] of sprites)await writeFile('public/assets/items/'+name+'.webp',Buffer.from(data,'base64'));
}finally{await browser.close();}

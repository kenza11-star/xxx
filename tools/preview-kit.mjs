// Renders a contact sheet of the kit in headless Chromium (raw WebGL, no dependencies). Usage: node tools/preview-kit.mjs out.png [assetName...]
import { createRequire } from 'node:module';
import { buildKit } from './build-kit.mjs';
const require = createRequire(import.meta.url);
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const out = process.argv[2] ?? 'kit-preview.png'; const only = process.argv.slice(3);
const items = buildKit().filter(e => e.lod === 0 && (!only.length || only.includes(e.name))).map(e => ({ name: e.name, b64: e.glb.toString('base64') }));
const html = `<body style="margin:0;background:#10141b"><canvas id=c width=1800 height=${Math.ceil(items.length / 6) * 300}></canvas><script>
const items=${JSON.stringify(items)};
const gl=document.getElementById('c').getContext('webgl2',{antialias:true,preserveDrawingBuffer:true});
const vs='#version 300 es\\nin vec3 p;in vec3 n;in vec2 t;uniform mat4 M;uniform mat4 V;out vec3 N;out vec2 T;out vec3 W;void main(){W=p;N=n;T=t;gl_Position=V*M*vec4(p,1);}';
const fs='#version 300 es\\nprecision mediump float;in vec3 N;in vec2 T;in vec3 W;uniform sampler2D tex;uniform sampler2D orm;uniform float hasTex;uniform vec4 col;uniform vec3 em;uniform float metal;uniform float rough;out vec4 o;void main(){vec3 n=normalize(N);vec3 a=col.rgb;float me=metal,ro=rough;if(hasTex>.5){a*=pow(texture(tex,T).rgb,vec3(2.2));vec3 q=texture(orm,T).rgb;ro*=q.g;me*=q.b;a*=q.r;}else{}a=hasTex>.5?a:pow(col.rgb,vec3(1.0));vec3 L1=normalize(vec3(.5,.8,.6)),L2=normalize(vec3(-.6,.3,-.5));vec3 V=normalize(vec3(.6,.55,1.));vec3 diff=a*(1.-me);vec3 F0=mix(vec3(.04),a,me);vec3 amb=mix(vec3(.18,.2,.24),vec3(.5,.55,.62),n.y*.5+.5);vec3 c=diff*(amb+vec3(1.,.97,.92)*max(dot(n,L1),0.)*1.1+vec3(.35,.45,.6)*max(dot(n,L2),0.));vec3 H=normalize(L1+V);float sp=pow(max(dot(n,H),0.),mix(8.,120.,1.-ro))*(1.-ro*.7);c+=F0*sp*1.2+F0*amb*.9*me;c+=em;c=c/(c+.9)*1.6;o=vec4(pow(c,vec3(1./2.2)),col.a);}';
function prog(){const s=(t,src)=>{const h=gl.createShader(t);gl.shaderSource(h,src);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw gl.getShaderInfoLog(h);return h};const p=gl.createProgram();gl.attachShader(p,s(gl.VERTEX_SHADER,vs));gl.attachShader(p,s(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);return p}
const P=prog();gl.useProgram(P);const U=n=>gl.getUniformLocation(P,n);
function mat4(a){return new Float32Array(a)}
function persp(f,asp,n,fa){const t=1/Math.tan(f/2);return [t/asp,0,0,0,0,t,0,0,0,0,(fa+n)/(n-fa),-1,0,0,2*fa*n/(n-fa),0]}
function view(dist,cx,cy,cz,yaw,pitch){const cp=Math.cos(pitch),sp=Math.sin(pitch),cyw=Math.cos(yaw),syw=Math.sin(yaw);const ex=cx+dist*cp*syw,ey=cy+dist*sp,ez=cz+dist*cp*cyw;let fx=cx-ex,fy=cy-ey,fz=cz-ez;const fl=Math.hypot(fx,fy,fz);fx/=fl;fy/=fl;fz/=fl;let sx=fy*0-fz*1,sy=fz*0-fx*0,sz=fx*1-fy*0;sx=-fz;sy=0;sz=fx;const sl=Math.hypot(sx,sy,sz);sx/=sl;sz/=sl;const ux=sy*fz-sz*fy,uy=sz*fx-sx*fz,uz=sx*fy-sy*fx;return [sx,ux,-fx,0,sy,uy,-fy,0,sz,uz,-fz,0,-(sx*ex+sy*ey+sz*ez),-(ux*ex+uy*ey+uz*ez),(fx*ex+fy*ey+fz*ez),1]}
async function load(b64){const buf=Uint8Array.from(atob(b64),c=>c.charCodeAt(0)).buffer;const dv=new DataView(buf);const jl=dv.getUint32(12,true);const json=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl)));const bs=20+jl+8;
const tex=[];for(const t of json.textures||[]){const im=json.images[t.source],v=json.bufferViews[im.bufferView];const bm=await createImageBitmap(new Blob([new Uint8Array(buf,bs+v.byteOffset,v.byteLength)],{type:'image/png'}));const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,bm);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT);tex.push(x)}
const acc=i=>{const a=json.accessors[i],v=json.bufferViews[a.bufferView];const c={VEC3:3,VEC2:2,SCALAR:1}[a.type];const n=a.count*c;const o=bs+v.byteOffset+(a.byteOffset||0);return a.componentType===5125?new Uint32Array(buf.slice(o,o+n*4)):new Float32Array(buf.slice(o,o+n*4))};
const prims=json.meshes[0].primitives.map(p=>{const vao=gl.createVertexArray();gl.bindVertexArray(vao);[['POSITION','p',3],['NORMAL','n',3],['TEXCOORD_0','t',2]].forEach(([k,nm,s])=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,acc(p.attributes[k]),gl.STATIC_DRAW);const l=gl.getAttribLocation(P,nm);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,0,0)});const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);const ix=acc(p.indices);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW);return{vao,n:ix.length,m:json.materials[p.material]}});
const mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];json.meshes[0].primitives.forEach(p=>{const a=json.accessors[p.attributes.POSITION];for(let k=0;k<3;k++){mn[k]=Math.min(mn[k],a.min[k]);mx[k]=Math.max(mx[k],a.max[k])}});return{prims,tex,mn,mx}}
(async()=>{gl.enable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);gl.clearColor(.063,.078,.106,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
let i=0;for(const it of items){const A=await load(it.b64);const col=i%6,row=Math.floor(i/6);const W=300,H=300,x=col*W,y=gl.canvas.height-(row+1)*H;gl.viewport(x,y,W,H);gl.scissor(x,y,W,H);gl.clearColor(.09+((col+row)%2)*.01,.11,.15,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
const c=[0,1,2].map(k=>(A.mn[k]+A.mx[k])/2),r=Math.hypot(A.mx[0]-A.mn[0],A.mx[1]-A.mn[1],A.mx[2]-A.mn[2])/2;gl.uniformMatrix4fv(U('V'),false,mat4(persp(.7,1,.1,100)));
const Vm=view(r*3.0,c[0],c[1],c[2],.7,.38);
// fold view into M so V only holds projection
gl.uniformMatrix4fv(U('M'),false,mat4(Vm));
for(const pass of [0,1])for(const p of A.prims){const al=p.m.alphaMode==='BLEND';if((pass===1)!==al)continue;const m=p.m,pb=m.pbrMetallicRoughness;gl.bindVertexArray(p.vao);gl.uniform4fv(U('col'),pb.baseColorFactor);gl.uniform3fv(U('em'),m.emissiveFactor||[0,0,0]);gl.uniform1f(U('metal'),pb.metallicFactor);gl.uniform1f(U('rough'),pb.roughnessFactor);
if(pb.baseColorTexture){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,A.tex[pb.baseColorTexture.index]);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,A.tex[pb.metallicRoughnessTexture.index]);gl.uniform1i(U('tex'),0);gl.uniform1i(U('orm'),1);gl.uniform1f(U('hasTex'),1)}else gl.uniform1f(U('hasTex'),0);
if(al){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}else{gl.disable(gl.BLEND);gl.depthMask(true)}
gl.drawElements(gl.TRIANGLES,p.n,gl.UNSIGNED_INT,0)}
i++}
document.title='done'})().catch(e=>{document.title='ERR '+e});
</script>`;
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1800, height: Math.ceil(items.length / 6) * 300 } });
page.on('console', m => console.log('console:', m.text())); page.on('pageerror', e => console.log('pageerror:', e.message));
await page.setContent(html); await page.waitForFunction(() => document.title.startsWith('done') || document.title.startsWith('ERR'), null, { timeout: 120000 });
console.log(await page.title()); await page.screenshot({ path: out }); await browser.close();

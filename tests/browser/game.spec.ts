import { devices, expect, test } from '@playwright/test';

test('solo game starts, advances the workshop objective, saves, loads and works offline',async({page},info)=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('button',{name:/^▶?\s*Play/})).toBeEnabled();
  await page.screenshot({path:info.outputPath('title.png')});
  await page.getByRole('button',{name:/^▶?\s*Play/}).click();
  await expect(page.locator('#objective')).toContainText('Speak to PIP');
  await expect(page.locator('#chapter')).toHaveText('CHAPTER 01 / 10');
  await page.keyboard.press('KeyJ');
  await expect(page.getByRole('listitem').filter({hasText:'Homecoming'})).toBeVisible();
  await expect(page.getByRole('listitem').filter({hasText:'Lost Frequency'})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.down('KeyW');
  await expect(page.locator('#action-name')).toHaveText('PIP-07');
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#objective')).toContainText('iron core');
  await expect(page.locator('#cinematic')).toBeVisible();
  await expect(page.locator('#film-speaker')).toHaveText('PIP-07');
  await page.getByRole('button',{name:'Pause film'}).click();
  await expect(page.getByRole('button',{name:'Resume film'})).toBeVisible();
  await page.screenshot({path:info.outputPath('cinematic.png')});
  await page.getByRole('button',{name:'Resume film'}).click();
  await page.getByRole('button',{name:'Skip film'}).click();
  await expect(page.locator('#cinematic')).toBeHidden();
  await page.screenshot({path:info.outputPath('workshop.png')});
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('img',{name:'The Workshop floor plan'})).toBeVisible();
  await page.getByRole('button',{name:'Backyard',exact:true}).click();
  await expect(page.getByRole('img',{name:'The Backyard floor plan'})).toBeVisible();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button',{name:'Save checkpoint'}).click();
  await expect(page.locator('#pause-status')).toHaveText('Checkpoint saved.');
  await page.getByRole('button',{name:'Load checkpoint'}).click();
  await expect(page.locator('#objective')).toContainText('iron core');
  await page.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    if(navigator.serviceWorker.controller) return;
    await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  await page.context().setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:/Continue/}).click();
  await expect(page.locator('#objective')).toContainText('iron core');
  expect(errors).toEqual([]);
});

test('mobile landscape touch moves and accepts contextual action',async({browser,baseURL},info)=>{
  const context=await browser.newContext({...devices['Pixel 7 landscape'],viewport:{width:860,height:393},deviceScaleFactor:1,baseURL});
  const page=await context.newPage();
  await page.goto('/');
  await page.getByRole('button',{name:/^▶?\s*Play/}).tap();
  const joystick=page.getByRole('group',{name:'Movement joystick'});
  await expect(joystick).toBeVisible();
  const box=(await joystick.boundingBox())!;
  // A shallow tilt keeps the robot in reach while CDP delivers touchEnd on software WebGL.
  const x=box.x+box.width*.54,y=box.y+box.height*.398;
  const cdp=await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:0}]});
  await expect.poll(()=>page.evaluate(()=>document.getElementById('stick')?.style.transform)).toContain('translate');
  await expect(page.locator('#action-name')).toHaveText('PIP-07');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.getByRole('button',{name:'Interact',exact:true}).tap();
  await expect(page.locator('#objective')).toContainText('iron core');
  await page.getByRole('button',{name:'Skip film'}).tap();
  await expect(page.getByRole('button',{name:'Jump',exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('mobile.png')});
  await context.close();
});

test('two browsers join a room, sync objective changes, and reconnect',async({browser,baseURL})=>{
  test.setTimeout(150_000);
  const hostContext=await browser.newContext({baseURL,viewport:{width:560,height:345}});
  const guestContext=await browser.newContext({baseURL,viewport:{width:560,height:345}});
  for(const context of [hostContext,guestContext]) await context.addInitScript(()=>{
    if(!localStorage.getItem('lu:prefs')) localStorage.setItem('lu:prefs',JSON.stringify({quality:0,volume:0}));
  });
  const host=await hostContext.newPage(), guest=await guestContext.newPage();
  await Promise.all([host.goto('/'),guest.goto('/')]);
  const openNetwork=async(page:typeof host)=>{
    await expect(page.getByRole('button',{name:/^▶?\s*Play/})).toBeEnabled();
    await page.getByRole('button',{name:/Multiplayer/}).click();
  };
  await Promise.all([openNetwork(host),openNetwork(guest)]);
  await host.getByRole('button',{name:'Create room'}).click();
  await expect(host.locator('#squad')).toHaveText(/CODE .+ · 1\/4/);
  const code=(await host.locator('#squad').innerText()).split(' ')[1];
  await guest.getByLabel('Room code',{exact:true}).fill(code);
  await guest.getByRole('button',{name:'Join room'}).click();
  await expect(guest.locator('#squad')).toContainText('2/4');
  await expect(host.locator('#squad')).toContainText('2/4');
  await host.keyboard.down('KeyW');
  await expect(host.locator('#action-name')).toHaveText('PIP-07');
  await host.keyboard.up('KeyW');
  await host.keyboard.press('KeyE');
  await expect(guest.locator('#cinematic')).toBeVisible();
  await expect(guest.locator('#film-speaker')).toHaveText('PIP-07');
  await host.getByRole('button',{name:'Pause film'}).click();
  await expect(guest.getByRole('button',{name:'Resume film'})).toBeVisible();
  await guest.reload({waitUntil:'domcontentloaded'});
  await expect(host.locator('#squad')).toContainText('1/4');
  await openNetwork(guest);
  await guest.getByRole('button',{name:'Reconnect',exact:true}).click();
  await expect.poll(async()=>guest.evaluate(()=>{
    const status=document.getElementById('connection-status')?.textContent;
    return status?.startsWith('Connection failed')?status:document.getElementById('squad')?.textContent;
  }),{timeout:25000}).toContain('2/4');
  await expect(guest.locator('#squad')).toContainText('2/4');
  await expect(guest.getByRole('button',{name:'Resume film'})).toBeVisible();
  await host.getByRole('button',{name:'Skip film'}).click();
  await expect(guest.locator('#cinematic')).toBeHidden();
  await expect(guest.locator('#objective')).toContainText('iron core');
  await hostContext.close();
  await guestContext.close();
});

test('Indonesian menu, saved frame limit and touch swipe zoom',async({browser,baseURL},info)=>{
  const context=await browser.newContext({...devices['Pixel 7 landscape'],viewport:{width:860,height:393},deviceScaleFactor:1,baseURL});
  const page=await context.newPage();
  await page.goto('/');
  await page.getByRole('button',{name:'Settings',exact:true}).tap();
  await expect(page.locator('[data-pref="fps"]')).toHaveValue('30');
  await page.locator('[data-pref="language"]').selectOption('id');
  await expect(page.getByRole('heading',{name:'Pengaturan',exact:true})).toBeVisible();
  await page.locator('[data-pref="fps"]').selectOption('60');
  await expect(page.locator('[data-pref="fps"]')).toHaveValue('60');
  await page.locator('[data-pref="fps"]').selectOption('0');
  await page.getByRole('button',{name:'Tutup',exact:true}).tap();
  await page.screenshot({path:info.outputPath('menu-id.png')});
  await page.reload();
  await page.getByRole('button',{name:'Pengaturan',exact:true}).tap();
  await expect(page.locator('[data-pref="fps"]')).toHaveValue('0');
  await page.getByRole('button',{name:'Tutup',exact:true}).tap();
  await page.getByRole('button',{name:'Mulai',exact:true}).tap();
  await expect(page.locator('#objective')).toHaveText(/Bicara dengan PIP/);
  const zoom=page.getByRole('slider',{name:'Usap ke atas atau bawah untuk zoom'});
  const area=(await zoom.boundingBox())!;
  const cdp=await context.newCDPSession(page);
  const x=area.x+area.width/2,y=area.y+area.height*.72;
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:0}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y-52,id:0}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(async()=>Number(await zoom.getAttribute('aria-valuenow'))).toBeLessThan(5.5);
  const swiped=Number(await zoom.getAttribute('aria-valuenow'));
  const points=[{x:555,y:164,id:0},{x:628,y:164,id:1}];
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:509,y:164,id:0},{x:668,y:164,id:1}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(async()=>Number(await zoom.getAttribute('aria-valuenow'))).toBeLessThan(swiped-.5);
  await page.getByRole('button',{name:'Jurnal misi',exact:true}).tap();
  await expect(page.getByText(/lampu servis/)).toBeVisible();
  await context.close();
});

test('V3 kitchen bench crafts equipment, places a rotated module, and preserves it after reload',async({page},info)=>{
  await page.goto('/');
  await expect(page.locator('#play')).toBeEnabled();
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const request=indexedDB.open('little-units',1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const tx=request.result.transaction('campaign','readwrite');
      tx.objectStore('campaign').put({chapter:18,step:2},'solo');
      tx.oncomplete=()=>{request.result.close();resolve();};
      tx.onerror=()=>reject(tx.error);
    };
  }));
  await page.reload();
  await page.locator('#continue').click();
  await expect(page.locator('#mission-title')).toHaveText('Home Builders');
  await page.keyboard.press('KeyB');
  await page.locator('button[data-v3="craft"][data-id="energy"]').click();
  await expect(page.locator('#workshop-status')).toHaveText('Crafted · Energy module');
  await page.locator('#base-turn').selectOption('1');
  await page.locator('button[data-v3="place"]').click();
  await expect(page.locator('#workshop-status')).toHaveText('Built · Charger');
  await expect(page.locator('button[data-build-slot="0,0"]')).toHaveText('Charger');
  await page.screenshot({path:info.outputPath('construction.png')});
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.keyboard.press('KeyP');
  await expect(page.locator('#hud')).toBeHidden();
  const photo=page.waitForEvent('download');
  await page.getByRole('button',{name:'Save photo',exact:true}).click();
  const downloaded=await photo;
  expect(downloaded.suggestedFilename()).toBe('little-units-photo.png');
  await page.getByRole('button',{name:'Exit photo mode',exact:true}).click();
  await page.reload();
  await page.locator('#continue').click();
  await page.keyboard.press('KeyB');
  await expect(page.locator('button[data-build-slot="0,0"]')).toHaveText('Charger');
});

test('V4 save slots preserve a branching ending and unlock New Game Plus',async({browser,baseURL})=>{
  const context=await browser.newContext({baseURL,viewport:{width:640,height:365}});
  await context.addInitScript(()=>localStorage.setItem('lu:prefs',JSON.stringify({quality:0,volume:0})));
  const page=await context.newPage();
  await page.goto('/');
  await expect(page.locator('#play')).toBeEnabled();
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{
    const open=indexedDB.open('little-units',1);
    open.onerror=()=>reject(open.error);
    open.onsuccess=()=>{
      const tx=open.result.transaction('campaign','readwrite');
      tx.objectStore('campaign').put({chapter:20,step:1},'solo');
      tx.objectStore('campaign').put({
        chapter:29,step:1,activated:['story-pip'],collected:['story-charter'],
        story:{choices:{'story-fin':'stay','story-archive':'share'},completed:[20,21,22,23,24,25,26,27,28]},
      },'solo-2');
      tx.oncomplete=()=>{open.result.close();resolve();};
      tx.onerror=()=>reject(tx.error);
    };
  }));
  await page.reload();
  await expect(page.locator('#play')).toBeEnabled();
  await page.getByRole('button',{name:'Chapters and saves'}).click();
  await page.getByRole('button',{name:/Slot 2/}).click();
  await page.locator('#panel-content').getByRole('button',{name:'Continue',exact:true}).click();
  await expect(page.locator('#mission-title')).toHaveText('Homecoming');
  await page.keyboard.down('KeyW');
  await expect(page.locator('#action-name')).toHaveText('Network console');
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyE');
  await page.getByRole('button',{name:'Build a network of voluntary waystations'}).click();
  await expect(page.locator('#cinematic')).toBeVisible();
  await page.getByRole('button',{name:'Skip film'}).click();
  await expect(page.getByRole('heading',{name:'Leave a Light On'})).toBeVisible();
  await page.getByRole('button',{name:'Main menu'}).click();
  await page.getByRole('button',{name:'Chapters and saves'}).click();
  await expect(page.getByRole('button',{name:'Replay',exact:true})).toHaveCount(10);
  await page.getByRole('button',{name:'New Game Plus'}).click();
  await expect(page.locator('#mission-title')).toHaveText('Awakening');
  await page.reload();
  await page.locator('#continue').click();
  await expect(page.locator('#objective')).toContainText('iron core');
  await context.close();
});

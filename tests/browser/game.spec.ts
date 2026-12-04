import { devices, expect, test } from '@playwright/test';

test('solo game starts, advances the workshop objective, saves, loads and works offline',async({page},info)=>{
  const errors:string[]=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('button',{name:/^▶?\s*Play/})).toBeEnabled();
  await page.screenshot({path:info.outputPath('title.png')});
  await page.getByRole('button',{name:/^▶?\s*Play/}).click();
  await expect(page.locator('#objective')).toContainText('Speak to PIP');
  await page.keyboard.down('KeyW');
  await expect(page.locator('#action-name')).toHaveText('PIP-07');
  await page.keyboard.up('KeyW');
  await page.keyboard.press('KeyE');
  await expect(page.locator('#objective')).toContainText('iron core');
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
  const context=await browser.newContext({...devices['Pixel 7 landscape'],viewport:{width:860,height:393},baseURL});
  const page=await context.newPage();
  await page.goto('/');
  await page.getByRole('button',{name:/^▶?\s*Play/}).tap();
  const joystick=page.getByRole('group',{name:'Movement joystick'});
  await expect(joystick).toBeVisible();
  const box=(await joystick.boundingBox())!;
  const x=box.x+box.width/2,y=box.y+box.height*.17;
  const cdp=await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y,id:0}]});
  await expect(page.locator('#action-name')).toHaveText('PIP-07');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await page.getByRole('button',{name:'Interact',exact:true}).tap();
  await expect(page.locator('#objective')).toContainText('iron core');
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
  await expect(guest.locator('#objective')).toContainText('iron core');
  await guest.reload({waitUntil:'domcontentloaded'});
  await expect(host.locator('#squad')).toContainText('1/4');
  await openNetwork(guest);
  await guest.getByRole('button',{name:'Reconnect',exact:true}).click();
  await expect.poll(async()=>guest.evaluate(()=>{
    const status=document.getElementById('connection-status')?.textContent;
    return status?.startsWith('Connection failed')?status:document.getElementById('squad')?.textContent;
  }),{timeout:25000}).toContain('2/4');
  await expect(guest.locator('#squad')).toContainText('2/4');
  await expect(guest.locator('#objective')).toContainText('iron core');
  await hostContext.close();
  await guestContext.close();
});

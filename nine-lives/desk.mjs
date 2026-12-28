import {chromium} from 'playwright-core';
import {browser} from '../studio/browser.mjs';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
const path='out/nine-lives',url='http://127.0.0.1:3986';
const server=spawn(process.execPath,['studio/server.mjs'],{windowsHide:true,stdio:'inherit',env:{...process.env,SUN_STUDIO_PORT:'3986',PAISA_SKILLS_DIR:'out/no-skills'}});
let b,p;
try{
 for(let i=0;i<75;i++){
  if(server.exitCode!==null)throw Error('Studio process stopped');
  if(await fetch(url+'/ready').then(r=>r.ok,()=>false))break;
  await sleep(280)
 }
 b=await chromium.launch({executablePath:browser(),headless:true});
 p=await b.newPage({viewport:{width:1630,height:962},deviceScaleFactor:1.5,reducedMotion:'reduce'});
 p.setDefaultTimeout(15000);
 const button=name=>p.getByRole('button',{name,exact:true});
 await p.goto(url);
 await button('New video').click();
 await button('Use an existing template').click();
 await p.locator('.sources button').filter({hasText:'Nine Lives'}).first().click();
 await button('Review template script').click();
 await button('Approve script & direction').click();
 await button('Approve storyboard').click();
 await button('Approve preview & export').waitFor({timeout:32000});
 await p.reload();await p.locator('.screen').waitFor();
 const lanes=p.locator('.lanes'),w=(await lanes.boundingBox()).width;
 await lanes.click({position:{x:w*.996,y:4}});await p.mouse.move(121,78);
 await p.locator('.styles button').filter({hasText:'Manga Panels'}).first().evaluate(e=>e.scrollIntoView({block:'center'}));
 await sleep(1350);await p.evaluate(()=>document.fonts.ready);
 const count=Number(await p.locator('.library .bar small').first().textContent());
 const box=await p.locator('.screen').boundingBox();
 const n=await p.locator('.clips button').count();
 if(n!==9)throw Error('Expected nine clips');
 await p.screenshot({path:path+'/desk.png',animations:'disabled'});
 fs.writeFileSync(path+'/view.json',JSON.stringify({box,count,n}));console.log({box,count,n});
} catch(e){
 if(p)console.error((await p.locator('.toast').allTextContents()).join(' ').slice(0,240));
 throw e
}finally{await b?.close();server.kill()}

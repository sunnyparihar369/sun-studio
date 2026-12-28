// Headless local product plates. No providers, messaging or export calls.
import {chromium} from 'playwright-core';
import {browser} from '../studio/browser.mjs';
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import {setTimeout as wait} from 'node:timers/promises';
const port=3978,url='http://127.0.0.1:'+port;
const server=spawn(process.execPath,['studio/server.mjs'],{stdio:'inherit',windowsHide:true,env:{...process.env,SUN_STUDIO_PORT:String(port),LEMO_OPUSCAR_HOME:'out/no-gallery',PAISA_SKILLS_DIR:'out/no-skills'}});
const base='out/follow-the-light/edit/public/';
const D={};
let b;
try{
 for(let i=0;i<90;i++){if(server.exitCode!=null)throw Error('Not available');if(await fetch(url+'/ready').then(r=>r.ok,()=>false))break;await wait(280)}
 b=await chromium.launch({executablePath:browser(),headless:true});
 const p=await b.newPage({viewport:{width:1520,height:970},deviceScaleFactor:2,reducedMotion:'reduce'});
 p.setDefaultTimeout(14000);
 const q=sel=>p.locator(sel),btn=name=>p.getByRole('button',{name,exact:true}),center=l=>l.evaluate(el=>el.scrollIntoView({block:'center'}));
 async function snap(name,targets={}){
  await wait(650);await p.evaluate(()=>document.fonts.ready);
  D[name]={};
  for(const [k,l] of Object.entries(targets)) if(await l.count()) D[name][k]=await l.first().boundingBox();
  await p.screenshot({path:base+name+'.png',animations:'disabled'});
  fs.writeFileSync(base+'coords.json',JSON.stringify(D,null,1));
  console.log('Saved',name)
 }
 p.on('pageerror',e=>console.error(e.message.slice(0,150)));
 await p.goto(url);
 await btn('Meet the production team').click();
 await snap('roster',{modal:q('.castDialog')});
 await p.keyboard.press('Escape');
 await btn('New video').click();
 const brief=p.getByPlaceholder('Enter a topic, verified numbers or story notes.');
 await brief.fill('Follow the light from orbit to the deep sea.');
 await snap('idea',{brief,modal:q('.modal')});
 await btn('Add voice service').click();
 const service=p.getByLabel('Service',{exact:true}),profile=p.getByLabel('Profile name');
 console.log(await service.locator('option').allTextContents());
 await profile.fill('Documentary narrator');await center(profile);
 await snap('voice',{service,profile});
 await btn('Close setup').click();
 await btn('Use an existing template').click();
 await q('.sources button').filter({hasText:'Follow the Light'}).first().click();
 await btn('Review template script').click();
 await btn('Approve script & direction').click();
 await btn('Approve storyboard').waitFor();
 await snap('story',{modal:q('.modal'),art:q('.visual')});
 await btn('Approve storyboard').click();
 await btn('Approve preview & export').waitFor({timeout:27000});
 await p.reload();await q('.screen').waitFor();
 const controls={screen:q('.screen'),time:q('.timeline'),lanes:q('.lanes'),play:q('.play'),chat:q('.editLaunch'),team:q('.crew'),export:btn('Approve preview & export'),short:btn('9:16'),clip:q('.clips button').nth(1),brand:q('.brand'),new:btn('New video')};
 await snap('studio',controls);
 await q('.lanes').click({position:{x:(await q('.lanes').boundingBox()).width*.56,y:5}});
 await snap('sea',controls);
 await btn('9:16').click();await snap('vertical',controls);
 await btn('16:9').click();await q('.editLaunch').click();
 const msg=p.getByLabel('Agent message');await msg.fill('Turn the jellyfish gold.');
 await snap('director',{msg,chat:q('.composer'),intro:q('.intro'),drawer:q('.editing aside').last(),screen:q('.screen')});
}finally{await b?.close();server.kill()}

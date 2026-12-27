import {check,read,save} from './research.mjs';
import {vault} from './vault.mjs';

const file='out/account/connected-apps.json';
export const apps=()=>read(file,{google:[]});
export function updatedApps(previous,{platform,id,secret,configId=''},seal=vault){
 check(typeof id==='string'&&typeof secret==='string'&&typeof configId==='string','Check your app credentials.');
 id=id.trim();secret=secret.trim();configId=configId.trim();
 check(/^[a-zA-Z0-9_-]{8,256}$/.test(secret),'Enter a valid client secret.');
 if(platform==='youtube'){
  check(/^[\w-]{5,180}\.apps\.googleusercontent\.com$/.test(id),'Use a Google Desktop OAuth client ID.');
  return {...previous,google:[{id,encrypted:seal(secret)},...previous.google.filter(c=>c.id!==id)]};
 }
 check(platform==='instagram'&&/^\d{5,30}$/.test(id)&&(!configId||/^\d{5,30}$/.test(configId)),'Use the numeric Meta app ID and optional configuration ID.');
 return {...previous,meta:{id,encrypted:seal(secret),configId}};
}
export function setupApp(body){save(file,updatedApps(apps(),body))}
export function metaApp(cfg,unlock=false){
 const a=apps().meta;
 if(!a)return cfg;
 return {META_APP_ID:a.id,META_LOGIN_CONFIG_ID:a.configId,META_APP_SECRET:unlock?vault(a.encrypted,true):!!a.encrypted};
}

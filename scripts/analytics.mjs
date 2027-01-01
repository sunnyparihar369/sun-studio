// Standalone maintainer process. No Studio code, account files or provider
// credentials are needed. Only the local CLI can read aggregate statistics.
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const utcDay=()=>Math.floor(Date.now()/86400000);
export function openCounts(file){
 const db=new DatabaseSync(file);
 db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS installs (key TEXT PRIMARY KEY, first_day INTEGER NOT NULL, last_day INTEGER NOT NULL, videos INTEGER NOT NULL) STRICT;');
 const upsert=db.prepare('INSERT INTO installs VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET last_day=max(last_day,excluded.last_day), videos=max(videos,excluded.videos)');
 const report=db.prepare('SELECT count(*) AS installs, count(*) FILTER (WHERE first_day=?) AS new_today, count(*) FILTER (WHERE last_day=?) AS active_today, count(*) FILTER (WHERE last_day>=?) AS active_7_days, count(*) FILTER (WHERE last_day>=?) AS active_30_days, coalesce(sum(videos),0) AS exported_projects FROM installs');
 return {
  record(data,day=utcDay()){
   if(!data||Object.keys(data).length!==2||typeof data.id!=='string'||!uuid.test(data.id)||
      !Number.isSafeInteger(data.videos)||data.videos<0||data.videos>1000000)return false;
   const key=createHash('sha256').update(data.id).digest('hex');
   upsert.run(key,day,day,data.videos);
   return true;
  },
  report(day=utcDay()){return {...report.get(day,day,day-6,day-29)}},
  close(){db.close()}
 };
}
export function receiver(counts){
 return createServer({requestTimeout:10000,headersTimeout:5000},async(req,res)=>{
  const finish=status=>{res.writeHead(status,{'Cache-Control':'no-store'});res.end()};
  if(req.method!=='POST'||req.url!=='/v1/activity')return finish(404);
  if(req.headers['content-type']!=='application/json'||req.headers.origin)return finish(415);
  if(Number(req.headers['content-length'])>128)return finish(413);
  let body='';
  try{
   for await(const chunk of req){
    if(body.length+chunk.length>128)return finish(413);
    body+=chunk.toString('latin1');
   }
   const value=JSON.parse(body);
   return finish(counts.record(value)?204:400);
  }catch(err){return finish(err instanceof SyntaxError?400:503)}
 });
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const file=path.resolve(process.env.SUN_ANALYTICS_DB||'out/collector/counts.sqlite');
 const action=process.argv[2]||'report';
 if(action==='serve'){
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const counts=openCounts(file),server=receiver(counts);
  server.listen(3940,'127.0.0.1',()=>console.log('Sun Studio collector listening at http://127.0.0.1:3940'));
  const stop=()=>server.close(()=>counts.close());
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
 }else if(action==='report'){
  if(!fs.existsSync(file))console.log('No collector database here. Run this command on the collector host or start npm run analytics:serve locally.');
  else{
   const counts=openCounts(file);
   console.log('Sun Studio · opted-in installations · '+new Date().toISOString().slice(0,10)+' UTC');
   console.table(counts.report());
   counts.close();
  }
 }else throw Error('Expected serve or report.');
}

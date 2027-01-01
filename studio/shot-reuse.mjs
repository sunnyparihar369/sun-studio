import {parse} from 'acorn';
import scope from 'eslint-scope';

// A self-contained drawing helper can be copied between shots. Only the
// existing isolated animation worker executes the expanded JavaScript.
const common='Math Number Array Object String Boolean JSON W H PI sin cos mix ease clamp rand perform expression settle watchPoint shotCut cinema';
const flat='push pop rect oval line circle poly curve gradient iso rig2D profile studioLabel';
const space='begin end shape mesh lathe actor label subject pointLight';
const parsed=new WeakMap();
function helpers(m){
 const cached=parsed.get(m);
 if(cached?.source===m.code)return cached.parts;
 const parts=[];
 try{
  const allowed=new Set((common+' '+(m.spatial?space:flat)).split(' '));
  const ast=parse(m.code,{ecmaVersion:2022,ranges:true,allowReturnOutsideFunction:true});
  const manager=scope.analyze(ast,{ecmaVersion:2022,optimistic:true});
  const locals=new Set(manager.globalScope.variables.map(v=>v.name));
  for(const n of ast.body){
   if(n.type!=='FunctionDeclaration'||n.async||n.generator||n.end-n.start<120||
      !/^[a-zA-Z_]\w{0,35}$/.test(n.id.name)||!n.params.every(p=>p.type==='Identifier'))continue;
   const free=manager.acquire(n)?.through;
   if(!free||free.some(r=>r.isWrite()||locals.has(r.identifier.name)||!allowed.has(r.identifier.name)))continue;
   parts.push({name:n.id.name,signature:n.id.name+'('+n.params.map(p=>p.name).join(',')+')',source:m.code.slice(n.start,n.end)});
  }
 }catch{/* An unfamiliar syntax simply disables reuse for this program. */}
 parsed.set(m,{source:m.code,parts});
 return parts;
}

export function shotParts(e,index,spatial){
 const items=new Map();
 for(let i=index-1;i>=0&&items.size<10;i--){
  const m=e.scenes[i].motionCode;
  if(!m?.code||!m.hash||m.inspection?.hash!==m.hash||!!m.spatial!==spatial)continue;
  for(const part of helpers(m)){
   if(!items.has(part.name))items.set(part.name,{...part,shot:i+1});
   if(items.size===10)break;
  }
 }
 const list=[...items.values()].map(p=>p.signature+' from shot '+p.shot).join(', ');
 return {
  hint:list?'Optional approved drawing functions: '+list+'. To reuse a matching prop, character or setting, include a standalone line // @use functionName then call it. Do not redefine it. Use only when appropriate.':'',
  sources:[...items.values()].map(p=>p.source),
  expand(code){
   const used=new Set();
   const expanded=code.replace(/^[ \t]*\/\/[ \t]*@use[ \t]+(\w+)[ \t]*\r?$/gm,(_,name)=>{
    if(!items.has(name)||used.has(name))throw Error('Unknown or repeated drawing helper '+name);
    used.add(name);
    return items.get(name).source;
   });
   if(expanded.length>24000)throw Error('Expanded shot exceeds 24000 characters.');
   return expanded;
  }
 };
}

// Resolve all replacements against the same source. Ambiguous targets never
// pick an arbitrary occurrence or change more than the requested section.
export function applyRepairs(source,edits){
 if(!Array.isArray(edits)||!edits.length||edits.length>16)throw Error('Use 1–16 exact replacements.');
 const spans=edits.map(({find,replace})=>{
  if(typeof find!=='string'||!find.trim()||typeof replace!=='string'||replace.length>24000)throw Error('Invalid replacement.');
  const start=source.indexOf(find);
  if(start<0||source.indexOf(find,start+1)!==-1)throw Error('Each replacement must match exactly once.');
  return {start,end:start+find.length,replace};
 }).sort((a,b)=>a.start-b.start);
 let cursor=0,code='';
 for(const s of spans){
  if(s.start<cursor)throw Error('Overlapping replacements.');
  code+=source.slice(cursor,s.start)+s.replace;
  cursor=s.end;
 }
 code+=source.slice(cursor);
 if(!code.trim()||code===source||code.length>24000)throw Error('No usable repair within the shot limit.');
 return code;
}

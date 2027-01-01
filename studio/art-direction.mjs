// Leave headroom for models that estimate character counts. Never cut off a shot note.
export const directionTarget=3000;
export const directionLimit=6000;

export function directionIssue(value){
 if(typeof value!=='string'||!value.trim())return 'Enter visual direction before approving the script.';
 const excess=value.trim().length-directionLimit;
 return excess>0?'Shorten the visual direction by '+excess+' character'+(excess===1?'':'s')+' before approval.':'';
}

export function prepareArt(art,manual){
 for(const key of ['background','ink','accent']){
  if(!/^#[0-9a-f]{6}$/i.test(art?.[key]))throw Error('Art Director returned an invalid '+key+' color.');
 }
 const direction=typeof art.direction==='string'?art.direction.trim():'';
 if(!direction)throw Error('The Art Director returned no visual direction.');
 // Manual review can resolve a longer response in place, without another model call.
 if(!manual&&direction.length>directionLimit)
  throw Error('Art Director returned '+direction.length+' characters of visual direction. The automatic production limit is '+directionLimit+'.');
 return {...art,direction};
}

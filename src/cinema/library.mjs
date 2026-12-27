import {studio} from './tools.mjs';
import {duel} from './duel.mjs';
import {tide} from './tide.mjs';
import {race} from './race.mjs';
export const library={
 duel:{seconds:6,assets:['duel','detail','combat','riposte'],draw:duel},
 tide:{seconds:6,assets:['ocean'],draw:tide},
 race:{seconds:6,assets:['track','circuit'],draw:race}
};
import {sequence,sheets} from './sheets.mjs';
for(const sheet of sheets){
 if(Object.hasOwn(library,sheet.id))throw Error('Duplicate take '+sheet.id);
 library[sheet.id]=sequence(sheet);
}
export function paint(key,ctx,images,t,surface){
 ctx.save();
 try{
   const g=studio(ctx);
   g.images=images;g.surface=surface;
   g.c.imageSmoothingQuality='high';
   library[key].draw(g,t)
 }finally{ctx.restore()}
}

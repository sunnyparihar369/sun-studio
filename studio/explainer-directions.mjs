// Directed adaptations of DoorlessAI's playbook and five style guides.
// Each recipe is data. Never load upstream HTML, remote scripts or agent prompts at runtime.
export const directions={
 engineering:{title:'Engineering cutaway',lighting:'gallery-daylight',style:'machine-cutaway-3d',
  note:'Separate moving parts and show how they transfer force.',
  guide:'Start with the assembled machine and a visible input. Isolate the mechanism along its actual axis, show how one part drives another, then reassemble. Keep the same pin or axle in view. Use cool machined metal against one warm painted part. For gears use gear(x,y,z,radius,teeth,angle,paint) about Z. Keep pitch radius per tooth constant across a pair. Drive meshed angles with opposite signs and the inverse tooth ratio.'},
 atlas:{title:'Geopolitical atlas',lighting:'stratosphere-noon',style:'geopolitics-chokepoint',
  note:'Trace a route across raised terrain and follow it down to a single crossing.',
  guide:'Start overhead on the route. Cut to the bottleneck, track its movement, then pull out to reveal the detour. Use relief layers, water, scale markers, and distinct route colors. Use vessel(x,y,z,yaw,scale) for a ship facing -Z. Only claim real coordinates, borders, statistics and distances if supplied. Clearly mark schematic geography.'},
 science:{title:'Science in motion',lighting:'noir-maquette',style:'kurzgesagt-cosmos',
  note:'Follow a visible cause through an experiment and reveal the result.',
  guide:'Follow one tracer from cause to effect. Use strong silhouettes, clean saturated spectra and sparse labels. Stage an experiment with an input, visible transformation and consequence. beam([x,y,z],[x,y,z],width,color,progress) grows a glowing line along its path. Select phenomena relevant to the brief. Identify simplified models.'},
 finance:{title:'Finance at scale',lighting:'sunlit-concrete',style:'wealth-scale-skyscraper',
  note:'Compare amounts using a familiar unit and a fixed scale.',
  guide:'Establish one physical unit first. Repeat it consistently to build quantities. Anchor comparisons to a shared baseline, scale and camera. Show compact values and dates on the relevant beat. coinStack(x,z,value,color,unit=100) gives one 0.13 m layer per unit including a fractional top, max 60. Only use supplied amounts, distinguish projections, and never invent returns.'},
 product:{title:'Product launch',lighting:'noir-maquette',style:'saas-spatial-tour',
  note:'Reveal the product, move through its layers and finish on the working feature.',
  guide:'Begin on a detail specific to the requested product. Reveal how one feature works through a change in its actual parts or controls. Use an exploded view only if that clarifies the mechanism. Match the material, scale and reflections to the brief. ring(x,y,z,radius,depth,color) creates a beveled rim with its axis along Z. Keep branding original.'}
};

export function director(id){
 if(!id||!Object.hasOwn(directions,id))return '';
 const d=directions[id];
 return [
  'Explainer direction — '+d.title+'. '+d.guide,
  'Open on the physical question. Reveal one change at a time. Change focus on narration beats, around 3.5–5 seconds apart if the shot permits. Hold the result long enough to read.',
  'Use world("'+d.lighting+'") throughout. Use finish(name) to set the material of subsequent shapes and meshes. Choose matte, paper, stone, enamel, brass, steel or glass. No sky override.',
  'Use label(text,x,y,size=22,ink="#ffffff",bg="#132132") for concise on-screen terms, where x and y are fractions of the frame, and size is 15–60. Prefer x=.5 and y=.14. Do not repeat subtitles. Declare the key point of interest using subject(worldX,worldY,worldZ,radius=.12). Keep labels clear of it and the lower 24% caption band.',
  'To sync a change to spoken word index i (zero based), use wordTime(i,fallbackSeconds) with a numeric fallback in seconds. Use beat(wordTime(2,0.5),wordTime(4,1.2),seconds) for example.',
  'Both 960×540 and 540×960 layouts are checked. For portrait recompose using W<H, pull the camera back and stack objects. Use fx.spring(seconds), fx.stagger(seconds,index,start,step,duration), fx.smootherstep(a,b,t), fx.sceneWindow(seconds,start,end), fx.noise2D(x,y,seed), fx.formatCompact(value).',
 ].join('\n');
}

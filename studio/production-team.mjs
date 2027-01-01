// The panel, production events and live chat all use the same permanent roles.
const rows = [
  ['script', 'Script editor', 'Script & shot breakdown'],
  ['art', 'Art director', 'Visuals only · Style & staging'],
  ['illustration', 'Illustrator', 'Original scene artwork'],
  ['animation', 'Creative Animator', '2D animation & 3D motion'],
  ['voice', 'Voice artist', 'Narration'],
  ['sound', 'Sound Designer', 'Earshot · effects & ambience'],
  ['edit', 'Video editor', 'Timing & assembly'],
  ['quality', 'Quality check', 'Media & duration checks'],
  ['critic', 'Video Critic', 'Claude Video · picture & mix'],
];

export const step = Object.freeze(Object.fromEntries(rows.map(([key], i) => [key, i])));
export const productionRoles = rows.map(([, name]) => name);
export const roleNotes = Object.fromEntries(rows.map(([, name, note]) => [name, note]));

export function productionTeam(state = 'waiting', note = 'Waiting') {
  return productionRoles.map(name => ({name, state, note}));
}

export function assignVisualWork(agents, creative, hasPrograms) {
  if (creative) {
    Object.assign(agents[step.illustration], {state: 'skipped', note: 'This cut uses custom animation.'});
  } else if (!hasPrograms) {
    Object.assign(agents[step.animation], {state: 'skipped', note: 'This cut uses preset artwork.'});
  }
  return creative ? step.animation : step.illustration;
}

export function resetExportSteps(agents) {
  const fresh = productionTeam();
  for (const i of [step.edit, step.quality, step.critic]) agents[i] = fresh[i];
}

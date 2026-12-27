// Both artists have a turn in the illustration slot, depending on the animation mode.
export const cast = [
  ['Director', 'Coordinates the script, visuals, sound and final cut.'],
  ['Researcher', 'Finds topics and turns research into pitches.'],
  ['Script editor', 'Writes the opening and shapes the narration.'],
  ['Art director', 'Sets the colors, composition and visual style.'],
  ['Illustrator', 'Draws the artwork for preset scenes.'],
  ['Creative Animator', 'Programs custom motion and 3D shots.'],
  ['Voice artist', 'Records the narration and adjusts its pace.'],
  ['Sound Designer', 'Times effects and balances them with speech.'],
  ['Video editor', 'Assembles scenes and adjusts the timing.'],
  ['Quality check', 'Checks media, frame counts and duration.'],
  ['Video Critic', 'Reviews the export and flags shots to revisit.'],
  ['Publisher', 'Prepares the cover, copy and channel delivery.'],
].map(([role, description]) => ({
  role, description,
  src: '/mascots/' + role.toLowerCase().replaceAll(' ', '-') + '.webp',
}));

export const byRole = new Map(cast.map(member => [member.role, member]));

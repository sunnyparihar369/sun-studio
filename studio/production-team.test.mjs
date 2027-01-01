import test from 'node:test';
import assert from 'node:assert/strict';
import {byRole} from './cast.mjs';
import {productionTeam, roleNotes, step, assignVisualWork, resetExportSteps} from './production-team.mjs';

test('both artists have permanent, independent rows with distinct mascots', () => {
  const agents = productionTeam('skipped', 'Restored from history');
  assert.equal(new Set(agents.map(a => a.name)).size, 9);
  assert.deepEqual(agents.slice(2, 5).map(a => a.name), ['Illustrator', 'Creative Animator', 'Voice artist']);
  assert.notEqual(byRole.get('Illustrator').src, byRole.get('Creative Animator').src);
  for (const a of agents) {
    assert.ok(byRole.has(a.name));
    assert.ok(roleNotes[a.name]);
  }
});

test('preset and custom productions count only participating artists', () => {
  for (const creative of [false, true]) {
    const agents = productionTeam();
    const selected = assignVisualWork(agents, creative, false);
    assert.equal(agents[selected].name, creative ? 'Creative Animator' : 'Illustrator');
    agents[selected].state = 'working';
    assert.equal(agents[creative ? step.illustration : step.animation].state, 'skipped');
    assert.equal(agents.filter(a => a.state !== 'skipped').length, 8);
  }
});

test('preset cuts with motion tracks keep timing separate from artwork through export', () => {
  const agents = productionTeam();
  const selected = assignVisualWork(agents, false, true);
  assert.equal(selected, step.illustration);
  assert.equal(agents[step.animation].state, 'waiting');
  agents[selected].note = 'Storyboard approved';
  agents[step.animation].note = 'Animation timing matched';
  for (const a of agents) a.state = 'done';
  resetExportSteps(agents);
  assert.equal(agents[step.illustration].note, 'Storyboard approved');
  assert.equal(agents[step.animation].note, 'Animation timing matched');
  assert.deepEqual(agents.filter(a => a.state === 'waiting').map(a => a.name), ['Video editor', 'Quality check', 'Video Critic']);
});

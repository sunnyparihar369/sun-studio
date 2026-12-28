import test from 'node:test';
import assert from 'node:assert/strict';
import { studioSetting } from './environment.mjs';

test('Sun Studio honors existing configuration and prefers the renamed keys', () => {
  for (const name of ['PORT','BROWSER','AI_REVIEW','TEST_PREVIEW','TEST_SPEECH','TEST_EXTRAS']) {
    const env = {};
    assert.equal(studioSetting(name,env),undefined);
    env['SUNNY_' + name] = 'old';
    assert.equal(studioSetting(name,env),'old');
    env['SUN_STUDIO_' + name] = 'new';
    assert.equal(studioSetting(name,env),'new');
  }
});

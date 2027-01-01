import { studioSetting } from './environment.mjs';
import { cast } from './cast.mjs';
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import assert from 'node:assert/strict';

import { browser as executable } from './browser.mjs';

const port = studioSetting('PORT') || '3945',
  url = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, ['studio/server.mjs'], {
  windowsHide: true,
  stdio: 'inherit',
  env: {
    ...process.env,
    SUN_STUDIO_PORT: port,
    SUN_STUDIO_NO_UPDATES: '1',
    PAISA_SKILLS_DIR: 'out/no-skills',
    LEMO_OPUSCAR_HOME: 'out/no-gallery',
  },
});
let browser;
try {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode != null) throw Error('Server stopped');
    if (
      await fetch(url + '/ready').then(
        (r) => r.ok,
        () => false,
      )
    )
      break;
    await delay(500);
  }
  browser = await chromium.launch({ headless: true, executablePath: executable() });
  const page = await browser.newPage({ viewport: { width: 1440, height: 930 } });
  const errors = [];
  page.on('pageerror', (e) => {
    errors.push(String(e));
    console.error(e.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 220));
  });
  page.setDefaultTimeout(8000);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const response = await fetch(url + '/advanced?review=bookmark', { redirect: 'manual' });
  assert.equal(response.headers.get('location'), '/?review=bookmark');
  for (const resource of ['/creator.js', '/creator.css', '/creator/jobs']) {
    assert.equal((await fetch(url + resource)).status, 404, resource);
  }
  await page.goto(url + '/advanced');
  assert.equal(page.url(), url + '/');
  await page.locator('.studioHead').waitFor();
  assert.equal(await page.title(), 'Sun Studio');
  const team = page.locator('.crew .jobs .agent');
  const artists = ['Illustrator', 'Creative Animator'];
  const labels = await team.locator('strong').allTextContents();
  assert.deepEqual(labels.slice(2, 5), [...artists, 'Voice artist']);
  assert.equal(new Set(labels).size, labels.length);
  // A turning status icon must never add a horizontal scrollbar and resize the rows.
  const checkAgentLayout = async () => {
    const result = await page.locator('.crew .jobs').evaluate(async jobs => {
      await document.fonts.ready;
      const rows = [...jobs.querySelectorAll('.agent')];
      const icon = rows[1].querySelector(':scope > svg');
      const tops = () => rows.map(row => row.getBoundingClientRect().top);
      const before = tops();
      icon.style.transform = 'rotate(45deg)';
      const after = tops();
      const overflow = jobs.scrollWidth - jobs.clientWidth;
      icon.style.removeProperty('transform');
      return {before, after, overflow};
    });
    assert.equal(result.overflow, 0, 'Agent status icon overflow');
    assert.deepEqual(result.after, result.before, 'Agent rows moved as the status icon rotated');
  };
  await checkAgentLayout();
  assert.equal(await page.locator('.studioHead .brand').textContent(), 'Sun Studio');
  assert.equal((await (await fetch(url + '/ready')).json()).app, 'sun-studio');
  const mark = page.locator('.studioHead .brand img');
  assert.equal(await mark.getAttribute('src'), '/sun.svg');
  await mark.evaluate(img => img.decode());
  await button('Manual').waitFor();
  await button('Autopilot').waitFor();
  const inspectTeam = async () => {
    await button('Meet the production team').click();
    const roster = page.getByRole('dialog', { name: 'Meet the production team' });
    await roster.waitFor();
    const width = page.viewportSize().width;
    if (width > 840) {
      await page.setViewportSize({width:390, height:844});
      assert.ok(await roster.isVisible());
      await page.setViewportSize({width, height:930});
    }
    const sources = await roster.locator('img.mascot').evaluateAll(async images => {
      await Promise.all(images.map(image => image.decode()));
      return images.map(image => image.getAttribute('src'));
    });
    assert.deepEqual(sources, cast.map(member => member.src));
    assert.equal(new Set(sources).size, 12);
    assert.ok(await roster.evaluate(el => el.scrollWidth <= el.clientWidth));
    await page.keyboard.press('Escape');
    await roster.waitFor({ state: 'hidden' });
  };
  await inspectTeam();
  await button('New video').click();
  const mode=page.getByRole('combobox',{name:'Animation mode'});
  const previousMode=await mode.inputValue();
  await mode.selectOption('spatial');
  const direction=page.getByLabel('Explainer direction',{exact:true});
  assert.equal(await direction.locator('option').count(),6);
  await direction.selectOption('engineering');
  await page.getByText(/Separate moving parts/).waitFor();
  await direction.selectOption('');
  await mode.selectOption(previousMode);
  await button('Add voice service').click();
  const setup=page.locator('.modal.newVideo');
  await page.setViewportSize({width:390,height:844});
  await page.getByLabel('Service',{exact:true}).selectOption('custom');
  assert.ok(await setup.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Voice setup overflow');
  await page.getByLabel('Service',{exact:true}).selectOption('compatible');
  await page.setViewportSize({width:1440,height:930});
  await page.getByLabel('Profile name').fill('Smoke voice '+port);
  await page.getByLabel('API key',{exact:false}).first().fill('local-smoke-key');
  const temp=page.getByLabel(/Session only/);
  if(await temp.count())await temp.check();
  await button('Save and select voice').click();
  const voices=page.getByRole('region',{name:'Voiceover settings'});
  await voices.getByText('Test selected voice').waitFor();
  assert.ok(!(await (await fetch(url+'/init')).text()).includes('local-smoke-key'));
  page.once('dialog',d=>d.accept());
  await button('Remove voice profile').click();
  await voices.getByText('Test selected voice').waitFor({state:'detached'});
  await button('Use an existing template').click();
  const optics=page.locator('.sources button').filter({hasText:'ARC 55'}).first();
  await optics.locator('img').evaluate(img=>img.decode());
  await optics.click();
  assert.ok(await button('Review template script').isEnabled());
  const foley=await fetch(url+'/foley/arc55.wav',{headers:{Range:'bytes=0-43'}});
  assert.ok(foley.ok);
  assert.equal(Buffer.from(await foley.arrayBuffer()).toString('ascii',0,4),'RIFF');
  const gears=page.locator('.sources button').filter({hasText:'Engineering cutaway'}).first();
  await gears.locator('img').evaluate(img=>img.decode());
  await gears.click();
  assert.ok(await button('Review template script').isEnabled());
  await page.setViewportSize({width:390,height:844});
  assert.ok(await setup.evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Template preview overflow');
  await page.setViewportSize({width:1440,height:930});
  await page.locator('.sources button').filter({ hasText: 'Petrol Pump' }).first().click();
  assert.ok(await button('Review template script').isEnabled());
  await button('Close').click();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of ['Styles', 'Team', 'Preview']) {
    await page.locator('.workspaceNav').getByRole('button', { name: tab }).click();
    await page.locator('main[data-workspace="' + tab + '"]').waitFor();
    if (tab === 'Team') {
      await checkAgentLayout();
      await inspectTeam();
    }
  }
  await page.setViewportSize({ width: 1440, height: 930 });
  // Verify the local API with no external provider or publishing account.
  const post = async (route, body) => {
    const r = await fetch(url + route, {
      method: 'POST',
      headers: { 'x-paisa': 'desk', 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    assert.ok(r.ok, d.error);
    return d;
  };
  if(studioSetting('TEST_SPEECH')==='1')await (await import('./speech-smoke.mjs')).speechSmoke(post,url);
  if (studioSetting('TEST_PREVIEW') === '1') {
    const input = {
      action: 'build',
      source: 'template',
      file: 'sample-petrol-pump.json',
      style: 'original',
      voice: '',
      format: '16x9',
      animation: 'preset',
    };
    const status = () => fetch(url + '/status').then((r) => r.json());
    async function preview(options) {
      let j = await post('/run', options);
      for (let i = 0; i < 600; i++) {
        j = await status();
        if (j.status !== 'running') break;
        if (j.review) {
          const review = j.review;
          assert.ok(['script', 'visuals'].includes(review.stage));
          await post('/approve', {
            id: j.id,
            token: review.token,
            edits: { title: review.title, lines: review.lines, labels: review.labels },
          });
        }
        await delay(80);
      }
      assert.equal(j.status, 'done', j.error);
      return j.episode;
    }
    const opticsPreview=await preview({...input,file:'studio-arc55.json'});
    assert.equal(opticsPreview.scenes[0].motionCode.frames,315);
    assert.equal(opticsPreview.scenes[0].sfx[0].file,'foley/arc55.wav');
    assert.equal(opticsPreview.scenes[0].cleanPlate,true);
    console.log('ARC 55 template, timeline and original mechanical effects passed');
    const portrait=await preview({...input,file:'explainer-engineering.json',format:'9x16'});
    const gears=portrait.scenes[0].motionCode;
    assert.equal(gears.format,'9x16');
    assert.equal(gears.analysis.readcheck.alternate,240);
    assert.equal(portrait.explainer,'engineering');
    assert.equal((await fetch(url+'/motion/'+gears.hash+'.json.gz')).status,200);
    console.log('Offline portrait explainer preview passed');
    await preview(input);
    console.log('Studio preview passed');
  }
  await page.goto(url);
  await page.locator('.studioHead').waitFor();
  await page.evaluate(() => document.fonts.ready);
  if (studioSetting('TEST_PREVIEW') === '1') {
    await page.locator('.timeline').waitFor();
    await page.getByLabel('Playback resolution').selectOption('480');
    await page.setViewportSize({width:390,height:844});
    await page.locator('.workspaceNav').getByRole('button',{name:'Preview'}).click();
    assert.ok(await page.locator('.transport').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Playback bar overflow');
    await page.setViewportSize({width:1440,height:930});
    await page.getByTitle('Play', { exact: true }).click();
    await page.getByTitle('Pause', { exact: true }).click();
    await page.getByTitle('Previous shot').click();
    await page.locator('.lanes').press('ArrowRight');
    for (const role of artists) {
      await team.filter({hasText:role}).click();
      assert.equal(await page.getByLabel('Chat with agent').inputValue(), role);
      await page.getByTitle('Close editor').click();
    }
    await page.locator('.editLaunch').click();
    for (const {role, src} of cast) {
      await page.getByLabel('Chat with agent').selectOption(role);
      assert.equal(await page.locator('.intro .mascot').getAttribute('src'), src);
    }
    await page.getByTitle('Close editor').click();
  }
  await page.screenshot({ path: 'out/studio.png' });
  assert.deepEqual(errors, []);
  console.log('Browser smoke passed');
} finally {
  await browser?.close();
  server.kill();
}

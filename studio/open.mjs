import { studioSetting } from './environment.mjs';
import { spawn } from 'node:child_process';
import { mkdirSync, openSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';

async function probe(port) {
  try {
    const response = await fetch('http://127.0.0.1:' + port + '/ready', {
      signal: AbortSignal.timeout(1300),
    });
    const data = await response.json().catch(() => null);
    return data?.app === 'sun-studio' && data.editor === 'studio' ? 'ready' : 'occupied';
  } catch (error) {
    return error.cause?.code === 'ECONNREFUSED' ? 'free' : 'occupied';
  }
}

async function open() {
  const configured = studioSetting('PORT');
  const ports = configured ? [Number(configured)] : [3917, 3927];
  for (const port of ports) {
    const status = await probe(port);
    if (status === 'ready') return port;
    if (status === 'occupied') continue;
    mkdirSync('out', { recursive: true });
    const log = file => openSync('out/' + file, 'a');
    const child = spawn(process.execPath, ['studio/server.mjs'], {
      windowsHide: true, detached: true,
      env: { ...process.env, SUN_STUDIO_PORT: String(port) },
      stdio: ['ignore', log('desk.log'), log('desk-error.log')],
    });
    child.unref();
    for (let i = 0; i < 60; i++) {
      await delay(500);
      if (await probe(port) === 'ready') return port;
      if (child.exitCode !== null) break;
    }
    break;
  }
  throw Error('Could not start Sun Studio. Check the local port and out/desk-error.log.');
}

// The Windows launcher opens only the URL for a confirmed studio.
console.log('http://127.0.0.1:' + await open() + '/');

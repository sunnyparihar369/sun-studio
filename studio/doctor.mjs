import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { browser } from './browser.mjs';
const has = (cmd) => spawnSync(cmd, ['-version'], { windowsHide: true, stdio: 'ignore' }).status === 0;
const checks = {
  'Studio dependencies':
    existsSync('node_modules/@remotion/cli/remotion-cli.js') && existsSync('node_modules/esbuild'),
  'Chrome or Edge (Remotion can also fetch a browser)': !!browser(),
  'Python for video export':
    spawnSync('python', ['--version'], { windowsHide: true, stdio: 'ignore' }).status === 0,
  'FFmpeg and FFprobe for video export': has('ffmpeg') && has('ffprobe'),
  'External style gallery': existsSync(
    (process.env.LEMO_OPUSCAR_HOME || process.env.USERPROFILE + '/lemo-opuscar') + '/styles',
  ),
  'Optional effects bank': existsSync('public/sfx/earshot/bank.json'),
  'Optional lip sync': existsSync(
    process.env.RHUBARB_PATH || 'out/tooling/Rhubarb-Lip-Sync-1.14.0-Windows/rhubarb.exe',
  ),
};
console.log('Sunny Studio · Node ' + process.version);
for (const [name, ok] of Object.entries(checks)) console.log(ok ? 'Ready   ' : 'Missing ', name);
if (!checks['Studio dependencies']) process.exitCode = 1;

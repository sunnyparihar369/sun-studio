import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { browser } from './browser.mjs';
import { styleLibrary } from './style-library.mjs';
const { catalogue, missing } = styleLibrary();
const has = (cmd) => spawnSync(cmd, ['-version'], { windowsHide: true, stdio: 'ignore' }).status === 0;
const checks = {
  'Studio dependencies':
    existsSync('node_modules/@remotion/cli/remotion-cli.js') && existsSync('node_modules/esbuild'),
  'Chrome or Edge (Remotion can also fetch a browser)': !!browser(),
  'Python for video export':
    spawnSync('python', ['--version'], { windowsHide: true, stdio: 'ignore' }).status === 0,
  'FFmpeg and FFprobe for video export': has('ffmpeg') && has('ffprobe'),
  'Style Maker · local measurements (Python, NumPy)': spawnSync('python',['-c','import numpy'],{windowsHide:true,stdio:'ignore'}).status===0,
  'Optional rea-video shot detection (OpenCV)': spawnSync('python',['-c','import cv2'],{windowsHide:true,stdio:'ignore'}).status===0,
  'Optional YouTube and Reel references (yt-dlp)': spawnSync('yt-dlp',['--ignore-config','--version'],{windowsHide:true,stdio:'ignore'}).status===0,
  'Optional Bloodshot scene rendering': spawnSync(process.env.BLOODSHOT_CLI||'bloodshot',['--version'],{windowsHide:true,stdio:'ignore'}).status===0,
  ['Style library (' + (catalogue.length + 1) + ' styles including Sun Original)']: !missing.length,
  'Optional effects bank': existsSync('public/sfx/earshot/bank.json'),
  'Optional lip sync': existsSync(
    process.env.RHUBARB_PATH || 'out/tooling/Rhubarb-Lip-Sync-1.14.0-Windows/rhubarb.exe',
  ),
};
console.log('Sun Studio · Node ' + process.version);
for (const [name, ok] of Object.entries(checks)) console.log(ok ? 'Ready   ' : 'Missing ', name);
if (missing.length) console.log('Run npm run setup to resume the style download.');
if (process.env.LEMO_OPUSCAR_HOME) console.log('Using LEMO_OPUSCAR_HOME. Automatic style downloads are disabled.');
if (!checks['Studio dependencies']) process.exitCode = 1;

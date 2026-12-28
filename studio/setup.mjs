import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 14)) {
  console.error('Install Node.js 22.14 or later.');
  process.exit(1);
}
function run(binary, args) {
  const result = spawnSync(binary, args, { stdio: 'inherit', windowsHide: true });
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(1);
}
if (
  !['esbuild', '@remotion/cli', 'playwright-core', '@napi-rs/canvas', 'react'].every((name) =>
    existsSync('node_modules/' + name + '/package.json'),
  )
) {
  console.log('Installing packages for this local copy.');
  if (process.platform === 'win32') run('cmd.exe', ['/d', '/c', 'npm.cmd install --no-fund --no-audit']);
  else run('npm', ['install', '--no-fund', '--no-audit']);
}
const { browser } = await import('./browser.mjs');
if (!browser()) {
  console.log('Checking the Remotion headless browser. A download may be required.');
  run(process.execPath, ['node_modules/@remotion/cli/remotion-cli.js', 'browser', 'ensure']);
}
const { prepareStyles } = await import('./style-library.mjs');
await prepareStyles();
console.log('Sunny Studio is ready.');

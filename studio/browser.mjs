import { studioSetting } from './environment.mjs';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
export function browser() {
  const win = [
    process.env.PROGRAMFILES,
    process.env['PROGRAMFILES(X86)'],
    process.env.LOCALAPPDATA,
  ].filter(Boolean);
  return [
    studioSetting('BROWSER'),
    ...win.flatMap((d) =>
      ['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].map((p) =>
        path.join(d, p),
      ),
    ),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    chromium.executablePath(),
  ].find((p) => p && existsSync(p));
}

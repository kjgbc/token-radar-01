// Take the entry's screenshots: real renders of the dashboard in a
// headless desktop browser, 1440x900 JPEG. Local-only tool, not part of the repo.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync } from 'node:fs';

const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
const base = process.argv[2] || 'http://localhost:8123';

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => { if (m.type() === 'error') console.error('console error:', m.text()); });
  page.on('pageerror', (e) => console.error('page error:', e.message));
  for (let i = 0; i < shots.length; i++) {
    const shot = shots[i];
    // A cache-busting query forces a real reload: same-document hash
    // navigation alone would leave the first render in place.
    const url = `${base}/dashboard/index.html?shot=${i}${shot.query}`;
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: shot.name, type: 'jpeg', quality: 90 });
    console.log('shot:', shot.name);
  }
} finally {
  await browser.close();
}
writeFileSync(new URL('./shots-done.txt', import.meta.url), 'ok\n');

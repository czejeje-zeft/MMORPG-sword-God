import http from 'http';
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';

const MIME = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
};

function startDistServer(distDir) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      let rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      let filePath = path.join(distDir, rel);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }
      const ext = path.extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({ srv, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

(async () => {
  const { srv, url } = await startDistServer(path.resolve('dist'));
  console.log('1. Server listening at', url);
  let exitCode = 0;
  try {
    const browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
    });
    console.log('2. Browser launched');
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`CONSOLE_ERROR: ${m.text()}`);
    });

    await page.goto(url, { waitUntil: 'domcontentloaded' });
    console.log('3. Loaded page');

    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(250);
    const presetCount = await page.locator('.preset-item').count();
    if (presetCount < 12) throw new Error(`Expected >= 12 presets, got ${presetCount}`);

    await page.locator('.preset-item[data-preset-id="ryuji"]').click();
    await page.locator('#inp-name').fill('SwordGodTest');
    await page.locator('#sel-armor').selectOption('ronin_haori');
    await page.locator('#studio-confirm').click();
    console.log('4. Clicked Link Start');

    await page.waitForSelector('#hud-p-name');
    await page.waitForTimeout(300);
    const playerName = await page.locator('#hud-p-name').textContent();
    if (playerName !== 'SwordGodTest') throw new Error(`Unexpected player name: ${playerName}`);
    console.log('5. Entered world as', playerName);

    await page.locator('.party-list-panel button').first().click();
    await page.locator('#sk-switch').click();

    await page.locator('#hud-open-map').click();
    await page.locator('[data-ws="2"]').click();
    await page.waitForTimeout(500);

    await page.keyboard.press('KeyT');
    await page.keyboard.press('Digit1');
    await page.waitForTimeout(250);
    const dbg = await page.evaluate(() => window.__sgDebug?.());
    if (!dbg?.locked) throw new Error('Expected monster target lock-on');
    if (!(dbg.cds[0] > 0)) throw new Error('Expected Sword Skill 1 cooldown active');
    console.log('6. Combat verified against', dbg.locked);

    await page.locator('#hud-btn-quests').click();
    console.log('7. Opened Quests');
    const questRows = await page.locator('#panel-body .item-row').count();
    if (questRows < 7) throw new Error(`Expected >= 7 quests, got ${questRows}`);

    await page.locator('[data-tab="forge"]').click();
    console.log('8. Opened Forge');
    await page.locator('[data-up]').first().click();

    await page.locator('[data-tab="bestiary"]').click();
    console.log('9. Opened Bestiary');
    const bestiaryCount = await page.locator('#panel-body .panel-col').first().locator('.item-row').count();
    if (bestiaryCount < 24) throw new Error(`Expected >= 24 monsters, got ${bestiaryCount}`);

    await page.locator('[data-tab="house"]').click();
    console.log('10. Opened House Chest');
    await page.locator('#panel-close').click();

    await page.locator('#hud-btn-mute').click();
    await page.locator('#hud-chat-input').fill('Ready to conquer Floor 1!');
    await page.locator('#hud-chat-input').press('Enter');
    const chatText = await page.locator('#hud-chat').textContent();
    if (!chatText?.includes('Ready to conquer Floor 1!')) throw new Error('Chat message not logged');
    console.log('11. Verified Chat & Audio');

    await page.locator('#hud-open-map').click();
    await page.locator('[data-ws="4"]').click();
    await page.waitForFunction(() =>
      document.getElementById('hud-zone')?.textContent?.includes('Crystal Lake')
    );
    const lakeZone = await page.locator('#hud-zone').textContent();

    const perf = await page.locator('#hud-perf').textContent();
    console.log('E2E_PASS', {
      presetCount,
      playerName,
      lockedTarget: dbg.locked,
      questRows,
      bestiaryCount,
      lakeZone,
      perf,
      errors,
    });

    await browser.close();
    if (errors.length > 0) throw new Error(errors.join('\n'));
  } catch (err) {
    console.error('E2E_FAIL', err);
    exitCode = 1;
  } finally {
    srv.close();
    process.exit(exitCode);
  }
})();

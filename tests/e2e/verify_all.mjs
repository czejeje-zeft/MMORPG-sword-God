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
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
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
  let exitCode = 0;
  let browser;
  try {
    browser = await chromium.launch({
      headless: true,
      args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl'],
    });
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(`PAGEERROR: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(`CONSOLE_ERROR: ${m.text()}`);
    });

    await page.goto(url, { waitUntil: 'domcontentloaded' });

    // 1. Title -> Avatar Studio (12 presets) + Verify Studio Canvas Sizing
    await page.locator('#btn-new-game').click();
    await page.waitForTimeout(450);
    const presetCount = await page.locator('.preset-item').count();
    if (presetCount < 12) throw new Error(`Expected >= 12 presets, got ${presetCount}`);

    const studioCanvasOk = await page.evaluate(() => {
      const wrap = document.getElementById('studio-canvas-wrap');
      const canvas = wrap?.querySelector('canvas');
      if (!wrap || !canvas) return false;
      return Math.abs(canvas.clientHeight - wrap.clientHeight) <= 4;
    });
    if (!studioCanvasOk) throw new Error('Avatar Studio canvas did not match flex container bounds');

    await page.locator('.preset-item[data-preset-id="ryuji"]').click();
    await page.locator('#inp-name').fill('SwordGodTest');
    await page.locator('#studio-confirm').click();
    await page.waitForSelector('#hud-p-name');
    await page.waitForTimeout(300);

    // 2. Test 360° Mouse Drag Camera Rotation & TPP <-> FPP toggle!
    const beforeYaw = (await page.evaluate(() => window.__sgDebug?.())).lookYaw;
    await page.mouse.move(640, 360);
    await page.mouse.down();
    await page.mouse.move(780, 340, { steps: 6 });
    await page.mouse.up();
    await page.waitForTimeout(150);
    const afterDrag = await page.evaluate(() => window.__sgDebug?.());
    if (Math.abs(afterDrag.lookYaw - beforeYaw) < 0.2) {
      throw new Error(`Expected 360 mouse drag to rotate camera lookYaw: ${beforeYaw} -> ${afterDrag.lookYaw}`);
    }

    // Toggle FPP via [V] and verify camMode === 'fpp'
    await page.keyboard.press('KeyV');
    await page.waitForTimeout(150);
    const fppState = await page.evaluate(() => window.__sgDebug?.());
    if (fppState.camMode !== 'fpp') throw new Error(`Expected FPP mode, got ${fppState.camMode}`);

    // Toggle back to TPP via HUD button
    await page.locator('#hud-btn-pov').click();
    await page.waitForTimeout(120);
    const tppState = await page.evaluate(() => window.__sgDebug?.());
    if (tppState.camMode !== 'tpp') throw new Error(`Expected TPP mode, got ${tppState.camMode}`);

    // 3. Test Collapsible Menu Drawer -> Recruit Party Ally -> Warp to Meadows & verify Waystone offset
    await page.locator('#hud-btn-menu').click();
    await page.locator('#hud-party button').first().click();
    await page.locator('#hud-open-map').click();
    await page.locator('[data-ws="2"]').click();
    await page.waitForTimeout(450);

    const meadowPos = await page.evaluate(() => window.__sgDebug?.());
    const waystoneDist = Math.hypot(meadowPos.x - 112, meadowPos.z - 8);
    if (waystoneDist < 2.2) {
      throw new Error(`Player spawned too close/inside Meadow Waystone crystal: dist=${waystoneDist}`);
    }

    // 4. Test Ergonomic Skills: Q (Lunge), E (360° Shockwave), R (Ranged Wave), 2 (Heal Aura)
    await page.keyboard.press('KeyT');
    await page.keyboard.press('KeyQ');
    await page.keyboard.press('KeyE');
    await page.keyboard.press('KeyR');
    await page.keyboard.press('Digit2');
    await page.waitForTimeout(250);
    const combatDbg = await page.evaluate(() => window.__sgDebug?.());
    if (!combatDbg?.locked) throw new Error('Expected monster lock-on');
    if (!(combatDbg.cds[0] > 0 && combatDbg.cds[1] > 0 && combatDbg.cds[2] > 0 && combatDbg.cds[4] > 0)) {
      throw new Error(`Expected Q/E/R/2 skill cooldowns active, got ${JSON.stringify(combatDbg.cds)}`);
    }

    // 5. Verify Bestiary (24), Quests (7), Forge (+1), Player House & Crystal Lake Warp
    await page.locator('#hud-btn-menu').click();
    await page.locator('#hud-btn-inv').click();
    await page.locator('[data-tab="forge"]').click();
    await page.locator('[data-up]').first().click();
    await page.waitForTimeout(100);
    const forgedText = await page.locator('#panel-body').textContent();
    if (!forgedText?.includes('+1')) throw new Error('Blacksmith Forge upgrade +1 failed');

    await page.locator('[data-tab="bestiary"]').click();
    const bestiaryCount = await page.locator('#panel-body .panel-col').first().locator('.item-row').count();
    if (bestiaryCount < 24) throw new Error(`Expected >= 24 monsters, got ${bestiaryCount}`);

    await page.locator('[data-tab="quests"]').click();
    const questRows = await page.locator('#panel-body .item-row').count();
    if (questRows < 7) throw new Error(`Expected >= 7 quests, got ${questRows}`);

    // Warp to Player House Porch (-28, 13) & walk inside doorway (-28, 22)
    await page.locator('[data-tab="map"]').click();
    await page.locator('[data-ws="1"]').click();
    await page.waitForTimeout(200);
    await page.keyboard.down('KeyS');
    await page.waitForTimeout(200);
    await page.keyboard.up('KeyS');

    // Warp to Crystal Lake
    await page.locator('#hud-open-map').click();
    await page.locator('[data-ws="4"]').click();
    await page.waitForFunction(() =>
      document.getElementById('hud-zone')?.textContent?.includes('Crystal Lake')
    );

    const objTitle = await page.locator('#hud-obj-title').textContent();
    console.log('E2E_PASS', {
      presetCount,
      studioCanvasOk,
      waystoneDist: Number(waystoneDist.toFixed(2)),
      dragDeltaYaw: Number((afterDrag.lookYaw - beforeYaw).toFixed(2)),
      toggledFppAndBack: true,
      lockedTarget: combatDbg.locked,
      skillsFired: combatDbg.cds.filter((c) => c > 0).length,
      bestiaryCount,
      questRows,
      objTitle,
      errors,
    });

    if (errors.length > 0) throw new Error(errors.join('\n'));
  } catch (err) {
    console.error('E2E_FAIL', err);
    exitCode = 1;
  } finally {
    if (browser) {
      await Promise.race([
        browser.close().catch(() => {}),
        new Promise((r) => setTimeout(r, 1500)),
      ]);
    }
    srv.closeAllConnections?.();
    srv.close();
    process.exit(exitCode);
  }
})();

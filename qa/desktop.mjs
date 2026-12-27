import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';

// Launch the published EXE alone, with a disposable WebView2 profile.
const work = await mkdtemp(join(tmpdir(), 'juntuan-test-'));
const exe = join(work, '三国小军团.exe');
const profile = join(work, 'profile');
const portFile = join(profile, 'EBWebView', 'DevToolsActivePort');
const output = 'desktop/obj/screenshots';
const saveKey = 'mini_warriors_3k_save_v2';

class Game {
  constructor(page) {
    this.page = page;
    page.setDefaultTimeout(10000);
  }
  button(name) { return this.page.getByRole('button', { name, exact: true }); }
  key(key) { return this.page.keyboard.press(key); }
  async capture(name) {
    await this.page.evaluate(() => Promise.all([...document.images].map(img => img.decode())));
    await this.page.screenshot({ path: output + '/' + name + '.png', scale: 'css' });
  }
  async play() {
    await this.capture('world');
    const p = this.page;
    const size = await p.evaluate(() => [innerWidth, innerHeight]);
    console.log('Window', size);
    await this.button('切换全屏').click();
    await p.waitForFunction(() => document.documentElement.classList.contains('fullscreen') &&
      Math.abs(innerWidth - screen.width) <= 1 && Math.abs(innerHeight - screen.height) <= 1);
    await this.key('F11');
    await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, size);
    await this.button('音效').click();
    await p.waitForFunction(k => JSON.parse(localStorage.getItem(k)).data.muted === true, saveKey);
    await this.button('军情').click();
    await p.getByRole('dialog').waitFor();
    await this.key('5');
    assert(await p.getByRole('dialog').isVisible());
    await this.key('Escape');
    await p.getByRole('dialog').waitFor({ state: 'hidden' });
    await this.key('5');
    await this.button('将星台').waitFor();
    await this.capture('city');
    await this.key('Escape');
    await this.button('主城').waitFor();
    await this.key('2');
    await this.button('诸葛亮').waitFor();
    await this.capture('heroes');
    await this.key('Escape');
    await this.button('战役').waitFor();
    await this.key('4');
    await this.button('讨伐黄巾').click();
    await this.button('长社之战').click();
    await this.button('进军').click();
    await this.button('开战').waitFor();
    await this.capture('formation');
    await this.button('开战').click();
    await this.button('暂停').waitFor();
    await this.key('Space');
    await this.button('继续').waitFor();
    await this.capture('battle');
    await this.key('Space');
    await this.button('暂停').waitFor();
    await this.key('Escape');
    await this.button('撤军').click();
    await this.button('开战').waitFor();
    console.log('Fullscreen, navigation, city, heroes, formation and battle passed');
  }
}

async function launch(check) {
  await unlink(portFile).catch(err => { if (err.code !== 'ENOENT') throw err; });
  const app = spawn(exe, [], { cwd: work, env: {
    ...process.env, WEBVIEW2_USER_DATA_FOLDER: profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=0',
  }});
  const exit = new Promise(resolve => app.once('exit', resolve));
  let browser, page;
  try {
    const deadline = Date.now() + 30000;
    let port;
    do {
      if (app.exitCode !== null) throw Error('Game exited before WebView2 started.');
      port = parseInt(await readFile(portFile, 'utf8').catch(() => ''));
      if (!port) await delay(100);
    } while (!port && Date.now() < deadline);
    assert.ok(port, 'WebView2 did not start with the test profile');
    browser = await chromium.connectOverCDP('http://127.0.0.1:' + port);
    const context = browser.contexts()[0];
    page = context.pages()[0] ?? await context.waitForEvent('page', { timeout: 10000 });
    const errors = [];
    page.on('pageerror', error => { console.error(error); errors.push(error.message); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.url()); });
    const game = new Game(page);
    await page.waitForURL('https://desktop.juntuan.invalid/index.html');
    await page.waitForSelector('.desktop-tools button[aria-label]', { state: 'visible', timeout: 30000 });
    await game.button('切换全屏').waitFor();
    await check(game);
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error('Game page:', page?.url());
    await page?.screenshot({ path: output + '/failure.png' }).catch(() => {});
    throw e;
  } finally {
    await browser?.close();
    if (app.exitCode === null) {
      const closed = execFileSync('powershell.exe', ['-NoProfile', '-Command',
        '(Get-Process -Id ' + app.pid + ').CloseMainWindow()'], { windowsHide: true, encoding: 'utf8' });
      if (closed.trim() !== 'True') console.error('No main window found for the test process');
      const deadline = Date.now() + 7000;
      while (app.exitCode === null && Date.now() < deadline) await delay(100);
      if (app.exitCode === null) app.kill();
    }
    assert.equal(await exit, 0, 'Game failed to exit cleanly');
  }
}

try {
  await mkdir(output, { recursive: true });
  await copyFile('release/三国小军团.exe', exe);
  await launch(game => game.play());
  await launch(async game => {
    assert.equal(await game.button('音效').getAttribute('aria-pressed'), 'false');
    console.log('Save survived a full restart');
  });
} finally {
  await rm(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

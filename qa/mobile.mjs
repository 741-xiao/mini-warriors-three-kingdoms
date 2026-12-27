import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';
import { preview } from 'vite';

// Exercise the production bundle with disposable saves and real touchscreen events.
const output = new URL('./mobile/', import.meta.url);
await mkdir(output, {recursive:true});
const server = await preview({preview:{host:'127.0.0.1',port:5392,open:false}});
const url = server.resolvedUrls.local[0];
const key = 'mini_warriors_3k_save_v2';
class Game {
  constructor(page, width) {
    this.p = page;
    this.width = width;
    this.errors = [];
    page.setDefaultTimeout(6000);
    page.on('pageerror', e => this.errors.push(String(e)));
    page.on('response', r => { if (r.status() >= 400) this.errors.push(`${r.status()} ${r.url()}`); });
    page.on('request', r => { if (!r.url().startsWith(url) && /^https?:/.test(r.url())) this.errors.push(r.url()); });
  }
  button(name) { return this.p.getByRole('button',{name,exact:typeof name === 'string'}); }
  tap(name) { return this.button(name).tap(); }
  async back() {
    const unhandled = await this.p.evaluate(() => window.dispatchEvent(new Event('gameback',{cancelable:true})));
    assert.equal(unhandled,false,'Android back should have been handled');
  }
  read() { return this.p.evaluate(k=>JSON.parse(localStorage.getItem(k)).data,key); }
  async snap(name) {
    await this.p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await this.p.screenshot({path:`qa/mobile/${this.width}-${name}.png`,scale:'css'});
  }
  async boot() {
    await this.p.goto(url);
    await this.button('武将').waitFor();
    await this.p.waitForFunction(k=>!!localStorage.getItem(k),key);
  }
  async city() {
    const cdp = await this.p.context().newCDPSession(this.p);
    const touch = (type,points) => cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y],id)=>({x,y,id}))});
    const home = this.button('颍川');
    const pos = await home.boundingBox();
    const x = this.width / 2, y = this.p.viewportSize().height / 2;
    await touch('touchStart', [[x,y]]); await touch('touchMove', [[x+75,y]]); await touch('touchEnd', []);
    assert((await home.boundingBox()).x>pos.x+50);
    await touch('touchStart', [[x-60,y],[x+60,y]]);
    await touch('touchMove', [[x-100,y],[x+100,y]]); await touch('touchEnd', []);
    assert((await home.boundingBox()).x > pos.x + 85);
    await cdp.detach(); await this.tap('定位颍川');
    await this.tap('军情'); await this.p.getByRole('dialog',{name:'天下军情'}).waitFor();
    await this.back(); await this.p.getByRole('dialog').waitFor({state:'hidden'});
    await this.tap('陈留'); await this.tap(/^驰援御敌/); await this.button('开战').waitFor();
    await this.back(); await this.tap('主城'); await this.button('将星台').waitFor(); await this.snap('city');
    await this.tap('将星台'); await this.tap('用券招募'); await this.tap('收下');
    assert.equal((await this.read()).recruitTickets,4);
    await this.back(); await this.p.getByRole('dialog').waitFor({state:'hidden'});
    await this.back(); await this.button('主城').waitFor();
  }
  async heroes() {
    const initial = await this.read();
    await this.tap('主公'); await this.tap('领俸禄'); await this.button('已领取').waitFor();
    assert(await this.button('已领取').isDisabled());
    await this.tap('城防布阵'); await this.tap('保存城防');
    await this.p.getByRole('status').waitFor({state:'hidden'});
    await this.tap('武将'); await this.tap('赵云'); await this.snap('portrait');
    await this.tap('诸葛亮'); await this.tap('升级'); await this.tap('觉醒'); await this.tap('确认觉醒');
    await this.tap('装备'); await this.tap(/亮银破甲枪/); await this.tap('强化'); await this.back();
    await this.p.getByRole('dialog').waitFor({state:'hidden'});
    for (const tab of ['兵种','兵符','列传','培养']) await this.tap(tab);
    await this.tap('返回'); await this.boot();
    const state=await this.read();
    assert.equal(state.heroes.zhugeliang.level,initial.heroes.zhugeliang.level+1);
    assert.equal(state.heroes.zhugeliang.awakened,true);
    assert.equal(state.heroes.zhugeliang.equipment.weapon.enhanceLv,1);
    assert.equal(state.expPills,initial.expPills-1);
    assert.equal(state.salaryClaimed,true);
    await this.tap('布阵'); await this.tap('筛选武将'); await this.p.getByRole('dialog').waitFor();
    await this.back(); await this.tap('赵云'); await this.tap(/^我军1行1列/); await this.tap('保存');
    await this.button('武将').waitFor();
    const zhao=(await this.read()).formation.find(slot=>slot.heroId==='zhaoyun');
    assert.equal(zhao.row,0); assert.equal(zhao.col,0);
  }
  async campaign(play) {
    const before=await this.read();
    await this.tap('战役'); await this.snap('chapters');
    for(const chapter of ['赤壁之战','官渡之战','讨伐董卓','讨伐黄巾']) {
      if(await this.button(chapter).isDisabled()) continue;
      await this.tap(chapter); await this.button('进军').waitFor();
      if(chapter!=='讨伐黄巾') await this.back();
    }
    await this.tap('颍川破围'); assert(await this.button('先过前关').isDisabled());
    await this.tap('长社之战'); await this.snap('stage');
    await this.tap('进军'); await this.button('开战').waitFor(); await this.snap('formation');
    await this.tap('开战'); await this.tap('暂停'); await this.button('继续').waitFor();
    await this.back(); await this.tap('继续战斗'); await this.tap('继续');
    await this.p.getByText(/^02:\d{2}$/).waitFor();
    await this.back(); await this.tap('撤军'); await this.button('开战').waitFor();
    assert.equal((await this.read()).stamina,before.stamina);
    if(!play) return;
    await this.tap('开战'); await this.tap('自动');
    const fps=await this.p.evaluate(()=>new Promise(resolve=>{
      const times=[];
      function sample(t){times.push(t); if(t-times[0]<1800)requestAnimationFrame(sample);else resolve(1000*(times.length-1)/(t-times[0]));}
      requestAnimationFrame(sample);
    }));
    console.log(`Chromium ${this.width} opening frame rate: ${fps.toFixed(1)} fps`);
    await this.snap('battle');
    for(const speed of ['1x','2x','3x']) await this.tap(speed);
    await this.button(/凯旋班师|整军再战/).waitFor({timeout:100000}); await this.snap('result');
    await this.tap('凯旋班师'); await this.button('扫荡').waitFor();
    const won=await this.read();
    assert.equal(won.campaignStars.huangjin_normal_1,3);
    assert.equal(won.battleLogs.length,before.battleLogs.length+1);
    assert.equal(won.stamina,before.stamina-10);
    assert.equal(won.gold,before.gold+22000);
    await this.tap('五次'); await this.tap('收下'); await this.tap('颍川破围'); await this.button('进军').waitFor();
    await this.back(); await this.button('讨伐黄巾').waitFor(); await this.back(); await this.button('战报').waitFor();
    await this.boot(); const saved=await this.read();
    assert.equal(saved.stamina,won.stamina-50); assert.equal(saved.gold,won.gold+110000);
    assert.equal(saved.dailyBattleWins,before.dailyBattleWins+6);
    await this.tap('战报'); await this.p.getByText(/胜\s+长社之战/).waitFor();
  }
  async migration() {
    const old=await this.read(); old.lordName='存档测试'; old.stamina=80; old.staminaUpdatedAt=Date.now()-610000;
    old.dailyDate='2024-01-01'; old.salaryClaimed=true; old.dailyBattleWins=3; old.talismans=[];
    old.battleLogs=[{id:'log_init_1'},{id:'log_test',title:'旧战果'}];
    await this.p.evaluate(({k,old})=>{localStorage.removeItem(k);localStorage.setItem('mini_warriors_3k_save_v1',JSON.stringify(old))},{k:key,old});
    await this.boot();const s=await this.read();assert.equal(s.lordName,'存档测试');assert.equal(s.stamina,82);
    assert.equal(s.salaryClaimed,false);assert.equal(s.dailyBattleWins,0);assert.deepEqual(s.talismans,[]);
    assert.deepEqual(s.battleLogs.map(l=>l.id),['log_test']);
  }
}
async function run(browser,width,height,play) {
  const p=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:play?2:1});
  const game=new Game(p,width);
  try {
    if(!play) await p.addInitScript(()=>{delete CanvasRenderingContext2D.prototype.roundRect;});
    await game.boot();await game.snap('world');
    if(!play){
      await p.setViewportSize({width:height,height:width}); await p.getByText('请将手机横过来').waitFor();
      await p.setViewportSize({width,height}); await p.getByText('请将手机横过来').waitFor({state:'hidden'});
      await game.migration();
    }
    await game.city();await game.heroes();await game.campaign(play);
    assert.deepEqual(game.errors,[]); console.log(`${width}x${height} passed`);
  }catch(e){
    await p.screenshot({path:`qa/mobile/${width}-failure.png`,scale:'css'});
    console.error(width,game.errors, e);throw e;
  }finally{await p.context().close();}
}
let browser;
try {
  browser=await chromium.launch();
  const tests=await Promise.allSettled([run(browser,640,320,false),run(browser,844,390,true)]);
  if(tests.some(t=>t.status==='rejected'))process.exitCode=1;
}finally{await browser?.close();server.httpServer.close();}



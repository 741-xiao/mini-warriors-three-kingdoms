import { createHash, generateKeyPairSync, createPublicKey, sign, verify } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, renameSync, copyFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const read = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
const config = read('更新设置.json');
const pkg = read('package.json');
const keyFile = join(homedir(), '.sanguo-updates', 'signing.pem');
const publicFile = 'tools/updates.pub';
const output = 'release/updates';
const app = 'cn.sanjiang.juntuan';
const command = process.argv[2];
const hash = data => createHash('sha256').update(data).digest('hex');
const digest = data => ({ hash: hash(data), size: data.length });
const run = (file, args) => execFileSync(file, args, { stdio: 'inherit', windowsHide: true });
const npm = script => run(process.execPath, [process.env.npm_execpath, 'run', script]);

function build(version) {
  if (!/^[1-9]\d{0,2}\.(0|[1-9]\d{0,2})\.(0|[1-9]\d{0,2})$/.test(version))
    throw Error('请使用三段版本号，每段不超过 999');
  const [a,b,c] = version.split('.').map(Number);
  return a * 1000000 + b * 1000 + c;
}
function validateConfig() {
  if (config.url) {
    const url = new URL(config.url);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || url.pathname.endsWith('.json'))
      throw Error('url 应为 HTTPS 更新目录，不含账号、参数或文件名');
  }
  if (typeof config.url !== 'string' || typeof config.required !== 'boolean' ||
      !Array.isArray(config.notes) || !config.notes.every(n => typeof n === 'string') ||
      config.notes.join('\n').length > 3000 || !config.notes.join('').trim())
    throw Error('请检查更新设置.json 的地址、公告和强制更新开关');
  if (build(config.minShell) > build(pkg.version)) throw Error('最低客户端版本不能高于当前版本');
}
function init() {
  if (!existsSync(keyFile)) {
    if (existsSync(publicFile)) throw Error('发布私钥不在本机，请先从备份恢复。');
    mkdirSync(dirname(keyFile), { recursive: true, mode: 0o700 });
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
    writeFileSync(keyFile, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  }
  const key = createPublicKey(readFileSync(keyFile)).export({ type:'spki', format:'der' }).toString('base64');
  if (!existsSync(publicFile)) writeFileSync(publicFile, key + '\n', { flag:'wx' });
  if (readFileSync(publicFile,'utf8').trim() !== key) throw Error('发布私钥与客户端公钥不匹配');
}
function prepare() {
  validateConfig();
  const files = {};
  for (const name of readdirSync('dist', { recursive: true }).sort()) {
    const file = join('dist', name);
    const path = name.replaceAll('\\','/');
    if (!statSync(file).isFile() || path === 'assets/_host.json') continue;
    if (path !== 'index.html' && !path.startsWith('assets/')) throw Error('请将资源放入 assets 目录 ' + path);
    files[path] = digest(readFileSync(file));
  }
  if (!files['index.html']) throw Error('缺少游戏入口');
  save('dist/assets/_host.json', {
    app, build:build(pkg.version), version:pkg.version, key:readFileSync(publicFile,'utf8').trim(), files
  });
}
function stage() {
  init();
  validateConfig();
  const base = read('dist/assets/_host.json');
  if (base.version !== pkg.version || base.key !== readFileSync(publicFile,'utf8').trim()) throw Error('请重新构建');
  const objects = join(output,'files');
  mkdirSync(objects, { recursive:true });
  function put(file, expected) {
    const buf = readFileSync(file);
    const info = digest(buf);
    if (expected && info.hash !== expected.hash) throw Error('构建产物已变化 ' + file);
    const target = join(objects, info.hash + '.bin');
    if (!existsSync(target) || hash(readFileSync(target)) !== info.hash) writeFileSync(target, buf);
    return info;
  }
  for (const [name,info] of Object.entries(base.files)) put(join('dist',name),info);
  if (Object.keys(base.files).length > 6000 || Object.entries(base.files).some(([name,a]) =>
      name.includes('..') || a.size > 256*1024*1024) ||
      Object.values(base.files).reduce((sum,a) => sum + a.size,0) > 512*1024*1024)
    throw Error('资源路径或容量超过客户端限制');
  const data = {schema:1, app, version:pkg.version, build:base.build, minShell:build(config.minShell),
    notes:config.notes.join('\n'), required:config.required, files:base.files };
  if (data.minShell > build('1.3.0')) {
    // Rebuild both native clients when a minimum shell newer than the first one is required.
    run('node',['tools/desktop.mjs']);
    run('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File','tools/android.ps1']);
    data.android = put('release/三国小军团-v' + pkg.version + '.apk');
    data.windows = put('release/三国小军团-v' + pkg.version + '.exe');
    if (Math.max(data.windows.size,data.android.size) > 256*1024*1024) throw Error('客户端安装包超过 256 MiB');
  }
  const payload = Buffer.from(JSON.stringify(data));
  const signature = sign('sha256', payload, readFileSync(keyFile));
  if (!verify('sha256', payload, {key:Buffer.from(base.key,'base64'),format:'der',type:'spki'}, signature))
    throw Error('签名检查失败');
  const envelope = { payload:payload.toString('base64'), signature:signature.toString('base64') };
  if (JSON.stringify(envelope).length > 1024*1024) throw Error('更新清单超出客户端大小限制');
  save(join(output,'latest.tmp'),envelope);
  renameSync(join(output,'latest.tmp'),join(output,'latest.json'));
  console.log('已生成签名更新 v' + data.version + '，目录 ' + resolve(output));
}
function publish() {
  const files = join(output,'files');
  const latest = join(output,'latest.json');
  const signed = read(latest);
  const bytes = Buffer.from(signed.payload,'base64');
  if (!verify('sha256',bytes,{key:Buffer.from(readFileSync(publicFile,'utf8').trim(),'base64'),format:'der',type:'spki'},Buffer.from(signed.signature,'base64')))
    throw Error('待上传的清单未通过验签');
  const bundle = JSON.parse(bytes);
  const names = [...new Set([...Object.values(bundle.files),bundle.android,bundle.windows].filter(Boolean).map(a => a.hash+'.bin'))];
  for (const name of names) {
    if (hash(readFileSync(join(files,name)))+'.bin' !== name) throw Error('待上传的资源缺失或已损坏 ' + name);
  }
  if (config.publishDir) {
    const dir = resolve(config.publishDir);
    mkdirSync(join(dir,'files'), {recursive:true});
    for (const name of names) {
      const dest = join(dir,'files',name);
      if (!existsSync(dest) || hash(readFileSync(dest))+'.bin' !== name)
        copyFileSync(join(files,name), dest);
    }
    copyFileSync(latest,join(dir,'latest.json.tmp'));
    renameSync(join(dir,'latest.json.tmp'),join(dir,'latest.json'));
    console.log('已同步到 ' + dir);
  } else if (config.sshTarget) {
    const [host,dir] = config.sshTarget.split(':');
    if (!/^[a-zA-Z0-9][\w.@-]*:\/[\w./-]+$/.test(config.sshTarget) || dir.includes('..'))
      throw Error('sshTarget 应为 SSH 主机别名:/绝对路径');
    run('ssh',[host,'mkdir','-p',dir+'/files']);
    for (let i=0;i<names.length;i+=40)
      run('scp',[...names.slice(i,i+40).map(name => join(files,name)),host+':'+dir+'/files/']);
    run('scp',[latest,host+':'+dir+'/latest.json.tmp']);
    run('ssh',[host,'mv',dir+'/latest.json.tmp',dir+'/latest.json']);
    console.log('已上传至 ' + host);
  } else {
    console.log('尚未配置上传目标，仅生成本地文件。请先上传 files 目录，再上传 latest.json。');
  }
}
function bump() {
  const prior = join(output,'latest.json');
  let previous = build('1.3.0');
  if (existsSync(prior)) {
    const envelope = read(prior);
    const data = Buffer.from(envelope.payload,'base64');
    if (!verify('sha256', data, {key:Buffer.from(readFileSync(publicFile,'utf8').trim(),'base64'), format:'der',type:'spki'},Buffer.from(envelope.signature,'base64')))
      throw Error('本地历史清单未通过验签，请核对后再发布');
    previous = JSON.parse(data).build;
  }
  if (build(pkg.version) < previous) throw Error('本地版本低于已打包版本，请检查版本号');
  if (build(pkg.version) > previous) return;
  const v = pkg.version.split('.').map(Number);
  v[2]++;
  pkg.version = v.join('.');
  build(pkg.version);
  const lock = read('package-lock.json');
  lock.packages[''].version = lock.version = pkg.version;
  save('package.json',pkg);
  save('package-lock.json',lock);
}

switch(command) {
  case 'init': init(); break;
  case 'prepare': prepare(); break;
  case 'stage': stage(); break;
  case 'publish':
    init();
    bump();
    validateConfig();
    npm('build');
    stage();
    publish();
    break;
  case 'upload': publish(); break;
  default: throw Error('Unknown action');
}

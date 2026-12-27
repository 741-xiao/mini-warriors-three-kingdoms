import { spawnSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const { version } = JSON.parse(await readFile('package.json', 'utf8'));
await stat('dist/index.html');
await mkdir('desktop/obj', { recursive: true });

// ICO can directly contain the game's original PNG, with no resizing or re-encoding.
const emblem = await readFile('public/assets/ui/strat_jijiangfa.png');
const icon = Buffer.alloc(22);
icon.writeUInt16LE(1, 2);
icon.writeUInt16LE(1, 4);
icon[6] = emblem.readUInt32BE(16);
icon[7] = emblem.readUInt32BE(20);
icon.writeUInt16LE(1, 10);
icon.writeUInt16LE(32, 12);
icon.writeUInt32LE(emblem.length, 14);
icon.writeUInt32LE(icon.length, 18);
await writeFile('desktop/obj/game.ico', Buffer.concat([icon, emblem]));

const dir = await mkdtemp('desktop/obj/publish-');
try {
  const publish = spawnSync('dotnet', [
    'publish', 'desktop/Sanguo.csproj', '-c', 'Release', '-o', dir, '-p:Version=' + version,
  ], { stdio: 'inherit' });
  if (publish.error) throw publish.error;
  if (publish.status !== 0) throw Error('Windows build failed.');
  await mkdir('release', { recursive: true });
  const exe = '三国小军团.exe';
  await copyFile(dir + '/' + exe, 'release/三国小军团-v' + version + '.exe');
  await copyFile(dir + '/' + exe, 'release/' + exe);
  console.log('Windows x64  →  release/' + exe);
} finally {
  await rm(dir, { recursive: true, force: true });
}

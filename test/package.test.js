import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cp, lstat, mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { unzipSync } from 'fflate';
import { packageZdx } from '../scripts/package-zdx.mjs';
import { validateManifest } from '../vendor/plugin-sdk/index.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const sdkFiles = ['index.js', 'index.d.ts', 'package.json', 'LICENSE'];
const assets = ['assets/spotify-monochrome.svg', 'assets/spotify-original.webp'];
const payload = ['manifest.json', 'main.js', 'spotify.js', 'package.json', 'README.md', 'LICENSE', 'NOTICE',
  ...assets, ...sdkFiles.map(name => `node_modules/@zdeck/plugin-sdk/${name}`)].sort();
const wrapper = ['package/package.json', 'package/README.md', 'package/LICENSE', 'package/info.md', 'package/dist/spotify.zdx'].sort();
const text = bytes => Buffer.from(bytes).toString('utf8');
const json = bytes => JSON.parse(text(bytes));
function command(file, args, cwd, input) {
  const result = spawnSync(file, args, { cwd, input, encoding: 'utf8', timeout: 30000,
    env: { ...process.env, npm_config_offline: 'true', npm_config_ignore_scripts: 'true' } });
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  return result.stdout;
}
function tarFiles(bytes) {
  const tar = gunzipSync(bytes, { maxOutputLength: 2 * 1024 * 1024 });
  const files = new Map();
  let offset = 0;
  while (offset + 512 <= tar.length && tar[offset]) {
    const header = tar.subarray(offset, offset + 512);
    const field = (start, length) => text(header.subarray(start, start + length)).replace(/\0.*$/s, '');
    const name = field(0, 100);
    assert.ok(wrapper.includes(name) && !files.has(name), `Unexpected npm entry: ${name}`);
    assert.ok(header[156] === 0 || header[156] === 48, 'Regular files only');
    assert.equal(field(345, 155), '');
    const octal = field(124, 12).trim();
    assert.match(octal, /^[0-7]+$/);
    const size = parseInt(octal, 8);
    assert.ok(size > 0 && size < 1024 * 1024 && offset + 512 + size <= tar.length);
    files.set(name, tar.subarray(offset + 512, offset + 512 + size));
    offset += 512 + Math.ceil(size / 512) * 512;
  }
  assert.ok(tar.subarray(offset).every(byte => byte === 0));
  assert.deepEqual([...files.keys()].sort(), wrapper);
  return files;
}
function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function storedZip(bytes) {
  const files = unzipSync(bytes);
  assert.deepEqual(Object.keys(files).sort(), payload);
  let offset = 0;
  for (const name of Object.keys(files)) {
    assert.equal(bytes.readUInt32LE(offset), 0x04034b50);
    assert.equal(bytes.readUInt16LE(offset + 6), 0, 'No flags or data descriptors');
    assert.equal(bytes.readUInt16LE(offset + 8), 0, 'Stored ZIP');
    assert.equal(bytes.readUInt16LE(offset + 28), 0, 'No ZIP extras');
    const size = bytes.readUInt32LE(offset + 18);
    assert.equal(size, files[name].length);
    assert.equal(bytes.readUInt32LE(offset + 22), size);
    assert.equal(bytes.readUInt32LE(offset + 14), crc32(files[name]));
    const length = bytes.readUInt16LE(offset + 26);
    assert.equal(text(bytes.subarray(offset + 30, offset + 30 + length)), name);
    assert.deepEqual(bytes.subarray(offset + 30 + length, offset + 30 + length + size), Buffer.from(files[name]));
    offset += 30 + length + size;
  }
  assert.equal(bytes.readUInt32LE(offset), 0x02014b50);
  const end = bytes.length - 22;
  assert.equal(bytes.readUInt32LE(end), 0x06054b50);
  assert.equal(bytes.readUInt16LE(end + 10), payload.length);
  assert.equal(bytes.readUInt32LE(end + 16), offset);
  assert.equal(bytes.readUInt32LE(end + 12), end - offset);
  return files;
}

test('isolated standalone build, safe deterministic ZIP, bundled runtime and exact offline npm wrapper', async () => {
  const temp = await mkdtemp(join(await realpath(tmpdir()), 'spotify-contract-'));
  try {
    const repo = join(temp, 'standalone');
    await mkdir(repo);
    for (const name of ['scripts', 'vendor', 'assets', 'node_modules/fflate', 'manifest.json', 'package.json',
      'main.js', 'spotify.js', 'README.md', 'LICENSE', 'NOTICE', 'info.md']) {
      await mkdir(dirname(join(repo, name)), { recursive: true });
      await cp(join(root, name), join(repo, name), { recursive: true });
    }
    command(process.execPath, ['scripts/package.mjs'], repo);
    const archive = await readFile(join(repo, 'dist/spotify.zdx'));
    command(process.execPath, ['scripts/package.mjs'], repo);
    assert.deepEqual(await readFile(join(repo, 'dist/spotify.zdx')), archive);
    const files = storedZip(archive);
    const manifest = json(files['manifest.json']);
    validateManifest(manifest);
    assert.equal(manifest.id, 'spotify');
    assert.equal(manifest.version, '0.1.1');
    assert.equal(manifest.protocolVersion, 1);
    assert.deepEqual(manifest.actions.map(action => action.id), ['play', 'pause', 'play-pause', 'next', 'previous', 'set-volume']);
    for (const [index, name] of assets.entries()) {
      const bytes = await readFile(join(repo, name));
      assert.deepEqual(Buffer.from(files[name]), bytes);
      assert.equal(manifest.icons[index].src.split(',')[1], bytes.toString('base64'));
    }
    const metadata = json(files['package.json']);
    assert.equal(metadata.name, '@zdeck-app/plugin-spotify');
    assert.equal(metadata.version, manifest.version);
    assert.deepEqual(metadata.dependencies, { '@zdeck/plugin-sdk': '0.1.0' });
    assert.equal(metadata.scripts, undefined);
    for (const name of sdkFiles) {
      const bytes = await readFile(join(repo, 'vendor/plugin-sdk', name));
      assert.deepEqual(Buffer.from(files[`node_modules/@zdeck/plugin-sdk/${name}`]), bytes);
      const hash = createHash('sha256').update(bytes).digest('hex');
      assert.ok(text(files.NOTICE).includes(`${hash}  ${name}`));
    }
    const extracted = join(temp, 'spotify');
    for (const [name, bytes] of Object.entries(files)) {
      const target = join(extracted, name);
      await mkdir(dirname(target), { recursive: true });
      await writeFile(target, bytes, { flag: 'wx' });
      const stat = await lstat(target);
      assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1);
    }
    for (const name of ['main.js', 'spotify.js']) {
      assert.equal(text(files[name]), (await readFile(join(repo, name), 'utf8')).replace(
        "from './vendor/plugin-sdk/index.js'", "from '@zdeck/plugin-sdk'"));
    }
    // Describe only: serve/createSpotify validate metadata but never invoke the process runner.
    const response = json(Buffer.from(command(process.execPath, ['main.js'], extracted,
      '{"protocolVersion":1,"id":"package-check","type":"describe"}\n')));
    assert.deepEqual(response.manifest, manifest);
    const resolved = command(process.execPath, ['--input-type=module', '-e',
      "console.log(import.meta.resolve('@zdeck/plugin-sdk'))"], extracted).trim();
    assert.equal(fileURLToPath(resolved), join(extracted, 'node_modules/@zdeck/plugin-sdk/index.js'));
    const packed = JSON.parse(command('npm', ['pack', '--offline', '--ignore-scripts', '--json', '--pack-destination', temp], repo))[0];
    const npmFiles = tarFiles(await readFile(join(temp, packed.filename)));
    assert.deepEqual(npmFiles.get('package/dist/spotify.zdx'), archive);
    assert.deepEqual(npmFiles.get('package/info.md'), await readFile(join(repo, 'info.md')));
    const npm = json(npmFiles.get('package/package.json'));
    assert.equal(npm.name, '@zdeck-app/plugin-spotify');
    assert.equal(npm.version, manifest.version);
    assert.ok(npm.keywords.includes('zdeck-plugin'));
    for (const key of ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies', 'bundleDependencies']) assert.equal(npm[key], undefined);
    assert.deepEqual(Object.keys(npm.scripts).sort(), ['build', 'test']);
    assert.deepEqual(npm.devDependencies, { fflate: '0.8.3' });
    assert.deepEqual(npm.files, ['dist/spotify.zdx', 'info.md', 'LICENSE']);
    for (const bad of ['linked.js', 'CON.txt', 'MAIN.py']) {
      const path = join(extracted, bad);
      if (bad === 'linked.js') await symlink(join(extracted, 'main.js'), path);
      else await writeFile(path, 'not a valid portable entry');
      await assert.rejects(packageZdx(extracted, join(temp, 'bad.zdx')), /symlinks|nonportable|case-ambiguous/);
      await rm(path);
    }
    await writeFile(join(repo, 'manifest.json'), JSON.stringify({ ...manifest, version: '0.1.0' }));
    const failed = spawnSync(process.execPath, ['scripts/package.mjs'], { cwd: repo, encoding: 'utf8' });
    assert.notEqual(failed.status, 0);
    assert.match(failed.stderr, /identity\/version/);
    assert.deepEqual(await readFile(join(repo, 'dist/spotify.zdx')), archive);
  } finally { await rm(temp, { recursive: true, force: true }); }
});

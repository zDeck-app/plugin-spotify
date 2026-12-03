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
// Pinned to the exact official ZIP members recorded in NOTICE, not regenerated artwork.
const officialZip = '7e1983c32004db74a8e4a5c705e1bffcf11b829f6da74c52d678621238e2846d';
const officialAssets = [
  ['assets/spotify-black.svg', 'Primary_Logo_Black_RGB.svg', '5595afea0e6f009b1dd8529511204d0fd5ca035e49c85409d1697063b3c27a05'],
  ['assets/spotify-green.svg', 'Primary_Logo_Green_RGB.svg', 'ead72f82725038389cca09f439fdb7807640e122500c934f2500c7036bf40dbb'],
];
const assets = officialAssets.map(([name]) => name);
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const supersededHashes = [
  '5a76010e79c75bb81d2b68006f8ff54ae60522b8bd7ea92e1f76fd6714dfa489', // Gray redraw.
  '9757b2ee42f4e42f0c99cfc4c41b1d84e0e5b4c53e8b382e83a0ee7fdfbd0fa4', // Unknown WebP.
  '4d4b62a06fbb4438bb5f361e5330510a07c45713fd22b8fbb430af2b49ad7895', // Old thumbnail.
];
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
    const notice = text(files.NOTICE);
    assert.ok(notice.includes('https://developer.spotify.com/images/guidelines/design/2024-spotify-logo-icon.zip'));
    assert.ok(notice.includes('https://developer.spotify.com/documentation/design#using-our-logo'));
    assert.ok(notice.includes(officialZip));
    assert.equal(manifest.icons.length, 2);
    assert.deepEqual(manifest.icons.map(icon => icon.id), ['spotify-monochrome', 'spotify-original']);
    assert.ok(files['manifest.json'].length <= 16384);
    for (const [index, [name, member, hash]] of officialAssets.entries()) {
      const bytes = await readFile(join(repo, name));
      assert.deepEqual(Buffer.from(files[name]), bytes);
      assert.equal(sha256(bytes), hash);
      assert.ok(notice.includes(`${member} -> ${name}`));
      assert.ok(notice.includes(`${hash}  ${name}`));
      assert.equal(manifest.icons[index].src, `data:image/svg+xml;base64,${bytes.toString('base64')}`);
    }
    assert.equal(manifest.icon, manifest.icons[1].src, 'Thumbnail reuses official green bytes');
    for (const src of [manifest.icon, ...manifest.icons.map(icon => icon.src)]) {
      assert.ok(src.length <= 8192);
      assert.match(src, /^data:image\/svg\+xml;base64,/);
      const hash = sha256(Buffer.from(src.split(',')[1], 'base64'));
      assert.ok(officialAssets.some(([, , expected]) => expected === hash));
      assert.ok(!supersededHashes.includes(hash));
    }
    // The exact ZIP allowlist above excludes superseded filenames; also reject old bytes under new names.
    for (const bytes of Object.values(files)) assert.ok(!supersededHashes.includes(sha256(bytes)));
    const metadata = json(files['package.json']);
    assert.equal(metadata.name, '@zdeck/plugin-spotify');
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
    assert.equal(npm.name, '@zdeck/plugin-spotify');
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

/**
 * One-off repair for the tillage tile: Commons has no small Indian ploughing
 * photo, so we take the Indian original and downscale it locally to meet the
 * 150 KB / 720 px budget from AGENTS.md.
 */
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, unlink, stat } from 'node:fs/promises';

const UA = 'SHRAMIK-demo/1.0 (local development)';
const TITLE = 'Tractor ploughing field at Chinawal.jpg';
const SRC = 'public/images/work/.tillage-src.jpg';
const DEST = 'public/images/work/tillage.jpg';

const url = new URL('https://commons.wikimedia.org/w/api.php');
url.search = new URLSearchParams({
  format: 'json',
  action: 'query',
  titles: `File:${TITLE}`,
  prop: 'imageinfo',
  iiprop: 'url|size|extmetadata',
}).toString();

const res = await fetch(url, { headers: { 'User-Agent': UA } });
const data = await res.json();
const page = Object.values(data.query.pages)[0];
const info = page.imageinfo[0];

const img = await fetch(info.url, { headers: { 'User-Agent': UA } });
if (!img.ok) throw new Error(`image ${img.status}`);
await writeFile(SRC, Buffer.from(await img.arrayBuffer()));

execFileSync(
  'powershell',
  ['-NoProfile', '-File', 'scripts/resize-photo.ps1', SRC, DEST, '720', '78'],
  { stdio: 'inherit' },
);
await unlink(SRC);

const meta = info.extmetadata ?? {};
const strip = (html = '') =>
  html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

const creditsPath = 'public/images/work/credits.json';
const credits = JSON.parse(await readFile(creditsPath, 'utf8'));
const entry = {
  file: 'tillage.jpg',
  title: TITLE,
  source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(TITLE.replace(/ /g, '_'))}`,
  author: strip(meta.Artist?.value) || 'Unknown',
  licence: strip(meta.LicenseShortName?.value) || 'see source',
  width: 720,
  kb: Math.round((await stat(DEST)).size / 1024),
};
const withoutOld = credits.filter((c) => c.file !== 'tillage.jpg');
await writeFile(creditsPath, `${JSON.stringify([entry, ...withoutOld], null, 2)}\n`);

console.log('tillage', entry.kb + 'KB', entry.licence, '|', entry.author);

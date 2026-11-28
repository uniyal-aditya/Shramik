/**
 * Wikimedia Commons helper for the farmer tile photographs.
 *
 *   node scripts/commons.mjs search "farmer spraying pesticide india"
 *   node scripts/commons.mjs get "File name on Commons.jpg" spray
 *
 * `get` downloads the original, downscales it with scripts/resize-photo.ps1 to
 * 720 px, and rewrites the entry in public/images/work/credits.json so the
 * attribution stays accurate.
 */
import { execFileSync } from 'node:child_process';
import { readFile, writeFile, unlink, stat, mkdir } from 'node:fs/promises';

const UA = 'SHRAMIK-demo/1.0 (local development)';
const API = 'https://commons.wikimedia.org/w/api.php';
const DIR = 'public/images/work';
const CREDITS = `${DIR}/credits.json`;

const strip = (html = '') =>
  html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

async function search(query) {
  const url = new URL(API);
  url.search = new URLSearchParams({
    format: 'json',
    action: 'query',
    generator: 'search',
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: '6',
    gsrlimit: '25',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
  }).toString();
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  const data = await res.json();
  return Object.values(data?.query?.pages ?? {})
    .sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
    .map((p) => ({ title: p.title, info: p.imageinfo?.[0] }))
    .filter((c) => c.info?.mime === 'image/jpeg' && (c.info.width ?? 0) >= 800);
}

async function get(title, out) {
  const url = new URL(API);
  url.search = new URLSearchParams({
    format: 'json',
    action: 'query',
    titles: title.startsWith('File:') ? title : `File:${title}`,
    prop: 'imageinfo',
    iiprop: 'url|size|extmetadata',
  }).toString();
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  const data = await res.json();
  const page = Object.values(data.query.pages)[0];
  const info = page.imageinfo?.[0];
  if (!info) throw new Error(`no image for ${title}`);

  await mkdir(DIR, { recursive: true });
  const tmp = `${DIR}/.src-${out}.jpg`;
  const img = await fetch(info.url, { headers: { 'User-Agent': UA } });
  if (!img.ok) throw new Error(`image ${img.status}`);
  await writeFile(tmp, Buffer.from(await img.arrayBuffer()));

  const dest = `${DIR}/${out}.jpg`;
  execFileSync(
    'powershell',
    ['-NoProfile', '-File', 'scripts/resize-photo.ps1', tmp, dest, '720', '78'],
    { stdio: 'inherit' },
  );
  await unlink(tmp);

  const meta = info.extmetadata ?? {};
  const entry = {
    file: `${out}.jpg`,
    title: page.title.replace(/^File:/, ''),
    source: `https://commons.wikimedia.org/wiki/${encodeURIComponent(
      page.title.replace(/ /g, '_'),
    )}`,
    author: strip(meta.Artist?.value) || 'Unknown',
    licence: strip(meta.LicenseShortName?.value) || 'see source',
    width: 720,
    kb: Math.round((await stat(dest)).size / 1024),
  };

  let credits = [];
  try {
    credits = JSON.parse(await readFile(CREDITS, 'utf8'));
  } catch {
    credits = [];
  }
  await writeFile(
    CREDITS,
    `${JSON.stringify([entry, ...credits.filter((c) => c.file !== entry.file)], null, 2)}\n`,
  );
  console.log(`\n${out}.jpg  ${entry.kb}KB  ${entry.licence}  ${entry.author}`);
}

const [command, ...rest] = process.argv.slice(2);

if (command === 'search') {
  const results = await search(rest.join(' '));
  results.forEach((c, i) => {
    console.log(
      `${String(i).padStart(2)}  ${c.title.replace(/^File:/, '').slice(0, 62).padEnd(63)} ` +
        `${c.info.width}x${c.info.height} ${Math.round(c.info.size / 1024)}KB ` +
        `${strip(c.info.extmetadata?.LicenseShortName?.value)}`,
    );
  });
  console.log(`\n${results.length} results`);
} else if (command === 'get') {
  if (rest.length < 2) throw new Error('usage: get "<title>" <outName>');
  await get(rest[0], rest[1]);
} else {
  console.log('usage: commons.mjs search "<query>" | get "<title>" <outName>');
}

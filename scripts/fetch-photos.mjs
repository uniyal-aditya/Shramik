/**
 * Downloads real, openly licensed photographs from Wikimedia Commons for the
 * farmer tiles, at 720 px wide, and writes a credits file.
 *
 * AGENTS.md forbids stock illustrations and generated art, so every image here
 * is an actual photograph of the machine or operation with its author and
 * licence recorded for attribution.
 *
 * Run: node scripts/fetch-photos.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const API = 'https://commons.wikimedia.org/w/api.php';
const UA = 'SHRAMIK-demo/1.0 (local development)';

const TARGETS = [
  { file: 'tillage', queries: ['tractor ploughing field India', 'tractor ploughing field'] },
  { file: 'sowing', queries: ['seed drill tractor sowing India', 'tractor seed drill sowing field'] },
  { file: 'harvest', queries: ['combine harvester India wheat', 'combine harvester wheat field'] },
  { file: 'spray', queries: ['tractor sprayer field India', 'crop spraying tractor field'] },
  { file: 'thresh', queries: ['threshing machine India', 'threshing wheat machine'] },
  { file: 'transport', queries: ['tractor trolley India', 'tractor trailer farm India'] },
  { file: 'baling', queries: ['straw bales field baler', 'hay bales field tractor'] },
  { file: 'irrigation', queries: ['irrigation sprinkler field India', 'irrigation canal field India'] },
  { file: 'operator', queries: ['farmer tractor India', 'tractor driver India'] },
];

const OUT_DIR = 'public/images/work';

async function candidates(query) {
  const url = new URL(API);
  url.search = new URLSearchParams({
    format: 'json',
    action: 'query',
    generator: 'search',
    gsrsearch: `filetype:bitmap ${query}`,
    gsrnamespace: '6',
    gsrlimit: '12',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
  }).toString();
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`Commons API ${res.status}`);
  const data = await res.json();
  const pages = Object.values(data?.query?.pages ?? {});
  pages.sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  return pages
    .map((p) => ({ title: p.title.replace(/^File:/, ''), info: p.imageinfo?.[0] }))
    .filter(
      (c) =>
        c.info &&
        c.info.mime === 'image/jpeg' &&
        (c.info.width ?? 0) >= 900 &&
        (c.info.height ?? 0) >= 500,
    );
}

const strip = (html = '') =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/** Special:FilePath redirects to a real thumbnail; the imageinfo thumb URLs
 * carry tracking params that the upload host rejects with a 400. */
async function download(title, width, dest) {
  const url = `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
    title,
  )}?width=${width}`;
  const res = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!res.ok) throw new Error(`download ${res.status} for ${title}`);
  const type = res.headers.get('content-type') ?? '';
  if (!type.startsWith('image/')) throw new Error(`not an image (${type}) for ${title}`);
  const buf = Buffer.from(await res.arrayBuffer());
  await writeFile(dest, buf);
  return buf.length;
}

await mkdir(OUT_DIR, { recursive: true });
const credits = [];
const used = new Set();

for (const target of TARGETS) {
  let picked = null;
  for (const q of target.queries) {
    const list = await candidates(q);
    picked = list.find((c) => !used.has(c.title)) ?? null;
    if (picked) break;
  }
  if (!picked) {
    console.log(`MISS  ${target.file} — no candidate`);
    continue;
  }
  used.add(picked.title);

  const dest = join(OUT_DIR, `${target.file}.jpg`);
  let width = 720;
  let bytes = 0;
  try {
    // AGENTS.md: images <= 150 KB at 720 px. Step down until it fits.
    for (const w of [720, 640, 560, 480]) {
      bytes = await download(picked.title, w, dest);
      width = w;
      if (bytes <= 150 * 1024) break;
    }
  } catch (error) {
    console.log(`FAIL  ${target.file} — ${error.message}`);
    continue;
  }

  const meta = picked.info.extmetadata ?? {};
  credits.push({
    file: `${target.file}.jpg`,
    title: picked.title,
    source: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(
      picked.title.replace(/ /g, '_'),
    )}`,
    author: strip(meta.Artist?.value) || 'Unknown',
    licence: strip(meta.LicenseShortName?.value) || 'see source',
    width,
    kb: Math.round(bytes / 1024),
  });
  console.log(
    `OK    ${target.file}.jpg  ${width}px  ${Math.round(bytes / 1024)}KB  ${strip(
      meta.LicenseShortName?.value,
    )}`,
  );
}

await writeFile(join(OUT_DIR, 'credits.json'), `${JSON.stringify(credits, null, 2)}\n`);
console.log(`\n${credits.length}/${TARGETS.length} images written to ${OUT_DIR}`);

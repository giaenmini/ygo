import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const CARDS_DIR = path.resolve('packages', 'game-core', 'src', 'cards');
const MAP_PATH = path.resolve('scripts', 'card-art-map.json');
const OUT_DIR = path.resolve('apps', 'web', 'public', 'cards');
const KNOWN_PATH = path.resolve('apps', 'web', 'src', 'lib', 'knownCardArt.ts');
const API_URL = 'https://db.ygoprodeck.com/api/v7/cardinfo.php';
const SIZE = 320;
const QUALITY = 78;
const DELAY_MS = 120;
const FORCE = process.argv.includes('--force');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const tokenize = (s) => new Set(s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 2));

async function exists(p) {
  try {
    await fs.access(p);
    return true;
  } catch {
    return false;
  }
}

function readQuoted(src, start) {
  const quote = src[start];
  let out = '';
  let i = start + 1;
  while (i < src.length) {
    const ch = src[i];
    if (ch === '\\' && i + 1 < src.length) {
      const next = src[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else out += next;
      i += 2;
      continue;
    }
    if (ch === quote) return { value: out, end: i };
    out += ch;
    i += 1;
  }
  return { value: out, end: src.length - 1 };
}

function parsePackCards(src) {
  const found = [];
  let depth = 0;
  let card = null;
  const n = src.length;

  for (let i = 0; i < n; i += 1) {
    const ch = src[i];
    const next = src[i + 1];

    if (ch === '/' && next === '/') {
      while (i < n && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 1;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      i = readQuoted(src, i).end;
      continue;
    }
    if (ch === '{') {
      depth += 1;
      if (depth === 2) card = { id: null, name: null, hasKind: false };
      continue;
    }
    if (ch === '}') {
      if (depth === 2 && card) {
        if (card.hasKind && card.id && card.name) {
          found.push({ id: card.id, name: card.name });
        }
        card = null;
      }
      if (depth > 0) depth -= 1;
      continue;
    }

    if (depth === 2 && card && /[a-zA-Z_$]/.test(ch)) {
      const prev = i > 0 ? src[i - 1] : '';
      if (/[a-zA-Z0-9_$.]/.test(prev)) continue;
      let j = i;
      while (j < n && /[a-zA-Z0-9_$]/.test(src[j])) j += 1;
      const ident = src.slice(i, j);
      if (ident === 'id' || ident === 'name' || ident === 'kind') {
        let k = j;
        while (k < n && /\s/.test(src[k])) k += 1;
        if (src[k] === ':') {
          k += 1;
          while (k < n && /\s/.test(src[k])) k += 1;
          if (src[k] === "'" || src[k] === '"') {
            const q = readQuoted(src, k);
            if (ident === 'id' && !card.id) card.id = q.value;
            else if (ident === 'name' && !card.name) card.name = q.value;
            else if (
              ident === 'kind' &&
              (q.value === 'MONSTER' || q.value === 'SPELL' || q.value === 'TRAP')
            ) {
              card.hasKind = true;
            }
            i = q.end;
            continue;
          }
        }
      }
      i = j - 1;
    }
  }
  return found;
}

async function loadLocalCards() {
  const files = (await fs.readdir(CARDS_DIR))
    .filter((f) => f.endsWith('.ts') && f !== 'index.ts' && f !== 'decks.ts')
    .sort();
  const byId = new Map();
  for (const file of files) {
    const raw = await fs.readFile(path.join(CARDS_DIR, file), 'utf8');
    const list = parsePackCards(raw);
    for (const c of list) {
      if (!byId.has(c.id)) byId.set(c.id, { ...c, file });
    }
  }
  return [...byId.values()];
}

function findCandidates(name, apiCards) {
  const target = tokenize(name);
  const scored = [];
  for (const c of apiCards) {
    let overlap = 0;
    for (const w of c.tokens) {
      if (target.has(w)) overlap += 1;
    }
    if (overlap === 0) continue;
    const score = overlap / Math.max(target.size, c.tokens.size, 1);
    if (score >= 0.4) scored.push({ score, name: c.name, id: c.id });
  }
  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length);
  return scored.slice(0, 3);
}

async function fetchImageBuffer(url) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'yugi-h5-arena-local-sync/1.0' },
      });
      if (!res.ok) {
        if (attempt === 0 && (res.status === 429 || res.status >= 500)) {
          await sleep(1200);
          continue;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      return Buffer.from(await res.arrayBuffer());
    } catch (err) {
      lastErr = err;
      if (attempt === 0) await sleep(800);
    }
  }
  throw lastErr;
}

async function writeKnownCardArt() {
  const files = (await fs.readdir(OUT_DIR))
    .filter((f) => f.endsWith('.webp') && !f.startsWith('_'))
    .map((f) => f.slice(0, -5))
    .sort();
  const lines = [
    'export const KNOWN_CARD_ART = new Set<string>([',
    ...files.map((id) => `  '${id}',`),
    ']);',
    '',
  ];
  await fs.writeFile(KNOWN_PATH, lines.join('\n'), 'utf8');
  return files.length;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const localCards = await loadLocalCards();
  console.log(`Local cards parsed: ${localCards.length}`);

  const rawMap = (await fs.readFile(MAP_PATH, 'utf8')).replace(/^\uFEFF/, '');
  const cardMap = JSON.parse(rawMap);

  console.log('Fetching YGOPRODeck catalog once...');
  const res = await fetch(API_URL, {
    headers: { 'User-Agent': 'yugi-h5-arena-local-sync/1.0' },
  });
  if (!res.ok) throw new Error(`YGOPRODeck API HTTP ${res.status}`);
  const payload = await res.json();
  const apiList = payload?.data ?? [];
  console.log(`YGOPRODeck cards loaded: ${apiList.length}`);

  const byId = new Map();
  const byExact = new Map();
  const byNorm = new Map();
  const apiIndexed = [];

  for (const c of apiList) {
    if (!Array.isArray(c.card_images) || c.card_images.length === 0) continue;
    byId.set(Number(c.id), c);
    byExact.set(c.name.toLowerCase(), c);
    const nk = norm(c.name);
    if (!byNorm.has(nk)) byNorm.set(nk, c);
    apiIndexed.push({ id: c.id, name: c.name, tokens: tokenize(c.name) });
  }

  let newlyMapped = 0;
  const unmatched = [];
  const queue = [];

  for (const card of localCards) {
    let entry = cardMap[card.id];
    let apiCard = null;

    if (entry) {
      if (entry.ygoId && byId.has(Number(entry.ygoId))) {
        apiCard = byId.get(Number(entry.ygoId));
      } else if (entry.name) {
        apiCard = byExact.get(entry.name.toLowerCase()) ?? byNorm.get(norm(entry.name)) ?? null;
      }
    } else {
      apiCard = byExact.get(card.name.toLowerCase()) ?? byNorm.get(norm(card.name)) ?? null;
      if (apiCard) {
        entry = { name: apiCard.name, ygoId: apiCard.id };
        cardMap[card.id] = entry;
        newlyMapped += 1;
      }
    }

    if (!apiCard) {
      unmatched.push({
        id: card.id,
        name: card.name,
        file: card.file,
        candidates: findCandidates(card.name, apiIndexed),
      });
      continue;
    }

    const outPath = path.join(OUT_DIR, `${card.id}.webp`);
    if (!FORCE && (await exists(outPath))) continue;

    const idx = entry?.artIndex ?? 0;
    const picked = apiCard.card_images[idx] ?? apiCard.card_images[0];
    const url = picked.image_url_cropped ?? picked.image_url;
    queue.push({ id: card.id, url, outPath });
  }

  await fs.writeFile(MAP_PATH, `${JSON.stringify(cardMap, null, 2)}\n`, 'utf8');
  console.log(
    `Map updated: ${Object.keys(cardMap).length} total (+${newlyMapped} matched), download queue: ${queue.length}, unmatched: ${unmatched.length}`
  );

  let downloaded = 0;
  let failed = 0;
  let totalBytes = 0;

  for (let i = 0; i < queue.length; i += 1) {
    const item = queue[i];
    try {
      const buf = await fetchImageBuffer(item.url);
      const info = await sharp(buf)
        .resize(SIZE, SIZE, { fit: 'cover', position: 'center' })
        .webp({ quality: QUALITY, effort: 5 })
        .toFile(item.outPath);
      downloaded += 1;
      totalBytes += info.size;
      if (downloaded % 25 === 0 || i === queue.length - 1) {
        console.log(
          `[${i + 1}/${queue.length}] downloaded=${downloaded} failed=${failed} (${(totalBytes / 1024 / 1024).toFixed(2)} MB)`
        );
      }
    } catch (err) {
      failed += 1;
      const reason = err?.cause?.code ?? err?.cause?.message ?? err?.message ?? String(err);
      console.error(`[FAIL] ${item.id}: ${reason}`);
    }
    await sleep(DELAY_MS);
  }

  const knownCount = await writeKnownCardArt();
  console.log(
    `DONE. knownCardArt=${knownCount}, downloaded=${downloaded} (${(totalBytes / 1024 / 1024).toFixed(2)} MB), failed=${failed}, unmatched=${unmatched.length}`
  );

  if (unmatched.length > 0) {
    console.log('\n=== UNMATCHED CARDS ===');
    for (const u of unmatched) {
      const hint = u.candidates.map((c) => `${c.name} [${c.id}]`).join(' | ');
      console.log(`- ${u.id} (${u.name}, ${u.file})${hint ? `  =>  ${hint}` : ''}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
import fs from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const MAP_PATH = path.resolve("scripts", "card-art-map.json");
const OUT_DIR = path.resolve("apps", "web", "public", "cards");
const FORCE = process.argv.includes("--force");
const SIZE = 320;
const QUALITY = 78;
const DELAY_MS = 250;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fileExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function fetchCardImageUrl(entry) {
  const param = entry.ygoId
    ? `id=${encodeURIComponent(String(entry.ygoId))}`
    : `name=${encodeURIComponent(entry.name)}`;
  const apiUrl = `https://db.ygoprodeck.com/api/v7/cardinfo.php?${param}`;
  const res = await fetch(apiUrl);
  if (!res.ok) {
    throw new Error(`API ${res.status} for ${entry.ygoId ?? entry.name}`);
  }
  const json = await res.json();
  const images = json?.data?.[0]?.card_images;
  if (!Array.isArray(images) || images.length === 0) {
    throw new Error(`No images for ${entry.ygoId ?? entry.name}`);
  }
  const idx = entry.artIndex ?? 0;
  const picked = images[idx] ?? images[0];
  return picked.image_url_cropped ?? picked.image_url;
}

async function downloadAndConvert(url, outPath) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Image HTTP ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  const info = await sharp(buffer)
    .resize(SIZE, SIZE, { fit: "cover", position: "center" })
    .webp({ quality: QUALITY, effort: 5 })
    .toFile(outPath);
  return info.size;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const raw = (await fs.readFile(MAP_PATH, "utf8")).replace(/^\uFEFF/, "");
  const cardMap = JSON.parse(raw);
  const entries = Object.entries(cardMap);

  let downloaded = 0;
  let skipped = 0;
  let failed = 0;
  let totalBytes = 0;

  for (const [cardId, entry] of entries) {
    const outPath = path.join(OUT_DIR, `${cardId}.webp`);
    if (!FORCE && (await fileExists(outPath))) {
      skipped += 1;
      continue;
    }
    try {
      const imageUrl = await fetchCardImageUrl(entry);
      const bytes = await downloadAndConvert(imageUrl, outPath);
      totalBytes += bytes;
      downloaded += 1;
      console.log(`[OK] ${cardId} -> ${(bytes / 1024).toFixed(1)} KB`);
    } catch (err) {
      failed += 1;
      const reason = err?.cause?.code ?? err?.cause?.message ?? err?.message ?? String(err);
      console.error(`[FAIL] ${cardId}: ${reason}`);
    }
    await sleep(DELAY_MS);
  }

  const totalKb = (totalBytes / 1024).toFixed(1);
  console.log(
    `Done. Downloaded: ${downloaded} (${totalKb} KB), Skipped: ${skipped}, Failed: ${failed}`
  );
  if (failed > 0) {
    process.exitCode = 1;
  }
}

main();

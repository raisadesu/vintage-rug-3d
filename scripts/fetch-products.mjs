// Pulls every rug from thevintagerugshop.com (Shopify), parses the EXACT size from the
// "Dimensions:" line (the size in the title is rounded and is never used for scale),
// downloads the flat top-down "nb" photo, trims the white border and saves it as a texture.
// Output: src/data/products.json + products-review.md
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const STORE = 'https://thevintagerugshop.com';
const TEX_DIR = path.join(ROOT, 'textures');
const IN_TO_CM = 2.54;

const strip = (html) => (html || '').replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ');
const field = (text, name) => {
  const m = text.match(new RegExp(`${name}\\s*:\\s*([^\\n]+)`, 'i'));
  return m ? m[1].trim() : null;
};

// "8’ 0” x 10’ 8”", "3'1\" x 11'5\"", "1' 7\" X 3' 3\"" -> {a:{ft,in}, b:{ft,in}}
function parseDimensions(s) {
  if (!s) return null;
  const n = s.replace(/[’‘′]/g, "'").replace(/[”“″]/g, '"').replace(/''/g, '"');
  const m = n.match(/(\d+)\s*'\s*(\d+(?:\.\d+)?)?\s*"?\s*[xX×]\s*(\d+)\s*'\s*(\d+(?:\.\d+)?)?\s*"?/);
  if (!m) return null;
  const a = { ft: +m[1], in: +(m[2] || 0) };
  const b = { ft: +m[3], in: +(m[4] || 0) };
  if (a.in >= 12 || b.in >= 12) return null;
  return { a, b };
}
const totalIn = (d) => d.ft * 12 + d.in;
const fmtFtIn = (d) => `${d.ft}'${d.in}"`;

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} -> ${r.status}`);
  return r.json();
}

// Flat "nb" shots: trim the white background. Floor shots (small rugs): the rug is centred
// on a wood floor, so crop a centred window with the rug's real aspect, slightly inset.
async function makeTexture(src, file, isFlat, realAspect) {
  const r = await fetch(src + (src.includes('?') ? '&' : '?') + 'width=1600');
  if (!r.ok) throw new Error(`image ${src} -> ${r.status}`);
  const buf = Buffer.from(await r.arrayBuffer());
  let trimmed;
  if (isFlat) {
    trimmed = await sharp(buf).trim({ background: '#ffffff', threshold: 28 }).toBuffer({ resolveWithObject: true });
  } else {
    const { width: W, height: H } = await sharp(buf).metadata();
    const h = Math.round(H * 0.84), w = Math.min(W, Math.round(h * realAspect));
    trimmed = await sharp(buf).extract({ left: Math.round((W - w) / 2), top: Math.round((H - h) / 2), width: w, height: h }).toBuffer({ resolveWithObject: true });
  }
  await sharp(trimmed.data).resize({ width: 1024, height: 1024, fit: 'inside' }).jpeg({ quality: 82 }).toFile(file);
  return { w: trimmed.info.width, h: trimmed.info.height };
}

const { products } = await getJSON(`${STORE}/products.json?limit=250`);
const rugs = products.filter((p) => (p.product_type || '').toUpperCase() === 'RUG');
await fs.mkdir(TEX_DIR, { recursive: true });

const out = [];
const issues = [];
for (const p of rugs) {
  const text = strip(p.body_html);
  const dimLine = field(text, 'Dimensions');
  const dims = parseDimensions(dimLine);
  const name = p.title.replace(/\s*\(.*\)\s*$/, '').trim();
  if (!dims) { issues.push(`${p.title}: no parseable Dimensions line ("${dimLine}") - EXCLUDED`); continue; }

  // width = shorter side, length = longer side
  let [w, l] = [dims.a, dims.b];
  if (totalIn(w) > totalIn(l)) [w, l] = [l, w];
  const wIn = totalIn(w), lIn = totalIn(l);

  // cross-check against the rounded title size
  const t = p.title.match(/\((\d+)\s*[xX]\s*(\d+)\)/);
  if (t) {
    const [tw, tl] = [+t[1], +t[2]].sort((x, y) => x - y);
    if (Math.abs(tw - wIn / 12) > 1 || Math.abs(tl - lIn / 12) > 1)
      issues.push(`${p.title}: title size ${t[1]}x${t[2]} differs from Dimensions ${dimLine} by more than 1 ft`);
  }

  const variant = p.variants[0];
  const img = p.images.find((i) => /[_-]nb\.(jpe?g|png)/i.test(i.src)) || p.images.find((i) => /main/i.test(i.src)) || p.images[0];
  const isFlat = /[_-]nb\./i.test(img.src);
  const texFile = `${p.handle}.jpg`;
  let aspectNote = '';
  if (!isFlat) issues.push(`${p.title}: no flat cutout photo, texture is a centred crop of the floor photo (check visually)`);
  try {
    const { w: iw, h: ih } = await makeTexture(img.src, path.join(TEX_DIR, texFile), isFlat, wIn / lIn);
    const imgAspect = Math.min(iw, ih) / Math.max(iw, ih);
    const realAspect = wIn / lIn;
    const diff = Math.abs(imgAspect - realAspect) / realAspect;
    aspectNote = `${(diff * 100).toFixed(0)}%`;
    if (diff > 0.12) issues.push(`${p.title}: photo aspect ${imgAspect.toFixed(2)} vs real ${realAspect.toFixed(2)} (${aspectNote} off) - texture is stretched to the real size`);
    var portrait = ih >= iw;
  } catch (e) { issues.push(`${p.title}: texture failed (${e.message})`); }

  const fileSize = img.src.match(/(\d+)x(\d+)/);
  if (fileSize && t && `${fileSize[1]}x${fileSize[2]}` !== `${t[1]}x${t[2]}`)
    issues.push(`${p.title}: image file name says ${fileSize[1]}x${fileSize[2]} (data quirk, Dimensions line used)`);

  out.push({
    handle: p.handle,
    name,
    title: p.title,
    url: `${STORE}/products/${p.handle}`,
    priceUSD: Number(variant.price),
    available: !!variant.available,
    dimensionsText: dimLine,
    width: { ft: w.ft, in: w.in, totalIn: wIn, cm: +(wIn * IN_TO_CM).toFixed(1), m: +(wIn * IN_TO_CM / 100).toFixed(4) },
    length: { ft: l.ft, in: l.in, totalIn: lIn, cm: +(lIn * IN_TO_CM).toFixed(1), m: +(lIn * IN_TO_CM / 100).toFixed(4) },
    sizeLabel: `${fmtFtIn(w)} x ${fmtFtIn(l)}`,
    sizeLabelCm: `${Math.round(wIn * IN_TO_CM)} x ${Math.round(lIn * IN_TO_CM)} cm`,
    origin: field(text, 'Origin'),
    pile: field(text, 'Pile'),
    material: field(text, 'Material'),
    colors: field(text, 'Colors'),
    texture: `textures/${texFile}`,
    textureIsFlatShot: isFlat,
    textureLengthAxis: portrait ? 'y' : 'x',
    sourceImage: img.src,
  });
  process.stdout.write('.');
}

await fs.writeFile(path.join(ROOT, 'data/products.json'), JSON.stringify({ fetchedAt: new Date().toISOString(), currency: 'USD', rugs: out }, null, 2));

const money = (n) => '$' + n.toLocaleString('en-US');
const md = [
  `# Product review - ${new Date().toISOString().slice(0, 10)}`,
  '',
  `Source: ${STORE}/products.json (USD). Size = the "Dimensions:" line of each listing, NOT the rounded size in the title.`,
  '',
  '| Name | Title on site | Price | In stock | Exact size (ft-in) | cm | Origin |',
  '|---|---|---|---|---|---|---|',
  ...out.map((r) => `| ${r.name} | ${r.title} | ${money(r.priceUSD)} | ${r.available ? 'yes' : 'SOLD OUT'} | ${r.sizeLabel} | ${r.sizeLabelCm} | ${r.origin || '-'} |`),
  '',
  '## Flags',
  '',
  ...(issues.length ? issues.map((i) => `- ${i}`) : ['- none']),
  '',
].join('\n');
await fs.writeFile(path.join(ROOT, 'products-review.md'), md);
console.log(`\n${out.length} rugs written, ${issues.length} flags`);
issues.forEach((i) => console.log(' !', i));

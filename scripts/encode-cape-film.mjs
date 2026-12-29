// PNG frames of scripts/render-cape-film.py → WebP in two sizes for the site, plus the leader-line targets.
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const from = process.argv[2]
const to = 'public/assets/figma/cape/film'
/** Lifts the mid-tones for the dark ground without ever clipping the whites. 1 = as rendered. */
const LIFT = 1.3
const curve = Uint8Array.from({ length: 256 }, (_, i) => Math.round(255 * (1 - (1 - i / 255) ** LIFT)))

fs.rmSync(to, { recursive: true, force: true })
for (const size of ['s', 'l']) fs.mkdirSync(path.join(to, size), { recursive: true })
for (const file of fs.readdirSync(from).filter((name) => name.endsWith('.png'))) {
  const { data, info } = await sharp(path.join(from, file)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) data[i + k] = curve[data[i + k]]
  const name = file.replace('.png', '.webp')
  await sharp(data, { raw: info }).resize(800).webp({ quality: 72, alphaQuality: 80 }).toFile(path.join(to, 's', name))
  // Close-ups only stop on their last frame.
  if (/^turn|-13\.png$/.test(file)) await sharp(data, { raw: info }).webp({ quality: 78, alphaQuality: 85 }).toFile(path.join(to, 'l', name))
}
const views = JSON.parse(fs.readFileSync(path.join(from, 'anchors.json'), 'utf8'))
fs.writeFileSync('src/features/cape/productAnchors.ts', `/** Where the leader lines of parts A–D end, as fractions of the picture: [column][row][part]. Written by scripts/encode-cape-film.mjs. */
export const productAnchors: [number, number][][][] = [
${views.map((rows) => `  ${JSON.stringify(rows)},`).join('\n')}
]
`)

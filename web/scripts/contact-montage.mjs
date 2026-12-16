// Joins jpg/png shots side by side for review: node scripts/contact-montage.mjs out.jpg height a.jpg b.jpg …
import sharp from 'sharp';

const [out, height, ...files] = process.argv.slice(2);
const images = await Promise.all(files.map(async (f) => {
  const data = await sharp(f).resize({ height: Number(height) }).toBuffer();
  return { data, width: (await sharp(data).metadata()).width };
}));
let left = 0;
const composite = images.map(({ data, width }) => {
  const item = { input: data, left, top: 0 };
  left += width + 12;
  return item;
});
await sharp({ create: { width: left - 12, height: Number(height), channels: 3, background: '#888' } }).composite(composite).jpeg({ quality: 80 }).toFile(out);

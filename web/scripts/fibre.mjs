// Draws the paper grain tiles (src/assets/fibre-{light,dark}.png): soft fibre, longer along the
// sheet than across it, that repeats without a seam. Seeded, so every run gives the same paper.
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';

const N = 128;
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const noise = Float32Array.from({ length: N * N }, rnd);
const at = (x, y) => noise[((y + N) % N) * N + ((x + N) % N)];

// A short horizontal blur turns the specks into fibres; wrapping the edges makes it tile.
const fibre = new Float32Array(N * N);
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) fibre[y * N + x] = (at(x - 1, y) + 2 * at(x, y) + at(x + 1, y) + 0.5 * at(x, y - 1)) / 4.5;

mkdirSync('src/assets', { recursive: true });
for (const [name, [r, g, b]] of Object.entries({ light: [18, 33, 31], dark: [232, 237, 235] })) {
  const px = Buffer.alloc(N * N * 4);
  // Four strengths only (0 to 3% ink), so the file stays small.
  fibre.forEach((v, i) => px.set([r, g, b, Math.round(Math.min(3, Math.max(0, (v - 0.5) * 9))) * 2.55], i * 4));
  const { size } = await sharp(px, { raw: { width: N, height: N, channels: 4 } }).png({ palette: true, compressionLevel: 9, effort: 10 }).toFile(`src/assets/fibre-${name}.png`);
  console.log(name, size, 'bytes');
}

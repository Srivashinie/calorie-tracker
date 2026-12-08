// Generates the PWA / home-screen icons in public/ from one SVG design.
// Run: node scripts/make-icons.mjs   (only needed again if the design below changes; the PNGs are committed)
// Uses sharp, which is installed with Next.
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const BG = "#18181b"; // zinc-900
const TRACK = "#3f3f46"; // zinc-700
const RING = "#10b981"; // emerald-500, same as the dashboard ring

/**
 * A ring that is 3/4 full, like "calories left" on the dashboard.
 * scale = how much of the canvas the ring spans (maskable icons need it inside the central 80% safe zone).
 * rounded = rounded-square background (for "any" icons); full-bleed squares let the OS apply its own shape.
 */
function svg({ scale, rounded }) {
  const size = 512;
  const c = size / 2;
  const r = (size * scale) / 2 - 28;
  const stroke = Math.round(size * scale * 0.13);
  const circ = 2 * Math.PI * r;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${rounded ? 112 : 0}" fill="${BG}"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${TRACK}" stroke-width="${stroke}"/>
  <circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${RING}" stroke-width="${stroke}" stroke-linecap="round"
    stroke-dasharray="${circ * 0.75} ${circ}" transform="rotate(-90 ${c} ${c})"/>
</svg>
`;
}

const any = svg({ scale: 0.72, rounded: true });
const fullBleed = svg({ scale: 0.62, rounded: false });

await writeFile("public/icon.svg", any);

const outputs = [
  ["public/icon-192.png", any, 192],
  ["public/icon-512.png", any, 512],
  ["public/icon-maskable-512.png", fullBleed, 512], // Android crops to a circle/squircle
  ["public/apple-touch-icon.png", fullBleed, 180], // iOS rounds the corners itself
];

for (const [file, source, size] of outputs) {
  await sharp(Buffer.from(source)).resize(size, size).png().toFile(file);
  console.log(`wrote ${file} (${size}×${size})`);
}

// Original Sleep Cycle Calc icon: serene twilight crescent moon & subtle cycle dots.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  return [
    Math.round(bg[0] + (fg[0] - bg[0]) * a),
    Math.round(bg[1] + (fg[1] - bg[1]) * a),
    Math.round(bg[2] + (fg[2] - bg[2]) * a)
  ];
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

const BG_TOP = [37, 63, 82];      // #253f52 serene twilight slate
const BG_BOT = [28, 47, 62];      // #1c2f3e deeper dusk
const MOON = [245, 241, 232];     // #f5f1e8 warm linen moon
const DOT = [171, 200, 218];      // #abc8da soft horizon mist

mkdirSync('icons', { recursive: true });

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n * 0.5;
  const cy = n * 0.48;
  const moonR = n * 0.245;
  const cutX = cx + n * 0.11;
  const cutY = cy - n * 0.085;
  const cutR = n * 0.205;
  const arcR = n * 0.34;
  const dotR = n * 0.022;
  const aa = Math.max(0.8, n * 0.004);

  // Subtle 6-dot arc representing 90-minute cycles beneath/around the crescent
  const dots = [];
  for (let i = 0; i < 6; i++) {
    const angle = (128 + i * 21) * Math.PI / 180;
    dots.push([cx + Math.cos(angle) * arcR, cy + Math.sin(angle) * arcR * 0.92]);
  }

  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    const tGrad = y / (n - 1);
    const baseBg = blend(BG_TOP, BG_BOT, tGrad);

    for (let x = 0; x < n; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      // Subtle inner ring line
      const distRing = Math.abs(Math.hypot(px - cx, py - cy) - arcR);
      const ringA = (1 - smoothstep(n * 0.004, n * 0.004 + aa, distRing)) * 0.13;
      let rgb = blend(baseBg, DOT, ringA);

      // Crescent moon (outer circle minus offset inner circle)
      const dOuter = Math.hypot(px - cx, py - cy) - moonR;
      const dInner = Math.hypot(px - cutX, py - cutY) - cutR;
      const outerA = 1 - smoothstep(-aa, aa, dOuter);
      const innerA = 1 - smoothstep(-aa, aa, dInner);
      const moonA = Math.max(0, Math.min(1, outerA * (1 - innerA)));
      if (moonA > 0) rgb = blend(rgb, MOON, moonA);

      // Cycle dots along lower arc
      for (let i = 0; i < dots.length; i++) {
        const dDot = Math.hypot(px - dots[i][0], py - dots[i][1]) - dotR;
        const aDot = (1 - smoothstep(-aa, aa, dDot)) * (i === 1 || i === 2 ? 0.95 : 0.65);
        if (aDot > 0) rgb = blend(rgb, i === 2 ? MOON : DOT, aDot);
      }

      const off = rowOff + 1 + x * 3;
      data[off] = rgb[0];
      data[off + 1] = rgb[1];
      data[off + 2] = rgb[2];
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync(`icons/app-${n}.png`, png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');

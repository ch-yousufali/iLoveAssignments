// Small image helpers shared by build-font.js and extract.js. Images are
// grayscale Float32Arrays (0-255) or 0/1 Uint8Array masks, row-major.

export function toGray({ data, width, height }) {
  const g = new Float32Array(width * height);
  for (let i = 0; i < g.length; i += 1) {
    g[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
  }
  return { g, width, height };
}

export function otsu(g) {
  const hist = new Array(256).fill(0);
  for (const v of g) hist[Math.min(255, Math.max(0, Math.round(v)))] += 1;
  let sum = 0;
  for (let i = 0; i < 256; i += 1) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, threshold = 128;
  for (let t = 0; t < 256; t += 1) {
    wB += hist[t];
    if (!wB) continue;
    const wF = g.length - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) ** 2;
    if (between > best) { best = between; threshold = t; }
  }
  return threshold;
}

/** 8-connected components of a 0/1 mask; returns per-pixel labels and bounds. */
export function components(mask, width, height) {
  const labels = new Int32Array(mask.length);
  const comps = [null];
  const stack = [];
  for (let start = 0; start < mask.length; start += 1) {
    if (!mask[start] || labels[start]) continue;
    const id = comps.length;
    const c = { area: 0, minX: width, maxX: 0, minY: height, maxY: 0, sx: 0, sy: 0 };
    labels[start] = id;
    stack.push(start);
    while (stack.length) {
      const p = stack.pop();
      const x = p % width, y = (p - x) / width;
      c.area += 1; c.sx += x; c.sy += y;
      if (x < c.minX) c.minX = x; if (x > c.maxX) c.maxX = x;
      if (y < c.minY) c.minY = y; if (y > c.maxY) c.maxY = y;
      for (let dy = -1; dy <= 1; dy += 1) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          const q = ny * width + nx;
          if (mask[q] && !labels[q]) { labels[q] = id; stack.push(q); }
        }
      }
    }
    comps.push(c);
  }
  return { labels, comps };
}

/** Separable max filter: estimates the bright paper behind the ink. */
export function maxFilter(g, width, height, radius) {
  const tmp = new Float32Array(g.length), out = new Float32Array(g.length);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      let m = 0;
      for (let k = Math.max(0, x - radius); k <= Math.min(width - 1, x + radius); k += 1) m = Math.max(m, g[y * width + k]);
      tmp[y * width + x] = m;
    }
  }
  for (let x = 0; x < width; x += 1) {
    for (let y = 0; y < height; y += 1) {
      let m = 0;
      for (let k = Math.max(0, y - radius); k <= Math.min(height - 1, y + radius); k += 1) m = Math.max(m, tmp[k * width + x]);
      out[y * width + x] = m;
    }
  }
  return out;
}

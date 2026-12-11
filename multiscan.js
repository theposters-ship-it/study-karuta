/* まとめ読み取り: 1枚の写真に写った、たくさんの QR を読む。
 * ZXing 0.20.0 は、1枚の画像から1つしか読めないので、
 *  1. 写真を、重なりをもたせて細かい区画に分け（1x1, 2x2, 3x3, 4x4, 6x6）、
 *  2. 区画ごとに読んで、読めた QR の場所を白く塗りつぶし、もう一度読む
 * を繰り返す。読めた文字は重複をまとめて返す。 */
(function (root) {
  'use strict';

  function toGray(rgba, w, h) {
    const g = new Uint8ClampedArray(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) {
      g[i] = (rgba[j] * 299 + rgba[j + 1] * 587 + rgba[j + 2] * 114) / 1000;
    }
    return g;
  }

  function crop(gray, w, x0, y0, cw, ch) {
    const out = new Uint8ClampedArray(cw * ch);
    for (let y = 0; y < ch; y++) {
      const s = (y0 + y) * w + x0;
      out.set(gray.subarray(s, s + cw), y * cw);
    }
    return out;
  }

  function downscale(gray, w, h, k) {            // k 分の1（平均）
    const nw = Math.floor(w / k), nh = Math.floor(h / k), out = new Uint8ClampedArray(nw * nh);
    for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) {
      let sum = 0;
      for (let dy = 0; dy < k; dy++) for (let dx = 0; dx < k; dx++) sum += gray[(y * k + dy) * w + x * k + dx];
      out[y * nw + x] = sum / (k * k);
    }
    return { gray: out, w: nw, h: nh };
  }

  function decodeOne(Z, reader, hints, gray, w, h) {
    try {
      const src = new Z.RGBLuminanceSource(gray, w, h);
      const res = reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(src)), hints);
      return res;
    } catch (e) { return null; }
  }

  function bbox(points) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    points.forEach(p => { x0 = Math.min(x0, p.getX()); y0 = Math.min(y0, p.getY()); x1 = Math.max(x1, p.getX()); y1 = Math.max(y1, p.getY()); });
    return { x0, y0, x1, y1 };
  }

  /* 区画の中の QR を、塗りつぶしながら読めるだけ読む */
  function readRegion(Z, reader, hints, gray, w, h, found, stop) {
    for (let n = 0; n < 40; n++) {
      if (stop && stop()) return;
      const res = decodeOne(Z, reader, hints, gray, w, h);
      if (!res) return;
      const txt = res.getText();
      found.add(txt);
      const pts = res.getResultPoints() || [];
      if (!pts.length) return;
      const b = bbox(pts), s = Math.max(b.x1 - b.x0, b.y1 - b.y0, 6);
      const m = s * 0.3;                          // 検出点（ファインダの中心）の外側へ。QR の端までで止め、隣の QR を消さない
      const X0 = Math.max(0, Math.floor(b.x0 - m)), Y0 = Math.max(0, Math.floor(b.y0 - m));
      const X1 = Math.min(w, Math.ceil(b.x1 + m)), Y1 = Math.min(h, Math.ceil(b.y1 + m));
      for (let y = Y0; y < Y1; y++) gray.fill(255, y * w + X0, y * w + X1);
    }
  }

  function smooth(gray, w, h) {                  // 3x3 の平均（ノイズを減らす）
    const out = new Uint8ClampedArray(gray.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0, c = 0;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= h) continue;
        for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= w) continue; s += gray[yy * w + xx]; c++; } }
      out[y * w + x] = s / c;
    }
    return out;
  }

  function flat(gray) {                           // ほぼ真っ白・真っ黒の区画は、読む必要がない
    let lo = 255, hi = 0;
    for (let i = 0; i < gray.length; i += 7) { const v = gray[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    return hi - lo < 50;
  }

  /* image: { width, height, data(RGBA) }  戻り値: 読めた文字の配列（重複なし）
   * 区画の大きさを、QR の大きさの目安ごとに変えて（260〜1950px、半分ずつ重ねて）全体を読む。
   * opts.onProgress(done, total) / opts.shouldStop() */
  async function findCodes(Z, image, opts) {
    opts = opts || {};
    const reader = new Z.QRCodeReader();
    const hints = new Map(); hints.set(Z.DecodeHintType.TRY_HARDER, true);
    const W = image.width, H = image.height;
    const raw = toGray(image.data, W, H);
    const found = new Set();
    const sizes = [260, 390, 580, 870, 1300, 1950].filter(s => s < Math.max(W, H));
    sizes.push(0);                                  // 0 = 全体
    const jobs = [];
    sizes.forEach(S => {
      const tw = S ? Math.min(S, W) : W, th = S ? Math.min(S, H) : H;
      const sx = S ? Math.max(1, Math.floor(tw / 2)) : W, sy = S ? Math.max(1, Math.floor(th / 2)) : H;
      const xs = [], ys = [];
      for (let x = 0; ; x += sx) { xs.push(Math.min(x, W - tw)); if (x + tw >= W) break; }
      for (let y = 0; ; y += sy) { ys.push(Math.min(y, H - th)); if (y + th >= H) break; }
      ys.forEach(y => xs.forEach(x => jobs.push({ x, y, tw, th })));
    });
    // 1回目: そのまま。2回目: なめらかにしてから（ノイズやざらつきがある写真用）
    const passes = [raw, null];
    let n = 0, lastYield = Date.now(); const total = jobs.length * passes.length;
    for (let p = 0; p < passes.length; p++) {
      const base = passes[p] || smooth(raw, W, H);
      for (const j of jobs) {
        if (opts.shouldStop && opts.shouldStop()) return Array.from(found);
        const g = crop(base, W, j.x, j.y, j.tw, j.th);
        if (!flat(g)) readRegion(Z, reader, hints, g, j.tw, j.th, found, opts.shouldStop);
        n++;
        if (Date.now() - lastYield > 40) {           // 40ms ごとに画面へ戻し、「やめる」を受け付ける
          if (opts.onProgress) opts.onProgress(n, total);
          await new Promise(r => setTimeout(r, 0));
          lastYield = Date.now();
        }
      }
    }
    if (opts.onProgress) opts.onProgress(total, total);
    return Array.from(found);
  }

  const api = { findCodes: findCodes, _toGray: toGray };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.MultiScan = api;
})(typeof window !== 'undefined' ? window : this);

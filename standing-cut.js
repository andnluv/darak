/** DARAK — 그린 그림에서 배경 지우기 (v1.29.0).
 *
 * 그림을 한 가지 색 배경으로 그리게 한 다음, 가장자리에서 이어진 그 색만 지웁니다. 서버나 바깥 서비스에 그림을 보내지 않습니다.
 * 초록·파랑처럼 색이 뚜렷한 배경은 색이 섞인 정도로 투명도를 정해 머리카락 끝까지 남기고, 흰색·회색 배경은 색 차이로 지웁니다.
 */
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 위쪽과 양옆 가장자리에서 가장 많은 색. share는 그 색이 차지하는 몫이다(아래쪽은 인물이 닿으므로 보지 않는다). */
function backdrop(d, w, h) {
    const bins = new Map(), edge = [], band = Math.max(2, Math.round(Math.min(w, h) * .012));
    for (let y = 0; y < h * .75; y += 2) for (let x = 0; x < w; x += y < band ? 2 : x < band ? 1 : w - x > band + 1 ? w - band - x : 1) { const i = (y * w + x) * 4; if (d[i + 3] < 128) continue; edge.push(i); const k = (d[i] >> 4) << 8 | (d[i + 1] >> 4) << 4 | d[i + 2] >> 4; bins.set(k, (bins.get(k) || 0) + 1); }
    if (!edge.length) return null; const top = [...bins].sort((a, b) => b[1] - a[1])[0][0], c0 = [(top >> 8) * 16 + 8, (top >> 4 & 15) * 16 + 8, (top & 15) * 16 + 8]; let r = 0, g = 0, b = 0, n = 0;
    for (const i of edge) if (Math.hypot(d[i] - c0[0], d[i + 1] - c0[1], d[i + 2] - c0[2]) < 34) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    if (!n) return null; const c = [r / n, g / n, b / n]; let near = 0; for (const i of edge) if (Math.hypot(d[i] - c[0], d[i + 1] - c[1], d[i + 2] - c[2]) < 60) near++;
    return { c, share: near / edge.length };
}

/** @param {HTMLCanvasElement} canvas @param {number} strength 0~100, 클수록 더 지운다 @returns {{canvas:HTMLCanvasElement, ok:boolean, clear?:boolean, why?:string}} */
export function cutBackdrop(canvas, strength = 50) {
    const w = canvas.width, h = canvas.height, n = w * h, out = document.createElement('canvas'); out.width = w; out.height = h;
    const g = out.getContext('2d', { willReadFrequently: true }); g.drawImage(canvas, 0, 0); const img = g.getImageData(0, 0, w, h), d = img.data, bg = backdrop(d, w, h);
    { let clear = 0; for (let i = 3; i < d.length; i += 64) if (d[i] < 24) clear++; if (clear > d.length / 64 * .12) { for (let i = 3; i < d.length; i += 4) if (d[i] < 12) d[i] = 0; g.putImageData(img, 0, 0); return { canvas: out, ok: true, clear: true }; } } // 이미 투명한 그림: 옅은 얼룩만 걷어 낸다
    if (!bg || bg.share < .5) return { canvas: out, ok: false, why: '배경이 한 가지 색이 아니어서 지우지 못했습니다.' };
    const [kr, kg, kb] = bg.c, key = kg > kr && kg > kb ? 1 : kb > kr && kb > kg ? 2 : 0, ko = key === 1 ? Math.max(kr, kb) : key === 2 ? Math.max(kr, kg) : 0, kv = key === 1 ? kg : kb, chroma = key > 0 && kv - ko > 55, bias = (strength - 50) / 50;
    const amount = new Float32Array(n); // 1 = 배경 그대로, 0 = 인물
    if (chroma) { const span = kv - ko; for (let p = 0, i = 0; p < n; p++, i += 4) { const v = d[i + key], o = key === 1 ? Math.max(d[i], d[i + 2]) : Math.max(d[i], d[i + 1]); amount[p] = clamp((v - o) / span); } }
    else { const near = 14 + 12 * bias, far = 46 + 26 * bias; for (let p = 0, i = 0; p < n; p++, i += 4) amount[p] = 1 - step(near, far, Math.hypot(d[i] - kr, d[i + 1] - kg, d[i + 2] - kb)); }
    // 가장자리에서 이어진 배경. 색이 뚜렷한 배경은 머리카락 사이에 갇힌 조각도 지운다.
    const sure = chroma ? .72 - .16 * bias : .55, link = chroma ? .3 - .12 * bias : .5, state = new Uint8Array(n), queue = new Int32Array(n + 4); let head = 0, tail = 0;
    const seed = p => { if (!state[p] && amount[p] > link) { state[p] = 1; queue[tail++] = p; } };
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); } for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    if (chroma) for (let p = 0; p < n; p++) if (!state[p] && amount[p] > sure) { state[p] = 1; queue[tail++] = p; }
    const flood = () => { while (head < tail) { const p = queue[head++], x = p % w; if (x) seed(p - 1); if (x < w - 1) seed(p + 1); if (p >= w) seed(p - w); if (p < n - w) seed(p + w); } }; flood();
    // 지운 곳에서 한 칸씩 퍼지며 거리를 잰다(255 = 멀다)
    const spread = (dist, reach) => { let a = 0, b = 0; for (let p = 0; p < n; p++) if (state[p]) { dist[p] = 0; queue[b++] = p; } while (a < b) { const p = queue[a++], x = p % w, v = dist[p] + 1; if (v > reach) continue; for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && dist[q] === 255) { dist[q] = v; queue[b++] = q; } } return dist; };
    // 색이 뚜렷한 배경: 배경 가까이의 머리카락 틈은 색이 덜 뚜렷해도 지운다
    const wide = chroma ? spread(new Uint8Array(n).fill(255), Math.min(200, Math.round(Math.max(w, h) * .05))) : null;
    if (wide) { head = tail = 0; for (let p = 0; p < n; p++) if (!state[p] && wide[p] < 255 && amount[p] > .4 - .12 * bias) { state[p] = 1; queue[tail++] = p; } flood(); }
    // 지운 곳에서 몇 칸 안쪽까지만 반투명하게 다듬는다. 인물 안의 초록 눈이나 파란 옷은 건드리지 않는다.
    const dist = spread(new Uint8Array(n).fill(255), Math.max(2, Math.round(Math.max(w, h) / 420)));
    let kept = 0;
    for (let p = 0, i = 0; p < n; p++, i += 4) {
        const other = chroma ? Math.max(d[i], d[i + (key === 1 ? 2 : 1)]) : 0;
        if (dist[p] === 255) { kept++; if (wide && wide[p] < 255 && d[i + key] > other) d[i + key] = other + (d[i + key] - other) * .05; continue; } const lo = chroma ? .06 - .05 * bias : .02, hi = chroma ? .9 - .25 * bias : .98, bgPart = step(lo, hi, amount[p]), a = state[p] && amount[p] > sure ? 0 : 1 - bgPart;
        if (a > .02) { // 배경색이 섞인 만큼 되돌린다
            const m = chroma ? amount[p] : 1 - a; for (let c = 0; c < 3; c++) d[i + c] = Math.max(0, Math.min(255, (d[i + c] - bg.c[c] * m) / Math.max(.18, 1 - m)));
            if (chroma) d[i + key] = Math.min(d[i + key], key === 1 ? (d[i] + d[i + 2]) / 2 + 4 : Math.max(d[i], d[i + 1]) + 8);
        }
        d[i + 3] = Math.round(d[i + 3] * (a < .04 ? 0 : a)); if (a > .5) kept++;
    }
    // 따로 떨어진 작은 부스러기 지우기
    const mark = new Uint8Array(n), limit = kept * .004; for (let s = 0; s < n; s++) { if (mark[s] || d[s * 4 + 3] < 24) continue; head = 0; tail = 0; queue[tail++] = s; mark[s] = 1; while (head < tail) { const p = queue[head++], x = p % w; for (const q of [x ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) if (q >= 0 && q < n && !mark[q] && d[q * 4 + 3] >= 24) { mark[q] = 1; queue[tail++] = q; } } if (tail < limit) for (let k = 0; k < tail; k++) d[queue[k] * 4 + 3] = 0; }
    g.putImageData(img, 0, 0); const part = kept / n;
    return part < .04 ? { canvas: out, ok: false, why: '인물까지 지워졌습니다. 세기를 낮춰 보세요.' } : part > .93 ? { canvas: out, ok: false, why: '배경을 찾지 못했습니다.' } : { canvas: out, ok: true };
}

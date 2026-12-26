/** DARAK — 색이 있는 장식 그림에 컬러칩 강조색 입히기 (v1.22.0).
 *
 * 어드벤트 하우스의 분홍 지붕·덧창, 십자수의 빨간 실, 크리스마스 카드의 빨간 체크는 선 그림이 아니라 색이 칠해진 그림이라 CSS 마스크로는 색을 바꿀 수 없습니다.
 * 그림의 색 가운데 기본 강조색 계열만 골라 새 강조색 쪽으로 옮기고, 초록 잎·노란 불빛·눈·종이는 그대로 둡니다.
 * 기본 강조색이면 아무것도 하지 않으므로 원래 그림이 그대로 나옵니다.
 */

// base: 그림을 그릴 때 쓴 강조색 · hue: 옮길 색의 중심 색상각 · maxChroma: 이보다 진한 색(빨간 리본 등)은 남겨 둠 · light: 밝기를 따라가는 한도
const ART = {
    advent: { base: '#C2586C', hue: 12, maxChroma: .14, light: .05, vars: ['--ah-rl', '--ah-rm', '--ah-rr', '--ah-dorm', '--ah-pil', '--ah-fr', '--ah-win'] },
    xstitch: { base: '#B3232D', hue: 24, maxChroma: 1, light: .14, vars: ['--x-bd', '--x-or', '--x-co', '--x-co2', '--x-co3', '--x-co4', '--x-ln', '--x-nr', '--x-lab', '--x-pat', '--x-needle'] },
    // all: 색을 가려 옮기지 않고 아래 TONES 표대로 통째로 바꿔 칠한다(ST.exe · 레이스 룸).
    dotsim: { base: '#C2698F', all: true, light: .1, vars: ['--dw-icons', '--dw-btn', '--dw-pet'] },
    lace: { base: '#5570BF', all: true, light: .1, vars: ['--dv-room', '--dv-frame', '--dv-lace', '--dv-ribbon', '--dv-charm', '--dv-plaque'] },
    xcard: { base: '#C2302B', hue: 28, maxChroma: 1, light: .1, vars: ['--xc-r', '--xc-ru', '--xc-s'] },
};
// 두 도트 테마의 그림은 명암 열한 단계로만 그려져 있다. 컬러칩은 같은 단계의 색으로 하나씩 바꿔 칠한다(어두운 쪽부터). 그래서 팔레트의 명도와 채도가 그대로 나온다.
const TONES = {
    // ST.exe
    '#C2698F': '5A4A55 806A78 A98096 CF8FAE E6A6C2 F2B8D0 F6CADB FAD9E6 FDE7EF FFF4F8 FFFFFF', // 솜사탕
    '#7A6699': '2D2A45 4A4668 6E6987 8A7BA0 9F8CB0 B29FBC C6B3C8 D7CBD1 E4DCDD F0E8E8 FFFFFF', // 라일락
    '#5F76C4': '343C5E 4E5A8C 6B7CBE 8CA2E4 A3B9F8 B6CCFE C1D3FE CCDBFD D7E3FC EDF2FB FFFFFF', // 페리윙클
    '#3F8A68': '28463A 3F6B59 52987A 74C69D 88CFAB 95D5B2 A9DDBF B7E4C7 D8F3DC EDFAEF FFFFFF', // 민트
    // 레이스 룸
    '#5570BF': '1F2B57 364A8C 5570BF 7C9AE8 9AB6FB ABC4FF B6CCFE CCDBFD D7E3FC EDF2FB FFFFFF', // 페리윙클
    '#0077B6': '03045E 023E8A 0077B6 0096C7 00B4D8 48CAE4 90E0EF ADE8F4 CAF0F8 E8F9FC FFFFFF', // 오션
    '#40916C': '081C15 1B4332 2D6A4F 40916C 52B788 74C69D 95D5B2 B7E4C7 D8F3DC EDFAEF FFFFFF', // 민트
    '#B9375E': '522E38 602437 8A2846 B9375E E05780 FF7AA2 FF9EBB FFC2D4 FFE0E9 FFF1F5 FFFFFF', // 로즈우드
};
const HEX = /^#[0-9a-f]{6}$/i;
const cache = new Map();
let applied = [], wanted = '', timer = null;

const toLinear = new Float32Array(256);
for (let i = 0; i < 256; i++) { const v = i / 255; toLinear[i] = v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }
const toByte = v => { v = Math.min(1, Math.max(0, v)); return Math.round(255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055)); };
function oklab(r, g, b) {
    r = toLinear[r]; g = toLinear[g]; b = toLinear[b];
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
}
function rgb(L, a, b) {
    const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3;
    return [toByte(4.0767416621 * l - 3.3077115913 * m + .2309699292 * s), toByte(-1.2684380046 * l + 2.6097574011 * m - .3413193965 * s), toByte(-.0041960863 * l - .7034186147 * m + 1.707614701 * s)];
}
const lch = hex => { const [L, a, b] = oklab(...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))); return [L, Math.hypot(a, b), Math.atan2(b, a)]; };
const fade = (x, from, to) => { const t = Math.min(1, Math.max(0, (x - from) / (to - from))); return 1 - t * t * (3 - 2 * t); };

/** 색표를 쓰는 PNG의 색표만 바꾼다. 화면(캔버스)을 거치지 않아 브라우저의 색 보정에 흔들리지 않고 바로 끝난다. */
function repaint(source, base, accent) {
    const from = TONES[base].split(' '), to = TONES[accent.toUpperCase()]?.split(' '), num = h => parseInt(h, 16);
    const [, C0, h0] = lch(base), [, C1, h1] = lch(accent), k = Math.min(1.4, C1 / C0), cos = Math.cos(h1 - h0) * k, sin = Math.sin(h1 - h0) * k;
    // 직접 고른 강조색은 기본 팔레트의 색조를 돌리고 채도를 맞춘다
    const spin = n => { const [L, a, b] = oklab(n >> 16, n >> 8 & 255, n & 255), [r, g, bl] = rgb(L, a * cos - b * sin, a * sin + b * cos); return r << 16 | g << 8 | bl; };
    const map = new Map(from.map((h, i) => [num(h), to ? num(to[i]) : spin(num(h))]));
    const [head, body] = source.split(','), bytes = Uint8Array.from(atob(body), c => c.charCodeAt(0)), view = new DataView(bytes.buffer);
    for (let at = 8; at < bytes.length;) {
        const size = view.getUint32(at), end = at + 8 + size;
        if (view.getUint32(at + 4) === 0x504C5445) { // PLTE
            for (let i = at + 8; i < end; i += 3) { const v = map.get(bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2]); if (v !== undefined) { bytes[i] = v >> 16; bytes[i + 1] = v >> 8 & 255; bytes[i + 2] = v & 255; } }
            let crc = -1; for (let i = at + 4; i < end; i++) { crc ^= bytes[i]; for (let n = 0; n < 8; n++) crc = crc & 1 ? crc >>> 1 ^ 0xEDB88320 : crc >>> 1; }
            view.setUint32(end, ~crc >>> 0); break;
        }
        at = end + 4;
    }
    let out = ''; for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return `url("${head},${btoa(out)}")`;
}
function recolor(data, art, accent) {
    const [L0, C0, h0] = lch(art.base), [L1, C1, h1] = lch(accent);
    const turn = h1 - h0, ratio = Math.min(1.4, C1 / C0), dL = Math.min(art.light, Math.max(-art.light, L1 - L0)), center = art.hue * Math.PI / 180;
    for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3] || data[i] - data[i + 1] < 6) continue; // 붉은 기가 없는 칸(잎·눈·종이)은 건너뜀
        const [L, a, b] = oklab(data[i], data[i + 1], data[i + 2]), C = Math.hypot(a, b), h = Math.atan2(b, a);
        const off = Math.abs(((h - center + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
        const w = fade(off, .42, .72) * fade(C, art.maxChroma, art.maxChroma + .03);
        if (w <= 0) continue;
        const c = C * ratio, l = L + dL * Math.min(1, C / C0), A = c * Math.cos(h + turn), B = c * Math.sin(h + turn);
        [data[i], data[i + 1], data[i + 2]] = rgb(L + (l - L) * w, a + (A - a) * w, b + (B - b) * w);
    }
}
async function paint(source, art, accent) {
    if (art.all) return repaint(source, art.base, accent);
    const img = new Image(); img.src = source; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const pixels = g.getImageData(0, 0, canvas.width, canvas.height); recolor(pixels.data, art, accent); g.putImageData(pixels, 0, 0);
    return `url("${canvas.toDataURL('image/webp', .92)}")`;
}
function clear() { for (const name of applied) document.documentElement.style.removeProperty(name); applied = []; }

async function run(key, theme, accent) {
    const art = ART[theme], root = document.documentElement;
    let set = cache.get(key);
    if (!set) {
        // 테마 CSS가 아직 오는 중이면 잠깐 기다립니다.
        const read = () => { const style = getComputedStyle(root); return art.vars.map(name => style.getPropertyValue(name).trim()); };
        clear();
        let sources = read();
        for (let i = 0; i < 40 && !sources.every(Boolean); i++) { await new Promise(done => setTimeout(done, 150)); if (wanted !== key) return; sources = read(); }
        set = [];
        for (const [i, value] of sources.entries()) {
            const data = value.match(/^url\(["']?(data:image\/[^"')]+)["']?\)$/);
            if (data) set.push([art.vars[i], await paint(data[1], art, accent)]);
            if (wanted !== key) return;
        }
        remember(key, set);
    }
    apply(set);
}
function remember(key, set) { if (cache.size > 5) cache.delete(cache.keys().next().value); cache.set(key, set); }
function apply(set) { clear(); for (const [name, value] of set) { document.documentElement.style.setProperty(name, value); applied.push(name); } }
const keyOf = (theme, accent) => { const art = Object.hasOwn(ART, theme || '') ? ART[theme] : null; return art && HEX.test(accent || '') && accent.toUpperCase() !== art.base ? `${theme}|${accent.toUpperCase()}` : ''; };

/** 테마를 바꾸기 전에 그 테마의 장식 그림을 미리 칠해 둡니다. css()는 테마 CSS 글 전체를 돌려줍니다. */
export async function prepareArtTint(theme, accent, css) {
    const key = keyOf(theme, accent);
    if (!key || cache.has(key)) return;
    const art = ART[theme], text = await css(), set = [];
    for (const name of art.vars) {
        const at = text.match(new RegExp(`${name}:\\s*url\\(["']?(data:image/[^"')]+)`));
        if (at) set.push([name, await paint(at[1], art, accent)]);
    }
    if (set.length === art.vars.length) remember(key, set);
}

/** 고른 테마의 장식 그림을 강조색에 맞춥니다. 대상 테마가 아니거나 기본 강조색이면 원래 그림으로 되돌립니다. */
export function syncArtTint(theme, accent) {
    const key = keyOf(theme, accent);
    if (key === wanted) return;
    wanted = key; clearTimeout(timer);
    if (!key) { clear(); return; }
    if (cache.has(key)) { apply(cache.get(key)); return; }
    if (ART[theme].all && Object.hasOwn(TONES, accent.toUpperCase())) { // 컬러칩은 기다리지 않고 그 자리에서 바꾼다
        clear();
        const art = ART[theme], style = getComputedStyle(document.documentElement), found = art.vars.map(name => style.getPropertyValue(name).trim().match(/^url\(["']?(data:image\/png[^"')]+)["']?\)$/)?.[1]);
        if (found.every(Boolean)) { const set = found.map((source, i) => [art.vars[i], repaint(source, art.base, accent)]); remember(key, set); apply(set); return; }
    }
    if (applied.length && !applied[0].startsWith(ART[theme].vars[0].slice(0, 4))) clear();
    // 색을 끌어 고르는 동안에는 멈춘 뒤에 한 번만 칠합니다.
    timer = setTimeout(() => run(key, theme, accent).catch(error => console.warn('[DARAK] 장식 그림 색을 바꾸지 못했습니다', error)), 120);
}

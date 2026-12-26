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
    // all: 한 색으로 그린 그림이라 색을 가리지 않고 통째로 옮긴다(도트 미연시).
    dotsim: { base: '#6478AC', all: true, light: .1, vars: ['--dv-wall', '--dv-room', '--dv-frame', '--dv-lace', '--dv-ribbon', '--dv-charm', '--dv-cloud', '--dv-star', '--dv-hand', '--dv-plaque', '--dv-pulse'] },
    xcard: { base: '#C2302B', hue: 28, maxChroma: 1, light: .1, vars: ['--xc-r', '--xc-ru', '--xc-s'] },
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

function recolor(data, art, accent) {
    const [L0, C0, h0] = lch(art.base), [L1, C1, h1] = lch(accent);
    const turn = h1 - h0, ratio = Math.min(1.4, C1 / C0), dL = Math.min(art.light, Math.max(-art.light, L1 - L0)), center = art.hue * Math.PI / 180;
    for (let i = 0; i < data.length; i += 4) {
        if (!data[i + 3] || !art.all && data[i] - data[i + 1] < 6) continue; // 붉은 기가 없는 칸(잎·눈·종이)은 건너뜀
        const [L, a, b] = oklab(data[i], data[i + 1], data[i + 2]), C = Math.hypot(a, b), h = Math.atan2(b, a);
        const off = Math.abs(((h - center + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
        const w = art.all ? 1 : fade(off, .42, .72) * fade(C, art.maxChroma, art.maxChroma + .03);
        if (w <= 0) continue;
        const c = C * ratio, l = L + dL * Math.min(1, C / C0), A = c * Math.cos(h + turn), B = c * Math.sin(h + turn);
        [data[i], data[i + 1], data[i + 2]] = rgb(L + (l - L) * w, a + (A - a) * w, b + (B - b) * w);
    }
}
async function paint(source, art, accent) {
    const img = new Image(); img.src = source; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = img.naturalWidth; canvas.height = img.naturalHeight;
    const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const pixels = g.getImageData(0, 0, canvas.width, canvas.height); recolor(pixels.data, art, accent); g.putImageData(pixels, 0, 0);
    return `url("${art.all ? canvas.toDataURL('image/png') : canvas.toDataURL('image/webp', .92)}")`;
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
    if (applied.length && !applied[0].startsWith(ART[theme].vars[0].slice(0, 4))) clear();
    // 색을 끌어 고르는 동안에는 멈춘 뒤에 한 번만 칠합니다.
    timer = setTimeout(() => run(key, theme, accent).catch(error => console.warn('[DARAK] 장식 그림 색을 바꾸지 못했습니다', error)), 120);
}

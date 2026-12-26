/** DARAK — 홀로그램 98의 짝색 (v1.27.0).
 * 해와 하늘은 강조색에서 이 색으로 번진다. 기본 칩은 정해 둔 짝을 쓰고, 직접 고른 강조색은 색상환에서 돌려 만든다.
 */
const KNOWN = {
    holo: { '#6CCBC8': '#EF9AC2', '#A9A0FF': '#74D2EA', '#FF8FBF': '#6E8BFF', '#B9CDF2': '#6C86D6' },
};
// turn: 돌릴 각도 · s: 채도 · l: 밝기 범위
const RULE = { holo: { turn: 150, s: .72, l: [.68, .78] } };

/** @returns {string|null} 짝색이 없는 테마면 null */
export function pairOf(theme, accent) {
    if (!Object.hasOwn(RULE, theme || '') || !/^#[0-9a-f]{6}$/i.test(accent || '')) return null;
    const known = KNOWN[theme][accent.toUpperCase()]; if (known) return known;
    const { turn, s, l: [lo, hi] } = RULE[theme], c = [1, 3, 5].map(i => parseInt(accent.slice(i, i + 2), 16) / 255), max = Math.max(...c), min = Math.min(...c), d = max - min, [r, g, b] = c;
    const hex = v => '#' + v.map(x => Math.round(255 * x).toString(16).padStart(2, '0')).join('').toUpperCase();
    if (d < .08) return hex(c.map(x => x * .68)); // 무채색에 가까우면 짝도 무채색
    const h = ((max === r ? (g - b) / d : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 + turn + 360) % 360, L = Math.min(hi, Math.max(lo, (max + min) / 2)), a = s * Math.min(L, 1 - L);
    return hex([0, 8, 4].map(n => { const k = (n + h / 30) % 12; return L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }));
}

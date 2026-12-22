/** DARAK — 고른 테마의 CSS만 불러오기 (v1.21.3).
 *
 * 새 테마들은 장식 이미지가 커서(전체 CSS의 약 2/3) css/themes/<테마>.css로 나눠 두고, 고른 테마의 파일만 불러옵니다.
 * style.css의 @import 순서가 곧 우선순위라서, <link>를 맨 뒤에 붙이지 않고 원래 있던 자리에 @import 규칙을 끼워 넣습니다.
 */

// 테마 → 바로 앞에 와야 하는 파일
const AFTER = {
    mukun: '78-themes-v1.17', yuanchuang: '78-themes-v1.17', najeon: '78-themes-v1.17', onebit: '78-themes-v1.17', neon: '78-themes-v1.17', yeobaek: '78-themes-v1.17',
    stamp: '80-reply-pair', journal: '80-reply-pair', mirror: '80-reply-pair', veil: '80-reply-pair', nightcap: '80-reply-pair', xstitch: '80-reply-pair', advent: '80-reply-pair', xcard: '80-reply-pair',
    instant: '80-reply-pair', film: '80-reply-pair', digicam: '80-reply-pair', viewfinder: '80-reply-pair',
    hkplate: '80-reply-pair', hkprint: '80-reply-pair',
};
const LINK_ID = 'ttk-theme-css';
const ENTRY = new URL('./style.css', import.meta.url).pathname;
let wanted = null;

const pathOf = href => { try { return new URL(href, document.baseURI).pathname; } catch { return ''; } };
const entryLink = () => [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => pathOf(l.href) === ENTRY);
const isTheme = rule => /css\/themes\/[\w-]+\.css/.test(rule.href || '');

function place(sheet, theme) {
    const has = i => sheet.cssRules[i].href?.includes(`css/themes/${theme}.css`);
    let found = false;
    for (let i = sheet.cssRules.length - 1; i >= 0; i--) {
        if (!isTheme(sheet.cssRules[i])) continue;
        if (theme && !found && has(i)) found = true; else sheet.deleteRule(i);
    }
    if (!theme || found) return;
    const at = [...sheet.cssRules].findIndex(r => r.href?.includes(AFTER[theme]));
    if (at < 0) throw Error('style.css에서 끼워 넣을 자리를 찾지 못했습니다');
    sheet.insertRule(`@import url("${new URL(`./css/themes/${theme}.css`, import.meta.url).href}");`, at + 1);
}
function fallback(theme) {
    let link = document.getElementById(LINK_ID);
    if (!theme) { link?.remove(); return; }
    if (!link) { link = document.createElement('link'); link.id = LINK_ID; link.rel = 'stylesheet'; document.head.append(link); }
    const href = new URL(`./css/themes/${theme}.css`, import.meta.url).href;
    if (link.href !== href) link.href = href;
}
function sync() {
    const entry = entryLink();
    // 확장 스크립트가 style.css보다 먼저 준비될 수 있습니다. 그때는 style.css가 다 온 뒤에 넣습니다.
    if (entry && !entry.sheet) { entry.addEventListener('load', sync, { once: true }); return; }
    try { place(entry.sheet, wanted); fallback(null); }
    catch (error) { console.warn('[DARAK] 테마 CSS를 순서대로 넣지 못해 맨 뒤에 붙입니다', error); fallback(wanted); }
}

/** 고른 테마의 CSS를 불러오고 다른 테마의 CSS는 뺍니다. 따로 파일이 없는 테마(페이퍼 등)나 null이면 모두 뺍니다. */
export function syncThemeCss(theme) {
    const next = Object.hasOwn(AFTER, theme || '') ? theme : null;
    if (next === wanted) return;
    wanted = next; sync();
}

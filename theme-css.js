/** DARAK — 고른 테마의 CSS만 불러오기 (v1.21.3, 바꾸는 방식은 v1.22.3에서 다시 만듦).
 *
 * 장식 이미지가 큰 테마는 css/themes/<테마>.css로 나눠 두고, 고른 테마의 파일만 화면에 붙입니다.
 * 바꿀 때는 새 테마의 CSS를 이전 테마 옆에 먼저 붙여 두고, 다 준비되면 이전 것을 뺍니다. 테마 파일의 규칙은 모두 자기 테마 이름이
 * 붙은 화면에만 걸리므로 둘이 잠깐 함께 있어도 화면은 그대로입니다.
 * style.css에 @import를 끼워 넣지 않는 까닭: 그 파일을 받는 동안 브라우저가 style.css 전체를 빼 버려 원래 SillyTavern 화면이 드러납니다.
 */

// 테마 → 바로 앞에 와야 하는 파일. style.css의 @import 순서가 곧 우선순위입니다.
const AFTER = {
    mukun: '78-themes-v1.17', yuanchuang: '78-themes-v1.17', najeon: '78-themes-v1.17', onebit: '78-themes-v1.17', neon: '78-themes-v1.17', yeobaek: '78-themes-v1.17',
    stamp: '80-reply-pair', journal: '80-reply-pair', mirror: '80-reply-pair', veil: '80-reply-pair', nightcap: '80-reply-pair', xstitch: '80-reply-pair', advent: '80-reply-pair', xcard: '80-reply-pair',
    instant: '80-reply-pair', film: '80-reply-pair', digicam: '80-reply-pair', viewfinder: '80-reply-pair',
    hkplate: '80-reply-pair', hkprint: '80-reply-pair', dotsim: '80-reply-pair', lace: '80-reply-pair', circuit: '80-reply-pair', holo: '80-reply-pair',
};
const ATTR = 'data-ttk-theme-css', FONT_ATTR = 'data-ttk-theme-font';
const ENTRY = new URL('./style.css', import.meta.url).pathname;
const RETRY_AFTER = 5000;
const files = new Map(); // 테마 → 받은 파일 { url, text(), fonts, links }의 Promise
const nodes = new Map(); // 테마 → 문서에 붙인 <style> { node, ready, promise }
const failedAt = new Map();

const themeUrl = theme => new URL(`./css/themes/${theme}.css`, import.meta.url).href;
const pathOf = href => { try { return new URL(href, document.baseURI).pathname; } catch { return ''; } };
const entryLink = () => [...document.querySelectorAll('link[rel="stylesheet"]')].find(l => pathOf(l.href) === ENTRY);
export const hasThemeFile = theme => Object.hasOwn(AFTER, theme || '');

/** 테마 파일을 한 번만 받아 둡니다. 다시 고를 때 서버에 묻지 않도록 받은 내용을 그대로 들고 있습니다. */
function fetchTheme(theme, priority) {
    if (!files.has(theme)) {
        const job = (async () => {
            const response = await fetch(themeUrl(theme), priority ? { priority } : undefined);
            if (!response.ok) throw Error(`${theme}.css ${response.status}`);
            const text = await response.text();
            // 웹폰트 목록은 따로 붙입니다. 안에 두면 글꼴 서버가 느릴 때 테마 전체가 늦어집니다.
            const links = [], css = text.replace(/@import url\("(https:[^"]+)"\);/g, (_, href) => { links.push(href); return ''; });
            const fonts = new Set([...css.matchAll(/@font-face\s*\{[^}]*?font-family:\s*["']?([^;"'}]+)/g)].map(m => m[1].trim()));
            for (const href of links) for (const [, name] of href.matchAll(/family=([^&:]+)/g)) fonts.add(decodeURIComponent(name.replaceAll('+', ' ')));
            const blob = new Blob([css], { type: 'text/css' });
            return { url: URL.createObjectURL(blob), text: () => blob.text(), links, fonts: [...fonts] };
        })();
        job.catch(() => files.delete(theme));
        files.set(theme, job);
    }
    return files.get(theme);
}
// 바로 앞에 와야 하는 파일보다 뒤에 있는 공통 파일은 테마 뒤에 한 번 더 붙여 원래 순서를 지킵니다.
function tailOf(theme, entry) {
    const hrefs = [...entry.sheet.cssRules].map(r => r.href && new URL(r.href, entry.href).href).filter(Boolean);
    const at = hrefs.findIndex(h => h.includes(AFTER[theme]));
    if (at < 0) console.warn('[DARAK] style.css에서 테마 CSS의 자리를 찾지 못해 맨 뒤에 붙입니다');
    return at < 0 ? [] : hrefs.slice(at + 1);
}
const tails = new Map();
function fetchTail(href) {
    if (!tails.has(href)) {
        const job = fetch(href).then(r => { if (!r.ok) throw Error(`${href} ${r.status}`); return r.blob(); }).then(b => URL.createObjectURL(new Blob([b], { type: 'text/css' }))).catch(() => href);
        tails.set(href, job);
    }
    return tails.get(href);
}
async function tailUrls(theme, entry) {
    try { return entry?.sheet ? await Promise.all(tailOf(theme, entry).map(fetchTail)) : []; }
    catch (error) { console.warn('[DARAK] style.css의 순서를 읽지 못했습니다', error); return []; }
}
const loaded = link => new Promise(done => { for (const type of ['load', 'error']) link.addEventListener(type, () => done(), { once: true }); });
const usable = node => { try { return [...node.sheet.cssRules].every(rule => rule.styleSheet.cssRules.length > 0); } catch { return false; } };
// @import를 모두 받은 <style>을 돌려줍니다. load를 알리지 않는 브라우저에서도 멈추지 않게 내용이 읽히는지도 함께 봅니다.
async function mount(theme, urls, entry, slot) {
    const node = document.createElement('style');
    node.setAttribute(ATTR, theme);
    node.textContent = urls.map(url => `@import url("${url}");`).join('\n');
    slot.node = node;
    const event = loaded(node);
    // style.css 바로 뒤, 지금 보이는 테마의 앞에 둡니다. 두 테마가 같은 글꼴 이름을 쓰면 뒤에 있는 지금 테마의 것이 보입니다.
    if (entry) entry.after(node); else document.head.append(node);
    let timer;
    await Promise.race([event, new Promise(done => { let left = 80; timer = setInterval(() => { if (usable(node) || !--left) done(); }, 250); })]);
    clearInterval(timer);
    if (usable(node)) return;
    node.remove(); throw Error(`${theme}.css를 붙이지 못했습니다`);
}

async function attach(theme, slot) {
    const file = await fetchTheme(theme);
    const entry = entryLink();
    // 확장 스크립트가 style.css보다 먼저 준비될 수 있습니다.
    if (entry && !entry.sheet) await new Promise(done => { entry.addEventListener('load', done, { once: true }); entry.addEventListener('error', done, { once: true }); });
    const tail = await tailUrls(theme, entry);
    if (nodes.get(theme) !== slot) return null; // 받는 사이 디자인을 껐거나 다른 테마로 정해졌습니다.
    const webfonts = file.links.map(href => {
        const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = href; link.setAttribute(FONT_ATTR, theme);
        const settled = loaded(link); document.head.append(link); return settled;
    });
    try { await mount(theme, [file.url, ...tail], entry, slot); }
    catch (error) {
        if (nodes.get(theme) !== slot) return null;
        console.warn('[DARAK] 받아 둔 테마 CSS를 쓰지 못해 원래 주소로 붙입니다', error);
        await mount(theme, [themeUrl(theme), ...tailOf(theme, entry || { sheet: { cssRules: [] } })], entry, slot);
    }
    return { ...file, webfonts: Promise.all(webfonts) };
}
function detach(theme) {
    nodes.get(theme)?.node?.remove(); nodes.delete(theme);
    document.head.querySelectorAll(`[${FONT_ATTR}="${theme}"]`).forEach(n => n.remove());
}

/** 테마를 지금 바로 보여 줄 수 있는지. 따로 파일이 없는 테마(페이퍼 등)는 늘 준비되어 있습니다. */
export const themeReady = theme => !hasThemeFile(theme) || nodes.get(theme)?.ready === true;
/** 방금 받기에 실패했는지. 실패한 뒤 잠깐은 다시 받지 않습니다. */
export const themeFailed = theme => Date.now() - (failedAt.get(theme) || -Infinity) < RETRY_AFTER;

/** 테마 CSS를 받아 화면 뒤에서 붙여 둡니다. extra(file)는 바꾸기 전에 함께 준비할 일(글꼴·장식 그림 색)입니다. */
export function prepareTheme(theme, extra) {
    if (themeReady(theme)) return Promise.resolve();
    let slot = nodes.get(theme);
    if (!slot) {
        slot = { node: null, ready: false, promise: null }; nodes.set(theme, slot);
        slot.promise = attach(theme, slot).then(async file => {
            if (nodes.get(theme) !== slot) return;
            await extra?.(file);
            slot.ready = true; failedAt.delete(theme);
        }).catch(error => {
            if (nodes.get(theme) === slot) detach(theme);
            failedAt.set(theme, Date.now()); throw error;
        });
    }
    return slot.promise;
}
/** keep에 적은 테마의 CSS만 남기고 모두 뺍니다. */
export function keepThemeCss(...keep) { for (const theme of [...nodes.keys()]) if (!keep.includes(theme)) detach(theme); }

let prefetching = false;
/** 나머지 테마 파일을 한 번에 하나씩, 화면이 한가할 때 받아 둡니다. 화면에 붙이지는 않습니다. wait()가 참이면 쉬었다가 이어 받습니다. */
export async function prefetchThemes({ first = [], allowed = () => true, wait = () => false } = {}) {
    if (prefetching) return;
    prefetching = true;
    const idle = () => new Promise(done => globalThis.requestIdleCallback ? requestIdleCallback(done, { timeout: 4000 }) : setTimeout(done, 300));
    try {
        let misses = 0;
        for (const theme of new Set([...first, ...Object.keys(AFTER)])) {
            if (!hasThemeFile(theme) || files.has(theme)) continue;
            while (allowed() && (document.hidden || wait())) await new Promise(done => setTimeout(done, 1000));
            await idle();
            if (!allowed()) return;
            try { await fetchTheme(theme, 'low'); await tailUrls(theme, entryLink()); misses = 0; } catch { if (++misses >= 2) return; } // 연결이 끊겼으면 그만두고, 고를 때 다시 받습니다.
        }
    } finally { prefetching = false; }
}

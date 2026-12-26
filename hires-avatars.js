/** DARAK — 원본 크기 프로필 사진 (v1.17.1).
 *
 * SillyTavern shows message avatars as small thumbnails (/thumbnail?type=avatar|persona&file=…, 96px
 * wide by default). Every theme draws the picture larger than that, so it looks blurry. While on, each
 * thumbnail avatar gets a srcset that points at the full-size file. `src` is left alone, so the
 * profile-picture feature (avatars.js) and SillyTavern still read and write it as before; a picture
 * they set that is not a thumbnail gets no srcset. If the full-size file fails to load, the srcset is
 * dropped and the thumbnail shows again.
 */
const IMG = '.mesAvatarWrapper :is(.avatar,.ttk-persona-frame) img';
let mo = null;

export function fullUrl(src) {
    if (!src || !src.includes('/thumbnail')) return '';
    let u; try { u = new URL(src, location.href); } catch { return ''; }
    if (u.origin !== location.origin || !/\/thumbnail$/.test(u.pathname)) return '';
    const file = u.searchParams.get('file'), type = u.searchParams.get('type');
    if (!file) return '';
    if (type === 'avatar') return `/characters/${encodeURIComponent(file)}`;
    if (type === 'persona') return `/User%20Avatars/${encodeURIComponent(file)}`;
    return '';
}
/** 화면에 실제로 보이는 사진의 주소. 사진을 배경으로 한 번 더 그리는 장식(네온 색수차 · 거울 반사 · 디카 액정)이 같은 그림을 쓰게 한다. */
export function shownUrl(img) {
    const src = img?.getAttribute('src') || img?.currentSrc || '';
    return mo && img && img.dataset.ttkHiresFailed !== src && fullUrl(src) || src;
}
function onError(e) { const img = e.currentTarget; if (img.dataset.ttkHires !== undefined) { img.dataset.ttkHiresFailed = img.getAttribute('src') || ''; drop(img); } }
function drop(img) { if (img.dataset.ttkHires === undefined) return; img.removeAttribute('srcset'); delete img.dataset.ttkHires; }
function fix(img) {
    const src = img.getAttribute('src') || '', full = fullUrl(src);
    if (!full || img.dataset.ttkHiresFailed === src) { drop(img); return; }
    if (img.dataset.ttkHires === full) return;
    if (img.dataset.ttkHires === undefined && img.hasAttribute('srcset')) return; // someone else's srcset
    if (!img.dataset.ttkHiresErr) { img.dataset.ttkHiresErr = '1'; img.addEventListener('error', onError); }
    img.dataset.ttkHires = full; img.setAttribute('srcset', full);
}
function scan(root) { if (root.matches?.(IMG)) fix(root); root.querySelectorAll?.(IMG).forEach(fix); }

export function syncHiresAvatars(on) {
    const chat = document.getElementById('chat');
    if (!on || !chat) {
        mo?.disconnect(); mo = null;
        document.querySelectorAll('img[data-ttk-hires]').forEach(drop);
        return;
    }
    if (!mo) {
        mo = new MutationObserver(recs => {
            for (const r of recs) {
                if (r.type === 'attributes') { if (r.target.matches?.(IMG)) fix(r.target); }
                else for (const n of r.addedNodes) if (n.nodeType === 1) scan(n);
            }
        });
        mo.observe(chat, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
    }
    scan(chat);
}

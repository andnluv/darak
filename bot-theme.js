/** DARAK — 봇마다 저장한 테마 (v1.23.0).
 *
 * 사용자가 「이 봇만」으로 저장한 봇(또는 그룹)에서만 테마와 색을 바꿔 보여 줍니다. 저장하지 않은 봇은 공통 테마를 씁니다.
 * 저장하는 것은 테마와 그 테마의 색(컬러칩·대사 색·형광펜·그라데이션)뿐이고, 글꼴·글자 크기·사진 크기 같은 나머지는 공통입니다.
 * 공통 디자인(settings.design)은 바꾸지 않고, 화면에 적용할 때만 겹쳐 씁니다.
 */
import { applyPreset, normalizeDesign, normalizePreset, presetFromDesign } from './design.js';

export const BOT_THEME_MAX = 300;
const LOOK_KEYS = ['theme', 'nightcap', 'palettes', 'dialogueColors', 'markerColors', 'markerStrength', 'gradients'];
const STYLES = ['club', 'pub', 'late'];

export function botKey(ctx) {
    if (!ctx) return '';
    if (ctx.groupId != null && ctx.groupId !== '') return `group:${ctx.groupId}`;
    const file = ctx.characters?.[ctx.characterId]?.avatar;
    return file ? `char:${file}` : '';
}
export function botLabel(ctx) {
    if (ctx?.groupId != null && ctx.groupId !== '') return ctx.groups?.find(g => String(g.id) === String(ctx.groupId))?.name || '이 그룹';
    return ctx?.characters?.[ctx.characterId]?.name || '이 봇';
}
export function normalizeBotThemes(raw) {
    const cards = {};
    for (const [key, v] of Object.entries(raw?.cards && typeof raw.cards === 'object' ? raw.cards : {})) {
        if (!/^(char|group):./.test(key) || key.length > 300) continue;
        const look = normalizePreset(v?.look); if (!look) continue;
        cards[key] = { label: String(v.label || '').replace(/\s+/g, ' ').trim().slice(0, 120), nightcap: STYLES.includes(v.nightcap) ? v.nightcap : 'club', look };
        if (Object.keys(cards).length >= BOT_THEME_MAX) break;
    }
    return { cards };
}
/** 지금 디자인에서 봇에 저장할 부분만 뽑습니다. */
export const lookOf = (design, label = '') => ({ label, nightcap: design.nightcap, look: presetFromDesign(design, '봇 테마') });
/** 공통 디자인 위에 저장한 모습을 겹친 새 디자인. */
export const withLook = (design, entry) => entry ? normalizeDesign({ ...applyPreset(design, entry.look), nightcap: entry.nightcap }) : design;
/** 봇용으로 고친 디자인에서 테마와 색만 공통 것으로 되돌립니다(글꼴·크기처럼 함께 쓰는 값은 고친 대로 둡니다). */
export const withBaseLook = (edited, base) => normalizeDesign({ ...edited, ...Object.fromEntries(LOOK_KEYS.map(k => [k, base[k]])) });

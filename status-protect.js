/** DARAK — keeps regex-rendered blocks (status windows etc.) intact through translation.
 *
 * Display regex scripts (Markdown-only, AI output) turn text such as `[HP: 30|Place: Inn]` into HTML.
 * Translating the whole block breaks the pattern, so the block is replaced by a placeholder and only
 * the capture groups the script prints ($1, $<name>) are sent as separate values. After translation
 * the values go back into the original block, which is then checked against the same regex;
 * if it no longer matches, the original block is kept unchanged.
 */

const MARK = n => `[[DARAK_S${n}]]`;
const MARK_RE = /\[\[DARAK_S(\d+)\]\]/g;
const AI_OUTPUT = 2;

/** "/pattern/flags" or a bare pattern → RegExp with the `d` flag (group positions). */
export function parseRegex(src) {
    const s = String(src ?? '');
    if (!s) return null;
    const m = s.match(/^\/([\s\S]+)\/([a-z]*)$/);
    const body = m ? m[1] : s, flags = m ? m[2] : '';
    try { return new RegExp(body, [...new Set((flags + 'gd').split(''))].filter(f => 'dgimsuvy'.includes(f)).join('')); }
    catch { return null; }
}

/** Groups the replacement prints as visible text. Groups used inside an HTML tag (attributes) are left alone.
 *  `{{match}}`, `$0` or `$&` print the whole match, so every group inside it counts as printed (`whole`). */
export function printedGroups(replace) {
    const s = String(replace ?? ''), out = new Set(), inTag = new Set();
    const re = /\$(\d{1,2})|\$<([A-Za-z_$][\w$]*)>/g;
    let m;
    while ((m = re.exec(s))) {
        const key = m[1] != null ? Number(m[1]) : m[2];
        if (key === 0) continue;
        const before = s.slice(0, m.index);
        (before.lastIndexOf('<') > before.lastIndexOf('>') ? inTag : out).add(key);
    }
    for (const k of inTag) out.delete(k);
    out.whole = /\{\{match\}\}|\$0(?!\d)|\$&/i.test(s);
    return out;
}

/** Scripts that change how AI messages are displayed, in the order SillyTavern runs them. */
export async function displayScripts(ctx) {
    let list = [];
    try {
        const engine = await import('/scripts/extensions/regex/engine.js');
        if (typeof engine.getRegexScripts === 'function') list = engine.getRegexScripts({ allowedOnly: true }) || [];
    } catch { /* older or missing regex extension */ }
    if (!Array.isArray(list) || !list.length) {
        const global = ctx?.extensionSettings?.regex || [];
        const character = ctx?.characters?.[ctx?.characterId]?.data?.extensions?.regex_scripts || [];
        list = [...global, ...character];
    }
    const out = [];
    for (const s of list) {
        if (!s || s.disabled || !s.markdownOnly || !Array.isArray(s.placement) || !s.placement.includes(AI_OUTPUT)) continue;
        let find = s.findRegex;
        if (s.substituteRegex && typeof ctx?.substituteParams === 'function') { try { find = ctx.substituteParams(find); } catch { /* keep raw */ } }
        const re = parseRegex(find);
        if (re) out.push({ re, groups: printedGroups(s.replaceString) });
    }
    // Scripts that print captured text go first, so a script that only hides the same block
    // (e.g. an empty replacement for old status windows) does not claim it before them.
    return out.map((x, i) => ({ x, i, rank: x.groups.whole || x.groups.size ? 0 : 1 }))
        .sort((a, b) => a.rank - b.rank || a.i - b.i).map(o => o.x);
}

const worthTranslating = v => /\p{L}/u.test(v) && !/^\s*(https?:\/\/|#[0-9a-f]{3,8}\b|[\w-]+\.(png|jpe?g|gif|webp|svg)\s*$)/i.test(v)
    && ((v.match(/\p{Script=Hangul}/gu) || []).length / (v.match(/\p{L}/gu) || []).length) <= 0.5;
/** Short codes a status script compares against (冬, 群雄, 成, 優勢, 一騎討, ASCII keywords): a whole field this short is
 *  left as is. List items (comma-separated) are names of places or records and are translated. */
const looksLikeCode = v => /^\p{Script=Han}{1,4}$/u.test(v) || /^[A-Za-z][\w-]{0,24}$/.test(v);
const LIST_PIECE_MAX = 30;

/** Translatable spans inside one captured value, as [start, end, isListPiece] relative to the value.
 *  Structure stays untouched: line breaks, ◆◇◈ separators, `key:` labels, [tags], (suffixes), list commas. */
export function segmentsOf(value) {
    const v = String(value ?? ''), out = [];
    const fields = /[^\n◆◇◈]+/g;
    let f;
    while ((f = fields.exec(v))) {
        let start = f.index, text = f[0];
        const lead = text.match(/^\s*(?:[A-Za-z_]\w*\s*:)?\s*(?:\[[^\]\n]{0,40}\]\s*)*/)[0];
        start += lead.length; text = text.slice(lead.length);
        if (!text.trim()) continue;
        const pieces = text.split(',');
        const isList = pieces.length > 1 && pieces.every(p => p.trim().length <= LIST_PIECE_MAX && !/[。.!?！？]/.test(p));
        let at = start;
        for (const piece of isList ? pieces : [text]) {
            const core = piece.replace(/\s*[（(][^)）\n]{1,6}[)）]\s*$/, '');
            const lt = core.match(/^\s*/)[0].length, body = core.trim();
            if (body && worthTranslating(body) && (isList || !looksLikeCode(body))) out.push([at + lt, at + lt + body.length, isList]);
            at += piece.length + 1;
        }
    }
    return out;
}

/** Keep a translated value from breaking the structure it goes back into. */
export function sanitizeValue(original, value, isListPiece) {
    let s = String(value ?? '').replace(/[◆◇◈<>]/g, '').replace(/\{\{/g, '{ {').replace(/`{3,}/g, '`').replace(/<!--/g, '');
    s = s.replace(/\[/g, '「').replace(/\]/g, '」');
    if (!/\n/.test(original)) s = s.replace(/\s*\n\s*/g, ' ');
    if (isListPiece) s = s.replace(/,/g, '·');
    return s.trim() || original;
}

/** Replace every block a display script matches with a placeholder; collect its printed values. */
export function protectStatus(text, scripts) {
    let out = String(text ?? '');
    const blocks = [], values = [];
    for (const { re, groups } of scripts || []) {
        re.lastIndex = 0;
        out = out.replace(re, (...args) => {
            const whole = args[0];
            // Re-run on the matched text alone to get group positions (replace() callbacks have none).
            const local = new RegExp(re.source, re.flags.replace('g', ''));
            const m = local.exec(whole);
            if (!m || m.index !== 0 || m[0] !== whole) return whole;
            const parts = [];
            const keys = new Set(groups);
            if (groups.whole) {
                for (let k = 1; k < m.length; k++) keys.add(k);
                for (const name of Object.keys(m.groups || {})) keys.add(name);
            }
            for (const key of keys) {
                const pos = typeof key === 'number' ? m.indices?.[key] : m.indices?.groups?.[key];
                const value = typeof key === 'number' ? m[key] : m.groups?.[key];
                if (!pos || value == null) continue;
                for (const [a, b, list] of segmentsOf(value)) {
                    const start = pos[0] + a, end = pos[0] + b;
                    if (parts.some(p => p.start < end && start < p.end)) continue; // nested/overlapping group
                    parts.push({ start, end, list, value: values.push(value.slice(a, b)) - 1 });
                }
            }
            blocks.push({ original: whole, re: local, parts });
            return MARK(blocks.length);
        });
    }
    return { text: out, blocks, values };
}

/** What is sent to the model when there are protected blocks. */
export function buildPayload({ text, values }) {
    if (!values.length) return text;
    return `${text}\n\n<darak_values>\n${values.map((v, i) => `<v${i + 1}>${v}</v${i + 1}>`).join('\n')}\n</darak_values>`;
}

export const STATUS_RULE = 'The text contains placeholders such as [[DARAK_S1]]. Copy every placeholder exactly, once, where it stands; never translate, move or drop it. If the text ends with a <darak_values> block, translate each <vN>…</vN> value into Korean on its own (they come from a status or choice display: short labels, list items, choices or whole passages; translate passages in the same narrative style as the text), keep every tag and number, keep numbers, units and symbols unchanged, and output the whole <darak_values> block after the translated text.';

/** Put the blocks back, with translated values where the result still matches the script. */
export function restoreStatus(raw, { blocks, values }) {
    let text = String(raw ?? '');
    const translated = [...values];
    const vb = text.match(/<darak_values>([\s\S]*?)(?:<\/darak_values>|$)/);
    if (vb) {
        for (const m of vb[1].matchAll(/<v(\d+)>([\s\S]*?)<\/v\1>/g)) {
            const i = Number(m[1]) - 1;
            if (i >= 0 && i < values.length && m[2].trim()) translated[i] = m[2].trim();
        }
        text = text.slice(0, vb.index).replace(/\s+$/, '');
    }
    const rebuilt = blocks.map(b => {
        if (!b.parts.length) return b.original;
        let s = b.original;
        for (const p of [...b.parts].sort((x, y) => y.start - x.start)) s = s.slice(0, p.start) + sanitizeValue(values[p.value], translated[p.value], p.list) + s.slice(p.end);
        const m = b.re.exec(s); b.re.lastIndex = 0;
        return m && m.index === 0 && m[0] === s ? s : b.original;
    });
    const used = new Set();
    text = text.replace(MARK_RE, (all, n) => {
        const i = Number(n) - 1;
        if (i < 0 || i >= rebuilt.length || used.has(i)) return '';
        used.add(i);
        return rebuilt[i];
    });
    // A placeholder the model dropped: put the block back at the end rather than lose it.
    const missing = rebuilt.filter((_, i) => !used.has(i));
    return missing.length ? `${text.replace(/\s+$/, '')}\n${missing.join('\n')}` : text;
}

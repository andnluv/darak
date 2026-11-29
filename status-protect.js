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

/** Groups the replacement prints as visible text. Groups used inside an HTML tag (attributes) are left alone. */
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
    return out;
}

const worthTranslating = v => /\p{L}/u.test(v) && !/^\s*(https?:\/\/|#[0-9a-f]{3,8}\b|[\w-]+\.(png|jpe?g|gif|webp|svg)\s*$)/i.test(v)
    && ((v.match(/\p{Script=Hangul}/gu) || []).length / (v.match(/\p{L}/gu) || []).length) <= 0.5;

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
            for (const key of groups) {
                const pos = typeof key === 'number' ? m.indices?.[key] : m.indices?.groups?.[key];
                const value = typeof key === 'number' ? m[key] : m.groups?.[key];
                if (!pos || value == null || !worthTranslating(value)) continue;
                if (parts.some(p => p.start < pos[1] && pos[0] < p.end)) continue; // nested/overlapping group
                parts.push({ start: pos[0], end: pos[1], value: values.push(value) - 1 });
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

export const STATUS_RULE = 'The text contains placeholders such as [[DARAK_S1]]. Copy every placeholder exactly, once, where it stands; never translate, move or drop it. If the text ends with a <darak_values> block, translate each <vN>…</vN> value into Korean on its own (they are short labels and data from a status display), keep every tag and number, keep numbers, units, symbols and spacing at the edges unchanged, and output the whole <darak_values> block after the translated text.';

/** Put the blocks back, with translated values where the result still matches the script. */
export function restoreStatus(raw, { blocks, values }) {
    let text = String(raw ?? '');
    const translated = [...values];
    const vb = text.match(/<darak_values>([\s\S]*?)(?:<\/darak_values>|$)/);
    if (vb) {
        for (const m of vb[1].matchAll(/<v(\d+)>([\s\S]*?)<\/v\1>/g)) {
            const i = Number(m[1]) - 1;
            if (i >= 0 && i < values.length && m[2].trim()) translated[i] = keepEdges(values[i], m[2].trim());
        }
        text = text.slice(0, vb.index).replace(/\s+$/, '');
    }
    const rebuilt = blocks.map(b => {
        if (!b.parts.length) return b.original;
        let s = b.original;
        for (const p of [...b.parts].sort((x, y) => y.start - x.start)) s = s.slice(0, p.start) + translated[p.value] + s.slice(p.end);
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

/** Keep the original's leading/trailing whitespace (regexes often depend on it). */
function keepEdges(original, value) {
    const lead = original.match(/^\s*/)[0], trail = original.match(/\s*$/)[0];
    return lead + value + trail;
}

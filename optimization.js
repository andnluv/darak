/** DARAK — 모바일 최적화.
 *
 * Independent of every other feature module; works with all of them off.
 * It only sets a marker on <html> (data-ttk-opt) that style.css keys its rules on, plus image
 * hints on chat messages. No SillyTavern setting is changed.
 */
import { WandMenuFit } from './wand-menu-fit.js';
import { MobileInputHeight } from './mobile-input-height.js';

export const DEFAULT_OPTIMIZATION = Object.freeze({ scope: 'mobile', effects: true, offscreen: true, motion: false, zoom: true, wandMenu: true, longInput: true, distance: 2 });
/** v1.8.0: 화면 밖 메시지 건너뛰기를 시작하는 거리(화면 높이의 몇 배). */
export const OFFSCREEN_DISTANCE = Object.freeze({ min: 1, max: 5 });
export function clampDistance(v) { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(OFFSCREEN_DISTANCE.max, Math.max(OFFSCREEN_DISTANCE.min, n)) : DEFAULT_OPTIMIZATION.distance; }
export function normalizeOptimization(raw = {}) {
    const r = raw && typeof raw === 'object' ? raw : {};
    return {
        scope: r.scope === 'always' ? 'always' : 'mobile',
        effects: r.effects !== false,
        offscreen: r.offscreen !== false,
        motion: r.motion === true,
        zoom: r.zoom !== false,
        wandMenu: r.wandMenu !== false,
        longInput: r.longInput !== false,
        distance: r.distance === undefined ? DEFAULT_OPTIMIZATION.distance : clampDistance(r.distance),
    };
}
const FLAGS = ['effects', 'offscreen', 'motion', 'zoom'];

export class MobileOptimizer {
    constructor({ getSettings, onState } = {}) {
        this.getSettings = getSettings; this.onState = onState || (() => {}); this.enabled = false; this.observer = null;
        // SillyTavern's own mobile layout starts at 1000px; touch-first devices count as mobile at any width.
        this.media = window.matchMedia('(max-width: 1000px), (pointer: coarse)');
        this.onMedia = () => this.apply();
        this.wandMenu = new WandMenuFit();
        this.longInput = new MobileInputHeight();
    }
    isMobile() { return this.media.matches; }
    active() { return this.enabled && (this.getSettings().scope === 'always' || this.isMobile()); }
    start() { if (!this.enabled) { this.enabled = true; this.media.addEventListener('change', this.onMedia); } this.apply(); }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        this.media.removeEventListener('change', this.onMedia);
        this.apply();
    }
    apply() {
        const s = this.getSettings(), on = this.active();
        if (this.enabled && this.isMobile() && s.wandMenu !== false) this.wandMenu.start();
        else this.wandMenu.stop();
        if (this.enabled && this.isMobile() && s.longInput !== false) this.longInput.start();
        else this.longInput.stop();
        const flags = on ? FLAGS.filter(f => s[f]) : [];
        if (flags.length) document.documentElement.dataset.ttkOpt = flags.join(' '); else delete document.documentElement.dataset.ttkOpt;
        this.disconnect();
        const chat = document.getElementById('chat');
        if (flags.includes('offscreen') && chat) this.watch(chat, s.distance);
        else this.release();
        this.onState(this.state());
    }
    /** v1.8.0: content-visibility:auto는 보이는 메시지에도 그리기 가둠(paint containment)을 걸어, 메시지 상자 밖으로
     *  그려지는 테마 장식(::before/::after, 튀어나온 사진, 그림자, 음수 여백)을 잘랐다. 이제는 화면에서 '거리' 이상
     *  떨어진 메시지에만 content-visibility:hidden을 걸고, 화면과 그 위아래 거리 안의 메시지는 아무 가둠 없이 그린다.
     *  숨기기 직전에 실제 높이를 재어 자리 높이(contain-intrinsic-size)로 두므로 스크롤 위치가 튀지 않는다. */
    watch(chat, distance) {
        const margin = `${clampDistance(distance) * 100}% 0px`;
        this.io = new IntersectionObserver(entries => {
            const hide = [], show = [];
            for (const e of entries) (e.isIntersecting ? show : hide).push(e.target);
            for (const m of show) m.classList.remove('ttk-cv');
            // 읽기(높이) → 쓰기(클래스) 순서로 묶어 레이아웃을 한 번만 계산하게 한다.
            const todo = hide.filter(m => m.isConnected && !m.classList.contains('ttk-cv'));
            const heights = todo.map(m => { const cs = getComputedStyle(m); return Math.max(0, m.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)); });
            todo.forEach((m, i) => {
                if (!heights[i]) return;
                m.style.setProperty('contain-intrinsic-size', `auto ${heights[i]}px`);
                m.classList.add('ttk-cv');
                m.querySelectorAll('img:not([decoding])').forEach(img => { img.decoding = 'async'; });
            });
        }, { root: chat, rootMargin: margin });
        this.watched = new Set();
        const sync = () => {
            for (const m of this.watched) if (!m.isConnected) { this.io.unobserve(m); this.watched.delete(m); }
            for (const m of chat.querySelectorAll(':scope > .mes')) if (!this.watched.has(m)) { this.watched.add(m); this.io.observe(m); }
        };
        sync();
        // Direct children only: new messages. Streaming edits inside a message are not observed.
        this.observer = new MutationObserver(sync);
        this.observer.observe(chat, { childList: true });
    }
    disconnect() {
        this.observer?.disconnect(); this.observer = null;
        this.io?.disconnect(); this.io = null; this.watched = null;
    }
    release() {
        for (const m of document.querySelectorAll('#chat .mes.ttk-cv')) { m.classList.remove('ttk-cv'); m.style.removeProperty('contain-intrinsic-size'); }
    }
    state() {
        const s = this.getSettings();
        return { enabled: this.enabled, active: this.active(), mobile: this.isMobile(), scope: s.scope, messages: document.querySelectorAll('#chat .mes').length, flags: this.active() ? FLAGS.filter(f => s[f]) : [] };
    }
}

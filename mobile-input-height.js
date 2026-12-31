/** Limit mobile draft growth relative to the currently visible screen, not the whole layout viewport. */
const CLASS = 'ttk-long-input-fit';
const VAR = '--ttk-long-input-maxh';
export const LONG_DRAFT_RATIO = 0.4;
export function mobileDraftCap(visibleHeight, nativeMinimum = 36) {
    const min = Number.isFinite(nativeMinimum) ? Math.max(1, Math.ceil(nativeMinimum)) : 36;
    const height = Number.isFinite(visibleHeight) ? Math.max(0, visibleHeight) : 0;
    return Math.max(min, Math.floor(height * LONG_DRAFT_RATIO));
}
export class MobileInputHeight {
    constructor() {
        this.enabled = false; this.textarea = null; this.viewport = null; this.frame = null;
        this.onResize = () => this.queue();
        this.onFocus = event => { if (event.target.id === 'send_textarea') this.queue(); };
    }
    start() {
        if (this.enabled) return;
        this.enabled = true; this.viewport = window.visualViewport;
        window.addEventListener('resize', this.onResize, { passive: true });
        this.viewport?.addEventListener('resize', this.onResize, { passive: true });
        document.addEventListener('focusin', this.onFocus, true);
        this.queue();
    }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        window.removeEventListener('resize', this.onResize);
        this.viewport?.removeEventListener('resize', this.onResize);
        document.removeEventListener('focusin', this.onFocus, true);
        this.viewport = null;
        if (this.frame !== null) cancelAnimationFrame(this.frame);
        this.frame = null; this.clear(); this.textarea = null;
    }
    clear() {
        if (!this.textarea) return;
        this.textarea.classList.remove(CLASS);
        this.textarea.style.removeProperty(VAR);
    }
    queue() {
        if (!this.enabled || this.frame !== null) return;
        this.frame = requestAnimationFrame(() => { this.frame = null; this.apply(); });
    }
    apply() {
        if (!this.enabled) return;
        const textarea = document.getElementById('send_textarea');
        if (textarea !== this.textarea) { this.clear(); this.textarea = textarea; }
        if (!textarea) return;
        const height = this.viewport?.height || window.innerHeight;
        const minimum = parseFloat(getComputedStyle(textarea).minHeight) || 36;
        const value = mobileDraftCap(height,minimum) + 'px';
        if (textarea.style.getPropertyValue(VAR) !== value) textarea.style.setProperty(VAR,value);
        textarea.classList.add(CLASS);
    }
}

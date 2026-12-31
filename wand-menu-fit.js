/** Keep the native wand menu inside a mobile visual viewport without changing input sizing. */
const CLASS = 'ttk-wand-fit';
const VARS = ['--ttk-wand-top','--ttk-wand-left','--ttk-wand-maxh','--ttk-wand-maxw'];
const MARGIN = 8;
const MIN_SIDE = 64;
const finite = (v, fallback = 0) => Number.isFinite(v) ? v : fallback;
const clamp = (v, min, max) => Math.max(min, Math.min(v, Math.max(min, max)));

/** All coordinates use the layout viewport, including the visual viewport's offsets. */
export function wandPlacement({ viewport, button, naturalHeight, naturalWidth, insets = {} }) {
    const left = finite(viewport.left) + Math.max(MARGIN, finite(insets.left));
    const top = finite(viewport.top) + Math.max(MARGIN, finite(insets.top));
    const right = finite(viewport.left) + finite(viewport.width) - Math.max(MARGIN, finite(insets.right));
    const bottom = finite(viewport.top) + finite(viewport.height) - Math.max(MARGIN, finite(insets.bottom));
    const width = Math.max(1, right - left), height = Math.max(1, bottom - top);
    const above = clamp(finite(button.top) - MARGIN - top, 0, height);
    const below = clamp(bottom - finite(button.bottom) - MARGIN, 0, height);
    // Prefer the native top placement if it fits; otherwise use the larger side.
    const preferred = naturalHeight <= above || above >= below ? 'above' : 'below';
    const side = preferred === 'above' ? above : below;
    const overlay = side < Math.min(MIN_SIDE, height);
    const maxHeight = Math.max(1, Math.floor(overlay ? height : side));
    const boxHeight = Math.min(maxHeight, Math.ceil(finite(naturalHeight, maxHeight)));
    const targetTop = overlay ? top : preferred === 'above' ? button.top - MARGIN - boxHeight : button.bottom + MARGIN;
    const boxWidth = Math.max(1, Math.min(width, Math.ceil(finite(naturalWidth, width))));
    return {
        top: Math.ceil(clamp(targetTop, top, bottom - boxHeight)),
        left: Math.ceil(clamp(finite(button.left), left, right - boxWidth)),
        maxHeight,
        maxWidth: Math.max(1, Math.floor(width)),
    };
}

export class WandMenuFit {
    constructor() {
        this.enabled = false;
        this.menu = null;
        this.button = null;
        this.frame = null;
        this.viewport = null;
        this.onViewport = () => this.queue();
        this.onClick = event => {
            if (event.target.closest?.('#extensionsMenuButton')) { this.bind(); this.queue(); }
            else if (this.menu?.classList.contains(CLASS)) this.queue();
        };
        this.onInput = event => { if (event.target.id === 'send_textarea') this.queue(); };
    }
    start() {
        if (this.enabled) return;
        this.enabled = true;
        this.viewport = window.visualViewport;
        document.addEventListener('click', this.onClick, true);
        document.addEventListener('input', this.onInput, true);
        window.addEventListener('resize', this.onViewport, { passive: true });
        window.addEventListener('scroll', this.onViewport, { passive: true });
        this.viewport?.addEventListener('resize', this.onViewport, { passive: true });
        this.viewport?.addEventListener('scroll', this.onViewport, { passive: true });
        this.bind();
    }
    bind() {
        if (!this.enabled) return;
        const menu = document.getElementById('extensionsMenu'), button = document.getElementById('extensionsMenuButton');
        if (menu === this.menu && button === this.button) return;
        this.unbind();
        this.menu = menu; this.button = button;
        if (!menu || !button) return;
        // Popper/jQuery change the menu's own style on open, close and reposition. Do not observe all page attributes.
        this.styleObserver = new MutationObserver(() => this.queue());
        this.styleObserver.observe(menu, { attributes: true, attributeFilter: ['style'] });
        this.contentObserver = new MutationObserver(() => this.queue());
        this.contentObserver.observe(menu, { childList: true, subtree: true });
        if ('ResizeObserver' in window) {
            this.resizeObserver = new ResizeObserver(() => this.queue());
            this.resizeObserver.observe(menu);
            this.resizeObserver.observe(button);
        }
        this.queue();
    }
    unbind() {
        this.styleObserver?.disconnect(); this.styleObserver = null;
        this.contentObserver?.disconnect(); this.contentObserver = null;
        this.resizeObserver?.disconnect(); this.resizeObserver = null;
        this.clear();
    }
    stop() {
        if (!this.enabled) return;
        this.enabled = false;
        document.removeEventListener('click', this.onClick, true);
        document.removeEventListener('input', this.onInput, true);
        window.removeEventListener('resize', this.onViewport);
        window.removeEventListener('scroll', this.onViewport);
        this.viewport?.removeEventListener('resize', this.onViewport);
        this.viewport?.removeEventListener('scroll', this.onViewport);
        this.viewport = null;
        if (this.frame !== null) cancelAnimationFrame(this.frame);
        this.frame = null;
        this.unbind(); this.menu = null; this.button = null;
    }
    clear() {
        if (!this.menu) return;
        this.menu.classList.remove(CLASS);
        for (const name of VARS) this.menu.style.removeProperty(name);
    }
    queue() {
        if (!this.enabled || this.frame !== null || !this.menu || !this.button) return;
        this.frame = requestAnimationFrame(() => { this.frame = null; this.apply(); });
    }
    apply() {
        const menu = this.menu, button = this.button;
        if (!this.enabled || !menu?.isConnected || !button?.isConnected) return;
        const css = getComputedStyle(menu);
        if (css.display === 'none' || css.visibility === 'hidden') { this.clear(); return; }
        const rect = menu.getBoundingClientRect(), anchor = button.getBoundingClientRect();
        if (!rect.width || !rect.height || !anchor.width || !anchor.height) { this.clear(); return; }
        const viewport = { left: this.viewport?.offsetLeft || 0, top: this.viewport?.offsetTop || 0,
            width: this.viewport?.width || window.innerWidth, height: this.viewport?.height || window.innerHeight };
        const insets = Object.fromEntries(['top','right','bottom','left'].map(side =>
            [side, parseFloat(css.getPropertyValue('--ttk-wand-safe-' + side)) || 0]));
        // Leave ordinary native placement untouched. Once needed, own only the four layout variables and class until close.
        if (!menu.classList.contains(CLASS) &&
            rect.top >= viewport.top + insets.top - 1 && rect.bottom <= viewport.top + viewport.height - insets.bottom + 1 &&
            rect.left >= viewport.left + insets.left - 1 && rect.right <= viewport.left + viewport.width - insets.right + 1) return;
        const borders = (parseFloat(css.borderTopWidth) || 0) + (parseFloat(css.borderBottomWidth) || 0);
        const geometry = wandPlacement({ viewport, button: anchor, naturalHeight: Math.max(rect.height, menu.scrollHeight + borders),
            naturalWidth: Math.max(rect.width, menu.scrollWidth), insets });
        for (const [name, value] of VARS.map((name, i) => [name, [geometry.top,geometry.left,geometry.maxHeight,geometry.maxWidth][i] + 'px'])) {
            // Idempotent writes: do not create our own observer/animation-frame loop.
            if (menu.style.getPropertyValue(name) !== value) menu.style.setProperty(name, value);
        }
        menu.classList.add(CLASS);
    }
}

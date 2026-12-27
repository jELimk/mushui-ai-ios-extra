'use strict';
// 2026-12-27, from the user's list + reference video (own code). 馬卡龍 / 都市 / 高級 without the glass effect get 1 and 6;
// the special themes keep their own frames and lights. 2–5 work everywhere.
//  1 no frames: surfaces differ from the page by ~3 % lightness instead (--lv1 cards, --lv2 inputs in them)
//  2 dark mode: text one weight lighter
//  3 AI replies bleed in like ink → typewriter.js
//  4 tabular numbers; folded parts open smoothly
//  5 motion by character: dragging follows at once, a like springs back
//  6 edge light: chosen / pressed controls glow on one edge (top in light mode, bottom in dark), and the light on a
//    card's edge glides to the chosen segment
{
  const root = document.documentElement;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const plain = () => !root.matches('.mz-glass,.mz-cyber,.mz-cat,.mz-jelly');

  // ---------- 1 tone steps + 6 light colour ----------
  const lin = (v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4), gam = (v) => (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const shift = (h, d, k = 1) => { // move OKLab lightness by d, keep the hue, k = how much of its colour stays
    const [r, g, b] = rgb(h).map(lin);
    const l = Math.cbrt(.4122 * r + .5363 * g + .0514 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
    const L = Math.min(1, Math.max(d > 0 ? .16 + d * 1.5 : 0, .2105 * l + .7936 * m - .0041 * s + d)), A = k * (1.978 * l - 2.4286 * m + .4506 * s), B = k * (.0259 * l + .7828 * m - .8087 * s);
    const x = (L + .3963 * A + .2158 * B) ** 3, y = (L - .1056 * A - .0639 * B) ** 3, z = (L - .0895 * A - 1.2915 * B) ** 3;
    return '#' + [4.0767 * x - 3.3077 * y + .231 * z, -1.2685 * x + 2.6098 * y - .3413 * z, -.0042 * x - .7034 * y + 1.7076 * z].map((v) => Math.round(Math.min(1, Math.max(0, gam(Math.max(0, v)))) * 255).toString(16).padStart(2, '0')).join('');
  };
  const chroma = (h) => { const v = rgb(h); return Math.max(...v) - Math.min(...v); };
  let last = '';
  const tones = () => {
    root.classList.toggle('mz-flat', plain());
    const cs = getComputedStyle(root), bg = cs.getPropertyValue('--bg').trim(), dark = root.classList.contains('mz-dark');
    const t = themes[((typeof draft !== 'undefined' && draft) || state?.settings)?.theme] || themes.lilac;
    const el = t.n1 ? [t.n1, t.n2, t.n3].sort((a, b) => chroma(b) - chroma(a))[0] : cs.getPropertyValue('--accent').trim();
    const key = bg + dark + el; if (key === last || !/^#[0-9a-f]{6}/i.test(bg)) return; last = key;
    root.style.setProperty('--lv1', shift(bg, .03, dark ? 1 : .4));
    root.style.setProperty('--lv2', shift(bg, dark ? .06 : 0));
    root.style.setProperty('--el', el);
  };
  // small grey text and avatar letters: the theme's own hue, darkened just enough to read (4.6 : 1) on its darkest light surface
  const lum = (h) => { const [r, g, b] = rgb(h).map(lin); return .2126 * r + .7152 * g + .0722 * b; };
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : '');
  const ofHsl = (v) => { const m = /hsl\(([\d.]+) ([\d.]+)% ([\d.]+)%\)/.exec(v || ''); if (!m) return v; const [h, q, l] = [+m[1], m[2] / 100, m[3] / 100], f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - q * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
  const readable = (h, on, k = 4.6) => { for (let i = 0; i < 30 && (on + .05) / (lum(h) + .05) < k; i++) h = shift(h, -.02); return h; };
  const mine = new Set(), put = (k, v) => { root.style.setProperty(k, v, 'important'); mine.add(k); }; // taken back before the next theme is read
  const text = () => {
    const t = themes[((typeof draft !== 'undefined' && draft) || state?.settings)?.theme] || themes.lilac, cs = getComputedStyle(root);
    const main = hex(t.cink) || hex(t.accent); if (main) put('--mz-ap', readable(main, 1)); // white text on it
    if (root.classList.contains('mz-dark')) { // lighter instead, on the lightest dark surface
      if (root.matches('.mz-cyber,.mz-jelly,.mz-cat')) return;
      const up = (h, f) => { for (let i = 0; i < 30 && (lum(h) + .05) / (f + .05) < 4.6; i++) h = shift(h, .02); return h; }, city = [t.c1d, t.c2d].map(ofHsl).filter(hex).map((h) => lum(shift(h, .15)));
      const d = hex(cs.getPropertyValue('--accent-deep').trim()) || hex(cs.getPropertyValue('--accent').trim()), base = Math.max(.045, ...city);
      if (d) put('--mz-ad', up(d, base));
      if (city.length) put('--muted', up(hex(cs.getPropertyValue('--muted').trim()) || '#a9a6b0', base));
      return;
    }
    if (root.matches('.mz-cyber,.mz-luxe')) return;
    const on = Math.min(...[t.bg, t.c1, t.c2, t.soft, t.pink, hex(cs.getPropertyValue('--bg').trim())].filter(hex).map(lum)); if (!isFinite(on)) return;
    const m = hex(t.muted) || hex(cs.getPropertyValue('--muted').trim()), a = hex(t.cink) || hex(cs.getPropertyValue('--accent-deep').trim()) || hex(t.accent);
    if (m) put('--muted', readable(m, on));
    if (a) put('--mz-ad', readable(a, on));
    if (a && t.cink) put('--cink', readable(a, on, 3.9));
  };
  const themeBefore = applyTheme;
  applyTheme = function (...a) { mine.forEach((k) => root.style.removeProperty(k)); mine.clear(); const r = themeBefore.apply(this, a); try { text(); tones(); } catch {} return r; };
  let wasDark = root.classList.contains('mz-dark');
  try { new MutationObserver(() => { try { const d = root.classList.contains('mz-dark'); if (d !== wasDark) { wasDark = d; if (state?.settings) return applyTheme(); } tones(); } catch {} }).observe(root, { attributes: true, attributeFilter: ['class'] }); } catch {}

  // ---------- 6 the light on a card's edge ----------
  const spot = new Map(); // card → last x, so a redraw glides on instead of jumping
  const place = () => {
    if (!root.classList.contains('mz-flat')) { document.querySelectorAll('.mz-el').forEach((x) => x.remove()); return; }
    document.querySelectorAll('.card .mz-segs').forEach((segs) => {
      const card = segs.closest('.card'), on = segs.querySelector('.selected'); if (!on || card.querySelector('.mz-segs') !== segs) return;
      const c = card.getBoundingClientRect(), s = on.getBoundingClientRect(); if (!c.width || !s.width) return;
      let i = card.querySelector(':scope>.mz-el');
      const key = (card.className + (card.querySelector('h3')?.textContent || '')).replace(/\s*mz-el-card/, ''), x = Math.round(s.left - c.left + s.width / 2 - 32), old = spot.get(key);
      if (!i) { i = document.createElement('i'); i.className = 'mz-el'; i.setAttribute('aria-hidden', 'true'); card.classList.add('mz-el-card'); card.prepend(i); }
      else if (old === x) return;
      i.style.transform = `translateX(${x}px)`; spot.set(key, x);
      if (old !== undefined && old !== x && !calm()) i.animate([{ transform: `translateX(${old}px)` }, { transform: `translateX(${x}px)` }], { duration: 380, easing: 'cubic-bezier(.3,.9,.3,1)' });
    });
  };
  let queued = 0; const queue = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; try { place(); } catch {} }); };
  try { const o = new MutationObserver(queue); for (const id of ['app', 'overlay']) o.observe(document.getElementById(id), { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } catch {}
  addEventListener('resize', queue);

  // ---------- 4 folded parts open smoothly ----------
  document.addEventListener('click', (e) => {
    const sum = e.target.closest?.('summary'), d = sum?.parentElement; if (!d || d.tagName !== 'DETAILS' || calm() || e.defaultPrevented) return;
    e.preventDefault(); d._mzFold?.cancel();
    const open = !d.open, from = d.offsetHeight; if (open) d.open = true;
    const cs = getComputedStyle(d), to = open ? d.offsetHeight : sum.offsetHeight + ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth'].reduce((n, k) => n + parseFloat(cs[k]), 0);
    d.style.overflow = 'hidden';
    const a = d._mzFold = d.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' });
    const end = () => { d.style.overflow = ''; d._mzFold = null; };
    a.onfinish = () => { if (!open) d.open = false; end(); }; a.oncancel = end;
  });

  // ---------- 5 motion by character ----------
  document.addEventListener('click', (e) => { // a like is redrawn by the click, so find it again
    const b = e.target.closest?.('[data-like]'); if (!b || calm() || root.classList.contains('mz-glass')) return; // glass: ui-motion.js
    const sel = `[data-like="${CSS.escape(b.dataset.like)}"]`;
    setTimeout(() => document.querySelector(sel + ' svg')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(.7)' }, { transform: 'scale(1.4)' }, { transform: 'scale(.88)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 560, easing: 'ease-out' }), 30);
  }, true);
  document.addEventListener('pointerdown', (e) => { if (e.target.matches?.('input[type=range]')) root.classList.add('mz-drag'); }, { capture: true, passive: true });
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => root.classList.remove('mz-drag'), { capture: true, passive: true });

  const F = 'html.mz-flat:root:root:root', L = 'html.mz-flat:not(.mz-dark):root:root:root', D = 'html.mz-flat.mz-dark:root:root:root';
  const SURF = ':is(.card,.wx-menu-group,.chat-entry,.search,.moment,.mz-cgroup,.contact-favorites,.mz-alb-row,.wx-record-row,.soft-note)';
  const css = document.createElement('style');
  css.textContent = `
/* 1 */
${F} body ${SURF}{border-color:transparent!important;box-shadow:none!important}
html.mz-flat:not(.mz-city):root:root:root body ${SURF}{background:var(--lv1)!important}
html.mz-flat:not(.mz-city):root:root:root body :is(.card,.sheet) :is(input:not([type=range],[type=checkbox],[type=radio]),textarea,select,.setting-choice:not(.selected),.chip:not(.selected)){background:var(--lv2)!important;border-color:transparent!important}
html.mz-flat:not(.mz-city):root:root:root body .sheet{background:var(--lv1)!important;border-color:transparent!important}
${F} body #app>.nav{border-color:transparent!important}
${F} body .chat-entry{border-radius:18px!important}
${F} body .chat-entry>.chat-row{padding:13px 4px 13px 14px!important}
${F} body .chat-entry>.chat-menu-button{margin-right:10px!important;background:transparent!important;box-shadow:none!important;border-color:transparent!important;color:var(--muted)!important}
html.mz-flat:not(.mz-city):root:root:root body .search :is(input,textarea){background:transparent!important;border-color:transparent!important}
html.mz-luxe.mz-flat:root:root:root body #app .composer textarea{background:var(--lv2)!important;border-color:transparent!important}
html.mz-luxe.mz-flat:not(.mz-dark):root:root:root body #app .composer .icon-button:not([type=submit]){color:var(--la)!important}
:root:root:root:not(.mz-cyber):not(.mz-cat):not(.mz-jelly) body #app>.nav>button:not(.active),:root:root:root:not(.mz-cyber):not(.mz-cat):not(.mz-jelly) body .desktop-rail button:not(.active),:root:root:root:not(.mz-cyber):not(.mz-cat):not(.mz-jelly) body .wx-status-bubble small,:root:root:root:not(.mz-cyber):not(.mz-cat):not(.mz-jelly) body .stamp,:root:root:root:not(.mz-cyber):not(.mz-cat):not(.mz-jelly) body .footer-note,:root:root:root:not(.mz-cyber):not(.mz-cat):not(.mz-jelly) body .mz-seg:not(.selected):not(.on):not(.active){color:var(--muted)!important;opacity:1}
:root:root:root body .avatar,:root:root:root:not(.mz-dark):not(.mz-luxe):not(.mz-cyber):not(.mz-jelly):not(.mz-glass-pure) body .eyebrow,:root.mz-city.mz-dark:root:root body :is(.eyebrow,.nav button.active){color:var(--mz-ad,var(--accent-deep))}
${L}:not(.mz-luxe):not(.mz-city) body :is(.primary,.composer button[type=submit]){background:var(--mz-ap,var(--accent))}
${D}:not(.mz-luxe) body :is(.primary,.composer button[type=submit]){color:#17141c!important}
/* 2 */
html.mz-dark body{font-weight:350}
html.mz-dark:root :is(h1,h2,h3,strong,b,.top-title){font-weight:600}
html.mz-dark:root :is(.pill,.primary,.section-label){font-weight:500}
/* 4 */
body{font-variant-numeric:tabular-nums}
/* 5 */
html.mz-drag *{transition:none!important}
/* 6 */
${F}{--elb:color-mix(in srgb,var(--el) 62%,#fff)}
${L} body :is(.primary,.composer button[type=submit]):not(:disabled){box-shadow:inset 0 1.5px 0 -.2px var(--elb),0 -5px 12px -6px var(--el)!important}
${D} body :is(.primary,.composer button[type=submit]):not(:disabled){box-shadow:inset 0 -1.5px 0 -.2px var(--elb),0 6px 14px -6px var(--el)!important}
${L} body .switch.on{box-shadow:5px -4px 12px -4px var(--el)!important}
${D} body .switch.on{box-shadow:5px 5px 14px -4px var(--el)!important}
${L} body .mz-segs>.mz-seg.selected{box-shadow:inset 0 1.5px 0 -.2px var(--elb),0 -4px 10px -5px var(--el)!important}
${D} body .mz-segs>.mz-seg.selected{box-shadow:inset 0 -1.5px 0 -.2px var(--elb),0 5px 12px -5px var(--el)!important}
${F} body :is(input:not([type=range],[type=checkbox],[type=radio]),textarea,select):focus{outline:none!important;box-shadow:inset 0 -2px 0 -.2px var(--el),0 6px 14px -9px var(--el)!important}
${F} body input[type=range]:not(.mz-listen-seek){filter:drop-shadow(0 0 5px color-mix(in srgb,var(--el) 60%,transparent))}
${F} body input[type=checkbox]:checked{box-shadow:0 0 10px -1px var(--el)!important}
.mz-el-card{position:relative}
.mz-el{position:absolute;left:0;top:-1px;width:64px;height:2px;border-radius:2px;pointer-events:none;background:linear-gradient(90deg,transparent,var(--elb) 22% 78%,transparent);box-shadow:0 -2px 8px color-mix(in srgb,var(--el) 45%,transparent)}
html.mz-dark .mz-el{top:auto;bottom:-1px;box-shadow:0 4px 16px 2px color-mix(in srgb,var(--el) 70%,transparent)}
`;
  document.head.append(css);
  try { tones(); queue(); } catch {}
}

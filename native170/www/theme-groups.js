'use strict';
// 3.4.1: themes in four groups (Appearance):
//  - 馬卡龍 (Macaron): the original one-colour themes
//  - 都市 (City): soft two-colour gradients behind white frosted cards, with one matching ink colour
//  - 高級 (Luxe, replaced 霓虹 2026-12-27): three flat colours from the user's pictures — main, base, pop; the layout is untouched
//  - 特殊 (Special): Liquid Glass, Moon Jelly, Cats — everything changes (pictures, icons, motion)
// applyTheme writes every field of a theme as a CSS variable (--n1, --c1 …), so the group styles below read them.
{
  const tint = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0');
  // dark mode keeps the pair: same hue, 55 % saturation, 20 % lightness (light blue + light pink → dark blue + dark pink)
  const dk = (hex) => { const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = (n >> 8 & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return 'hsl(' + Math.round((h * 60 + 360) % 360) + ' 55% 20%)'; };
  // luxe, 60 / 30 / 10: a pale tint of the base behind everything, the base itself on the title bar, main on buttons and
  // my bubbles, pop on small things (switches, chosen items, dots, edge light). Order: main, base, pop, [dark page].
  // Text, muted and dark-mode colours are worked out from them so everything stays readable.
  const LUXE = {
    luxeCherry: ['櫻桃薄荷', '#900E03', '#89D6D0', '#000000', '#000000'],
    luxeLatte: ['拿鐵黑莓', '#111238', '#C5B095', '#946D48'],
    luxeOlive: ['橄欖可可', '#3F332B', '#E5E4D9', '#858F50'],
    luxeWine: ['燕麥紅酒', '#2F313E', '#DCD7CB', '#992F33'],
    luxeHoney: ['藍莓蜂蜜', '#023067', '#C09D89', '#E5A630'],
    luxeMocha: ['摩卡薄荷', '#202735', '#9E846F', '#209066'],
    luxePlum: ['芝麻甜菜', '#222846', '#ACAC9C', '#8A3468'],
    luxePeach: ['蜜橘蘇打', '#FA6E30', '#FBE4E5', '#B2E5E6'],
    luxeBerry: ['海鹽草莓', '#90ABC9', '#B1DBE3', '#D11010'],
    luxeBanana: ['香蕉可可', '#5A4042', '#BFD9F0', '#F7DB71'],
    luxeHazel: ['蘇打榛果', '#4898DD', '#805C4B', '#0A6D55'],
  };
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, k) => { const y = rgb(b); return '#' + rgb(a).map((v, i) => Math.round(v * k + y[i] * (1 - k)).toString(16).padStart(2, '0')).join(''); };
  const lum = (h) => { const [r, g, b] = rgb(h).map((v) => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const INK = '#15161a';
  const on = (bg) => cr('#ffffff', bg) >= 4.5 ? '#ffffff' : INK;
  const until = (from, to, ok) => { for (let k = 1; k > 0; k -= .04) { const c = mix(from, to, k); if (ok(c)) return c; } return to; };
  for (const [id, [name, n1, n2, n3, night]] of Object.entries(LUXE)) {
    const page = until(n2, '#ffffff', (c) => lum(c) >= .86), deep = (c, on) => until(c, lum(on) > .18 ? '#000000' : '#ffffff', (x) => cr(x, on) >= 4.8);
    const la = deep(n1, page), lm = deep(mix(n1, '#8b8b8b', .22), page), hd = until(n2, '#ffffff', (c) => lum(c) >= .45), oh = until(n1, '#000000', (x) => cr(x, hd) >= 7);
    const lb = night || mix(until(n1, '#000000', (c) => lum(c) <= .009), '#121215', .4), lc = mix(lb, '#ffffff', .91);
    const ld = until(cr(n3, lc) > cr(n2, lc) ? n3 : cr(n3, lc) >= 2 ? n3 : n2, '#ffffff', (c) => cr(c, lc) >= 5);
    const lf = [n3, n1, n2].find((c) => cr(c, lc) >= 1.9) || n2;
    themes[id] = { name, group: 'luxe', accent: la, deep: la, soft: tint(la, .1), pink: tint(n3, .16), bg: page, bubble: tint(n1, .12), cover: `linear-gradient(135deg,${n1} 60%,${n3} 60%)`, n1, n2, n3, o1: on(n1), o3: on(n3), hd, oh, lp: page, la, lm, lb, lc, ld, lf, lo: on(lf) };
  }
  // the removed neon themes move to the closest new one
  const MOVED = { neonSky: 'luxeHazel', neonNight: 'luxeBerry', neonGum: 'luxePlum', neonAmber: 'luxePeach', neonPunk: 'luxeWine', neonJade: 'luxeMocha' };
  window.mzMoveTheme = (s) => { if (s && MOVED[s.theme]) s.theme = MOVED[s.theme]; return s; };
  // city: two gradient ends + one ink colour taken from the pair
  const CITY = {
    cityLime: ['青檸芋泥', '#DDFFC2', '#EEE1FF', '#5fae3d'],
    cityNude: ['奶茶蘇打', '#FFEAE1', '#B6FAFF', '#b0835f'],
    citySpring: ['抹茶藍莓', '#CFFFBD', '#B9DFFF', '#6e74b5'],
    cityBubble: ['芋泥草莓', '#DBDDFF', '#FFD0D0', '#e0786e'],
    cityAqua: ['薄荷草莓', '#ACFFF1', '#FFDCDC', '#2f9e7e'],
    cityButter: ['奶油藍莓', '#FFFFD0', '#D8EFFF', '#6f98b4'],
    cityCyan: ['蘇打蜜桃', '#B8FFF0', '#FFC5CE', '#d9707f'],
    cityLilac: ['檸檬芋泥', '#FFFFD0', '#D2CDFF', '#8a83cf'],
  };
  for (const [id, [name, c1, c2, ink]] of Object.entries(CITY)) {
    themes[id] = { name, group: 'city', accent: ink, deep: ink, soft: tint(ink, .1), pink: tint(c2, .5), bg: c1, bubble: tint(ink, .14), cover: `linear-gradient(180deg,${c1},${c2})`, c1, c2, cink: ink, c1d: dk(c1), c2d: dk(c2) };
  }
  const SPECIAL = ['glass', 'jelly', 'cat', 'cyber'];
  const groupOf = (id) => themes[id]?.group || (SPECIAL.includes(id) ? 'special' : 'macaron');

  const root = document.documentElement;
  const apply = () => {
    const t = themes[((typeof draft !== 'undefined' && draft) || state?.settings)?.theme] || {};
    root.classList.toggle('mz-luxe', t.group === 'luxe');
    root.classList.toggle('mz-city', t.group === 'city');
  };
  const before = applyTheme;
  applyTheme = function (...a) { try { mzMoveTheme(draft); mzMoveTheme(state?.settings); } catch {} const r = before.apply(this, a); try { apply(); } catch {} return r; };

  // the picker: one titled row per group
  const swatch = (id, t, sel) => {
    const g = groupOf(id);
    const face = g === 'luxe' ? `background:linear-gradient(90deg,${t.n1} 50%,${t.n3} 50%) bottom/100% 50% no-repeat,${t.n2};border:1px solid ${t.n1}`
      : g === 'city' ? `background:linear-gradient(160deg,${t.c1},${t.c2});border:1px solid ${t.cink}`
        : g === 'special' ? '' : `background:${t.soft};border:1px solid ${t.accent}`;
    return `<button class="swatch ${sel === id ? 'selected' : ''}" data-theme="${id}"><span${face ? ` style="${face}"` : ''}></span>${t.name}</button>`;
  };
  const GROUPS = [['macaron', '馬卡龍', 'Macaron', '一種顏色，柔和乾淨。', 'One soft colour.'], ['city', '都市', 'City', '兩色漸層配白卡片。', 'Two-colour gradient, white cards.'], ['luxe', '高級', 'Luxe', '三色搭配，沉穩有質感。', 'Three refined colours.'], ['special', '特殊', 'Special', '全部都會換：畫面、圖示和動態。', 'Everything changes: pictures, icons and motion.']];
  const picker = () => {
    const sel = ((typeof draft !== 'undefined' && draft) || state.settings).theme;
    return GROUPS.map(([g, zh, en, dz, de]) => {
      const list = Object.entries(themes).filter(([id]) => groupOf(id) === g);
      if (!list.length) return '';
      return `<div class="mz-tg"><label>${mzT(zh, en)}</label><p class="help mz-tg-help">${mzT(dz, de)}</p><div class="swatches">${list.map(([id, t]) => swatch(id, t, sel)).join('')}</div></div>`;
    }).join('');
  };
  const pageBefore = appearancePage;
  appearancePage = function (...a) {
    const html = pageBefore.apply(this, a);
    // the original single row: <label>馬卡龍主題</label><div class="swatches"> … </div> (just before its help line)
    return html.replace(/<label>(?:馬卡龍主題|Macaron themes)<\/label><div class="swatches">[\s\S]*?<\/div>(?=<p class="help">)/, (m) => picker() + (m.match(/<div class="card mz-glassfx-card">[\s\S]*$/)?.[0] || "")); // keep the glass-effect card (glass-theme.js puts it in here)
  };

  const N = 'html.mz-luxe:not(.mz-dark):root', D = 'html.mz-luxe.mz-dark:root', NA = 'html.mz-luxe:root', CI = 'html.mz-city:not(.mz-dark):root';
  const css = document.createElement('style');
  css.textContent = `
.mz-tg{margin:0 0 14px}.mz-tg>label{display:block;margin-bottom:2px}.mz-tg-help{margin:0 0 8px}
/* ---------- luxe: flat colours only, the layout is untouched ----------
   base (n2) on the title bar, main (n1) on buttons and my bubbles, pop (n3) on switches, chosen items and dots */
${N}{--bg:var(--lp)!important;--accent:var(--la)!important;--ink:#15161a!important;--muted:var(--lm)!important}
${N} body{background:var(--bg)!important}
${NA} #app{background:transparent!important}
${N} :is(.unread,.badge,.mz-unread-dot,.nav .dot){background:var(--n3)!important;color:var(--o3)!important}
${N} :is(a,.link-button:not(.danger)),${N} .nav button.active,${N} .nav button.active :is(.nav-icon,svg){color:var(--la)!important}
${N} .search{border-color:color-mix(in srgb,var(--n1) 22%,transparent)!important}
${N} :is(.page>.top,.conversation .top){background:var(--hd)!important;color:var(--oh)!important}
${N} :is(.page>.top,.conversation .top) :is(h1,h2,h3,.sub,.eyebrow,small,.small,.icon-button,.top-title,strong){color:var(--oh)!important}
${N} :is(.page>.top,.conversation .top) :is(.icon-button,button:not(.pill):not(.mz-me-head)),${N} .page>.top .mz-me-head .mz-me-face{background:color-mix(in srgb,#fff 34%,transparent)!important;color:var(--oh)!important;border:0!important;box-shadow:none!important}
${N} :is(.page>.top,.conversation .top) svg{color:var(--oh)!important;stroke:currentColor}
${N} .primary,${N} .composer button[type=submit]{background:var(--n1)!important;color:var(--o1)!important;border:0!important;box-shadow:none!important}
${N} .switch.on{background:var(--n3)!important}
${N} .mine .bubble{background:var(--n1)!important;color:var(--o1)!important}
${N} .selected:not(.swatch),${N} .contact-mode>button.selected,${N} .mz-segs>.mz-seg.selected{background:var(--n3)!important;color:var(--o3)!important}
${NA} .mine .bubble a{color:inherit!important}
${D}{--bg:var(--lb)!important;--accent:var(--ld)!important;--accent-deep:var(--ld)!important;--ink:#ededf0!important;--muted:color-mix(in srgb,var(--ld) 14%,#a3a3aa)!important}
${D}:not(.mz-glass) body :is(.message:not(.mine) .bubble:not(.sticker-only,.photo-only)){background:var(--lv2)!important}
${D} body{background:var(--lb)!important}
${D}:not(.mz-glass) :is(.card,.wx-menu-group,.chat-entry,.soft-note,.search,.sheet,.nav,.composer,.conversation .top,.page>.top){background:var(--lc)!important}
${D} :is(.primary,.composer button[type=submit],.switch.on,.mine .bubble,.unread,.badge){background:var(--lf)!important;color:var(--lo)!important}
/* ---------- city: a two-colour gradient, white frosted cards, one ink ---------- */
${CI}{--accent:var(--cink)!important;--accent-deep:var(--cink)!important}
${CI} body{background:linear-gradient(180deg,var(--c1),var(--c2)) fixed!important}
${CI} #app,${CI} .page,${CI} .conversation,${CI} .content{background:transparent!important}
${CI} :is(.card,.wx-menu-group,.chat-entry,.soft-note,.search){background:#ffffff8c!important;border:1px solid #ffffffd9!important;box-shadow:0 10px 24px -16px var(--cink),inset 0 1px 0 #fff!important;border-radius:20px!important}
${CI} .chat-entry>.chat-row{padding:14px 4px 14px 14px!important}
${CI} .chat-entry>.chat-menu-button{margin-right:10px!important}
${CI} :is(.page>.top,.conversation .top,#app>.nav,.conversation>.composer){background:#ffffff73!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
${CI} :is(h1,h2,h3){color:var(--cink)!important}
${CI} .primary,${CI} .composer button[type=submit]{background:var(--cink)!important;color:#fff!important;border:0!important;box-shadow:0 10px 22px -12px var(--cink)!important}
${CI} .switch.on{background:var(--cink)!important}
${CI} .mine .bubble{background:linear-gradient(135deg,var(--c1),var(--c2))!important;color:#333!important;border:1px solid #ffffffcc!important}
${CI} .sheet{background:#fffffff2!important}
${CI} .swatch.selected{color:color-mix(in srgb,var(--cink) 62%,#000)!important}
/* dark: the theme's own colours, darkened (city = dark gradient pair) */html.mz-city.mz-dark:root body{background:linear-gradient(180deg,var(--c1d),var(--c2d)) fixed!important}html.mz-city.mz-dark:root :is(#app,.page,.conversation,.content){background:transparent!important}html.mz-city.mz-dark:not(.mz-glass):root :is(.card,.wx-menu-group,.chat-entry,.soft-note,.search){background:#0000004d!important;border:1px solid #ffffff14!important}
`;
  document.head.append(css);
  apply();
  window.mzThemeGroups = { groupOf };
}

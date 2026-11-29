'use strict';
// One chosen look for every selectable button in every theme (after 杉橙). Loaded last so themes can't wash it out.
{
  const probe = document.createElement('i');
  probe.style.cssText = 'position:absolute;width:0;height:0;color:var(--accent)';
  const ink = () => {
    try {
      if (!probe.isConnected) document.body.append(probe);
      const m = /(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)[,\s]+(\d+(?:\.\d+)?)/.exec(getComputedStyle(probe).color);
      if (!m) return;
      let [r, g, b] = m.slice(1, 4).map(Number); if (r <= 1 && g <= 1 && b <= 1) { r *= 255; g *= 255; b *= 255; }
      const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      document.documentElement.style.setProperty('--mz-sel-ink', lum > 0.62 ? '#16121c' : '#ffffff');
    } catch {}
  };
  const renderBefore = render;
  render = function (...a) { const r = renderBefore.apply(this, a); ink(); return r; };
  setTimeout(ink, 500);
  // like 杉橙: pills / chips filled with the theme colour; choices (settings, fonts, models, themes) a light theme tint +
  // theme-colour bold text; segments a raised white pill; swatches only their own border. Never an outer frame or ring.
  const P = ':is(.pill,.chip)', C = ':is(.setting-choice,.mz-font-btn,.mz-status-row,.model-grid>button,.provider-grid>button,[data-modelpick],.macaron-option)';
  const on = (s) => `:root ${s}.selected,:root ${s}[aria-pressed="true"],:root ${s}[aria-selected="true"]`;
  const css = document.createElement('style');
  css.textContent = `${on(P)}{background:var(--accent)!important;background-image:none!important;color:var(--mz-sel-ink,#fff)!important;border-color:transparent!important;font-weight:700!important;box-shadow:none!important;outline:none!important;opacity:1!important}
${on(C)}{background:color-mix(in srgb,var(--accent) 16%,var(--surface,#fff))!important;background-image:none!important;color:var(--accent-deep,var(--accent))!important;-webkit-text-stroke:.45px currentColor;border-color:transparent!important;box-shadow:none!important;outline:none!important;opacity:1!important}
${on(C).split(',').map((x) => 'html.mz-dark' + x).join(',')}{background:color-mix(in srgb,var(--accent) 24%,transparent)!important;color:var(--accent)!important}
${on('.mz-seg')}{background:var(--surface,#fff)!important;background-image:none!important;color:var(--accent-deep,var(--accent))!important;-webkit-text-stroke:.45px currentColor;border-color:transparent!important;box-shadow:0 1px 4px rgba(0,0,0,.1)!important;outline:none!important}
:root :is(${P},${C},.mz-seg).selected :is(span,small,b,strong,svg){color:inherit!important}
:root .swatch.selected{outline:none!important;box-shadow:none!important;border-color:var(--accent)!important}
:root .swatch>span{box-shadow:none!important}`;
  document.head.append(css);
}

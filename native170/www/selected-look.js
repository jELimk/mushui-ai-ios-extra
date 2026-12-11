'use strict';
// Keep the selected controls readable above theme and glass surfaces.
{
  const selected = ':is(button,.setting-choice):is(.selected,[aria-pressed="true"],[aria-selected="true"]):not(.swatch,.switch,.contact-mode>button)';
  const css = document.createElement('style');
  css.textContent = `
:root:root body ${selected}{
  background:color-mix(in srgb,var(--accent) 42%,var(--bg,#fff))!important;
  color:var(--ink)!important;
  font-weight:700!important;
  box-shadow:inset 0 0 0 2px var(--accent)!important;
  border-color:var(--accent)!important;
  opacity:1!important;
}
:root:root body ${selected} :is(span,small,b,strong,svg){color:inherit!important}
:root .swatch.selected{outline:none!important;box-shadow:none!important;border-color:var(--accent)!important}
:root .swatch>span{box-shadow:none!important}`;
  document.head.append(css);
}

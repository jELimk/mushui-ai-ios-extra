'use strict';
// 2026-12-27, from the user's "smoke cloud" component video (own code): what you choose or open gathers out of a few
// puffs of its own colour, like ink smoke pulling together. Appearance → 開關與動效 sets how much. Per device.
{
  const root = document.documentElement, KEY = 'mz-cloud';
  // duration, puffs, how far they start, edge distortion, bounce
  const SETS = { off: null, crisp: [340, 5, 15, 7, 1.02], normal: [460, 6, 19, 10, 1.04], jelly: [600, 6, 21, 14, 1.12], smoke: [760, 11, 30, 20, 1.03] };
  const NAMES = [['off', '關閉', 'Off'], ['crisp', '利落', 'Crisp'], ['normal', '柔和', 'Soft'], ['jelly', '果凍', 'Jelly'], ['smoke', '煙霧重', 'Smoky']];
  // System animations off → starts at 關閉; choosing a level here still turns it on.
  let pick = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'crisp'; try { pick = localStorage.getItem(KEY) || pick; } catch {}
  if (!(pick in SETS)) pick = 'crisp';
  const active = () => !!SETS[pick] && !root.classList.contains('mz-swiping');

  const defs = document.createElement('div');
  defs.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden'; defs.setAttribute('aria-hidden', 'true');
  defs.innerHTML = `<svg width="0" height="0">${Object.entries(SETS).filter(([, s]) => s).map(([id, s]) => `<filter id="mz-ink-${id}" x="-20%" y="-60%" width="140%" height="220%"><feGaussianBlur in="SourceGraphic" stdDeviation="4" result="b"/><feColorMatrix in="b" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 9 -3" result="g"/><feTurbulence type="fractalNoise" baseFrequency=".028" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="g" in2="n" scale="${s[3]}" result="d"/><feGaussianBlur in="d" stdDeviation="${id === 'jelly' ? .6 : 2.2}"/></filter>`).join('')}</svg>`;
  document.body.append(defs);

  const colour = (el) => { const cs = getComputedStyle(el), c = cs.backgroundColor; if (/^rgb\(/.test(c)) return c; const m = cs.backgroundImage.match(/rgba?\([^)]*\)/); return m ? m[0] : cs.getPropertyValue('--accent').trim() || '#888'; };
  let layer = null;
  // whole = the shape itself gathers (chosen items); otherwise only puffs round its edge (popups)
  const cloud = (el, whole = true, set = SETS[pick]) => {
    if (!active() || !set) return;
    const r = el.getBoundingClientRect(); if (r.width < 8 || r.height < 8 || r.bottom < 0 || r.top > innerHeight) return;
    if (!layer?.isConnected) { layer = document.createElement('div'); layer.id = 'mz-cloud'; document.body.append(layer); }
    while (layer.childElementCount > 3) layer.firstElementChild.remove();
    const [ms, n, far, , pop] = set, c = colour(el), M = 40, box = document.createElement('div'), W = r.width, H = r.height;
    box.style.cssText = `left:${r.left - M}px;top:${r.top - M}px;width:${W + M * 2}px;height:${H + M * 2}px;filter:url(#mz-ink-${pick})`;
    const add = (x, y, w, h, rad, frames, o) => { const i = document.createElement('i'); i.style.cssText = `left:${x + M}px;top:${y + M}px;width:${w}px;height:${h}px;border-radius:${rad};background:color-mix(in srgb,${c} 72%,var(--bg))`; box.append(i); i.animate(frames, { duration: ms, fill: 'both', ...o }); };
    if (whole) add(0, 0, W, H, getComputedStyle(el).borderRadius, [{ transform: 'scale(.35,.2)', borderRadius: '50%' }, { transform: `scale(${pop})`, offset: .72 }, { transform: 'scale(1)' }], { easing: 'cubic-bezier(.2,.8,.3,1)' });
    for (let k = 0; k < n; k++) {
      const a = (Math.PI * 2 * k) / n + Math.random() * .8, s = Math.min(H, 26) * (.35 + Math.random() * .35), x = W / 2 + Math.cos(a) * W * .44 - s / 2, y = (whole || Math.sin(a) < 0 ? H / 2 + Math.sin(a) * H * .4 : 0) - s / 2;
      const dx = Math.cos(a) * far * (.6 + Math.random() * .7), dy = (whole ? Math.sin(a) : -1) * far * (.6 + Math.random() * .7);
      add(x, whole ? y : -s / 2, s * 1.25, s, '50%', [{ transform: `translate(${dx}px,${dy}px) scale(.3)`, opacity: 0 }, { transform: `translate(${dx * .8}px,${dy * .8}px) scale(1)`, opacity: 1, offset: .3 }, { transform: 'translate(0,0) scale(.7)', opacity: 1, offset: .85 }, { transform: 'translate(0,0) scale(.2)', opacity: 0 }], { easing: 'cubic-bezier(.4,0,.3,1)' });
    }
    layer.append(box);
    // the words come back while the last of the smoke clears
    const f = box.animate([{ opacity: .62 }, { opacity: .55, offset: .5 }, { opacity: 0 }], { duration: ms, fill: 'both' });
    f.onfinish = f.oncancel = () => box.remove();
  };

  const PICKED = '.selected:not(.swatch),.swatch.selected>span,.mz-sw-pick.on,.contact-mode>button.selected';
  document.addEventListener('click', (e) => { // the page may redraw on this click → look at the same spot afterwards
    if (!active() || !e.clientX || !e.target.closest) return;
    const box = e.target.closest('input[type=checkbox]') || e.target.closest('label')?.querySelector('input[type=checkbox]');
    if (box) { setTimeout(() => { if (box.isConnected && box.checked) cloud(box); }, 10); return; }
    const from = e.target.closest('button,[role=button],[role=tab]'); if (!from || from.matches('.selected,.switch')) return;
    const { clientX: x, clientY: y } = e;
    setTimeout(() => { const b = document.elementFromPoint(x, y)?.closest('button,[role=button],[role=tab]'), hit = b && (b.matches('.swatch.selected') ? b.querySelector('span') : b.matches(PICKED) ? b : null); if (hit && hit.getBoundingClientRect().height < 130) cloud(hit); }, 40);
  });
  try {
    let open = false;
    new MutationObserver(() => { const s = document.querySelector('#overlay .sheet'); if (s && !open) requestAnimationFrame(() => s.isConnected && cloud(s, false)); open = !!s; }).observe(document.getElementById('overlay'), { childList: true, subtree: true });
  } catch {}

  window.mzCloud = { active, cloud };
  window.mzCloudPicker = () => `<div class="card"><h3>${mzT('煙雲動效', 'Smoke motion')}</h3><p class="help">${mzT('選取或打開東西時，顏色像墨煙一樣聚攏成形。', 'What you choose or open gathers like ink smoke.')}</p><div class="mz-cloud-set">${NAMES.map(([id, zh, en]) => `<button type="button" class="pill ${pick === id ? 'selected' : ''}" data-mzcloud="${id}" aria-pressed="${pick === id}">${mzT(zh, en)}</button>`).join('')}</div></div>`;
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-mzcloud]'); if (!b) return;
    pick = b.dataset.mzcloud; try { localStorage.setItem(KEY, pick); } catch {}
    b.parentElement.querySelectorAll('.pill').forEach((x) => { x.classList.toggle('selected', x === b); x.setAttribute('aria-pressed', x === b); });
  }, true);

  // ---------- Appearance → 開關與動效 ----------
  pageNames.motionLook = '開關與動效';
  const pageBefore = settingsPage;
  settingsPage = function (...a) {
    if (page !== 'motionLook') return pageBefore.apply(this, a);
    return `<header class="top"><div class="between"><div class="flex">${btn('back', 'back', '返回')}<h2>${mzT('開關與動效', 'Switches & motion')}</h2></div></div></header><div class="content">${window.mzSwitchPicker?.() || ''}${window.mzCloudPicker()}</div>`;
  };
  const css = document.createElement('style');
  css.textContent = `#mz-cloud{position:fixed;inset:0;pointer-events:none;z-index:2147483400;overflow:hidden}
#mz-cloud>div,#mz-cloud i{position:absolute}#mz-cloud>div{will-change:opacity}
.mz-cloud-set{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.mz-cloud-set .pill{min-height:44px;padding:0 16px}`;
  document.head.append(css);
}

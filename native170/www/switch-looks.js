'use strict';
// 2026-12-27, from the user's "ten switches" video (own drawings, CSS only): ten looks for every on / off switch,
// chosen in Appearance → 開關與動效. 「一般」 is the normal switch; Cyberpunk starts on the hologram and remembers its own choice.
// Per device.
{
  const root = document.documentElement, KEY = 'mz-switch-look';
  const LOOKS = [['', '一般', 'Normal'], ['apple', '極簡', 'Minimal'], ['jelly', '果凍彈跳', 'Jelly'], ['sky', '晝夜穹頂', 'Day & night'], ['liquid', '液態玻璃', 'Liquid glass'], ['metal', '金屬撥桿', 'Metal lever'], ['lamp', '拉繩檯燈', 'Pull lamp'], ['block', '粗野積木', 'Bold block'], ['pixel', '像素掌機', 'Pixel'], ['flip', '機械翻牌', 'Flip plate'], ['holo', '全息賽博', 'Hologram']];
  // Two choices are kept: Cyberpunk starts on the hologram (only it has that one), every other theme starts on the normal switch.
  const cyber = () => root.matches('.mz-cyber'), slot = () => (cyber() ? KEY + '-cyber' : KEY);
  const saved = () => { try { return localStorage.getItem(slot()); } catch { return null; } };
  const usable = () => { const v = saved(); return v !== null && LOOKS.some((l) => l[0] === v) && (v !== 'holo' || cyber()) ? v : cyber() ? 'holo' : ''; };
  const apply = () => { const v = usable(); if ((root.dataset.sw || '') !== v) { if (v) root.dataset.sw = v; else delete root.dataset.sw; } };
  try { new MutationObserver(apply).observe(root, { attributes: true, attributeFilter: ['class'] }); } catch {}

  // ---------- the knob's trip, one character per look ----------
  const T = (x, s = '') => ({ transform: `translateX(${x}px) ${s}`.trim() });
  const MOVE = {
    apple: [[T(0), T(8, 'scaleX(1.18)'), T(20)], 260, 'cubic-bezier(.3,.8,.3,1)'],
    jelly: [[T(0), T(8, 'scale(1.42,.7)'), T(23, 'scale(.78,1.2)'), T(18, 'scale(1.16,.88)'), T(20.5, 'scale(.96,1.05)'), T(20)], 680, 'ease-out'],
    sky: [[T(0), T(20)], 620, 'cubic-bezier(.4,0,.2,1)'],
    liquid: [[T(0), T(10, 'scale(1.5,.86)'), T(21, 'scale(.94,1.05)'), T(20)], 460, 'cubic-bezier(.3,.7,.3,1)'],
    metal: [[T(0), T(3), T(22), T(20)], 190, 'cubic-bezier(.7,0,.3,1)'],
    lamp: [[T(0), T(20)], 300, 'ease-out'],
    block: [[T(0), T(20)], 130, 'steps(3,end)'],
    pixel: [[T(0), T(20)], 240, 'steps(4,end)'],
    flip: [[{ transform: 'rotateX(0)' }, { transform: 'rotateX(-88deg)' }, { transform: 'rotateX(0)' }], 300, 'ease-in-out'],
    holo: [[T(0), T(20, 'skewX(-14deg)'), T(20)], 240, 'cubic-bezier(.2,.9,.2,1)'],
  };
  const calm = () => saved() === null && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const travel = (s, look = root.dataset.sw) => {
    const m = MOVE[look]; if (!m || calm() || !s.animate) return;
    const on = s.classList.contains('on'), flip = look === 'flip', back = flip ? m[0] : m[0].map((f) => ({ transform: f.transform.replace(/translateX\(([\d.]+)px\)/, (_, x) => `translateX(${20 - x}px)`) }));
    try { s.animate(on ? m[0] : back, { duration: m[1], easing: m[2], pseudoElement: '::after' }); if (look === 'lamp') s.animate([{ opacity: .4 }, { opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 340 }); } catch {}
  };
  document.addEventListener('click', (e) => { // a toggle may be redrawn by its click → look it up again
    const s = e.target.closest?.('.switch:not(.mz-sw-demo)'); if (!s || !root.dataset.sw) return;
    const was = s.classList.contains('on'), sel = '.switch' + [...s.attributes].filter((a) => a.name.startsWith('data-')).map((a) => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
    setTimeout(() => { const n = s.isConnected ? s : sel !== '.switch' && document.querySelector(sel); if (n && n.classList.contains('on') !== was) travel(n); }, 20);
  }, true);

  window.mzSwitchPicker = () => `<div class="card"><h3>${mzT('開關樣式', 'Switch style')}</h3><p class="help">${mzT('換掉整個 APP 的開關。只在這台裝置生效。', 'Changes every switch in the app, on this device only.')}</p><div class="mz-sw-grid">${LOOKS.filter(([id]) => id !== 'holo' || cyber()).map(([id, zh, en]) => `<button type="button" class="mz-sw-pick ${usable() === id ? 'on' : ''}" data-mzsw="${id}" aria-pressed="${usable() === id}"><span class="switch on mz-sw-demo ${id ? 'sw-' + id : ''}" data-swd="1" aria-hidden="true"></span><span>${mzT(zh, en)}</span></button>`).join('')}</div></div>`;
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('[data-mzsw]'); if (!b) return;
    const pick = b.dataset.mzsw; try { localStorage.setItem(slot(), pick); } catch {} apply();
    b.parentElement.querySelectorAll('.mz-sw-pick').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    const d = b.querySelector('.switch'); d.classList.remove('on'); travel(d, pick); setTimeout(() => { d.classList.add('on'); travel(d, pick); }, 620);
  });

  // S = the switch, one selector for the whole app and for the small samples
  const S = (id, on = '', part = '') => `html:root:root:root:root:root:root body .switch${on}:is(.sw-${id},html[data-sw="${id}"] .switch:not([data-swd]))${part}`;
  const look = (id, box, boxOn, knob, knobOn, mark = '', markOn = '') => `
${S(id)}{${box}}
${S(id, '.on')}{${boxOn}}
${S(id, '', '::after')}{content:"";${knob}}
${S(id, '.on', '::after')}{${knobOn}}
${mark ? `${S(id, '', '::before')}{content:"";position:absolute;pointer-events:none;${mark}}\n${S(id, '.on', '::before')}{${markOn}}` : ''}`;
  const I = (s) => s.replace(/;/g, '!important;');
  const css = document.createElement('style');
  css.textContent = `
.mz-sw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:10px;margin-top:12px}
.mz-sw-pick{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:84px;padding:12px 4px;border:0;border-radius:16px;background:color-mix(in srgb,var(--ink) 5%,transparent);color:var(--ink);font-size:13px;box-shadow:none}
.mz-sw-pick.on{box-shadow:inset 0 0 0 2px var(--accent);font-weight:650}
.mz-sw-demo{display:block;pointer-events:none}
html{--t:var(--accent);--td:color-mix(in srgb,var(--t) 62%,#000);--tl:color-mix(in srgb,var(--t) 45%,#fff);--off:color-mix(in srgb,var(--t) 9%,#cbcad1)} /* every look is painted from the theme's own colour */
` + look('apple', I('background:var(--off);border:0;border-radius:30px;box-shadow:inset 0 1px 3px #0000001f;'), I('background:color-mix(in srgb,var(--t) 88%,#000);'), I('background:#fff;border-radius:50%;box-shadow:0 2px 5px #0003;'), '',
    I('width:5px;height:5px;right:9px;left:auto;top:10px;border:1.5px solid #77777f;border-radius:50%;background:none;'), I('width:1.5px;height:10px;left:11px;right:auto;top:9px;border:0;border-radius:2px;background:#fff;'))
  + look('jelly', I('background:var(--off);border:0;border-radius:30px;box-shadow:inset 0 2px 5px color-mix(in srgb,var(--td) 25%,transparent),inset 0 0 0 1px #ffffffb0;'), I('background:color-mix(in srgb,var(--t) 52%,#fff);'), I('background:radial-gradient(circle at 34% 26%,#fff 0 9%,#ffffff00 20%),radial-gradient(circle at 70% 76%,#ffffffb0 0 7%,#ffffff00 15%),radial-gradient(circle at 45% 40%,color-mix(in srgb,var(--t) 38%,#fff),color-mix(in srgb,var(--t) 55%,#b9b7c0));border-radius:47% 53% 52% 48%;box-shadow:0 2px 6px color-mix(in srgb,var(--td) 45%,transparent);'), I('background:radial-gradient(circle at 34% 26%,#fff 0 9%,#ffffff00 20%),radial-gradient(circle at 70% 76%,#ffffff90 0 7%,#ffffff00 15%),radial-gradient(circle at 45% 40%,color-mix(in srgb,var(--t) 88%,#fff),var(--td));'))
  + look('sky', I('background:radial-gradient(circle at 74% 28%,#fff 0 1px,#fff0 1.6px),radial-gradient(circle at 60% 66%,#fff 0 .8px,#fff0 1.4px),radial-gradient(circle at 86% 62%,#fff 0 .9px,#fff0 1.5px),linear-gradient(color-mix(in srgb,var(--t) 22%,#0c1026),color-mix(in srgb,var(--t) 46%,#1b2144));border:0;border-radius:30px;box-shadow:inset 0 2px 5px #0006;transition:background .5s;'), I('background:radial-gradient(circle at 12% 104%,#fff 0 9px,#fff0 9.6px),radial-gradient(circle at 36% 112%,#fff 0 9px,#fff0 9.6px),radial-gradient(circle at 58% 120%,#ffffffd0 0 8px,#fff0 8.6px),linear-gradient(color-mix(in srgb,var(--t) 92%,#fff),color-mix(in srgb,var(--t) 38%,#fff));'), I('background:radial-gradient(circle at 32% 36%,#b3b9c6 0 3px,#fff0 3.6px),radial-gradient(circle at 66% 60%,#b3b9c6 0 2.4px,#fff0 3px),radial-gradient(circle at 60% 24%,#c0c5d0 0 1.5px,#fff0 2px),#e6e9f0;border-radius:50%;box-shadow:0 0 0 4px #ffffff14,0 0 8px #ffffff80;'), I('background:radial-gradient(circle at 36% 32%,#fffdf2,color-mix(in srgb,var(--t) 16%,#ffe39a) 75%);box-shadow:0 0 0 4px #ffffff38,0 0 10px #fff3c9;'))
  + look('liquid', I('background:linear-gradient(120deg,color-mix(in srgb,var(--tl) 32%,transparent),color-mix(in srgb,var(--t) 26%,transparent));border:0;border-radius:30px;box-shadow:inset 0 0 0 1px #ffffffa6,inset 0 -4px 8px color-mix(in srgb,var(--t) 28%,transparent),0 2px 8px #0000002e;'), I('background:linear-gradient(120deg,color-mix(in srgb,var(--t) 58%,#fff),color-mix(in srgb,var(--t) 92%,transparent) 55%,color-mix(in srgb,var(--td) 85%,transparent));'), I('background:radial-gradient(circle at 32% 24%,#fff 0 12%,#ffffff40 40%,#ffffff70 100%);border-radius:50%;box-shadow:inset 0 0 0 1px #ffffffd9,inset 0 -3px 6px color-mix(in srgb,var(--t) 50%,transparent),0 2px 6px #00000038;'), '')
  + look('metal', I('background:radial-gradient(circle at 5px 5px,#77757033 0 1px,#0000 1.6px),repeating-linear-gradient(90deg,color-mix(in srgb,var(--t) 16%,#d5d4d0) 0 1px,color-mix(in srgb,var(--t) 16%,#c7c6c2) 1px 2px);border:0;border-radius:6px;box-shadow:inset 0 0 0 1px #8d8b84,inset 0 1px 0 #fff,0 2px 4px #0004;'), '', I('top:5px;left:5px;width:18px;height:18px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff,#b9bdc4 45%,#5d6168);box-shadow:0 3px 4px #0007;'), '',
    I('width:7px;height:7px;top:10.5px;right:7px;left:auto;border-radius:50%;background:color-mix(in srgb,var(--t) 30%,#1a1a1d);box-shadow:inset 0 0 2px #000;'), I('left:7px;right:auto;background:radial-gradient(circle at 40% 35%,var(--tl),var(--t) 60%);box-shadow:0 0 7px 1px var(--t);'))
  + look('lamp', I('background:linear-gradient(#17171a,#232327);border:0;border-radius:9px;overflow:hidden;box-shadow:inset 0 0 0 1px #ffffff1f;'), I('background:radial-gradient(ellipse at 50% 28%,var(--tl) 0,color-mix(in srgb,var(--t) 72%,#000) 46%,color-mix(in srgb,var(--t) 20%,#0d0d10) 82%);'), I('width:2px;height:13px;top:9px;left:13px;border-radius:2px;background:linear-gradient(#8f8f96 0 8px,var(--t) 8px);box-shadow:none;'), I('height:16px;box-shadow:0 0 5px var(--tl);'),
    I('left:12px;top:2px;width:24px;height:9px;border-radius:12px 12px 2px 2px;background:linear-gradient(#5c616b,#33363d);'), I('box-shadow:0 2px 0 color-mix(in srgb,var(--t) 18%,#fff),0 5px 9px 1px var(--tl);'))
  + look('block', I('background:repeating-linear-gradient(125deg,#fff 0 3px,#dcdcdc 3px 4px);border:0;border-radius:3px;box-shadow:inset 0 0 0 2px #15151a,2px 2px 0 #15151a;'), I('background:repeating-linear-gradient(125deg,var(--t) 0 3px,color-mix(in srgb,var(--t) 84%,#000) 3px 4px);'), I('top:4px;left:4px;width:20px;height:20px;border-radius:2px;background:radial-gradient(circle,var(--t) 0 2.4px,#fff 2.8px 4.6px,var(--t) 5px);box-shadow:0 0 0 2px #15151a;'), I('content:"✓";background:#fff;color:#15151a;font:900 15px/20px system-ui,sans-serif;text-align:center;'))
  + look('pixel', I('background:color-mix(in srgb,var(--t) 16%,#6a6772);border:0;border-radius:0;box-shadow:inset 0 0 0 2px #120d1c,inset 0 5px 0 color-mix(in srgb,var(--t) 16%,#83808b),inset 0 -5px 0 color-mix(in srgb,var(--t) 16%,#4d4a55);'), I('background:var(--t);box-shadow:inset 0 0 0 2px #120d1c,inset 0 5px 0 color-mix(in srgb,var(--t) 74%,#fff),inset 0 -5px 0 color-mix(in srgb,var(--t) 72%,#000);'), I('top:4px;left:4px;width:20px;height:20px;border-radius:0;background:linear-gradient(90deg,#0000 5px,var(--td) 5px 7px,#0000 7px 9px,var(--td) 9px 11px,#0000 11px 13px,var(--td) 13px 15px,#0000 15px) 0 5px/100% 10px no-repeat,#f7f5ee;box-shadow:0 0 0 2px #120d1c,inset 0 -3px 0 #cfccc2;'), '')
  + look('flip', I('background:#3b3d42;border:0;border-radius:6px;box-shadow:inset 0 0 0 1px #5b5e66,inset 0 2px 0 #60636b,0 2px 4px #0005;'), '', I('content:"OFF";top:4px;left:4px;width:40px;height:20px;border-radius:3px;background:linear-gradient(#2b2d31 49%,#17181b 49% 52%,#25272b 52%);color:#c3c5ca;font:800 11px/20px system-ui,sans-serif;letter-spacing:.06em;text-align:center;box-shadow:0 1px 2px #0008;transform:none;'), I('content:"ON";background:linear-gradient(color-mix(in srgb,var(--t) 62%,#fff) 49%,var(--td) 49% 52%,color-mix(in srgb,var(--t) 72%,#fff) 52%);color:#121014;transform:none;'))
  + look('holo', I('background:linear-gradient(90deg,#ffffff08,#ffffff14);border:0;border-radius:0;clip-path:polygon(7px 0,100% 0,100% calc(100% - 7px),calc(100% - 7px) 100%,0 100%,0 7px);background-color:#0c0f18;box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--t) 32%,#7d8494);'), I('background:linear-gradient(90deg,color-mix(in srgb,var(--t) 45%,transparent),color-mix(in srgb,var(--t) 12%,transparent));background-color:color-mix(in srgb,var(--t) 10%,#07090f);box-shadow:inset 0 0 0 1.5px color-mix(in srgb,var(--t) 82%,#fff),inset 0 0 8px var(--t);'), I('top:7px;left:7px;width:14px;height:14px;border-radius:50%;background:radial-gradient(circle,#fff 0 14%,color-mix(in srgb,var(--t) 32%,#8a91a1) 55%);box-shadow:0 0 0 2px #ffffff1c;'), I('background:radial-gradient(circle,#fff 0 20%,color-mix(in srgb,var(--t) 75%,#fff) 55%);box-shadow:0 0 0 2px color-mix(in srgb,var(--t) 40%,transparent),0 0 8px var(--t);'));
  document.head.append(css);
  apply();
}

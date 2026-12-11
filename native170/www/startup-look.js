'use strict';
// 啟動畫面與登入頁跟隨使用者主題：每次套用主題就存下背景與主色，下次開 App 在載入前先畫上。
{
  const KEY = 'mz-startup-look';
  const save = () => {
    try {
      const b = getComputedStyle(document.body), r = getComputedStyle(document.documentElement);
      const v = { bg: b.backgroundColor, img: b.backgroundImage === 'none' ? '' : b.backgroundImage, accent: r.getPropertyValue('--accent').trim(), dark: document.documentElement.classList.contains('mz-dark') };
      if (v.img.length > 4000) v.img = '';
      localStorage.setItem(KEY, JSON.stringify(v));
    } catch {}
    document.getElementById('mz-startup-look')?.remove();
  };
  const before = applyTheme;
  applyTheme = function (...a) { const r = before.apply(this, a); setTimeout(save, 0); return r; };
  // 未登入時的登入頁原本不套主題，背景會停在預設紫色
  const renderBefore = render;
  render = function (...a) { const r = renderBefore.apply(this, a); if (document.querySelector('.login-gate') && !document.documentElement.dataset.mzGateThemed) { document.documentElement.dataset.mzGateThemed = '1'; try { applyTheme(); } catch {} } return r; };
}

'use strict';
// 3.4.1: an AI's new reply appears bit by bit (only replies that arrive while the chat is open; older messages show at
// once). 2026-12-27: each bit bleeds in like ink (blurred → sharp) instead of popping up. The full text is in the bubble
// from the start, so the chat doesn't jump, and a repaint in the middle just continues where it was. Tables, pictures and
// stickers show at once; only the text is typed out. Turned off with prefers-reduced-motion.
{
  const seen = new Map();      // chat id → Set of message ids already on screen
  const typing = new Map();    // message id → { start, ms }
  let frame = 0;
  const INK = 520;             // how long one bit takes to bleed in
  const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  const aiChat = () => typeof chatId === 'string' && chatId && !chatId.startsWith('human:') && !chatId.startsWith('feedback');
  const messages = () => [...document.querySelectorAll('.message-scroll .message[data-message-id]:not(.mine)')];
  const textNodes = (el) => {
    const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest('.chat-table,.chat-svg,.chat-code,.message-time,.message-meta,time,.mz-think,.reactions') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    for (let n = w.nextNode(); n; n = w.nextNode()) if (n.nodeValue) out.push(n);
    return out;
  };
  const prepare = (el) => {
    const bubble = el.querySelector('.bubble'); if (!bubble || bubble.classList.contains('sticker-only') || bubble.classList.contains('photo-only')) return null;
    if (bubble._tw) return bubble._tw;
    const total = textNodes(bubble).reduce((s, n) => s + n.nodeValue.length, 0);
    if (total < 2) return null;
    bubble._tw = { bubble, total };
    return bubble._tw;
  };
  // split into graphemes (kaomoji and emoji stay whole), at most ~180 pieces
  const cut = (t) => { try { return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(t)].map((x) => x.segment); } catch { return Array.from(t); } };
  const ink = (el, tw, job) => {
    const size = Math.max(1, Math.ceil(tw.total / 180)), gone = performance.now() - job.start; let n = 0;
    for (const node of textNodes(tw.bubble)) {
      const parts = cut(node.nodeValue), f = document.createDocumentFragment();
      for (let k = 0; k < parts.length; k += size) {
        const text = parts.slice(k, k + size).join(''), at = (n / tw.total) * job.ms - gone; n += text.length;
        if (!text.trim() || at < -INK) { f.append(text); continue; }
        const x = document.createElement('span'); x.className = 'mz-ink'; x.textContent = text; x.style.animationDelay = Math.round(at) + 'ms'; f.append(x);
      }
      node.replaceWith(f);
    }
  };
  const finish = (tw) => { tw.bubble.querySelectorAll('.mz-ink').forEach((x) => x.replaceWith(...x.childNodes)); tw.bubble.normalize(); tw.bubble._tw = null; };
  const step = () => {
    frame = 0;
    const now = performance.now();
    for (const el of messages()) {
      const id = el.dataset.messageId, job = typing.get(id); if (!job) continue;
      const fresh = !el.querySelector('.bubble')?._tw, tw = prepare(el); if (!tw) { typing.delete(id); continue; }
      if (now - job.start >= job.ms + INK) { finish(tw); typing.delete(id); } else if (fresh) ink(el, tw, job);
    }
    for (const [id, job] of typing) if (now - job.start > job.ms + INK + 500) typing.delete(id);
    if (typing.size) frame = requestAnimationFrame(step);
  };
  const scan = () => {
    if (!aiChat() || reduced() || state?.settings?.mzTypewriter === false) return;
    const list = messages(); if (!list.length) return;
    let known = seen.get(chatId);
    if (!known) { seen.set(chatId, new Set(list.map((m) => m.dataset.messageId))); return; }
    for (const el of list) {
      const id = el.dataset.messageId;
      if (known.has(id)) continue;
      known.add(id);
      const len = (el.querySelector('.bubble')?.textContent || '').length;
      if (len < 2) continue;
      typing.set(id, { start: performance.now(), ms: Math.min(2600, Math.max(400, len * 32)) });
    }
    if (typing.size) { step(); if (!frame) frame = requestAnimationFrame(step); }
  };
  const css = document.createElement('style');
  css.textContent = '.mz-ink{animation:mz-ink ' + INK + 'ms cubic-bezier(.2,.7,.3,1) both}@keyframes mz-ink{from{opacity:0;filter:blur(7px)}55%{opacity:.75;filter:blur(2.2px)}to{opacity:1;filter:blur(0)}}';
  document.head.append(css);
  const before = render;
  render = function (...a) { const r = before.apply(this, a); try { scan(); if (typing.size) step(); } catch {} return r; };
  // replies can also be added without a full render (live updates)
  try { new MutationObserver(() => { if (aiChat()) scan(); }).observe(document.getElementById('app'), { childList: true, subtree: true }); } catch {}
  window.mzTypewriter = { scan, typing };
}

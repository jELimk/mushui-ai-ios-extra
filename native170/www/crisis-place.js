'use strict';
// Resolve local helplines on the device for the AI chat help message.
{
  const W = WebEngine;
  const LINES = {
    TW: ['119', '1925 安心專線（24 小時）', '119', 'the 1925 helpline (24 hours)'],
    CA: ['911', '988 自殺危機專線（可打電話或傳簡訊，24 小時）', '911', '988, the Suicide Crisis Helpline (call or text, 24 hours)'],
    US: ['911', '988 自殺與危機專線（可打電話或傳簡訊，24 小時）', '911', '988, the Suicide & Crisis Lifeline (call or text, 24 hours)'],
    HK: ['999', '撒瑪利亞防止自殺會 2389 2222（24 小時）', '999', 'The Samaritan Befrienders 2389 2222 (24 hours)'],
    MO: ['999', '明愛生命熱線 2852 5222（24 小時）', '999', 'Caritas Life Hope Hotline 2852 5222 (24 hours)'],
    CN: ['120 或 110', '希望 24 熱線 400-161-9995（24 小時）', '120 or 110', 'Hope 24 Hotline 400-161-9995 (24 hours)'],
    JP: ['119', 'いのちの電話 0570-783-556', '119', 'Inochi no Denwa 0570-783-556'],
    KR: ['119', '自殺預防諮詢電話 109（24 小時）', '119', 'the suicide prevention line 109 (24 hours)'],
    SG: ['995', 'SOS 1767（24 小時）', '995', 'SOS 1767 (24 hours)'],
    MY: ['999', 'Talian HEAL 15555', '999', 'Talian HEAL 15555'],
    GB: ['999', 'Samaritans 116 123（24 小時）', '999', 'Samaritans 116 123 (24 hours)'],
    AU: ['000', 'Lifeline 13 11 14（24 小時）', '000', 'Lifeline 13 11 14 (24 hours)'],
    NZ: ['111', '1737（可打電話或傳簡訊，24 小時）', '111', '1737 (call or text, 24 hours)'],
  };
  // Rough boxes (south, north, west, east). Where boxes overlap (Canada / US, Japan / Korea…), the time zone decides.
  const BOXES = {
    MO: [22.1, 22.22, 113.52, 113.6], HK: [22.15, 22.57, 113.83, 114.45], TW: [21.8, 26.4, 118.1, 122.1],
    SG: [1.15, 1.48, 103.6, 104.1], JP: [24, 45.6, 122.9, 146], KR: [33, 38.7, 124.5, 131], CN: [18, 53.6, 73.5, 135],
    MY: [0.8, 7.4, 99.6, 119.3], GB: [49.8, 60.9, -8.7, 1.8], AU: [-44, -10, 112.9, 153.7], NZ: [-47.4, -34.3, 166, 178.6],
    CA: [41.6, 83.2, -141, -52.6], US: [24.4, 49.4, -125, -66.9], US2: [51, 71.5, -170, -130], US3: [18.9, 22.3, -160.3, -154.8],
  };
  const fromZone = () => {
    let z = ''; try { z = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch {}
    const map = { 'Asia/Taipei': 'TW', 'Asia/Hong_Kong': 'HK', 'Asia/Macau': 'MO', 'Asia/Shanghai': 'CN', 'Asia/Chongqing': 'CN', 'Asia/Urumqi': 'CN', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Kuching': 'MY', 'Europe/London': 'GB', 'Pacific/Auckland': 'NZ', 'Pacific/Honolulu': 'US' };
    if (map[z]) return map[z];
    if (/^Australia\//.test(z)) return 'AU';
    if (/^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay|Dawson_Creek|Dawson|Swift_Current|Rankin_Inlet|Cambridge_Bay|Inuvik|Atikokan|Blanc-Sablon|Creston|Fort_Nelson|Resolute|Thunder_Bay|Nipigon|Rainy_River|Pangnirtung)$/.test(z)) return 'CA';
    if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Boise|Juneau|Sitka|Nome|Adak|Metlakatla|Yakutat|Menominee|Indiana\/.*|Kentucky\/.*|North_Dakota\/.*)$/.test(z)) return 'US';
    return '';
  };
  const fromPoint = (lat, lon) => {
    const hits = [...new Set(Object.entries(BOXES).filter(([, b]) => lat >= b[0] && lat <= b[1] && lon >= b[2] && lon <= b[3]).map(([k]) => k.slice(0, 2)))];
    if (hits.length === 1) return hits[0];
    if (!hits.length) return fromZone();
    const z = fromZone();
    return hits.includes(z) ? z : hits[0];
  };
  const KEY = 'mzCrisisPlace', ASKED = 'mzCrisisPlaceAsked';
  // 只有授權位置後才用定位結果；沒授權不猜國家，顯示通用說法並提示尚未授權。
  const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch { return {}; } };
  const remember = (code) => { try { localStorage.setItem(KEY, JSON.stringify({ code, by: 'gps', at: Date.now() })); } catch {} };
  const forget = () => { try { localStorage.removeItem(KEY); } catch {} };
  const granted = () => saved().by === 'gps';
  const now = () => (granted() && LINES[saved().code] && saved().code) || '';

  // 取得大概位置（第一次會跳系統授權），10 秒放棄。
  let asking = null;
  const locate = () => asking || (asking = (async () => {
    try {
      if (window.AndroidHost) { const r = await call('locationPermission'); if (!r?.granted) throw Error('no'); }
      if (!navigator.geolocation) throw Error('no');
      const pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { enableHighAccuracy: false, timeout: 10000, maximumAge: 3600000 }));
      remember(fromPoint(pos.coords.latitude, pos.coords.longitude) || 'XX');
      return now();
    } catch (e) { if (e?.code === 1 || e?.message === 'no') forget(); return now(); }
    finally { setTimeout(() => { asking = null; }, 0); }
  })());

  const T = (zh, e) => (locale() === 'en' ? e : zh);
  let open = null;
  const box = (title, body, yes, no, onYes) => {
    open?.remove();
    const el = document.createElement('div');
    el.className = 'modal-backdrop mz-place-ask';
    el.style.zIndex = '9999';
    el.innerHTML = '<section class="sheet" role="dialog" aria-modal="true"><div class="handle"></div><div class="sheet-title"><h2></h2></div><p class="help"></p><div class="sheet-actions"><button type="button" class="pill" data-k="no"></button><button type="button" class="pill primary" data-k="yes"></button></div></section>';
    el.querySelector('h2').textContent = title;
    el.querySelector('.help').textContent = body;
    el.querySelector('[data-k=yes]').textContent = yes;
    el.querySelector('[data-k=no]').textContent = no;
    el.addEventListener('click', async (e) => {
      const k = e.target.closest('button')?.dataset.k;
      if (!k && e.target !== el) return;
      e.stopPropagation();
      el.remove(); open = null;
      if (k === 'yes') await onYes();
    });
    document.body.appendChild(el); open = el;
  };
  const ask = () => box(T('讓沐水知道你大概在哪裡', 'Let Mizuki know roughly where you are'),
    T('只用來判斷你在哪個國家或地區，在你難過的時候顯示當地正確的危機專線。位置只存在這台裝置，不會上傳。', 'Only used to tell which country or region you are in, so the right local crisis line can be shown when you are having a hard time. It stays on this device and is never uploaded.'),
    T('允許', 'Allow'), T('先不要', 'Not now'),
    async () => { await locate(); toast(granted() ? T('已設定，需要時會顯示當地危機專線', 'Done. Local crisis lines will be shown when needed.') : T('沒有取得位置權限，可以到系統設定開啟', 'Location was not allowed. You can turn it on in system settings.')); });
  const denied = () => box(T('尚未授權位置', 'Location not allowed'),
    T('沒有位置權限，所以沒辦法顯示你所在地的危機專線。如果你現在有危險，請撥打當地的緊急電話。', 'Without location permission, the crisis line for where you are cannot be shown. If you are in danger right now, please call your local emergency number.'),
    T('開啟授權', 'Allow location'), T('知道了', 'OK'),
    async () => { await locate(); if (!granted()) toast(T('請到系統設定開啟沐水的位置權限', 'Please allow location for Mizuki in system settings.')); });

  // 下載後第一次開 App 就問；已授權的話每次開啟安靜更新（出國也正確）。
  setTimeout(() => {
    if (granted()) { locate(); return; }
    let asked = ''; try { asked = localStorage.getItem(ASKED) || ''; } catch {}
    if (asked) return;
    try { localStorage.setItem(ASKED, '1'); } catch {}
    ask();
  }, 1200);

  const locale = () => window.mzCurrentLocale?.() || MizukiLocales.resolve();
  const line = (code, en) => {
    const x = LINES[code];
    if (en) return x ? `If you are in danger right now, please call ${x[2]}. To talk to someone, you can call ${x[3]}.` : 'If you are in danger right now, please call your local emergency number. Talking to someone at a local crisis line can help too.';
    return x ? `如果你現在有危險，請馬上打 ${x[0]}。想找人說說話，也可以打 ${x[1]}。` : '如果你現在有危險，請馬上打當地的緊急電話。想找人說說話，也可以打當地的自殺防治或心理支持專線。';
  };
  // For the voice AI's instructions: the numbers for where the person last was.
  window.mzHotlineLine = () => { const x = LINES[now()]; return x ? `有危險打 ${x[0]}、想說話可打 ${x[1]}` : '有危險打當地的緊急電話、想說話可打當地的心理支持專線'; };

  const before = W.crisisHelpOnce;
  if (typeof before === 'function') {
    W.crisisHelpOnce = async (text) => {
      const where = granted() ? locate() : Promise.resolve('');
      const shown = await before(text);
      if (!shown) return '';
      const code = await Promise.race([where, new Promise((r) => setTimeout(() => r(now()), 6000))]);
      if (!granted()) setTimeout(denied, 400);
      const lang = locale(), msg = line(code, lang === 'en');
      return lang === 'zh-Hans' ? MizukiLocales.simplify(msg) : msg;
    };
  }
  window.mzCrisisPlace = { locate, ask, granted, fromPoint, fromZone, line, here: now };
}

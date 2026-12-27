'use strict';

Object.assign(featureDefaults,{deviceEventsEnabled:false,deviceEventTargets:[],deviceEventAppOpen:false,deviceEventBattery:false,deviceEventScreen:false,deviceEventIdle:false,deviceEventSpend:false});

const lifeBeforeDeviceEvents=lifePage;

notificationPage=function(){const canSelect=[...(state.ais||[]).filter(x=>x.specialStar).map(x=>({id:'ai:'+x.id,name:x.name,type:'AI',avatar:x.avatar})),...((state.human?.friends||[]).filter(x=>x.specialStar).map(x=>({id:'human:'+x.id,name:x.name,type:'人類',avatar:x.avatar})))],android=!!window.AndroidHost;return `<section class="card"><h3>訊息與來電通知</h3><p class="help">通知權限與好友背景接收集中在這裡。${deviceLabel()}會依作業系統提供可用選項。</p><button class="pill" data-action="notifications">${icon('chat')}　開啟訊息與來電通知</button>${android?'<button class="pill" data-action="batteryOptimizationPermission">允許背景活動不受電池最佳化限制</button><p class="small">電池最佳化豁免可減少延遲；Android 深度睡眠、關機或系統強制停止仍會中斷工作。</p>':''}${humanData().connected?`<button class="pill" data-action="humanBackground">好友背景接收：${humanData().background?'ON':'OFF'}</button>`:''}</section><section class="card"><h3>精準位置</h3>${(android||navigator.geolocation)?`${toggle('preciseLocation','使用精確定位','啟用時會立即請求系統定位並讀取座標；只有另開位置分享後，座標才會送往好友伺服器或你選擇的 AI API。') }${android?'<button class="pill" data-action="preciseLocationPermission">授權精確定位</button>':''}`:'<p class="help">這個平台沒有可用的精確定位權限介面。</p>'}<p class="small">啟用後會立即擷取一次高精度座標。座標只在你另行開啟分享時才會外傳；睡眠、網路與系統省電可能暫停後續背景更新。</p></section><section class="card"><h3>星星 · 裝置事件</h3><p class="help">此功能預設關閉。開啟並選好星星後，Mizuki才會把你選取的事件轉成簡短訊息傳給對象；同一事件半小時內不重複。AI 事件會呼叫已設定的聊天 API，可能產生費用。只傳事件名稱與必要的 App 顯示名稱，不讀取通知、訊息、銀行或付款內容。</p>${android?`<button class="pill" data-action="allStarEvents">開啟所有可用事件權限</button>${toggle('deviceEventsEnabled','允許裝置事件提醒','Android 需額外開啟「使用情況存取權」。')}${toggle('deviceEventAppOpen','開啟其他 App 時提醒','僅讀取前景 App 名稱；同一 App 半小時內不重複提醒。')}${toggle('deviceEventBattery','電量／充電狀態提醒','只在低電量、開始充電或充滿時產生事件。')}${toggle('deviceEventScreen','螢幕開啟／關閉提醒','Android 背景服務運作期間偵測螢幕狀態變化。')}${toggle('deviceEventIdle','長時間未使用／持續使用提醒','亮屏達 4 小時或螢幕關閉 8 小時才提醒；電源管理仍可能延後。')}`:'<p class="help">此版本無法取得 Android 裝置事件權限；iOS、iPadOS 與 Windows 不提供跨 App 開啟與鎖屏監測 API。</p>'}${canSelect.length?`<button class="setting-choice" data-action="deviceEventTargets"><span>接收對象（${(draft.deviceEventTargets||[]).length}）</span><span>選擇 ›</span></button>`:'<p class="help">先在聯絡人中把 AI 或好友標記為「星星」，才能選為提醒對象。</p>'}${android?'<button class="pill" data-action="deviceEventsPermission">開啟 Android 使用情況存取權</button>':''}<p class="small">iOS 不允許偵測其它 App、鎖屏、關機或消費；本 App 不讀取支付通知或銀行資料。位置與人類即時位置分享將在各自權限流程中單獨處理。</p></section>`;};

actions.batteryOptimizationPermission=async()=>{const r=await call('batteryOptimizationPermission');toast(r.granted?'目前已排除電池最佳化限制':r.settingsOpened?'請在系統視窗允許背景活動':'電池最佳化設定未變更',2200);};

actions.allStarEvents=()=>{for(const k of ['deviceEventAppOpen','deviceEventBattery','deviceEventScreen','deviceEventIdle','deviceEventSpend'])draft[k]=true;dirty=true;render();toast('已勾選所有 Android 裝置事件；儲存後生效',1800);};

actions.deviceEventTargets=()=>{const options=[...(state.ais||[]).filter(x=>x.specialStar).map(x=>({id:'ai:'+x.id,name:x.name,type:'AI'})),...((state.human?.friends||[]).filter(x=>x.specialStar).map(x=>({id:'human:'+x.id,name:x.name,type:'人類'})))];showModal('星星提醒對象',`<p class="help">只列出你已標記星星的 AI 與好友。</p><div class="flex target-shortcuts"><button class="pill" data-action="selectAllDeviceTargets">選取所有已標記星星</button><button class="pill" data-action="clearDeviceTargets">清除選取</button></div><div class="choice-list">${options.map(x=>`<label class="setting-choice"><span>${esc(x.name)} <small>${x.type}</small></span><input type="checkbox" data-device-target="${esc(x.id)}" ${(draft.deviceEventTargets||[]).includes(x.id)?'checked':''}></label>`).join('')||'<p class="help">目前沒有可選對象。</p>'}</div><div class="sheet-actions"><button class="pill primary" data-action="saveDeviceTargets">儲存選擇</button></div>`);};

actions.selectAllDeviceTargets=()=>{document.querySelectorAll('[data-device-target]').forEach(x=>x.checked=true);};actions.clearDeviceTargets=()=>{document.querySelectorAll('[data-device-target]').forEach(x=>x.checked=false);};

actions.saveDeviceTargets=()=>{draft.deviceEventTargets=[...document.querySelectorAll('[data-device-target]:checked')].map(x=>x.dataset.deviceTarget);dirty=true;closeModal();render();};

actions.deviceEventsPermission=async()=>{const r=await call('deviceEventsPermission');toast(r.granted?'使用情況存取權已開啟':'請在 Android 設定中允許Mizuki使用情況存取權',2200);};

actions.confirmDeviceEvents=()=>showModal('允許裝置事件提醒',`<p class="help">開啟後，Android 會在你選擇的情況下讀取前景 App 名稱、電量與螢幕狀態，並傳送簡短事件給你選好的星星。</p><ul><li>同一事件半小時內不重複。</li><li>AI 對象會使用你的聊天 API，可能產生費用；真人對象會使用好友伺服器。</li><li>不讀取通知、私訊、銀行或付款內容。</li><li>需要 Android 使用情況存取權及持續背景服務；可能增加耗電。可在此關閉或撤銷系統授權。</li></ul><div class="sheet-actions"><button class="pill" data-action="cancelDeviceEvents">取消</button><button class="pill primary" data-action="allowDeviceEvents">同意並開啟</button></div>`);

actions.allowDeviceEvents=()=>{draft.deviceEventsEnabled=true;draft.deviceEventsChoice={on:true,at:Date.now()};dirty=true;closeModal();render();};actions.cancelDeviceEvents=closeModal;

actions.preciseLocationPermission=async()=>{const r=await call('preciseLocationPermission');toast(r.granted?'精確定位已授權；請按右上角儲存':'請在系統視窗允許精確定位',2000);};

actions.save=saveSettings;

// Spending detection is opt-in and runs only on Android's notification listener.

const lifeWithDeviceSpend=lifePage;

lifePage=function(){let html=lifeWithDeviceSpend(),idle=toggle('deviceEventIdle','長時間未使用／持續使用提醒','亮屏達 4 小時或螢幕關閉 8 小時才提醒；電源管理仍可能延後。');return html.replace(idle,idle+toggle('deviceEventSpend','可能消費時提醒','需開啟 Android 通知存取權；只在本機暫讀標題與摘要辨識交易關鍵字，不保存或傳送通知原文，只送出事件與 App 名稱，可能誤判。')).replace('<button class="pill" data-action="deviceEventsPermission">開啟 Android 使用情況存取權</button>','<button class="pill" data-action="deviceEventsPermission">開啟 Android 使用情況存取權</button><button class="pill" data-action="spendingPermission">開啟 Android 通知存取權（消費提醒）</button>').replace('只傳事件名稱與必要的 App 顯示名稱，不讀取通知、訊息、銀行或付款內容。','一般事件只傳事件名稱與必要的 App 顯示名稱；只有開啟消費提醒時，才會在裝置本機暫讀通知標題與摘要並丟棄原文。').replace('<li>不讀取通知、私訊、銀行或付款內容。</li>','<li>消費提醒會暫讀通知標題與摘要在本機辨識交易，原文不保存、不傳送；需另開通知存取權，可隨時撤銷。</li>');};

actions.spendingPermission=async()=>{const r=await call('spendingPermission');toast(r.granted?'通知存取權已開啟':'請在 Android 設定中允許Mizuki讀取通知；只用於本機消費判斷',2600);};

const optionsBeforeDeviceStar=chatOptions;chatOptions=function(){optionsBeforeDeviceStar();const anchor=document.querySelector('#modalError')||document.querySelector('.sheet');if(isHumanChat()){const id=chatId.slice(6),p=humanFriend(id);anchor?.insertAdjacentHTML('beforebegin',`<button class="setting-choice" data-action="toggleChatSpecial"><span>${p.specialStar?'★ 已標記星星':'☆ 標記星星'}</span><span>只用於你選擇的事件提醒</span></button>`);}else{const ch=state.chats.find(c=>c.id===chatId);if(ch)anchor?.insertAdjacentHTML('beforebegin',`<div class="card"><h3>星星</h3>${ch.members.map(id=>{const p=ai(id);return `<button class="setting-choice" data-toggleaispecial="${esc(id)}"><span>${p.specialStar?'★':'☆'} ${esc(p.name)}</span><span>${p.specialStar?'已標記':'標記'}</span></button>`;}).join('')}<p class="small">只用於你明確選擇的裝置事件提醒。</p></div>`);}};actions.chatOptions=chatOptions;

actions.toggleChatSpecial=async()=>{const id=chatId.slice(6),p=humanFriend(id);await humanCall({action:'specialStar',id,value:!p.specialStar});closeModal();render();};

document.addEventListener('click',async e=>{const b=e.target.closest('[data-toggleaispecial]');if(!b)return;try{const id=b.dataset.toggleaispecial,p=ai(id);await mutate('contact',{id,specialStar:!p.specialStar});chatOptions();}catch(err){toast(err.message);}});


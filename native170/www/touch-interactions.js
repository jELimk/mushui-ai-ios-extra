'use strict';

const isTouchDevice=()=>!!(window.AndroidHost||window.IOSHost||/Android|iPhone|iPad/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1));

const touchMenuBefore=messageActions;

messageActions=function(id){window.getSelection()?.removeAllRanges();touchMenuBefore(id);const m=messageById(id);if(!m)return;const links=String(m.text||'').match(/https?:\/\/[^\s<>"\u3000]+/gi)||[];document.querySelector('.sheet .sheet-actions')?.insertAdjacentHTML('beforeend',`${m.text?'<button class="pill" data-action="copyMessageText">複製文字</button>':''}${links.length?'<button class="pill" data-action="copyMessageLinks">複製連結</button>':''}<button class="pill" data-action="forwardMessage">轉發訊息</button>`);};

async function copyChatText(text){if(!text)return;try{await navigator.clipboard.writeText(text);}catch{const el=document.createElement('textarea');el.value=text;el.style.cssText='position:fixed;top:0;left:-1000px';document.body.append(el);el.select();const copied=document.execCommand('copy');el.remove();if(!copied)throw Error('無法複製，請檢查系統剪貼簿設定');}closeModal();toast('已複製');}

actions.copyMessageText=()=>copyChatText(messageById(messageMenuId)?.text||'');

actions.copyMessageLinks=()=>copyChatText((String(messageById(messageMenuId)?.text||'').match(/https?:\/\/[^\s<>"\u3000]+/gi)||[]).join('\n'));

let forwardCandidate=null;

actions.forwardMessage=()=>{const m=messageById(messageMenuId);if(!m)return;forwardCandidate=structuredClone(m);const chats=state.chats.map(c=>({id:c.id,name:title(c)})),humans=humanData().friends.filter(p=>!p.official).map(p=>({id:'human:'+p.id,name:p.name}));showModal('轉發訊息',`<p class="help">選擇聊天室，確認後轉發。</p>${[...chats,...humans].map(c=>`<button class="setting-choice full" data-forward-chat="${esc(c.id)}">${esc(c.name)}</button>`).join('')}`);};

document.addEventListener('click',e=>{const b=e.target.closest('[data-forward-chat]');if(!b||!forwardCandidate)return;const dest=b.dataset.forwardChat,m=structuredClone(forwardCandidate);showModal('確認轉發',`<p>${esc(messageLabel(m))}</p><button class="pill primary" id="confirmForward">轉發</button>`);document.getElementById('confirmForward').onclick=async()=>{const button=document.getElementById('confirmForward');button.disabled=true;try{const payload={id:dest,text:m.text||'',images:m.images||[],audio:m.audio||null,files:m.files||[],sticker:m.sticker||null,clientMessageId:crypto.randomUUID(),forwarded:true};const r=await call(dest.startsWith('human:')?'human':'send',dest.startsWith('human:')?{...payload,id:dest.slice(6),action:'send'}:payload);if(r.state)state=r.state;forwardCandidate=null;closeModal();toast('已轉發');render();}catch(err){button.disabled=false;modalError(err);}};});

let touchMessageGesture=null;

// 3.2.1: the bottom edge belongs to the system and the left edge to swipe-back, not to message swipes.
const inSystemEdge=(x,y)=>y>innerHeight-56||x<28||x>innerWidth-14;

document.addEventListener('pointerdown',e=>{if(!isTouchDevice()||e.pointerType==='mouse'||e.button!==0)return;if(inSystemEdge(e.clientX,e.clientY))return;const row=e.target.closest('.message[data-message-id]');if(!row||!e.target.closest('.message-body')||e.target.closest('button,a,input,textarea,audio,video'))return;const g={row,id:row.dataset.messageId,pointer:e.pointerId,x:e.clientX,y:e.clientY,dx:0,axis:'',long:false};g.timer=setTimeout(()=>{if(touchMessageGesture!==g||g.axis)return;g.long=true;window.getSelection()?.removeAllRanges();messageActions(g.id);},520);touchMessageGesture=g;},{passive:true});

document.addEventListener('pointermove',e=>{const g=touchMessageGesture;if(!g||g.pointer!==e.pointerId)return;const dx=e.clientX-g.x,dy=e.clientY-g.y;if(Math.abs(dx)>9||Math.abs(dy)>9){clearTimeout(g.timer);if(!g.axis)g.axis=Math.abs(dx)>Math.abs(dy)*1.2?'x':'y';}if(g.axis==='x'){if(e.cancelable)e.preventDefault();g.dx=dx;g.row.style.willChange='transform';if(!g.frame)g.frame=requestAnimationFrame(()=>{g.frame=0;g.row.style.transform=`translateX(${Math.max(-72,Math.min(72,g.dx))}px)`;});}},{passive:false});

for(const type of ['pointerup','pointercancel'])document.addEventListener(type,e=>{const g=touchMessageGesture;if(!g||g.pointer!==e.pointerId)return;touchMessageGesture=null;clearTimeout(g.timer);cancelAnimationFrame(g.frame);g.row.style.transition='transform 180ms ease-out';g.row.style.transform='translateX(0)';setTimeout(()=>{g.row.style.transition='';g.row.style.transform='';g.row.style.willChange='';},200);if(type==='pointerup'&&!g.long&&g.axis==='x'){if(g.dx>=56)replyMessageId(g.id);else if(g.dx<=-56){const m=messageById(g.id);if(m&&messageAuthor(m)==='me')editMessageId(g.id);else messageActions(g.id);}}});

const touchStyle=document.createElement('style');touchStyle.textContent=`.conversation,.message-scroll,.message-list{min-width:0;max-width:100%;overflow-x:clip}.message-list{overflow-x:clip}.message{min-width:0;max-width:100%}.message-body{min-width:0}.message .bubble{overflow-wrap:anywhere}.touch-message-ui .message{touch-action:pan-y}.touch-message-ui .message .bubble,.touch-message-ui .message .bubble *,.touch-message-ui .message-action-preview{-webkit-touch-callout:none!important;-webkit-user-select:none!important;user-select:none!important}.desktop-platform .message .bubble,.desktop-platform .message .bubble span{user-select:text!important;-webkit-user-select:text!important}.touch-message-ui .message-scroll::-webkit-scrollbar:horizontal{height:0}.touch-message-ui .message-scroll{overflow-x:hidden}`;document.head.append(touchStyle);document.body.classList.toggle('touch-message-ui',isTouchDevice());

const renderWithTouchFix=render;

render=function(){renderWithTouchFix();const name=document.querySelector('.wx-profile-main>span:not(.avatar):not(.spacer)'),status=document.querySelector('.wx-status-bubble');if(name&&status){const parent=status.parentElement.getBoundingClientRect(),style=getComputedStyle(status);status.style.marginLeft=Math.max(0,name.getBoundingClientRect().left-parent.left-parseFloat(getComputedStyle(status.parentElement).paddingLeft||0)-parseFloat(style.paddingLeft||0))+'px';}};

const permissionPageBefore=notificationPage;

notificationPage=function(){return `<section class="card"><h3>裝置權限</h3><p class="small">可依序申請相機、麥克風、通知與定位，也可分別授權。每項都由系統確認；拒絕某項不會阻止申請其他項目。照片採用系統挑選器，只需授權您選取的照片。</p><button class="pill primary" data-action="requestUsablePermissions">依序申請可用權限</button><div class="permission-grid">${[['camera','相機'],['microphone','麥克風'],['notifications','通知'],['location','精確位置'],...(window.AndroidHost?[['background','背景位置'],['usage','App使用情況'],['noticeAccess','通知存取'],['battery','背景電池設定']]:[])].map(([id,name])=>`<button class="setting-choice" data-device-permission="${id}">${name}</button>`).join('')}</div><p class="small">Android 的使用情況、通知存取與背景設定需在系統設定逐項開啟。此 iOS 建置尚無跨 App 使用情況或付款監測能力；這些項目不會顯示成已授權。</p></section>`+permissionPageBefore();};

async function requestDevicePermission(kind){if(kind==='camera'||kind==='microphone'){if(window.AndroidHost)return Desktop.invoke(kind==='camera'?'cameraPermission':'microphone');const stream=await navigator.mediaDevices.getUserMedia(kind==='camera'?{video:true}:{audio:true});stream.getTracks().forEach(t=>t.stop());return {granted:true};}if(kind==='notifications')return call('notifications');if(kind==='location'){if(window.AndroidHost)return call('preciseLocationPermission');return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(()=>resolve({granted:true}),reject,{enableHighAccuracy:true,timeout:20000}));}const ops={usage:'deviceEventsPermission',noticeAccess:'spendingPermission',battery:'batteryOptimizationPermission'};if(!window.AndroidHost)throw Error('此權限需要 Android 原生版本');return call(ops[kind]);}

actions.requestUsablePermissions=async()=>{const results=[];for(const kind of ['camera','microphone','notifications','location']){try{const r=await requestDevicePermission(kind);const ok=r?.granted!==false;if(ok)await window.mzPermissionGranted?.(kind);results.push({kind,ok});}catch(e){results.push({kind,ok:false});}}showModal('權限申請結果',`<p class="help">${results.map(r=>`${({camera:'相機',microphone:'麥克風',notifications:'通知',location:'定位'})[r.kind]}：${r.ok?'已完成申請':'未授權或未完成'}`).join('<br>')}</p><p class="small">實際狀態以系統設定為準。${window.AndroidHost?'特殊權限請使用各項按鈕前往系統設定開啟。':''}</p>`);};

document.addEventListener('click',e=>{const b=e.target.closest('[data-device-permission]');if(!b)return;b.disabled=true;requestDevicePermission(b.dataset.devicePermission).then(r=>toast(r?.granted?'已授權':'請在系統視窗完成授權')).catch(err=>toast(err.message||'系統沒有授權')).finally(()=>b.disabled=false);});


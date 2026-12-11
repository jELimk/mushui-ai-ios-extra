if(window.Desktop){

 'use strict';

window.MushuiDesktop=!window.AndroidHost&&!window.IOSHost;window.DesktopDetached=new URLSearchParams(location.search).get('chat')||'';
window.mzUiHidden=()=>document.hidden||document.documentElement.classList.contains('mz-desktop-hidden');
if(window.MushuiDesktop)Desktop.onWindowVisibility?.(hidden=>{
 if(document.documentElement.classList.contains('mz-desktop-hidden')===hidden)return;
 document.documentElement.classList.toggle('mz-desktop-hidden',hidden);
 window.dispatchEvent(new Event('mz-desktop-visibility'));
});

{const W=WebEngine;

W.key=(slot,value)=>Desktop.invoke('key',{slot,...(value===undefined?{}:{value})});

async function request(d){const r=await Desktop.invoke('http',d);if(!r.ok){const e=Error('HTTP '+r.status+'：'+(r.value.error?.message||r.value.error||'連線失敗'));e.status=r.status;throw e;}return r.value;}

W.proxy=async(st,path,body,image=false,method='POST')=>{const secret=await W.key(image&&st.useImageKey?'image':'chat');if(!secret)throw Error('請先登入帳號');const headers=st.geminiNative?{'x-goog-api-key':secret}:st.provider==='Claude'?{'x-api-key':secret,'anthropic-version':'2023-06-01'}:{Authorization:'Bearer '+secret};try{return await request({url:W.url(st.baseUrl)+path,body:method==='GET'?undefined:body,method,headers});}catch(e){e.message=e.message.replaceAll(secret,'[金鑰]');throw e;}};

W.humanRequest=async(path,body,authorized=true)=>{if(!path.startsWith('/v1/'))throw Error('無效路徑');const h=window.MushuiDesktop?await W.readHumanSyncInfo():(await W.read()).human,headers={};if(authorized){const token=await W.key('human');if(!token)throw Error('請先前往設定進行登入');headers.Authorization='Bearer '+token;}return request({channel:'account',url:window.mizukiSafeServer(h.serverUrl)+path,headers,body,method:body===undefined?'GET':'POST'});};

const human=W.human;W.human=async d=>{if(['login','register','configure'].includes(d.action)){const u=new URL(window.mizukiSafeServer(d.url));if(u.username||u.password||u.search||u.hash||u.pathname!=='/'||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))throw Error('好友伺服器請填 HTTPS 網址');const base=u.origin;await W.edit(s=>{if(s.human.serverUrl!==base)s.human=W.defaults().human;s.human.serverUrl=base;});if(d.action!=='configure'){const data=await W.humanRequest('/v1/'+d.action,{id:d.userId,name:d.name,password:d.password},false);await W.key('human',data.token);await W.edit(s=>s.human={...W.defaults().human,serverUrl:base,me:data.me});await W.humanSync();}return {state:await W.view()};}if(d.action==='logout'){try{await W.humanRequest('/v1/logout',{});}catch{}await W.key('human','');return {state:await W.view()};}if(d.action==='background'){await W.edit(s=>s.human.background=true);return {state:await W.view()};}return human(d);};

W.validateDesktopSounds=async list=>{if(!Array.isArray(list)||list.length>100||JSON.stringify(list).length>128*1024*1024)throw Error('備份音效板過大或無效');const ctx=new AudioContext();try{for(const s of list){if(typeof s.name!=='string'||!s.name.trim()||s.name.length>80||typeof s.id!=='string'||typeof s.audio?.data!=='string'||s.audio.data.length>2600000||!/^data:audio\/wav;base64,[A-Za-z0-9+/=]+$/.test(s.audio.data))throw Error('備份音效格式無效');const raw=Uint8Array.from(atob(s.audio.data.split(',')[1]),c=>c.charCodeAt(0)),decoded=await ctx.decodeAudioData(raw.buffer.slice(0));if(decoded.duration<.1||decoded.duration>60)throw Error('備份音效超過長度限制');const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',raw))].map(v=>v.toString(16).padStart(2,'0')).join('');if(hash!==s.sha256)throw Error('備份音效驗證失敗');}return list;}finally{await ctx.close();}};

W.download=(name,text)=>Desktop.invoke('save',{name,text});W.notifications=async()=>{await Desktop.invoke('notify',{title:'沐水',body:'通知已開啟。關閉視窗會留在通知區；完全退出或休眠後停止收訊。'});await W.edit(s=>s.settings.desktopNotifications=true);return {granted:true};};

const context=W.companionContext;W.companionContext=(st,running)=>context(st,running)+(window.AndroidHost?'\n目前是 Android 版：系統限制、省電、結束程序可能暫停背景活動，重新開啟後補同步。':window.IOSHost?'\n目前是原生 iPhone／iPad 版：已接通的真人通話使用原生音訊；系統暫停網頁或關閉 App 時可能暫停 AI 排程，重新開啟補同步。不要宣稱關機後仍能自主發送。':'\n目前是 Windows 桌面版：關閉視窗後仍在通知區運行時可以持續排程；完全退出、睡眠、斷線則停止。不可聲稱已在關機時發送。');

const dispatch=W.dispatch;W.dispatch=async(op,d)=>{if(window.AndroidHost&&['preciseLocationPermission','deviceEventsPermission','spendingPermission','batteryOptimizationPermission'].includes(op))return Desktop.invoke(op,d);if(window.DesktopDetached)return Desktop.invoke('engine',{op,data:d});if(op==='desktopPreferences'){await W.edit(s=>s.settings.desktopAudio=d);return {state:await W.view()};}if(op==='voiceTranscribe'){const s=await W.read(),base=s.settings.voiceBaseUrl||'https://api.openai.com/v1',key=await W.key('voice')||(new URL(base).origin===new URL(s.settings.baseUrl).origin?await W.key('chat'):'');if(!key)throw Error('請設定語音金鑰');try{const r=await request({url:W.url(base)+'/audio/transcriptions'+(W.callMark?.(base)||''),headers:{Authorization:'Bearer '+key},transcription:true,model:s.settings.voiceModel||'gpt-4o-transcribe-diarize',audio:d.audio});if(!r.text?.trim())throw Error('辨識沒有文字');return {text:r.text.trim()};}catch(e){e.message=e.message.replaceAll(key,'[金鑰]');throw e;}}if(op==='export'){const s=await W.read();s.desktopSounds=await W.get('desktop-sounds')||[];return {exported:await Desktop.invoke('save',{name:'Mizuki備份-'+new Date().toISOString().slice(0,10)+'.json',text:JSON.stringify(s,null,2)})};}if(op==='clearCache')await Desktop.invoke('clearCache');if(op==='voiceSession')Desktop.invoke('voiceSession',d).catch(()=>{});const result=await dispatch(op,d);if(op==='pick'&&d.kind==='restore'&&result.restored){const s=await W.read();if(Array.isArray(s.desktopSounds))await W.put('desktop-sounds',s.desktopSounds);}return result;};

const sync=W.humanSync;let seen=new Set(),noticeOwner='',seeded=false,noticeCursor;W.humanSync=async()=>{await sync();if(window.MushuiDesktop){const h=await W.readHumanSyncInfo();if(seeded&&noticeOwner===h.serverUrl+'|'+h.owner&&noticeCursor===h.cursor)return;}const s=await W.read(),owner=s.human.serverUrl+'|'+s.human.me.id;if(owner!==noticeOwner){noticeOwner=owner;seen=new Set();seeded=false;}for(const m of s.human.messages){if(seeded&&!seen.has(m.id)&&m.sender!==s.human.me.id&&window.mzUiHidden()&&s.settings.desktopNotifications)Desktop.invoke('notify',{title:s.human.friends.find(f=>f.id===m.sender)?.name||'新訊息',body:m.text||'傳來附件',chat:'human:'+m.sender,silent:window.MushuiDesktop}).catch(()=>{});seen.add(m.id);}noticeCursor=s.human.cursor;seeded=true;};

}



}



if(window.AndroidHost){const W=WebEngine;const get=W.get;let migrating;W.get=async key=>{const saved=await get(key);if(key!=='state'||saved)return saved;if(!migrating)migrating=Desktop.invoke('load').then(async original=>{await W.put('state',original);return original;});return migrating;};

const dispatch=W.dispatch;W.dispatch=async(op,d)=>{if(['microphone','cameraPermission','notifications','voiceSession','accessibilitySettings','biometric'].includes(op))return Desktop.invoke(op,d);if(op==='pick'&&d.kind==='image')return Desktop.invoke('pickImage',{max:d.max});if(op==='locationPermission'){const p=await Desktop.invoke('locationPermission');if(!p.granted)return p;}if(op==='life'){await Desktop.invoke('life',d);return dispatch(op,d);}return dispatch(op,d);};

}
// 3.2.0: the desktop login-device name includes the machine name, e.g.
// Windows 電腦（JELEE）. Fetched once at boot; W.deviceName reads it.
if(window.MushuiDesktop&&window.Desktop?.invoke){Desktop.invoke('hostname').then(h=>{window.__mzHostname=String(h||'').slice(0,60);}).catch(()=>{});}

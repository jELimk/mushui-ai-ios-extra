 'use strict';

window.AccountCloud={busy:false,remote:null,revision:0,owner:'',key:null,error:'',last:0,remoteAvailable:false,phase:'idle'};

{const W=WebEngine,C=AccountCloud,collections=['ais','chats','moments'],skip=new Set(['desktopAudio','desktopNotifications','hasKey','hasImageKey','voiceHasKey','uiLanguage','appDisplayName','theme','glassEffect']);

const copy=v=>W.clone(v),json=v=>JSON.stringify(v,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);

function base(s){const meta=copy(s.syncMeta||{records:{},settings:{},deleted:{}});delete meta.settings?.theme;delete meta.settings?.glassEffect;return {schema:1,ais:copy(s.ais),chats:copy(s.chats),moments:copy(s.moments),settings:Object.fromEntries(Object.entries(s.settings).filter(([k])=>!skip.has(k))),syncMeta:meta};}

// An older app on the same account used to delete every post newer than itself, for all devices.
const isOfficial=id=>/^(official-)?release-/.test(String(id)),listedPost=id=>typeof MZ_RELEASES==='undefined'||/^release-/.test(String(id))||MZ_RELEASES.some(r=>'official-release-'+r.version===id);

function stamp(before,s){let changed=false;const prev=base(before),next=base(s),m=s.syncMeta||={records:{},settings:{},deleted:{}},now=Date.now();for(const list of collections){{const old=new Map(prev[list].map(v=>[v.id,v]));for(const r of next[list])if(!W.same(r,old.get(r.id))){m.records[list+'/'+r.id]=now;changed=true;}}{const left=new Set(next[list].map(v=>v.id));for(const r of prev[list])if(!isOfficial(r.id)&&!left.has(r.id)){m.deleted[list+'/'+r.id]=now;changed=true;}}}for(const k of Object.keys(next.settings))if(!W.same(prev.settings[k],next.settings[k])){m.settings[k]=now;changed=true;}return changed;}

// settings.friendPrefs: {'pin:id'|'favorite:id'|'specialStar:id'|'note:id':{v,t}}. Every read lays them over the friend list, which is rebuilt from the server.
function applyFriendPrefs(s){const h=s.human,p=s.settings?.friendPrefs;if(!h||!p)return;for(const [k,e] of Object.entries(p)){const at=k.indexOf(':'),kind=k.slice(0,at),id=k.slice(at+1);if(kind==='pin'){(h.pins||={})[id]=!!e.v;continue;}const f=(h.friends||[]).find(x=>x.id===id);if(f)f[kind]=kind==='note'?e.v:!!e.v;}}

const migrate=W.migrate;W.migrate=s=>{const out=migrate(s);applyFriendPrefs(out);return out;};

const entryLists=['friendPrefs','localMirror','ledger'];

C.localVersion=0;let pushTimer;

function publish(){window.dispatchEvent(new Event('mushui-account-updated'));}

function queueSync(){if(window.DesktopDetached)return;clearTimeout(pushTimer);pushTimer=setTimeout(()=>W.accountSync().catch(()=>{}),120);}

const edit=W.edit;W.edit=async fn=>{let changed=false;const result=await edit(async s=>{const before=copy(s);const result=await fn(s);for(const list of entryLists)for(const [k,e] of Object.entries(before.settings?.[list]||{})){const now=s.settings[list]?.[k];if(!now||e.t>now.t)(s.settings[list]||={})[k]=e;}changed=stamp(before,s);return result;});if(changed){C.localVersion++;queueSync();}return result;};

// A new install or update starts with device alerts off. That must never win over a device that has them on:
// they only go off when the person turned them off, which deviceEventsChoice records.
const alertKeys=['deviceEventsEnabled','deviceEventTargets','deviceEventAppOpen','deviceEventBattery','deviceEventScreen','deviceEventIdle','deviceEventSpend'];
function keepDeviceAlerts(a,b,out){const on=[a,b].find(x=>x.settings?.deviceEventsEnabled),off=[a,b].find(x=>!x.settings?.deviceEventsEnabled);if(!on||!off)return;const choice=[a.settings?.deviceEventsChoice,b.settings?.deviceEventsChoice].filter(Boolean).sort((x,y)=>y.at-x.at)[0];if(choice?.on===false){out.settings.deviceEventsEnabled=false;return;}for(const k of alertKeys)if(on.settings[k]!==undefined)out.settings[k]=on.settings[k];}

function merge(a,b){if(!b)return copy(a);if(!a)return copy(b);let out={schema:1,settings:{},syncMeta:{records:{},settings:{},deleted:{}}},am=a.syncMeta||{},bm=b.syncMeta||{};

 for(const group of ['records','settings','deleted'])for(const k of new Set([...Object.keys(am[group]||{}),...Object.keys(bm[group]||{})]))out.syncMeta[group][k]=Math.max(am[group]?.[k]||0,bm[group]?.[k]||0);

 for(const k of new Set([...Object.keys(a.settings||{}),...Object.keys(b.settings||{})])){if(skip.has(k)){delete out.syncMeta.settings[k];continue;}const at=am.settings?.[k]||0,bt=bm.settings?.[k]||0,av=a.settings?.[k],blank=av===undefined||av===''||json(av)===json(W.defaults().settings[k]);out.settings[k]=copy(bt>at||bt===at&&blank&&b.settings?.[k]!==undefined?b.settings[k]:av===undefined?b.settings?.[k]:av);}

 for(const list of entryLists){const all={...a.settings?.[list]};for(const [k,e] of Object.entries(b.settings?.[list]||{}))if(!all[k]||e.t>all[k].t)all[k]=e;if(Object.keys(all).length)out.settings[list]=all;}

 for(const list of collections){out[list]=[];for(const id of new Set([...(a[list]||[]).map(x=>x.id),...(b[list]||[]).map(x=>x.id)])){const x=a[list]?.find(v=>v.id===id),y=b[list]?.find(v=>v.id===id),key=list+'/'+id,updated=out.syncMeta.records[key]||0;if(list==='moments'&&isOfficial(id)){delete out.syncMeta.deleted[key];if(!listedPost(id))continue;}else if(out.syncMeta.deleted[key]&&out.syncMeta.deleted[key]>=updated)continue;const newer=(bm.records?.[key]||0)>(am.records?.[key]||0)?y:x,v=copy(newer||x||y);if(x&&y&&list==='chats'){const older=newer===x?y:x;const messages=new Map();for(const m of [...older.messages,...newer.messages]){const prior=messages.get(m.id);if(!prior||(m.editedAt||0)>=(prior.editedAt||0))messages.set(m.id,m);}const pins={...older.messagePins};for(const [id,p] of Object.entries(newer.messagePins||{}))if(!pins[id]||p.updatedAt>=pins[id].updatedAt)pins[id]=p;v.messagePins=pins;v.messages=[...messages.values()].sort((a,b)=>a.time-b.time||String(a.id).localeCompare(String(b.id)));}if(x&&y&&list==='moments'){const older=newer===x?y:x;const comments=new Map([...(older.comments||[]),...(newer.comments||[])].map(m=>[m.id||m.author+':'+m.time+':'+m.text,m]));v.comments=[...comments.values()].sort((a,b)=>a.time-b.time);}if(list==='ais'&&y?.appearance){v.appearance=y.appearance;v.appearanceLocked=true;}out[list].push(v);}out[list].sort((x,y)=>String(x.id).localeCompare(String(y.id)));}

 keepDeviceAlerts(a,b,out);out.syncMeta.aliases={...(am.aliases||{}),...(bm.aliases||{})};if(W.normalizeAccount)out=W.normalizeAccount(out);const ids=new Set(out.ais.map(a=>a.id));out.chats=out.chats.map(c=>({...c,members:c.members.filter(id=>ids.has(id))})).filter(c=>c.members.length);return out;}

W.mergeAccount=merge;

// Things kept in this device's own storage follow the account through settings.localMirror. 'seen' tells a local change from a remote one.
const mirrored=['mzRecentSongs','mzFavoriteSongs','mzSongQueue','mzListenAccess','mzCallQuality','mzMicVolume','mzPeerVolume','mzAiVoiceVolume','mushui-chat-prefs','mzReactions','mushui-moment-draft','mushui-ui-sounds'],mirroredDb=['mizuki-call-backgrounds'],seenKey=k=>'mz-mirror-seen:'+k;

const mirrorRead=async k=>{if(mirroredDb.includes(k)){const v=await W.get(k);return v==null?null:JSON.stringify(v);}return localStorage.getItem(k);};

const mirrorWrite=async(k,v)=>{if(mirroredDb.includes(k))await W.put(k,v===null?null:JSON.parse(v));else if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);};

async function pushMirror(){for(const k of [...mirrored,...mirroredDb]){try{const now=await mirrorRead(k);if(now===localStorage.getItem(seenKey(k)))continue;await W.edit(s=>{(s.settings.localMirror||={})[k]={v:now,t:Date.now()};});if(now===null)localStorage.removeItem(seenKey(k));else localStorage.setItem(seenKey(k),now);}catch{}}}

async function pullMirror(){const list=(await W.read()).settings.localMirror||{};for(const [k,e] of Object.entries(list)){try{if(e.v===await mirrorRead(k))continue;await mirrorWrite(k,e.v);if(e.v===null)localStorage.removeItem(seenKey(k));else localStorage.setItem(seenKey(k),e.v);}catch{}}}

W.setFriendPref=(kind,id,v)=>W.edit(s=>{s.settings.friendPrefs||={};s.settings.friendPrefs[kind+':'+id]={v,t:Date.now()};applyFriendPrefs(s);});

// One time per account: hand what this device kept to itself over to the synced list. t:1 lets any real change win.
async function moveFriendPrefs(owner){const flag='mz-friend-prefs-moved-'+owner;try{if(localStorage.getItem(flag))return;}catch{return;}let notes={},prefs={};try{notes=JSON.parse(localStorage.getItem('mushui-contact-notes')||'{}');prefs=JSON.parse(localStorage.getItem('mushui-chat-prefs')||'{}');}catch{}await W.edit(s=>{const p=s.settings.friendPrefs||={},add=(k,v)=>{if(!p[k])p[k]={v,t:1};};for(const [id,on] of Object.entries(s.human.pins||{}))if(on)add('pin:'+id,true);for(const f of s.human.friends||[]){if(f.favorite)add('favorite:'+f.id,true);if(f.specialStar)add('specialStar:'+f.id,true);}for(const [id,note] of Object.entries(notes))if(note)add('note:'+id,note);for(const [id,on] of Object.entries(prefs.pins||{})){if(id.startsWith('human:')){if(on)add('pin:'+id.slice(6),true);}else{const c=s.chats.find(c=>c.id===id);if(c)c.pinned=!!on;}}if(!Object.keys(p).length)delete s.settings.friendPrefs;applyFriendPrefs(s);});delete prefs.pins;try{localStorage.setItem('mushui-chat-prefs',JSON.stringify(prefs));localStorage.removeItem('mushui-contact-notes');localStorage.setItem(flag,'1');}catch{}}

function b64(a){let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);}const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));

async function derive(password,owner){const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);return b64(new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt:new TextEncoder().encode('mushui-account-sync-v1|'+owner)},material,256)));}

async function cryptoKey(raw){return crypto.subtle.importKey('raw',bytes(raw),'AES-GCM',false,['encrypt','decrypt']);}

async function seal(value){const iv=crypto.getRandomValues(new Uint8Array(12)),cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},await cryptoKey(C.key),new TextEncoder().encode(json(value)));return {v:1,iv:b64(iv),cipher:b64(new Uint8Array(cipher))};}

function canonOwner(serverUrl,id){let u=String(serverUrl||'').trim();try{const p=new URL(u);u=p.protocol+'//'+p.host+p.pathname.replace(/\/+$/,'');}catch{u=u.replace(/\/+$/,'');}return u+'|'+id;}
async function keyTag(raw){if(!raw)return '';const h=await crypto.subtle.digest('SHA-256',bytes(raw));return b64(new Uint8Array(h)).slice(0,16);}
async function unseal(e,key){try{const data=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(e.iv)},await cryptoKey(key||C.key),bytes(e.cipher))));if(data.schema!==1||collections.some(k=>!Array.isArray(data[k]))||!data.settings)throw Error();return data;}catch{throw Error('同步資料無法解密；已保留本機資料。請確認帳號密碼或由原裝置匯出備份。');}}

W.accountStatus=()=>({needsPassword:!!C.needsPassword,locked:!!C.locked,phase:C.phase,error:C.error,last:C.last,remoteAvailable:C.remoteAvailable,revision:C.revision});

const view=W.view;W.view=async()=>({...await view(),accountSync:W.accountStatus()});

async function fillAccountProfile(){await edit(s=>{const me=s.human.me||{},defaults=W.defaults().settings;for(const [field,key] of [['nickname','name'],['avatar','avatar'],['birthday','birthday']]){if(!me[key]||s.syncMeta?.settings?.[field]||C.remote?.syncMeta?.settings?.[field])continue;if(s.settings[field]===undefined||s.settings[field]===(defaults[field]||''))s.settings[field]=me[key];}});}

async function apply(data){if(json(base(await W.read()))===json(data))return;await edit(s=>{const latest=merge(base(s),data);for(const k of collections)s[k]=copy(latest[k]);s.settings={...s.settings,...Object.fromEntries(Object.entries(copy(latest.settings)).filter(([k])=>!skip.has(k)))};s.syncMeta=copy(latest.syncMeta);});}

const syncRun=async()=>{if(window.DesktopDetached||!await W.key('human'))return;const startedVersion=C.localVersion;C.busy=true;C.phase='syncing';try{const h=window.MushuiDesktop?await W.readHumanSyncInfo():(await W.read()).human,id=h.owner??h.me?.id,owner=canonOwner(h.serverUrl,id);if(!id)throw Error('帳號資料不完整，請重新登入同一帳號以啟用同步');if(C.owner!==owner){C.owner=owner;C.revision=0;C.remote=null;const keys=JSON.parse(await W.key('accountSync')||'{}');C.key=keys[owner];C.legacyKey=keys['#legacyFor:'+owner]||null;}if(!C.key){C.needsPassword=true;throw Error('這台裝置還沒有同步金鑰，點此輸入一次密碼');}C.needsPassword=false;

 await pushMirror();const pendingProfileKey='account-profile-pending-'+owner,pendingProfile=await W.get(pendingProfileKey);if(pendingProfile){await W.humanRequest('/v1/profile',pendingProfile);await W.humanSync();await W.put(pendingProfileKey,null);}

 for(let attempt=0;attempt<4;attempt++){const r=await W.humanRequest('/v1/account/state?after='+C.revision);if(!Number.isInteger(r.revision)||(!r.unchanged&&r.envelope!==null&&typeof r.envelope!=='object'))throw Error('伺服器未傳回有效的帳號同步資料，請更新伺服器');if(r.unchanged&&C.syncedVersion===startedVersion&&C.syncedOwner===owner){C.last=Date.now();C.error='';C.phase='ready';return;}if(!r.unchanged){C.remoteAvailable=!!r.envelope;C.revision=r.revision;C.remote=null;if(r.envelope){try{C.remote=await unseal(r.envelope);}catch{let opened=false;if(C.legacyKey){try{C.remote=await unseal(r.envelope,C.legacyKey);opened=true;}catch{}}if(!opened){if(C.forceFresh){C.forceFresh=false;C.freshStart=true;}else{C.locked=true;C.needsPassword=true;C.revision=0;throw Error('雲端資料是用另一組密碼加密的，點此輸入密碼取回');}}}}C.locked=false;}const merged=merge(base(await W.read()),C.remote);if(C.reseal||json(merged)!==json(C.remote)){const result=await W.humanRequest('/v1/account/state',{revision:C.revision,envelope:await seal(merged)});if(result.conflict){C.revision=0;continue;}C.revision=result.revision;C.remote=merged;C.reseal=false;}await apply(merge(base(await W.read()),merged));await moveFriendPrefs(owner);await pullMirror();C.last=Date.now();C.error='';C.remoteAvailable=true;C.phase='ready';C.syncedVersion=startedVersion;C.syncedOwner=owner;if(C.freshStart){C.freshStart=false;window.dispatchEvent(new Event('mushui-fresh-start'));}publish();return;}throw Error('多裝置正在同時同步，稍後會自動重試');

 }catch(e){C.phase='error';if(e.status===404||/找不到此功能|不支援.*同步/.test(e.message))e.message='好友已登入，但伺服器尚未支援 AI 與個人資料同步。請更新伺服器，並保留原資料磁碟。';C.error=e.message;publish();throw e;}finally{C.busy=false;if(C.localVersion!==startedVersion)queueSync();}};

// Opens cloud data with an earlier password, then seals it again with the current one.
W.accountUnlock=async password=>{const s=await W.read(),owner=canonOwner(s.human.serverUrl,s.human.me.id),r=await W.humanRequest('/v1/account/state?after=0'),opened=await unseal(r.envelope,await derive(password,owner)).catch(()=>{throw Error('密碼不正確');});await apply(merge(base(await W.read()),opened));C.legacyKey=await derive(password,owner);const keys=JSON.parse(await W.key('accountSync')||'{}');keys['#legacyFor:'+owner]=C.legacyKey;await W.key('accountSync',json(keys));C.locked=false;C.needsPassword=false;C.reseal=true;C.revision=0;C.remote=null;await W.accountSync();};

W.accountDiscardRemote=async()=>{C.forceFresh=true;C.locked=false;C.needsPassword=false;C.revision=0;C.remote=null;await W.accountSync().catch(()=>{});};

// A QR sign-in never sees the password, so the phone passes the key over, sealed so the server can't read it.
W.syncKeyToShare=async()=>{const s=await W.read(),keys=JSON.parse(await W.key('accountSync')||'{}');return C.key||keys[canonOwner(s.human.serverUrl,s.human.me.id)]||'';};

W.adoptSyncKey=async key=>{const s=await W.read(),owner=canonOwner(s.human.serverUrl,s.human.me.id),keys=JSON.parse(await W.key('accountSync')||'{}');keys[owner]=key;await W.key('accountSync',json(keys));await W.put('sync-owner',owner);C.owner=owner;C.key=key;C.legacyKey=null;C.revision=0;C.remote=null;C.needsPassword=false;};

W.accountSync=()=>{if(C.inflight)return C.inflight;if(C.busy)return Promise.resolve({skipped:true});const task=syncRun();C.inflight=task;const clear=()=>{if(C.inflight===task)C.inflight=null;};task.then(clear,clear);return task;};

W.importAccountData=async raw=>{if(!raw||raw.schema!==1||!Array.isArray(raw.ais)||!Array.isArray(raw.chats)||!Array.isArray(raw.moments)||!raw.settings)throw Error('請選擇舊Mizuki匯出的完整 JSON 備份，不是角色卡');const incoming=base(W.migrate(copy(raw))),ids=new Set();for(const a of incoming.ais){if(typeof a.id!=='string'||!a.id||ids.has(a.id)||typeof a.name!=='string'||typeof a.personality!=='string')throw Error('備份中的 AI 資料不完整');ids.add(a.id);for(const field of ['avatar','cover'])if(a[field])W.images([a[field]],1);}const chatIds=new Set();for(const c of incoming.chats){if(typeof c.id!=='string'||!c.id||chatIds.has(c.id)||!Array.isArray(c.members)||!c.members.length||c.members.some(id=>!ids.has(id))||!Array.isArray(c.messages))throw Error('備份聊天室不完整');chatIds.add(c.id);const messages=new Set();for(const m of c.messages){if(typeof m.id!=='string'||!m.id||messages.has(m.id)||typeof m.text!=='string'||!Number.isFinite(m.time))throw Error('備份訊息資料無效');messages.add(m.id);W.images(m.images);if(m.sticker)W.sticker(m.sticker);if(m.audio&&(typeof m.audio.data!=='string'||!m.audio.data.startsWith('data:audio/wav;base64,')||m.audio.data.length>5000000))throw Error('備份語音資料無效');}}for(const p of incoming.moments){if(typeof p.id!=='string'||!Array.isArray(p.comments||[]))throw Error('備份朋友圈無效');W.images(p.images,9);}

 const profileFields=['nickname','bio','avatar','cover','appBg','chatBg','theme','font','customFont','customFontName','textSize','birthday','memory','unifiedMemory'];incoming.settings=Object.fromEntries(profileFields.filter(k=>raw.settings[k]!==undefined).map(k=>[k,copy(raw.settings[k])]));for(const k of ['avatar','cover','appBg','chatBg'])if(incoming.settings[k])W.images([incoming.settings[k]],1);if(incoming.settings.memory!==undefined){const choices=[19,27,87,278];if(!Number.isFinite(+incoming.settings.memory))throw Error('備份記憶條數無效');incoming.settings.memory=choices.reduce((best,n)=>Math.abs(n-(+incoming.settings.memory))<Math.abs(best-(+incoming.settings.memory))?n:best,choices[0]);}

 if(incoming.settings.nickname!==undefined&&(typeof incoming.settings.nickname!=='string'||!incoming.settings.nickname.trim()||incoming.settings.nickname.length>40))throw Error('備份中的暱稱需為 1–40 字');if(incoming.settings.birthday)incoming.settings.birthday=W.date(incoming.settings.birthday);

 const current=await W.read(),owner=canonOwner(current.human.serverUrl,current.human.me.id||'local');await W.put('account-before-import-'+owner,base(current));const now=Date.now();incoming.syncMeta={records:{},settings:{},deleted:{}};for(const list of collections)for(const record of incoming[list])incoming.syncMeta.records[list+'/'+record.id]=now;for(const k of Object.keys(incoming.settings))incoming.syncMeta.settings[k]=now;for(const a of incoming.ais){const existing=current.ais.find(v=>v.id===a.id);if(existing?.appearance){a.appearance=existing.appearance;a.appearanceLocked=true;}}

 await W.edit(s=>{const merged=merge(base(s),incoming);for(const k of collections)s[k]=merged[k];s.settings={...s.settings,...merged.settings};s.syncMeta=merged.syncMeta;});let synced=false;if(await W.key('human')){if(['nickname','avatar','birthday'].some(k=>incoming.settings[k]!==undefined)){const saved=await W.read();await W.put('account-profile-pending-'+owner,{name:saved.settings.nickname||saved.human.me.name,avatar:saved.settings.avatar||'',birthday:saved.settings.birthday||''});}try{if(C.inflight)await C.inflight;await W.accountSync();synced=C.phase==='ready';}catch{}}return {state:await W.view(),imported:{ais:incoming.ais.length,chats:incoming.chats.length,moments:incoming.moments.length},synced};};

W.pickAccountBackup=()=>new Promise((resolve,reject)=>{const input=document.createElement('input');input.type='file';input.accept='.json';input.hidden=true;document.body.append(input);input.oncancel=()=>{input.remove();resolve({cancelled:true});};input.onchange=async()=>{try{const file=input.files?.[0];if(!file){resolve({cancelled:true});return;}if(file.size>256*1024*1024)throw Error('備份檔案過大');const raw=JSON.parse((await file.text()).replace(/^\uFEFF/,''));resolve(await W.importAccountData(raw));}catch(e){reject(e);}finally{input.remove();}};input.click();});

const dispatch=W.dispatch;W.dispatch=async(op,d)=>{if(op==='importAccountBackup'&&!window.DesktopDetached)return W.pickAccountBackup();return dispatch(op,d);};

const human=W.human;W.human=async d=>{if(window.DesktopDetached)return human(d);if(['pin','favorite','specialStar'].includes(d.action)){const s=await W.read(),now=d.action==='pin'?!!s.human.pins?.[d.id]:!!s.human.friends.find(f=>f.id===d.id)?.[d.action];await W.setFriendPref(d.action,d.id,d.action==='specialStar'?!!d.value:!now);return {state:await W.view()};}if(['login','register'].includes(d.action)){if(C.inflight)await C.inflight.catch(()=>{});const beforeState=await W.read().catch(()=>null),stateOwner=beforeState?.human?.me?.id?canonOwner(beforeState.human.serverUrl,beforeState.human.me.id):'';const old=(await W.get('sync-owner'))||stateOwner;C.busy=true;try{const result=await human(d),s=await W.read(),rawOwner=s.human.serverUrl+'|'+s.human.me.id,owner=canonOwner(s.human.serverUrl,s.human.me.id),freshKey=await derive(d.password,owner),freshTag=await keyTag(freshKey),legacyKey=rawOwner!==owner?await derive(d.password,rawOwner):null;if(old&&(old!==owner||d.action==='register')){const deviceKeys=JSON.parse(await W.key('accountKeys')||'{}');deviceKeys[old]={};for(const slot of ['chat','image','voice','tts'])deviceKeys[old][slot]=await W.key(slot);await W.key('accountKeys',json(deviceKeys));for(const slot of ['chat','image','voice','tts'])await W.key(slot,deviceKeys[owner]?.[slot]||'');if(old!==owner)await W.put('account-local-'+old,{tag:await keyTag(C.key),data:base(s)});let saved=null;if(d.action==='register')await W.put('account-local-'+owner,null);else{const snap=await W.get('account-local-'+owner);if(snap&&snap.data&&snap.tag&&snap.tag===freshTag)saved=snap.data;else if(snap)await W.put('account-local-'+owner,null);}await edit(current=>{const defaults=W.defaults();for(const k of collections)current[k]=saved?.[k]||defaults[k];current.settings={...defaults.settings,...saved?.settings,...Object.fromEntries(['uiLanguage','appDisplayName','desktopAudio','desktopNotifications'].filter(k=>current.settings[k]!==undefined).map(k=>[k,current.settings[k]]))};current.syncMeta=saved?.syncMeta||{records:{},settings:{},deleted:{}};});}C.owner=owner;C.revision=0;C.remote=null;C.remoteAvailable=false;C.key=freshKey;C.legacyKey=legacyKey;const keys=JSON.parse(await W.key('accountSync')||'{}');keys[owner]=C.key;if(legacyKey)keys['#legacyFor:'+owner]=legacyKey;await W.key('accountSync',json(keys));await W.put('sync-owner',owner);}finally{C.busy=false;}try{await W.accountSync();}catch{}await fillAccountProfile();return {state:await W.view(),sync:W.accountStatus()};}

 if(d.action==='changePassword'){if(C.inflight)await C.inflight.catch(()=>{});const result=await human(d),s=await W.read(),owner=canonOwner(s.human.serverUrl,s.human.me.id),keys=JSON.parse(await W.key('accountSync')||'{}');if(C.key)C.legacyKey=keys['#legacyFor:'+owner]=C.key;C.key=keys[owner]=await derive(d.newPassword,owner);await W.key('accountSync',json(keys));C.owner=owner;C.reseal=true;C.revision=0;C.remote=null;await W.accountSync().catch(()=>{});return result;}

 if(d.action==='logout'){if(C.inflight)await C.inflight.catch(()=>{});try{await W.accountSync();}catch{}const s=await W.read();if(C.owner)await W.put('account-local-'+C.owner,{tag:await keyTag(C.key),data:base(s)});C.owner='';C.key=null;C.remote=null;}const result=await human(d);if(d.action==='profile'){await W.edit(s=>{for(const [field,key] of [['nickname','name'],['avatar','avatar'],['birthday','birthday']])if(d[key]!==undefined)s.settings[field]=d[key];});result.state=await W.view();}return result;};

setInterval(()=>{if(!window.DesktopDetached&&!(window.mzUiHidden?.()??document.hidden))W.accountSync().catch(()=>{});},6000);

setInterval(()=>{if(!window.DesktopDetached&&(window.mzUiHidden?.()??document.hidden))W.accountSync().catch(()=>{});},10000);

window.addEventListener('online',queueSync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)queueSync();});
window.addEventListener('mz-desktop-visibility',()=>{if(!window.mzUiHidden())queueSync();});

}


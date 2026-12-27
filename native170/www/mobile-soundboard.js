'use strict';

const mobileSoundKey='mushui-mobile-sounds';let mobileSoundRows=[],remoteSoundRows=[];

async function mobileSounds(){return await WebEngine.get(mobileSoundKey)||[];}

async function saveMobileSounds(rows){if(rows.length>100||JSON.stringify(rows).length>128*1024*1024)throw Error('最多保存 100 個音效／128 MB');await WebEngine.put(mobileSoundKey,rows);}

async function soundDigest(data){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0))))].map(x=>x.toString(16).padStart(2,'0')).join('');}

function mobileSoundView(){return `<p class="help">音效保存在此手機。可上傳、試聽、下載好友分享，或同步給已互加的好友；不會開啟瀏覽器。僅分享自己有權使用的音檔。</p><input id="mobileSoundFile" type="file" accept="audio/*" hidden><div class="flex"><button class="pill primary" data-action="mobileSoundPick">上傳音效</button><button class="pill" data-action="mobileSoundLibrary">好友分享</button></div><label>同步給好友</label><select id="mobileSoundFriend"><option value="">選擇好友</option>${humanData().friends.map(f=>`<option value="${esc(f.id)}">${esc(f.name)}</option>`).join('')}</select><div class="sound-list">${mobileSoundRows.map((x,i)=>`<article class="sound-row"><strong>${esc(x.name)}</strong><small>${voiceTime(x.audio.duration)}</small>${voiceHtml(x.audio)}<div class="flex"><button class="pill" data-mobile-share="${i}">同步給好友</button><button class="pill" data-mobile-delete="${i}">移除</button></div></article>`).join('')||'<p class="help">還沒有音效，先上傳一段。</p>'}</div>`;}

actions.mobileSoundboard=async()=>{mobileSoundRows=await mobileSounds();showModal('音效板與好友分享',mobileSoundView());};

actions.mobileSoundPick=()=>document.querySelector('#mobileSoundFile')?.click();

actions.mobileSoundLibrary=async()=>{if(!humanData().connected)throw Error('先登入好友帳號才能查看分享');const r=await WebEngine.humanRequest('/v1/sounds/list');remoteSoundRows=(r.clips||[]).filter(x=>x.owner!==humanData().me.id);showModal('好友分享的音效',remoteSoundRows.length?remoteSoundRows.map((x,i)=>`<article class="sound-row"><strong>${esc(x.name)}</strong><small>${esc(humanFriend(x.owner).name||x.owner)}</small><button class="pill primary" data-mobile-download="${i}">下載到音效板</button></article>`).join(''):'<p class="help">目前沒有好友分享給你的音效。</p>');};

document.addEventListener('change',async e=>{if(e.target.id!=='mobileSoundFile')return;const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>32*1024*1024)throw Error('音檔限 32 MB');const ctx=new AudioContext();try{const decoded=await ctx.decodeAudioData(await file.arrayBuffer());if(decoded.duration<.1||decoded.duration>60)throw Error('音效長度需為 0.1–60 秒');const mono=new Float32Array(decoded.length);for(let ch=0;ch<decoded.numberOfChannels;ch++){const d=decoded.getChannelData(ch);for(let i=0;i<d.length;i++)mono[i]+=d[i]/decoded.numberOfChannels;}const audio=voiceWav(mono,decoded.sampleRate),sha256=await soundDigest(audio.data),rows=await mobileSounds();if(rows.some(x=>x.sha256===sha256))throw Error('這段音效已存在');rows.push({id:crypto.randomUUID(),name:file.name.replace(/\.[^.]+$/,'').slice(0,80),audio,sha256});await saveMobileSounds(rows);await actions.mobileSoundboard();toast('音效已加入本機');}catch(err){modalError(err);}finally{await ctx.close();}});

document.addEventListener('click',async e=>{const share=e.target.closest('[data-mobile-share]'),del=e.target.closest('[data-mobile-delete]'),download=e.target.closest('[data-mobile-download]');if(!share&&!del&&!download)return;try{if(share){const peer=document.querySelector('#mobileSoundFriend')?.value;if(!peer)throw Error('先選擇好友');const s=mobileSoundRows[+share.dataset.mobileShare];if(!humanData().connected)throw Error('先登入好友帳號');let id=s.serverId;if(!id){id=(await WebEngine.humanRequest('/v1/sounds/upload',{name:s.name,audio:s.audio})).id;s.serverId=id;await saveMobileSounds(mobileSoundRows);}await WebEngine.humanRequest('/v1/sounds/share',{id,to:peer});toast('音效已同步給好友');}else if(del){mobileSoundRows.splice(+del.dataset.mobileDelete,1);await saveMobileSounds(mobileSoundRows);await actions.mobileSoundboard();}else{const s=remoteSoundRows[+download.dataset.mobileDownload],r=await WebEngine.humanRequest('/v1/sounds/get?id='+encodeURIComponent(s.id)),rows=await mobileSounds();if(rows.some(x=>x.sha256===s.sha256))throw Error('這段音效已下載');rows.push({id:crypto.randomUUID(),name:r.name,audio:r.audio,sha256:r.sha256});await saveMobileSounds(rows);toast('已下載到本機音效板');closeModal();await actions.mobileSoundboard();}}catch(err){modalError(err);}});

const mobileSettingsBase=settingsView;settingsView=function(){return mobileSettingsBase();};

const notificationsBeforeMobileExtras=notificationPage; // 3.2.0: 音效板與好友分享 moved to the settings home (below 權限).

actions.mobileHelp=()=>showModal('Mizuki手機版使用說明',`<h3>聊天與聯絡人</h3><p class="help">底部切換聊天、聯絡人、朋友圈與設定。長按訊息可回覆、編輯或釘選；從聊天室選單進入角色頁。輸入時按傳送圖示；Enter 傳送、Shift+Enter 換行。</p><h3>AI 與語音</h3><p class="help">在聯絡人匯入 JSON／TXT 個性檔。設定 → 模型與 API 填服務網址、模型與金鑰。語音通話辨識和合成使用語音服務，可能另計費用。</p>${window.MushuiAIOnly?'':'<h3>好友與通話</h3><p class="help">完整版可用固定 ID 加好友。雙方需互加、登入同一 HTTPS 伺服器。手機／電腦通話若遇到連線中但無聲，好友伺服器管理員可能需配置 TURN 中繼。</p>'}<h3>跨裝置同步</h3><p class="help">設定 → 帳號同步，以相同伺服器、ID、密碼登入；舊設備的 AI、聊天室與記憶要先匯出並移入一次。API 金鑰留在各設備。</p><h3>照片、通知與備份</h3><p class="help">拍照、麥克風、相機與通知需在系統權限中允許。設定 → 備份與還原可匯出 JSON；清除資料或換設備前先確認備份完成。</p>`);


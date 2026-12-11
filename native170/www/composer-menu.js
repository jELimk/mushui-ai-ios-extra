paths.music='M9 18V5l11-2v13 M9 18a3 3 0 1 1-6 0a3 3 0 0 1 6 0 M20 16a3 3 0 1 1-6 0a3 3 0 0 1 6 0';paths.transfer='M4 7h15l-3-3 M20 17H5l3 3 M19 7l-3 3 M5 17l3-3';

 'use strict';

let composerMenuOpen='';const fileDrafts={},cardDrafts={};

let panelAnchor = null, panelResize = null;
function pinComposerPanel(form,on){
 const chat=form.parentElement;
 if(!on){panelResize?.disconnect();panelAnchor=null;return;}
 if(panelAnchor===form)return;
 panelResize?.disconnect();panelAnchor=form;
 const position=()=>chat.style.setProperty('--mz-panel-bottom',Math.max(0,chat.getBoundingClientRect().bottom-form.getBoundingClientRect().top)+'px');
 position();
 if(typeof ResizeObserver==='function'){panelResize=new ResizeObserver(position);panelResize.observe(form);panelResize.observe(chat);}
}
function syncComposerPanel(force=false){const form=document.querySelector('.composer');if(!form){panelResize?.disconnect();panelAnchor=null;return;}const wanted=composerMenuOpen===chatId?'composer-menu':stickerPanelChat===chatId?'sticker-panel':'';pinComposerPanel(form,!!wanted);const existing=form.parentElement.querySelector('.composer-menu,.sticker-panel');form.classList.toggle('panel-open',!!wanted);form.classList.toggle('panel-plus',wanted==='composer-menu');form.classList.toggle('panel-stickers',wanted==='sticker-panel');const plus=form.querySelector('.composer-plus'),emoji=form.querySelector('.emoji-button');plus?.setAttribute('aria-pressed',String(wanted==='composer-menu'));emoji?.setAttribute('aria-expanded',String(wanted==='sticker-panel'));if(existing?.classList.contains('closing')){if(wanted&&existing.classList.contains(wanted)){existing.classList.remove('closing');return;}if(!wanted)return;existing.remove();}if(!force&&existing?.classList.contains(wanted)&&wanted)return;if(!wanted&&!existing)return;if(!wanted&&existing){existing.classList.add('closing');const closingNode=existing;setTimeout(()=>{if(closingNode.classList.contains('closing'))closingNode.remove();},185);return;}existing?.remove();if(wanted==='composer-menu'){const node=document.createElement('section');node.className='composer-menu';node.setAttribute('aria-label','更多訊息功能');const menuItems=[['listenTogether','music','一起聽歌'],['openChatCamera','camera','拍照'],['recordVoice','mic','語音輸入'],['quickCall','phone','打電話'],['uploadChat','import','上傳'],['sendVirtualTransfer','transfer','轉帳'],['sendRedPacket','redpacket','發紅包'],['sendVirtualGift','gift','送禮']];if(isHumanChat()&&humanFriend(chatId.slice(6))){const peer=chatId.slice(6),sharing=(humanData().locationShares||[]).includes(peer);menuItems.push(['shareLiveLocation','pin',sharing?'停止分享位置':'分享即時位置'],['viewLiveLocation','pin','查看對方位置']);}node.innerHTML=menuItems.map(([action,i,label])=>`<button type="button" data-action="${action}">${icon(i)}<span>${label}</span></button>`).join('');form.after(node);}else if(wanted==='sticker-panel'){const node=document.createElement('section');node.className='sticker-panel';node.setAttribute('aria-label','表情包選單');node.innerHTML=`<div class="between"><div class="flex"><button class="chip ${stickerFilter==='png'?'selected':''}" data-stickerfilter="png">靜態 41</button><button class="chip ${stickerFilter==='gif'?'selected':''}" data-stickerfilter="gif">動態 8</button></div><button class="link-button" data-action="stickers">收起</button></div><p class="small">選一張，再按傳送。可單獨傳送或搭配文字；AI 會收到表情名稱。</p><div class="sticker-grid">${window.mzStickerPacks ? '' : stickerCatalog.filter(s=>s.type===stickerFilter).map(s=>`<button data-selectsticker="${s.id}" aria-label="${esc(s.name)}">${stickerImage(s,'loading="lazy" decoding="async"')}<span>${esc(s.name)}</span></button>`).join('')}</div>`;form.before(node);}}

actions.composerPlus=()=>{const open=composerMenuOpen===chatId;stickerPanelChat='';composerMenuOpen=open?'':chatId;syncComposerPanel(true);};

actions.quickCall=()=>{composerMenuOpen='';render();if(isHumanChat())return actions.humanVoiceCall();const ch=state.chats.find(c=>c.id===chatId);if(ch?.members.length===1)return startAIVoiceCall(ch.members[0]);toast('群組請在角色頁面選擇要通話的 AI。');};

actions.sendVirtualTransfer=()=>showVirtualCard('transfer');actions.sendVirtualGift=()=>showVirtualCard('gift');actions.sendRedPacket=()=>showVirtualCard('redpacket');

function showVirtualCard(type){const label=type==='transfer'?'轉帳':type==='redpacket'?'發紅包':'送禮';showModal(label,`<p class="help">只在 App 內顯示，使用沐水幣，不會扣款、付款或真實贈送。紅包由收取者開啟時以均等隨機抽取結果。</p><label>${type==='gift'?'禮物名稱':'金額（沐水幣）'}</label><input id="virtualValue" maxlength="100" ${type==='gift'?'type="text"':'type="number" min="0.01" max="999999.99" step="0.01"'}><label>附言</label><input id="virtualNote" maxlength="300"><button class="pill primary" data-virtualsend="${type}">加入待傳</button>`);}

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{if(b.dataset.virtualsend){const type=b.dataset.virtualsend,value=document.querySelector('#virtualValue').value.trim(),note=document.querySelector('#virtualNote').value.trim();if(!value||type!=='gift'&&(!(Number(value)>0)||Number(value)>999999.99))throw Error('請填有效的金額或禮物名稱');cardDrafts[chatId]={type,...(type==='transfer'||type==='redpacket'?{amount:Number(value).toFixed(2),currency:'沐水幣'}:{title:value}),note,status:'pending'};closeModal();composerMenuOpen='';render();}if(b.dataset.removefile!==undefined){fileDrafts[chatId]?.splice(Number(b.dataset.removefile),1);render();}if(b.dataset.clearcard!==undefined){delete cardDrafts[chatId];render();}if(b.dataset.filemessage){const m=messageById(b.dataset.filemessage),f=m?.files?.[Number(b.dataset.fileindex)];if(!f)return;if(f.mediaRemoved){toast('此影片已從裝置清除，無法再次載入');return;}if(window.Desktop&&!window.AndroidHost)await Desktop.invoke('save',{name:f.name,base64:f.data.split(',')[1]});else{const a=document.createElement('a');a.href=f.data;a.download=f.name;document.body.append(a);a.click();a.remove();}}}catch(e){modalError(e);}});

function pickAttachment(accept){return new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept=accept;input.hidden=true;document.body.append(input);input.oncancel=()=>{input.remove();resolve(null);};input.onchange=()=>{const file=input.files?.[0];input.remove();resolve(file||null);};input.click();});}

async function attachmentFile(file){if(file.size>1024*1024*1024)throw Error('單個檔案最多 1 GB');const buffer=await file.arrayBuffer(),data=await new Promise((r,j)=>{const reader=new FileReader();reader.onload=()=>r(reader.result);reader.onerror=j;reader.readAsDataURL(file);});return{name:file.name.slice(0,180),size:file.size,mime:file.type||'application/octet-stream',data:data.replace(/^data:;/,'data:application/octet-stream;'),text:/\.(txt|md|json|csv|log)$/i.test(file.name)?new TextDecoder().decode(buffer).slice(0,40000):'',buffer};}

async function addChatAttachment(file){const target=chatId;if((fileDrafts[target]||[]).length>=4)throw Error('最多四個附件');const attachment=await attachmentFile(file);delete attachment.buffer;if(target.startsWith('human:')&&JSON.stringify([...(fileDrafts[target]||[]),attachment]).length>3500000)throw Error('人類聊天的單個附件最多約 2.5 MB');(fileDrafts[target]||=[]).push(attachment);composerMenuOpen='';render();}
actions.chooseChatFile=async()=>{const file=await pickAttachment('*/*');if(file)await addChatAttachment(file);};
actions.uploadChat=()=>{composerMenuOpen='';syncComposerPanel();showModal('上傳',`<p class="help">選擇要上傳文檔，還是圖片或影片。選圖片會開啟系統相簿。</p><div class="sheet-actions"><button class="pill" data-action="chooseChatFile">${icon('import')} 文檔</button><button class="pill primary" data-action="uploadChatMedia">${icon('image')} 圖片・影片</button></div>`);};
actions.uploadChatMedia=async()=>{closeModal();const target=chatId,file=await pickAttachment('image/*,video/*');if(!file)return;if(file.type.startsWith('image/')){if((photoDrafts[target]||[]).length>=27)throw Error('一次最多只能上傳 27 張圖片');const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});(photoDrafts[target]??=[]).push(await WebEngine.normalize(data));if(chatId===target)render();}else await addChatAttachment(file);};
actions.shareLiveLocation=()=>{if(!isHumanChat())return;window.pendingHumanLocationPeer=chatId.slice(6);composerMenuOpen='';syncComposerPanel();actions.humanLocationShare();};
actions.viewLiveLocation=()=>{if(!isHumanChat())return;window.pendingHumanLocationPeer=chatId.slice(6);composerMenuOpen='';syncComposerPanel();actions.humanLocationView();};

actions.chooseChatMedia=async()=>{const target=chatId,file=await pickAttachment('audio/*,video/*');if(!file)return;const attachment=await attachmentFile(file);showModal('音訊／影片預覽',`${file.type.startsWith('video/')?'<video':'<audio'} controls class="media-preview" src="${esc(attachment.data)}"></${file.type.startsWith('video/')?'video':'audio'}><p class="help">尚未傳送。${target.startsWith('human:')?'傳給好友時保留原始音訊／影片，不會使用 AI 分析。':'AI 會使用設定的語音辨識服務理解說話內容；影片另抽取最多三張畫面。一般文字模型不能直接聽取原始聲音。'}</p><button class="pill primary" data-action="confirmMediaAttachment">分析後加入待傳</button>`);window.pendingMediaAttachment={chat:target,attachment};};

async function analyzeMediaAttachment(f,human=false){

 if(human){delete f.buffer;return f;}

 const videoFile=f.mime.startsWith('video/'),ctx=new AudioContext();let decoded;

 try{decoded=await ctx.decodeAudioData(f.buffer.slice(0));}catch(e){if(!videoFile)throw Error('無法解碼音訊，請改用 MP3、WAV 或 AAC。');}finally{await ctx.close();}

 if(decoded){if(decoded.duration>120)throw Error('一次最多分析 120 秒，請先裁剪');const mono=new Float32Array(decoded.length);for(let c=0;c<decoded.numberOfChannels;c++){const ch=decoded.getChannelData(c);for(let i=0;i<ch.length;i++)mono[i]+=ch[i]/decoded.numberOfChannels;}const audio=voiceWav(mono,decoded.sampleRate);f.transcript=(await call('voiceTranscribe',{audio})).text;f.audio=audio;}

 if(videoFile){const video=document.createElement('video');video.muted=true;video.preload='auto';video.src=f.data;const event=(name,trigger)=>new Promise((r,j)=>{const timer=setTimeout(()=>{cleanup();j(Error('影片讀取逾時，請使用 MP4 或 WebM'));},12000);const cleanup=()=>{clearTimeout(timer);video.removeEventListener(name,ok);video.removeEventListener('error',bad);};const ok=()=>{cleanup();r();},bad=()=>{cleanup();j(Error('影片無法解碼'));};video.addEventListener(name,ok,{once:true});video.addEventListener('error',bad,{once:true});trigger?.();});

 try{await event('loadedmetadata');let duration=video.duration;if(!Number.isFinite(duration)){await event('seeked',()=>video.currentTime=1e8);duration=Number.isFinite(video.duration)?video.duration:decoded?.duration;}if(!(duration>0)||duration>120)throw Error('影片需為 120 秒以內，請先裁剪');f.frames=[];for(const fraction of [.05,.5,.9]){await event('seeked',()=>video.currentTime=Math.max(.001,Math.min(duration*fraction,duration-.01)));if(!video.videoWidth)throw Error('影片沒有可讀取的畫面');const canvas=document.createElement('canvas'),ratio=Math.min(1,800/video.videoWidth);canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);f.frames.push(canvas.toDataURL('image/jpeg',.75));}if(!decoded)f.transcript='此影片沒有可解碼的音軌，僅提供抽取畫面。';}finally{video.removeAttribute('src');video.load();}}

 delete f.buffer;return f;

}

actions.confirmMediaAttachment=async()=>{const pending=window.pendingMediaAttachment;if(!pending)return;const list=fileDrafts[pending.chat]||[];if(list.length>=4)throw Error('最多四個附件');const f=pending.attachment,human=pending.chat.startsWith('human:');if(human&&JSON.stringify([...list,f],(k,v)=>k==='buffer'?undefined:v).length>3500000)throw Error('人類聊天附件合計最多約 2.5 MB，請先壓縮');await analyzeMediaAttachment(f,human);(fileDrafts[pending.chat]||=[]).push(f);window.pendingMediaAttachment=null;composerMenuOpen='';closeModal();render();};

const composerMenuRender=render;render=function(){composerMenuRender();const form=document.querySelector('.composer');if(!form)return;

 form.querySelectorAll('.voice-button,.photo-button:not(.emoji-button)').forEach(b=>b.remove());let tools=form.querySelector('.composer-tools');if(!tools){tools=document.createElement('div');tools.className='composer-tools';form.prepend(tools);}tools.innerHTML=`<button class="icon-button composer-plus" type="button" data-action="composerPlus" aria-label="更多功能">${icon('plus')}</button><button class="icon-button emoji-button" type="button" data-action="stickers" aria-label="選擇表情包">${icon('smile')}</button>`;

 const value=form.querySelector('textarea')?.value||'';setComposerTyping(composingText||value.length>0);

 form.parentElement.querySelectorAll('.pending-files').forEach(n=>n.remove());

 const files=fileDrafts[chatId]||[],card=cardDrafts[chatId];if(files.length||card)form.insertAdjacentHTML('beforebegin',`<div class="pending-files">${files.map((f,i)=>`<span>${esc(f.name)} <button type="button" data-removefile="${i}" aria-label="移除附件">×</button></span>`).join('')}${card?`<span>虛擬${card.type==='transfer'?'轉帳 '+card.amount+' 沐水幣':card.type==='redpacket'?'紅包 '+card.amount+' 沐水幣':'禮物 '+esc(card.title)} <button data-clearcard>×</button></span>`:''}</div>`);

 syncComposerPanel();

};

// Friend chats never wait for the previous message: it is shown at once and sent in the background.
sendMessage=async function(retry=false){const id=chatId,human=id.startsWith('human:');if(!human&&sending.has(id))return;const editId=editDrafts[id],original=chatDrafts[id]||'',images=[...(photoDrafts[id]||[])],files=structuredClone(fileDrafts[id]||[]),sticker=stickerDrafts[id]||null,card=cardDrafts[id],replyTo=replyDrafts[id];let text=original;const media=files.find(f=>f.audio);if(files.length)text+=(text?'\n':'')+files.map(f=>'［附件：'+f.name+'］').join('\n');if(card&&!text)text=card.type==='gift'?'送你一份虛擬禮物。':card.type==='redpacket'?'送你一個虛擬Mizuki紅包。':'給你一筆虛擬沐水幣。';if(!retry&&!editId&&!text.trim()&&!images.length&&!sticker&&!card)return;

 if(!human)sending.add(id);const token=crypto.randomUUID();if(!retry){chatDrafts[id]='';photoDrafts[id]=[];fileDrafts[id]=[];delete cardDrafts[id];delete stickerDrafts[id];delete replyDrafts[id];delete editDrafts[id];}composerMenuOpen='';stickerPanelChat='';render();

 try{const data={id,text,images:[...images,...(WebEngine.vision(state.settings)?files.flatMap(f=>f.frames||[]):[])].slice(0,27),files:files.map(({audio,frames,...f})=>f),audio:media?.audio||null,sticker,replyTo,virtualCard:card||null,retry,clientMessageId:token,spoilerImages:!!spoilerPhotoDrafts[id]};const promise=editId?call('messageAction',{id,messageId:editId,action:'edit',text:original}):id.startsWith('human:')?call('human',{...data,id:id.slice(6),action:'send'}):call('send',data);const result=await promise;state=result.state;

 }catch(e){toast(e.message);const latest=await call('load').catch(()=>null);if(latest)state=latest;const persisted=id.startsWith('human:')?state.human.messages.some(m=>m.client===token):state.chats.find(c=>c.id===id)?.messages.some(m=>m.clientMessageId===token);if(!persisted){chatDrafts[id]=original;photoDrafts[id]=images;fileDrafts[id]=files;if(sticker)stickerDrafts[id]=sticker;if(card)cardDrafts[id]=card;if(replyTo)replyDrafts[id]=replyTo;if(editId)editDrafts[id]=editId;}}

 finally{if(!human)sending.delete(id);render();}

};

document.addEventListener('input',event=>{if(!event.target.matches('.composer textarea[data-input="message"]')||!event.target.value)return;composerMenuOpen='';stickerPanelChat='';document.querySelector('.composer-menu')?.remove();document.querySelector('.sticker-panel')?.remove();});

document.addEventListener('pointerdown',event=>{if(!event.target.closest('.composer [type="submit"]'))return;const field=document.querySelector('.composer textarea');if(field===document.activeElement)event.preventDefault();},{capture:true});



document.addEventListener('input',e=>{if(!e.target.matches('.composer textarea[data-input="message"]'))return;const form=e.target.closest('.composer'),active=!!e.target.value.trim();form?.classList.toggle('is-typing',active);if(active){composerMenuOpen='';stickerPanelChat='';syncComposerPanel?.();}},{passive:true});

document.addEventListener('focusin',e=>{if(e.target.matches('.composer textarea[data-input="message"]')){e.target.closest('.composer')?.classList.add('keyboard-active');typingActivity?.();}});

const goBackBeforeComposerPanels=window.goBack;window.goBack=function(){if(chatId&&(composerMenuOpen===chatId||stickerPanelChat===chatId)){composerMenuOpen='';stickerPanelChat='';syncComposerPanel(true);return true;}return goBackBeforeComposerPanels();};


// 3.4.1: the sticker panel and the + panel close by themselves when you tap or click anywhere outside them
// (the text box, the messages, the header…), instead of only with their own button. The tap still does what it
// was for first; the panel closes right after.
document.addEventListener('click',e=>{
 if(typeof chatId==='undefined'||!chatId)return;
 const stickersOpen=typeof stickerPanelChat!=='undefined'&&stickerPanelChat===chatId,plusOpen=composerMenuOpen===chatId;
 if(!stickersOpen&&!plusOpen)return;
 const t=e.target;
 if(!t?.closest||!t.isConnected&&!e.composedPath?.().length)return;
 if(t.closest('.sticker-panel,.composer-menu,[data-action="stickers"],[data-action="composerPlus"],#overlay,.modal-backdrop,.mz-lock'))return;
 setTimeout(()=>{if(stickersOpen&&typeof stickerPanelChat!=='undefined'&&stickerPanelChat===chatId)stickerPanelChat='';if(plusOpen&&composerMenuOpen===chatId)composerMenuOpen='';syncComposerPanel?.();},0);
},true);

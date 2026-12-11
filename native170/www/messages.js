 'use strict';

const replyDrafts={},editDrafts={};

paths.pin='M8 3h8l-1 6 3 3v2H6v-2l3-3-1-6 M12 14v7';

function activeChat(){return isHumanChat()?{messages:humanData().messages.filter(m=>m.sender===chatId.slice(6)||m.recipient===chatId.slice(6)),messagePins:humanData().messagePins||{}}:state?.chats.find(c=>c.id===chatId);}

function messageById(id){if(/^hg-/.test(String(id)))return (window.MizukiGroups?.data?.messages||[]).find(m=>String(m.id)===String(id).slice(3));return activeChat()?.messages.find(m=>String(m.id)===String(id).replace(/^human-/,''));}

function messageLabel(m){return String(m?.text|| (m?.audio?'［語音訊息］':m?.files?.length?'［'+m.files[0].name+'］':'［圖片／表情］')).replace(/\s+/g,' ').slice(0,120);}

function messageAuthor(m){return isHumanChat()?(String(m.sender).toLowerCase()===String(humanData().me.id).toLowerCase()?'me':'human:'+m.sender):(m.author||'me');}

function messageOwnerName(m){const id=messageAuthor(m);return id==='me'?(state.settings.nickname||'我'):id.startsWith('human:')?humanFriend(id.slice(6)).name:person(id).name;}

function pinnedIds(){const ch=activeChat();const visible=new Set(ch?.messages.map(m=>String(m.id))||[]);return Object.entries(ch?.messagePins||{}).filter(([id,v])=>v.value&&visible.has(id)).map(([id])=>id);}

let messageMenuId='';

function replyMessageId(id){const m=messageById(id);if(!m||m.recalled)return;replyDrafts[chatId]={id:String(m.id),author:messageAuthor(m),name:messageOwnerName(m),text:messageLabel(m)};delete editDrafts[chatId];closeModal();render();document.querySelector('.composer textarea')?.focus({preventScroll:true});}

function editMessageId(id){const m=messageById(id);if(!m||m.recalled||messageAuthor(m)!=='me')return;editDrafts[chatId]=String(m.id);chatDrafts[chatId]=m.text||'';delete replyDrafts[chatId];closeModal();render();document.querySelector('.composer textarea')?.focus({preventScroll:true});}

function messageActions(id){const m=messageById(id);if(!m)return;messageMenuId=String(m.id);showModal('訊息操作',`<div class="message-action-preview"><b>${esc(messageOwnerName(m))}</b><p>${esc(messageLabel(m))}</p></div><div class="sheet-actions"><button class="pill primary" data-action="replyMessage">${icon('comment')} 回覆</button>${messageAuthor(m)==='me'?`<button class="pill" data-action="editMessage">${icon('edit')} 編輯</button>`:''}<button class="pill" data-action="pinMessage">${icon('pin')} ${pinnedIds().includes(String(m.id))?'取消釘選':'釘選訊息'}</button></div><p class="help">右滑回覆；左滑編輯自己的訊息。長按或右鍵開啟這份選單。</p>`);}

actions.replyMessage=()=>replyMessageId(messageMenuId);actions.editMessage=()=>editMessageId(messageMenuId);

actions.pinMessage=async()=>{await call('messageAction',{id:chatId,messageId:messageMenuId,action:'pin'});state=await call('load');closeModal();render();};

actions.cancelReply=()=>{delete replyDrafts[chatId];delete editDrafts[chatId];render();};

actions.showPinnedMessages=()=>{const items=pinnedIds().map(messageById).filter(Boolean);showModal('已釘選訊息',items.length?items.map(m=>`<button class="pinned-message-row" data-jumpmessage="${esc(m.id)}"><b>${esc(messageOwnerName(m))}</b><span>${esc(messageLabel(m))}</span><small>${esc(time(m.time))}</small></button>`).join(''):'<p class="help">這個聊天室還沒有釘選訊息。</p>');};

const originalOptions=chatOptions;chatOptions=function(){if(isHumanChat())showModal('聊天設定','<p class="help">人類訊息、通話與附件</p>');else originalOptions();const anchor=document.querySelector('#modalError')||document.querySelector('.sheet');anchor?.insertAdjacentHTML('beforebegin',`<div class="card"><button class="setting-choice" data-pinchat="${esc(chatId)}">${icon('pin')} ${chatPinned(chatId)?'取消置頂聊天室':'置頂聊天室'}</button><button class="setting-choice" data-action="showPinnedMessages">${icon('pin')} 已釘選訊息</button>${!isHumanChat()?'<button class="setting-choice" data-action="voiceIdentity">'+icon('mic')+' 音色與語音回覆</button>':''}</div>`);};actions.chatOptions=chatOptions;

document.addEventListener('contextmenu',e=>{const row=e.target.closest('.message[data-message-id]');if(!row)return;e.preventDefault();messageActions(row.dataset.messageId);});

document.addEventListener('click',e=>{const b=e.target.closest('[data-jumpmessage]');if(b){closeModal();window.revealChatMessage?.(b.dataset.jumpmessage);}});

const messageRender=render;render=function(){messageRender();const ch=activeChat(),list=document.querySelector('.message-list');if(!ch||!list)return;for(const row of list.querySelectorAll('[data-message-id]')){const m=messageById(row.dataset.messageId);if(!m||m.recalled)continue;const bubble=row.querySelector('.bubble');if(m.replyTo&&bubble&&!bubble.querySelector('.message-reply')){const orig=ch.messages.find(x=>String(x.id)===String(m.replyTo.id)),oimg=orig?.images?.[0]||(orig?.sticker?stickerById(orig.sticker.id)?.asset:null),otext=oimg&&!String(orig?.text||'').trim()?'照片':(orig?.recalled||m.replyTo.recalled?mzT('已撤回訊息','Recalled message'):m.replyTo.text||'訊息');bubble.insertAdjacentHTML('afterbegin',`<button class="message-reply" data-jumpmessage="${esc(m.replyTo.id)}"><b>${esc(m.replyTo.name||'回覆訊息')}</b>${oimg?` <img class="message-reply-thumb${orig.spoilerImages?' spoiler':''}" src="${esc(oimg)}" alt="照片">`:''} ${esc(otext)}</button>`);}if(m.editedAt&&!row.querySelector('.edited-mark'))row.querySelector('.stamp')?.insertAdjacentHTML('beforeend',' <span class="edited-mark">已編輯</span>');if(m.files?.length&&bubble)for(const f of m.files)bubble.insertAdjacentHTML('beforeend',f.mediaRemoved?`<p class="small media-removed">［影片已清理：${esc(f.name)}］</p>`:`<button class="message-file" data-filemessage="${esc(m.id)}" data-fileindex="${m.files.indexOf(f)}">${icon('import')} ${esc(f.name)}<small>${Math.ceil((f.size||0)/1024)} KB · 下載</small></button>`);}

 const form=document.querySelector('.composer');if(!form)return;const r=replyDrafts[chatId],editId=editDrafts[chatId];if(r||editId)form.insertAdjacentHTML('beforebegin',`<div class="reply-draft">${r?(()=>{const o=messageById(r.id),oi=o?.images?.[0]||(o?.sticker?stickerById(o.sticker.id)?.asset:null);return oi?`<img class="message-reply-thumb${o.spoilerImages?' spoiler':''}" src="${esc(oi)}" alt="照片">`:'';})():''}<span>${esc(r?`回覆 ${r.name}：${r.text}`:'正在編輯這則訊息')}</span><button class="icon-button" type="button" data-action="cancelReply" aria-label="取消">${icon('close')}</button></div>`);

 const top=document.querySelector('.conversation .top');top?.querySelectorAll('[data-pinchat]').forEach(b=>b.remove());let dots=top?.querySelector('[data-action=chatOptions]');if(!dots&&top){top.insertAdjacentHTML('beforeend',btn('chatOptions','more','聊天設定'));dots=top.querySelector('[data-action=chatOptions]');}if(pinnedIds().length)dots?.insertAdjacentHTML('beforebegin',`<button class="icon-button pinned-messages-button" data-action="showPinnedMessages" aria-label="查看釘選訊息">${icon('pin')}</button>`);

};

{const W=WebEngine,dispatch=W.dispatch,append=W.append;const envelopes=new Map();

W.append=(ch,author,text,extra={})=>{const payload=envelopes.get(extra.clientMessageId);return append(ch,author,text,{...extra,...(payload?{replyTo:payload.replyTo||null,files:payload.files||[],virtualCard:payload.virtualCard||null}:{})});};

W.dispatch=async(op,d={})=>{

 if(op==='messageAction'){

  if(d.id.startsWith('human:')){
   const result=await W.humanRequest('/v1/message-tools',{...d,peer:d.id.slice(6)});
   if(result.message)await W.edit(s=>{const m=s.human.messages.find(x=>String(x.id)===String(result.message.id));if(m)Object.assign(m,result.message);});
   await W.humanSync();return{state:await W.view()};
  }

  let regenerate=false;await W.edit(s=>{const ch=W.find(s.chats,d.id),index=ch.messages.findIndex(x=>String(x.id)===String(d.messageId)),m=ch.messages[index];if(!m)throw Error('找不到這則訊息');
  if(d.action==='recall'){
   if(m.author!=='me'||m.system&&!m.recalled)throw Error(mzT('只能撤回自己送出的訊息','You can only recall your own messages'));
   if(m.recalled)return;
   const recallName=s.human?.me?.name||s.settings.nickname||mzT('我','Me');
   ch.messages[index]={id:m.id,clientMessageId:m.clientMessageId,author:m.author,time:m.time,text:window.mzRecallNotice(recallName),recallName,recalled:true,system:true};
   if(ch.messagePins)delete ch.messagePins[m.id];
   for(const reply of ch.messages)if(String(reply.replyTo?.id)===String(m.id))reply.replyTo={...reply.replyTo,text:'',recalled:true};
   return;
  }
  if(m.recalled)throw Error(mzT('這則訊息已撤回','This message was recalled'));
  if(d.action==='edit'){if(m.author!=='me')throw Error('只能編輯自己送出的訊息');const text=W.clean(d.text,10000);if(!text)throw Error('文字不可空白');m.text=text;m.editedAt=Date.now();regenerate=!ch.messages.slice(index+1).some(x=>x.author==='me');if(regenerate){ch.messages=ch.messages.slice(0,index+1);delete ch.failedAI;}}else if(d.action==='pin'){ch.messagePins||={};ch.messagePins[m.id]={value:!ch.messagePins[m.id]?.value,updatedAt:Date.now()};}else throw Error('未知訊息操作');});if(regenerate){await dispatch('send',{id:d.id,retry:true});return{state:await W.view()};}return{state:await W.view()};

 }

 if(op==='send'){

  if(d.editMessageId)return W.dispatch('messageAction',{id:d.id,messageId:d.editMessageId,action:'edit',text:d.text});

  const token=d.clientMessageId||=crypto.randomUUID();envelopes.set(token,{replyTo:d.replyTo||replyDrafts[d.id],files:d.files,virtualCard:d.virtualCard});try{return await dispatch(op,d);}finally{envelopes.delete(token);}

 }

 return dispatch(op,d);

};

const context=W.context;W.context=(s,a,c)=>{const messages=c.messages.filter(m=>!m.recalled).map(m=>({...m,text:(m.replyTo?'［回覆 '+(m.replyTo.name||'訊息')+'：'+m.replyTo.text+'］\n':'')+(m.text||'')+(m.files?.length?'\n'+m.files.map(f=>'［檔案 '+f.name+'］'+(f.text||f.transcript||'此檔無可讀文字')).join('\n'):'')}));return context(s,a,{...c,messages});};

const humanSync=W.humanSync;W.humanSync=async()=>{await humanSync();const h=window.MushuiDesktop?await W.readHumanSyncInfo(true):(await W.read()).human;if(!(h.owner||h.me?.id))return;try{const r=await W.humanRequest('/v1/message-tools?since='+(h.toolCursor||0));/* Perf: most syncs bring no card/pin updates — skip the full state rewrite then. */if(!(r.messages||[]).length&&JSON.stringify(r.pins||{})===JSON.stringify(h.messagePins||{})&&(r.revision||0)===(h.toolCursor||0))return;await W.edit(s=>{s.human.toolCursor=Math.max(s.human.toolCursor||0,r.revision||0);s.human.messagePins=r.pins||{};for(const extra of r.messages||[]){const m=s.human.messages.find(m=>String(m.id)===String(extra.id));if(m)Object.assign(m,extra);}});}catch(e){if(e.status!==404)throw e;}};

}



const renderWithChatMenus=render;render=function(){renderWithChatMenus();for(const b of document.querySelectorAll('.chat-entry [data-pinchat]')){b.classList.add('chat-list-more');b.innerHTML=icon('more');b.setAttribute('aria-label','聊天室選單');}};

document.addEventListener('click',e=>{const b=e.target.closest('[data-pinchat]');if(!b)return;if(b.closest('.chat-entry')){e.preventDefault();e.stopImmediatePropagation();const id=b.dataset.pinchat;showModal('聊天室選單',`<button class="setting-choice" data-pinchat="${esc(id)}">${icon('pin')} ${chatPinned(id)?'取消置頂聊天室':'置頂聊天室'}</button>`);}else if(b.closest('.sheet')){e.preventDefault();e.stopImmediatePropagation();const id=b.dataset.pinchat;(async()=>{await window.persistChatPin(id);closeModal();render();})().catch(modalError);}},true);




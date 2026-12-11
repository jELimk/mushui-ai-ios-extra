'use strict';

function localDay(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}

function validDate(value){value=String(value||'');if(value&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value+'T12:00:00Z').toISOString().slice(0,10)!==value))throw Error('請選擇有效日期');return value;}

function birthdayToday(p){return !!p?.birthday&&p.birthday.slice(5)===localDay().slice(5);}

function anniversaryToday(r){if(!r)return false;let date=r.anniversary;if(!date&&r.since){const d=new Date(r.since);date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}return date?.slice(5)===localDay().slice(5);}

const avatarBeforeBirthday=avatar;

avatar=function(p,extra=''){const html=avatarBeforeBirthday(p,extra);return birthdayToday(p)?html.replace('class="avatar ','class="avatar birthday-avatar ').slice(0,-7)+'<i class="birthday-hat" aria-label="生日快樂帽"></i></span>':html;};

function birthdayNames(selected=null){function add(el,p){if(el&&birthdayToday(p)&&!el.querySelector('.birthday-cake'))el.insertAdjacentHTML('beforeend','<span class="birthday-cake" aria-label="今天生日"> 🎂</span>');}

 document.querySelectorAll('[data-contact]').forEach(el=>{const p=ai(el.dataset.contact),label=[...el.children].find(n=>n.tagName==='SPAN'&&!n.classList.contains('avatar')&&!n.classList.contains('spacer'));add(label,p);});

 document.querySelectorAll('[data-humancontact]').forEach(el=>add(el.querySelector('strong'),humanFriend(el.dataset.humancontact)));

 document.querySelectorAll('.chat-entry').forEach(el=>{const id=el.querySelector('[data-pinchat]')?.dataset.pinchat,c=state.chats.find(c=>c.id===id),p=id?.startsWith('human:')?humanFriend(id.slice(6)):c?.members.length===1?ai(c.members[0]):null;add(el.querySelector('.chat-info h3>span'),p);});

 if(chatId){const c=state.chats.find(c=>c.id===chatId),p=chatId.startsWith('human:')?humanFriend(chatId.slice(6)):c?.members.length===1?ai(c.members[0]):null;add(document.querySelector('.conversation .top h2'),p);}

 if(isMoments()){const p=momentProfileId==='me'?{...state.settings,name:state.settings.nickname||'我'}:ai(momentProfileId);add(document.querySelector('.moment-profile h3'),p);if(momentProfileId!=='me')add(document.querySelector('.moment-top h1'),p);document.querySelectorAll('.moment').forEach(el=>add(el.querySelector('.moment-main>h3'),person(el.querySelector('[data-momentprofile]')?.dataset.momentprofile||(el.querySelector('[data-action=ownProfile]')?'me':''))));}

 const p=selected||(modal?.aiId?ai(modal.aiId):null);if(p)document.querySelectorAll('.sheet h2,.sheet h3').forEach(el=>{if(el.textContent===p.name)add(el,p);});

}

function celebrate(kind,name){const layer=document.createElement('div');layer.className='celebration '+kind;layer.setAttribute('role','status');layer.setAttribute('aria-label',kind==='balloons'?name+'生日快樂':'紀念日快樂');const colors=['#ef93ac','#b99bd8','#8ccacc','#f3ca80','#92c9a9','#e8a7db'];for(let i=0;i<30;i++){const el=document.createElement('i');el.className=kind==='balloons'?'balloon':'anniversary-heart';el.style.setProperty('--color',colors[i%colors.length]);el.style.setProperty('--left',(Math.random()*96)+'%');el.style.setProperty('--delay',(Math.random()*1.5)+'s');el.style.setProperty('--tilt',(Math.random()*40-20)+'deg');if(kind!=='balloons')el.textContent='♥';layer.append(el);}document.body.append(layer);setTimeout(()=>layer.remove(),7000);}

function birthdayModal(id){const p=id==='me'?{...state.settings,name:state.settings.nickname||'我'}:ai(id);showModal(p.name+'的生日',`<p class="help">生日為選填。設定後，生日當天的名字會有蛋糕、頭像戴上生日帽，打開個人頁面會出現彩色氣球。好友生日由對方設定。</p><input id="birthdayValue" type="date" value="${esc(p.birthday||'')}"><button class="pill primary" data-savebirthday="${esc(id)}">儲存生日</button><p class="help">自己的生日若已登入人類帳號，會同步給好友伺服器。2 月 29 日只在閏年當天觸發。</p>`);}

const contactBeforeBirthday=contactModal;contactModal=function(id){contactBeforeBirthday(id);document.querySelector('#modalError')?.insertAdjacentHTML('beforebegin',`<button class="pill full" data-birthday="${esc(id)}">🎂 生日：${esc(ai(id).birthday||'尚未設定')}</button>`);birthdayNames();if(birthdayToday(ai(id)))celebrate('balloons',ai(id).name);};

const profileBeforeBirthday=profilePage;profilePage=function(){return profileBeforeBirthday()+`<button class="setting-row" data-birthday="me"><span class="label">🎂 我的生日</span><span class="value">${esc(state.settings.birthday||'尚未設定')}</span></button>`;};

const accountBeforeBirthday=actions.humanAccount;actions.humanAccount=()=>{accountBeforeBirthday();if(humanData().connected)document.querySelector('#modalError')?.insertAdjacentHTML('beforebegin','<button class="pill full" data-birthday="me">🎂 設定我的生日</button>');};

const draftBeforeAnniversary=relationshipDraft;relationshipDraft=function(){return {...draftBeforeAnniversary(),anniversary:document.querySelector('#relationAnniversary')?.value||''};};

const modalBeforeAnniversary=relationshipModal;relationshipModal=function(id,values=null,back=null){modalBeforeAnniversary(id,values,back);const r=ai(id).relationship;document.querySelector('#modalError').insertAdjacentHTML('beforebegin',`<label>關係紀念日（每年）</label><input id="relationAnniversary" type="date" value="${esc(values?.anniversary??r?.anniversary??(r?.since?new Date(r.since).toLocaleDateString('en-CA'):localDay()))}"><p class="help">紀念日當天第一次打開這個聊天室，會出現彩色愛心。日期與關係一同儲存。</p>`);};

function humanRelationModal(id){const p=humanFriend(id),r=p.relationship,pending=humanData().relationshipRequests?.find(x=>x.sender===id);showModal('與'+p.name+'的關係',`${avatar(p,'large')}<p class="help">人類關係必須由對方接受邀請才生效。生日：${esc(p.birthday||'對方尚未設定')}</p>${pending?`<div class="card"><p>${esc(p.name)} 邀請你成為「${esc(pending.data.label)}」</p><p class="help">紀念日：${esc(pending.data.anniversary)}</p><button class="pill primary" data-humanrelation="accept" data-peer="${esc(id)}">接受</button><button class="pill" data-humanrelation="decline" data-peer="${esc(id)}">婉拒</button></div>`:''}${r?`<h3>已綁定：${esc(r.label)}</h3><label>紀念日</label><input id="humanAnniversary" type="date" value="${esc(r.anniversary||'')}"><button class="pill primary" data-humanrelation="date" data-peer="${esc(id)}">儲存紀念日</button><button class="link-button danger" data-humanrelation="remove" data-peer="${esc(id)}">解除綁定</button>`:`<label>邀請綁定關係</label><div class="provider-grid">${Object.entries(relationTypes).map(([type,p])=>`<button data-humanrelationtype="${type}" class="${type==='couple'?'selected':''}">${esc(p.label)}</button>`).join('')}</div><label>自訂關係名稱（自訂類型時填）</label><input id="humanRelationLabel" maxlength="40"><label>紀念日</label><input id="humanAnniversary" type="date" value="${localDay()}"><button class="pill primary" data-humanrelation="invite" data-peer="${esc(id)}">發出邀請</button>`}`);birthdayNames();}

const contactsBeforeRelationInvites=contactsView;contactsView=function(){let html=contactsBeforeRelationInvites();if(contactMode==='human'&&humanData().relationshipRequests?.length)html=html.replace('<div class="content">','<div class="content"><div class="card"><h3>關係邀請</h3>'+humanData().relationshipRequests.map(r=>`<button class="setting-row" data-humanrelationship="${esc(r.sender)}">${esc(humanFriend(r.sender).name)} · ${esc(r.data.label)} ›</button>`).join('')+'</div>');return html;};

function relationInviteHtml(m){const r=m.relationshipInvite;if(!r)return '';return `<div class="card relationship-invite"><strong>關係邀請 · ${esc(relationTypes[r.type]?.label==='自訂'?r.label:relationTypes[r.type]?.label||r.label||'關係')}</strong><p>${esc(r.note||'想和你建立一段關係。')}</p><p class="help">紀念日：${esc(r.anniversary||'尚未設定')}</p>${r.status==='pending'?`<button class="pill primary" data-acceptrelation="${esc(m.id)}">接受</button><button class="pill" data-declinerelation="${esc(m.id)}">婉拒</button>`:`<p class="small">${r.status==='accepted'?'已接受':'已婉拒'}</p>`}</div>`;}

let lastBirthdayProfile='',anniversaryOpening='';

const renderBeforeMilestones=render;render=function(){renderBeforeMilestones();if(!state)return;birthdayNames();const ch=state.chats.find(c=>c.id===chatId);if(ch)for(const m of ch.messages){const bubble=[...document.querySelectorAll('[data-message-id]')].find(el=>el.dataset.messageId===m.id)?.querySelector('.bubble');if(m.relationshipInvite&&bubble)bubble.insertAdjacentHTML('beforeend',relationInviteHtml(m));}

 const profile=isMoments()?momentProfileId:page==='profile'?'me':'';if(profile!==lastBirthdayProfile){lastBirthdayProfile=profile;if(profile){const p=profile==='me'?{...state.settings,name:state.settings.nickname||'我'}:ai(profile);if(birthdayToday(p))celebrate('balloons',p.name);}}

 if(chatId!==anniversaryOpening){anniversaryOpening=chatId;if(chatId){const r=chatId.startsWith('human:')?humanFriend(chatId.slice(6)).relationship:ch?.members.length===1?ai(ch.members[0]).relationship:null;if(anniversaryToday(r)){const key='mushui-anniversary-'+(humanData().me?.id||'local')+'-'+chatId+'-'+localDay();let seen=false;try{seen=localStorage.getItem(key)==='1';if(!seen)localStorage.setItem(key,'1');}catch{}if(!seen)celebrate('hearts','');}}}

};

document.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{

 if(b.dataset.birthday)birthdayModal(b.dataset.birthday);

 if(b.dataset.savebirthday){const id=b.dataset.savebirthday,date=validDate(document.querySelector('#birthdayValue').value);await mutate('birthday',{id,date});if(id==='me'){if(draft)draft.birthday=date;if(humanData().connected){try{await humanCall({action:'profile',name:humanData().me.name,birthday:date});}catch(err){closeModal();render();toast('生日已儲存在本機；好友伺服器同步失敗：'+err.message,3200);return;}}}closeModal();render();toast('生日已儲存');}

 if(b.dataset.humancontact){const p=humanFriend(b.dataset.humancontact);document.querySelector('#modalError')?.insertAdjacentHTML('beforebegin',`<p class="help">生日：${esc(p.birthday||'尚未設定')}</p><button class="pill full" data-humanrelationship="${esc(p.id)}">關係與紀念日 · ${esc(p.relationship?.label||'尚未綁定')}</button>`);birthdayNames(p);if(birthdayToday(p))celebrate('balloons',p.name);}

 if(b.dataset.humanrelationship)humanRelationModal(b.dataset.humanrelationship);

 if(b.dataset.humanrelationtype){document.querySelectorAll('[data-humanrelationtype]').forEach(el=>el.classList.toggle('selected',el===b));}

 if(b.dataset.humanrelation){const verb=b.dataset.humanrelation,id=b.dataset.peer;const send=async()=>{await humanCall({action:'relation',verb,id,type:document.querySelector('[data-humanrelationtype].selected')?.dataset.humanrelationtype||'couple',label:document.querySelector('#humanRelationLabel')?.value||'',anniversary:validDate(document.querySelector('#humanAnniversary')?.value||'')});closeModal();render();toast(verb==='invite'?'邀請已發送，等待對方接受':'關係已更新');};if(verb==='remove')confirmModal('解除關係','將解除雙方關係與紀念日，保留好友與訊息。',send);else await send();}

 if(b.dataset.acceptrelation||b.dataset.declinerelation){await mutate('relationshipInvite',{id:chatId,messageId:b.dataset.acceptrelation||b.dataset.declinerelation,decline:!!b.dataset.declinerelation});render();}

 }catch(error){modalError(error);}});

if(window.WebEngine){const W=WebEngine;W.date=validDate;

 W.attachInvite=(s,ch,m,raw)=>{try{if(!raw||W.find(s.ais,m.author).relationship||ch.messages.some(v=>v!==m&&v.author===m.author&&v.relationshipInvite?.status==='pending'))return;const type=String(raw.type||'');if(!relationTypes[type])return;if(type==='custom'&&!raw.label?.trim())return;m.relationshipInvite={type,label:W.clean(raw.label||'',40),note:W.clean(raw.note||'',300),anniversary:W.date(raw.anniversary)||localDay(),status:'pending'};}catch{}};

 W.respondPendingInvite=(s,c,aiId,raw)=>{try{if(!raw||typeof raw!=='object'||typeof raw.accept!=='boolean')return;const m=c.messages.find(x=>x.relationshipInvite?.status==='pending'&&x.relationshipInvite.direction==='out');if(!m)return;const a=W.find(s.ais,aiId),r=m.relationshipInvite;if(raw.accept&&!a.relationship){const p=W.relPresets[r.type],d=r.draft||{};a.relationship={type:r.type,label:p?.[0]||r.label,aiRole:p?.[1]||W.clean(d.aiRole||'使用者的「'+r.label+'」',80),userRole:p?.[2]||W.clean(d.userRole||'AI 的「'+r.label+'」',80),callAi:W.clean(d.callAi||'',40),callUser:W.clean(d.callUser||'',40),notes:W.clean(d.notes||'',1000),anniversary:r.anniversary,since:Date.now(),updatedAt:Date.now()};r.status='accepted';}else r.status='declined';}catch{}};
W.respondInvite=(s,d)=>{const c=W.find(s.chats,d.id),m=W.find(c.messages,d.messageId),r=m.relationshipInvite,a=W.find(s.ais,m.author);if(!r||r.status!=='pending')throw Error('邀請已處理');if(d.decline){r.status='declined';W.append(c,'me','我暫時不綁定關係，謝謝你的邀請。');return;}if(a.relationship)throw Error('已有綁定關係');const p=W.relPresets[r.type];a.relationship={type:r.type,label:p?.[0]||r.label,aiRole:p?.[1]||'使用者的「'+r.label+'」',userRole:p?.[2]||'AI 的「'+r.label+'」',callAi:'',callUser:'',notes:'',anniversary:r.anniversary,since:Date.now(),updatedAt:Date.now()};r.status='accepted';W.append(c,'me','我接受了關係邀請，我們現在是「'+a.relationship.label+'」。');};

 const systemBeforeInvite=W.system;W.system=a=>systemBeforeInvite(a)+'\n生日：'+(a.birthday||'未設定')+'\n你可以依個性主動提出關係邀請，但只能在使用者接受卡片後生效。回 JSON 含 text，可選 relationshipInvite:{type:couple/brothers/family/sisters/child/parent/friends/custom,label:自訂名稱,note:心意,anniversary:YYYY-MM-DD}，沒有邀請則 null。已有關係不要重複邀請。若聊天裡有一則使用者邀請你、你還沒回覆的關係邀請，請在回覆 JSON 加 relationshipDecision:{accept:true或false} 表示你的決定，要不要答應完全依你的個性與相處；沒有待回覆的邀請就不要帶這個欄位。'+(((typeof state!=='undefined'&&state.settings&&Array.isArray(state.settings.appLockGuardians)&&state.settings.appLockGuardians.includes('ai:'+a.id))?'\n使用者指定你擔任「App 管理員」（家長模式）。當你真心覺得有需要時（例如使用者熬夜太晚、長時間沉迷手機），你可以在回覆 JSON 加 "appLock":{"minutes":30}，暫時鎖定使用者這台裝置的其它 App；"appLock":{"minutes":0} 可以解除。請節制使用，並在訊息文字裡說明原因。'+(()=>{try{const L=JSON.parse(localStorage.getItem("mzMyApps")||"[]");if(Array.isArray(L)&&L.length)return "\n這台裝置的 App 清單（名稱=套件名）：" + L.slice(0,60).map(x=>x.name+"="+x.pkg).join("、") + "。只想鎖其中幾個時，在 appLock 裡加 \"packages\":[套件名]；不加 packages 就是全部鎖定。";}catch(e){}return "";})():'')+((typeof state!=='undefined'&&state.settings&&state.settings.autoCalls)?'\n使用者允許你主動打電話給他。若你想直接通話（例如有重要的事想親口說、或聊到一半很想聽他的聲音），可以在回覆 JSON 加 "call":true；他接聽後就會進入語音通話（你有設定 GPT-Live 時就是 GPT-Live 通話）。請節制，不要頻繁來電。':''));

}

if(state)render();


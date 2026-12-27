'use strict';

const revealedPhotos=new Set(),spoilerPhotoDrafts={};

function anchorFor(t){let u=t,trail='';const cjkAt=u.search(/[，。、；：？！）】」』]/);if(cjkAt>0){trail=u.slice(cjkAt);u=u.slice(0,cjkAt);}const trim='.,;:!?。，、；：？！';for(;;){if(!u)break;const last=u[u.length-1];if(trim.includes(last)){trail=last+trail;u=u.slice(0,-1);continue;}if(last===')'&&u.split(')').length>u.split('(').length){trail=')'+trail;u=u.slice(0,-1);continue;}if(last===']'&&u.split(']').length>u.split('[').length){trail=']'+trail;u=u.slice(0,-1);continue;}break;}let url;try{url=new URL(/^www\./.test(u)?'https://'+u:u);}catch{}if(!url||!['http:','https:'].includes(url.protocol))return esc(t);return '<a href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">'+esc(u)+'</a>'+esc(trail);}
function linkifyText(text){const s=String(text||''),re=/(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/g;let out='',at=0;for(const m of s.matchAll(re)){out+=esc(s.slice(at,m.index))+anchorFor(m[0]);at=m.index+m[0].length;}return out+esc(s.slice(at));}
function inlineMarkup(text,depth=0,allowSpoilers=true){

 if(depth>4)return esc(text);const tokens=/(`[^`\n]+`|\|\|[\s\S]+?\|\||\*\*[\s\S]+?\*\*|__[\s\S]+?__|~~[\s\S]+?~~|\*[^*\n]+\*|_[^_\n]+_|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/g;

 let out='',at=0;for(const match of text.matchAll(tokens)){out+=esc(text.slice(at,match.index));const t=match[0];if(t.startsWith('`'))out+='<code>'+esc(t.slice(1,-1))+'</code>';else if(t.startsWith('||')&&!allowSpoilers)out+=esc(t);else if(t.startsWith('||'))out+='<button type="button" class="spoiler-text" data-revealspoiler aria-expanded="false" aria-label="隱藏文字，點一下揭開"><span aria-hidden="true">'+inlineMarkup(t.slice(2,-2),depth+1,false)+'</span></button>';else if(t.startsWith('**'))out+='<strong>'+inlineMarkup(t.slice(2,-2),depth+1,allowSpoilers)+'</strong>';else if(t.startsWith('__'))out+='<u>'+inlineMarkup(t.slice(2,-2),depth+1,allowSpoilers)+'</u>';else if(t.startsWith('~~'))out+='<s>'+inlineMarkup(t.slice(2,-2),depth+1,allowSpoilers)+'</s>';else if(t.startsWith('[')){const m=/^\[([^\]]+)\]\((https?:\/\/.+)\)$/.exec(t);let url;try{url=new URL(m[2]);}catch{}out+=url&&['http:','https:'].includes(url.protocol)?'<a href="'+esc(url.href)+'" target="_blank" rel="noopener noreferrer">'+esc(m[1])+'</a>':esc(t);}else if(/^https?:\/\//.test(t)||/^www\./.test(t))out+=anchorFor(t);else out+='<em>'+inlineMarkup(t.slice(1,-1),depth+1,allowSpoilers)+'</em>';at=match.index+t.length;}return out+esc(text.slice(at));

}

function chatMarkup(text){

 let code=false,buffer=[],quoteRest=false,out='';for(const line of String(text||'').split('\n')){if(/^\s*```/.test(line)){if(code){out+='<pre class="chat-code"><code>'+esc(buffer.join('\n'))+'</code></pre>';buffer=[];}code=!code;continue;}if(code){buffer.push(line);continue;}

 const heading=/^(#{1,3})\s+(.+)$/.exec(line),quote=/^>\s?(.*)$/.exec(line),list=/^(\s*)([-*+]|\d+\.)\s+(.+)$/.exec(line);if(line.startsWith('>>> ')){quoteRest=true;out+='<div class="chat-quote">'+inlineMarkup(line.slice(4))+'</div>';}else if(quoteRest||quote)out+='<div class="chat-quote">'+inlineMarkup(quote?quote[1]:line)+'</div>';else if(heading)out+='<div class="chat-heading heading-'+heading[1].length+'">'+inlineMarkup(heading[2])+'</div>';else if(list)out+='<div class="chat-list">'+esc(list[2])+' '+inlineMarkup(list[3])+'</div>';else out+='<div class="chat-line">'+(line?inlineMarkup(line):'<br>')+'</div>';}

 if(code)out+='<pre class="chat-code"><code>'+esc(buffer.join('\n'))+'</code></pre>';return out;

}

const photosBeforeSpoilers=photos;

photos=function(images,hidden=false,key='photo'){if(!hidden)return photosBeforeSpoilers(images);return images.length?`<div class="photos ${photoLayout(images.length)}">${images.map((img,i)=>{const id=key+':'+i;return revealedPhotos.has(id)?`<button data-photo="${esc(img)}" aria-label="查看已揭開的圖片"><img src="${esc(img)}" alt="已揭開的圖片" loading="lazy"></button>`:`<button class="spoiler-photo" data-revealphoto="${esc(id)}" aria-label="隱藏圖片，點一下揭開"><span>|| 隱藏圖片 ||<br>點一下查看</span></button>`;}).join('')}</div>`:'';};

const renderBeforePhotoSpoilers=render;

render=function(){renderBeforePhotoSpoilers();if(!chatId||!photoDrafts[chatId]?.length)return;document.querySelector('.composer')?.insertAdjacentHTML('beforebegin',`<div class="photo-privacy"><button class="pill ${spoilerPhotoDrafts[chatId]?'selected':''}" data-action="togglePhotoSpoiler">${spoilerPhotoDrafts[chatId]?'|| 圖片已隱藏 ||':'隱藏這次照片'}</button><span>點開才顯示；接收者或 AI 仍會收到圖片。</span></div>`);};

actions.togglePhotoSpoiler=()=>{spoilerPhotoDrafts[chatId]=!spoilerPhotoDrafts[chatId];render();};

const composeBeforeSpoilers=composeModal;

composeModal=function(){composeBeforeSpoilers();document.querySelector('#modalError').insertAdjacentHTML('beforebegin',`<label class="flex"><input type="checkbox" data-postspoiler ${posting.spoilerImages?'checked':''}> 圖片先隱藏，點一下才揭開</label>`);};actions.compose=composeModal;

document.addEventListener('change',e=>{if(e.target.hasAttribute('data-postspoiler'))posting.spoilerImages=e.target.checked;});

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.hasAttribute('data-revealspoiler')){b.classList.toggle('revealed');const shown=b.classList.contains('revealed');b.setAttribute('aria-expanded',String(shown));b.setAttribute('aria-label',shown?'已揭開文字，點一下隱藏':'隱藏文字，點一下揭開');b.querySelector('span').setAttribute('aria-hidden',String(!shown));}if(b.dataset.revealphoto){revealedPhotos.add(b.dataset.revealphoto);render();}});

if(state)render();



const chatOptionsBeforeFormat=chatOptions;chatOptions=function(){chatOptionsBeforeFormat();document.querySelector('#modalError').insertAdjacentHTML('beforebegin','<button class="pill full" data-action="formatHelp">文字格式與隱藏內容說明</button>');};actions.chatOptions=chatOptions;actions.formatHelp=()=>showModal('文字格式與隱藏內容','<pre class="mz-format-example">'+esc("**粗體**\n*斜體*\n__底線__\n~~刪除線~~\n||隱藏字||\n`行內程式碼`\n> 引用\n# 標題\n- 清單")+'</pre><p class="help">選照片後可開啟「隱藏這次照片」。隱藏只是遮罩，接收者或 AI 仍會收到圖片。</p>');


'use strict';

let photoToSave='',suppressPhotoClickUntil=0,photoHoldTimer=0;

function photoSheet(image){photoToSave=image;showModal('照片',`<img class="photo-view" src="${esc(image)}" alt="聊天照片"><p class="help">長按、右鍵或開啟照片後，可保存到裝置相簿。</p><button class="pill primary full" data-action="saveOpenedPhoto">保存照片</button>`);}

async function saveImageToLibrary(image,name='Mizuki照片.jpg'){if(typeof image==='string'&&/^(blob:|https?:)/.test(image))image=window.mzBlobData?.get(image)||await new Promise(async(ok,no)=>{try{const b=await(await fetch(image)).blob(),r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b);}catch(e){no(e)}});if(!image?.startsWith('data:image/'))throw Error('照片格式無效');if(window.Desktop){try{const saved=await Desktop.invoke('savePhoto',{image,name});return saved!==false;}catch(e){if(!window.IOSHost||!String(e.message).includes('不支援'))throw e;const saved=await Desktop.invoke('save',{name,base64:image.split(',',2)[1]});return saved!==false;}}const blob=await (await fetch(image)).blob(),file=new File([blob],name,{type:blob.type||'image/jpeg'});if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:'保存Mizuki照片'});return true;}const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);return true;}

actions.saveOpenedPhoto=async()=>{if(!photoToSave)return;try{if(await saveImageToLibrary(photoToSave,'Mizuki照片.jpg'))toast('照片已保存');}catch(e){if(e.name!=='AbortError')toast(e.message||'保存照片失敗');}};

document.addEventListener('click',e=>{const b=e.target.closest('.photos [data-photo]');if(!b)return;if(Date.now()<suppressPhotoClickUntil){e.preventDefault();e.stopImmediatePropagation();return;}e.preventDefault();e.stopImmediatePropagation();photoSheet(b.dataset.photo);},true);

document.addEventListener('contextmenu',e=>{const b=e.target.closest('.photos [data-photo]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();photoSheet(b.dataset.photo);},true);

document.addEventListener('pointerdown',e=>{const b=e.target.closest('.photos [data-photo]');if(!b)return;clearTimeout(photoHoldTimer);photoHoldTimer=setTimeout(()=>{suppressPhotoClickUntil=Date.now()+1200;photoSheet(b.dataset.photo);},620);},true);for(const type of ['pointerup','pointercancel','pointerleave'])document.addEventListener(type,()=>clearTimeout(photoHoldTimer),true);


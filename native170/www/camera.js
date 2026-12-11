 'use strict';

let CameraCapture=null;

const chooseChatPhoto=actions.chatPhoto;

actions.chatPhoto=()=>showModal('照片',`<div class="sheet-actions"><button class="pill primary" data-action="openChatCamera">${icon('camera')} 拍照</button><button class="pill" data-action="chooseChatImage">選擇現有照片</button></div><p class="help">拍照後先預覽；按「加入待傳」才放入輸入框，最後仍需按傳送。</p>`);

actions.chooseChatImage=async()=>{closeModal();await chooseChatPhoto();};

actions.openChatCamera=async()=>{const targetChat=chatId;if(window.AndroidHost){const p=await Desktop.invoke('cameraPermission');if(!p.granted)throw Error('請允許相機權限');}if(!navigator.mediaDevices?.getUserMedia)throw Error('拍照需要 HTTPS、安全網頁與相機權限');const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1600},height:{ideal:1200}},audio:false});if(chatId!==targetChat||document.hidden){stream.getTracks().forEach(t=>t.stop());return;}CameraCapture?.stream?.getTracks().forEach(t=>t.stop());CameraCapture={stream,chat:targetChat,image:''};showModal('拍照',`<video id="captureVideo" autoplay playsinline muted></video><div class="sheet-actions"><button class="pill" data-action="cancelCamera">取消</button><button class="pill primary" data-action="takeChatPhoto">拍照</button></div>`);const video=$('#captureVideo');video.srcObject=stream;await video.play();};

actions.takeChatPhoto=async()=>{const c=CameraCapture,v=$('#captureVideo');if(!c||!v?.videoWidth)throw Error('相機還未準備好');const canvas=document.createElement('canvas'),scale=Math.min(1,1280/Math.max(v.videoWidth,v.videoHeight));canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale);canvas.getContext('2d').drawImage(v,0,0,canvas.width,canvas.height);c.image=canvas.toDataURL('image/jpeg',.82);c.stream.getTracks().forEach(t=>t.stop());showModal('照片預覽',`<button class="capture-preview" data-action="zoomCaptured"><img src="${esc(c.image)}" alt="剛拍的照片，點按放大"></button><p class="help">尚未傳送。點照片可放大查看。</p><div class="sheet-actions"><button class="pill" data-action="cancelCamera">捨棄</button><button class="pill" data-action="retakePhoto">重拍</button><button class="pill primary" data-action="useCaptured">加入待傳</button></div>`);};

actions.zoomCaptured=()=>{const image=CameraCapture?.original||CameraCapture?.image;if(image)showModal('放大查看',`<img class="photo-view" src="${esc(image)}" alt="照片"><button class="pill" data-action="backCaptured">返回預覽</button>`);};

actions.backCaptured=()=>{const c=CameraCapture;if(!c?.image)return;showModal('照片預覽',`<button class="capture-preview" data-action="zoomCaptured"><img src="${esc(c.image)}" alt="剛拍的照片"></button><p class="help">尚未傳送。</p><div class="sheet-actions"><button class="pill" data-action="cancelCamera">捨棄</button><button class="pill" data-action="retakePhoto">重拍</button><button class="pill primary" data-action="useCaptured">加入待傳</button></div>`);};

actions.cancelCamera=()=>{CameraCapture?.stream?.getTracks().forEach(t=>t.stop());CameraCapture=null;closeModal();};

actions.retakePhoto=async()=>{CameraCapture?.stream?.getTracks().forEach(t=>t.stop());await actions.openChatCamera();};

actions.useCaptured=()=>{const c=CameraCapture;if(!c?.image)return;(photoDrafts[c.chat]||=[]).push(c.image);CameraCapture=null;closeModal();render();};

const cameraClose=actions.closeModal;actions.closeModal=()=>{CameraCapture?.stream?.getTracks().forEach(t=>t.stop());CameraCapture=null;return cameraClose();};

document.addEventListener('click',e=>{const img=e.target.closest('.chat-attachments img');if(img)showModal('待傳照片',`<img class="photo-view" src="${esc(img.src)}" alt="尚未傳送的照片"><p class="help">這張照片仍在待傳清單，尚未送出。</p>`);});

window.addEventListener('pagehide',()=>CameraCapture?.stream?.getTracks().forEach(t=>t.stop()));



// 1.7.0: use the operating system camera instead of an in-app viewfinder.

actions.openChatCamera=async()=>{const target=chatId;composerMenuOpen='';let image;

 if(window.AndroidHost||window.IOSHost){const permission=await Desktop.invoke('cameraPermission');if(!permission.granted)throw Error('請允許系統相機權限');const result=await Desktop.invoke('takePhoto');image=result.image;}

 else if(window.MushuiDesktop){await Desktop.invoke('openSystemCamera');showModal('系統相機',`<p class="help">已開啟 Windows 系統相機。拍好並儲存後，回到這裡選取照片；仍會先預覽，不會直接傳送。</p><button class="pill primary" data-action="chooseSystemCameraPhoto">選擇剛拍的照片</button>`);return;}

 else image=await new Promise(resolve=>{const input=document.createElement('input');input.type='file';input.accept='image/*';input.capture='environment';input.hidden=true;document.body.append(input);input.oncancel=()=>{input.remove();resolve(null);};input.onchange=()=>{const f=input.files?.[0];input.remove();if(!f)return resolve(null);const r=new FileReader();r.onload=()=>resolve(r.result);r.readAsDataURL(f);};input.click();});

 if(!image)return;CameraCapture={chat:target,image:await WebEngine.capturePhoto(image),original:image,stream:null};actions.backCaptured();

};

actions.chooseSystemCameraPhoto=async()=>{const r=await Desktop.invoke('pickCameraPhoto');if(r.image){CameraCapture={chat:chatId,image:await WebEngine.capturePhoto(r.image),original:r.image,stream:null};actions.backCaptured();}};



// 1.7.2 photo flow: choose to save, send immediately, or keep as a draft.

actions.backCaptured=()=>{const c=CameraCapture;if(!c?.image)return;showModal('照片預覽',`<button class="capture-preview" data-action="zoomCaptured"><img src="${esc(c.image)}" alt="剛拍的照片"></button><p class="help">選擇保存到相簿、直接傳送，或先加入輸入框。</p><div class="sheet-actions"><button class="pill" data-action="cancelCamera">捨棄</button><button class="pill" data-action="retakePhoto">重拍</button><button class="pill" data-action="useCaptured">加入待傳</button></div><div class="sheet-actions"><button class="pill" data-action="saveCapturedPhoto">保存照片</button><button class="pill primary" data-action="sendCapturedPhoto">直接傳送</button></div>`);};

WebEngine.capturePhoto = image => /^data:image\/(?:jpeg|png|webp);base64,/.test(image) && image.length <= 3.9 * 1024 * 1024 ? Promise.resolve(image) : WebEngine.normalize(image, Infinity);

actions.saveCapturedPhoto=async()=>{const c=CameraCapture;if(!c?.image)return;if(await saveImageToLibrary(c.original || c.image,'Mizuki拍攝照片.jpg'))toast('照片已保存');};

actions.sendCapturedPhoto=async()=>{const c=CameraCapture;if(!c?.image)return;const {chat,image}=c;CameraCapture=null;closeModal();try{const r=chat.startsWith('human:')?await call('human',{action:'send',id:chat.slice(6),text:'',images:[image],clientMessageId:crypto.randomUUID()}):await call('send',{id:chat,text:'',images:[image],clientMessageId:crypto.randomUUID()});state=r.state;toast('照片已傳送');}catch(e){toast(e.message);try{state=await call('load');}catch{}(photoDrafts[chat]||=[]).push(image);}render();};


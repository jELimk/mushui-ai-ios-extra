window.DesktopUIReady=!window.MushuiDesktop;

if(window.MushuiDesktop){{const c=document.querySelector('#mzSplitCss');if(c)c.media='(min-width:700px) and (pointer:coarse)';}(async()=>{for(const name of ['desktop.js','desktop-layout.js','desktop-controls.js'])await new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=name;s.onload=resolve;s.onerror=reject;document.body.append(s);});window.DesktopUIReady=true;window.dispatchEvent(new Event('mushui-desktop-modules-ready'));window.installStableChat?.();})().catch(console.error);}
// Touch screens with room for two columns (an unfolded foldable, a tablet) look like the computer: tabs on the left, chat list, chat.
// One phone screen, sideways too, keeps the bottom tabs. The short side of the screen decides, so the keyboard never flips it.
else{
  window.mzTouchSplit=()=>!!(window.AndroidHost||window.IOSHost||matchMedia('(pointer:coarse)').matches)&&innerWidth>=600&&Math.max(Math.min(screen.width,screen.height),Math.min(innerWidth,innerHeight))>=560;
  const css=document.querySelector('#mzSplitCss');let shown=false;
  const mzSplit=()=>{const on=mzTouchSplit();if(css&&on!==shown){shown=on;css.media=on?'all':'not all';document.documentElement.classList.toggle('mz-split',on);}
    if(!(on||innerWidth>=900)||window.mzSplitLoaded)return;window.mzSplitLoaded=true;if(typeof detachTools==='undefined')window.detachTools=()=>{};const s=document.createElement('script');s.src='desktop-layout.js';document.body.append(s);};
  mzSplit();addEventListener('resize',mzSplit);
}

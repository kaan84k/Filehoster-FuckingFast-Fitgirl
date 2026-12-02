// A visible host page performs its normal interaction; never fake a direct file URL.
let attempted=false;
async function clickDownload(){
 if(attempted)return;
 const button=[...document.querySelectorAll('a,button')].find(e=>e.textContent.trim().toUpperCase()==='DOWNLOAD' && (e.getAttribute('hx-post')?.endsWith('/go') || e.classList.contains('link-button')));
 if(!button)return;
 attempted=true;
 chrome.runtime.sendMessage({type:'hostClick',url:location.href}).catch(()=>{});
 button.click();
}
chrome.runtime.onMessage.addListener((msg,sender,reply)=>{
 if(msg.type==='clickHost'){attempted=false;clickDownload().then(()=>reply({ok:true}));return true;}
});
// Wait for dynamic button rendering.
let count=0;const timer=setInterval(()=>{if(attempted||++count>20){clearInterval(timer);return;}clickDownload()},500);

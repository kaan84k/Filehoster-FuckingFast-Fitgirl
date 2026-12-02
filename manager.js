'use strict';
const $ = id => document.getElementById(id);
const SCAN_KEY = 'scannedLinksV3';
const QUEUE_KEY = 'queueV3';
const SELECT_KEY = 'selectedLinksV38';
let links = [];
let selectedUrls = new Set();
let queue = null;
let busy = false;
const isValid = u => {try{const x=new URL(u);return x.protocol==='https:'&&x.hostname==='fuckingfast.co'&&/^\/(?:f\/)?[a-z0-9]+\/?$/i.test(x.pathname)}catch{return false}};
const sameList = (a,b) => JSON.stringify(a)===JSON.stringify(b);
const isQueueLive = () => Boolean(queue && (queue.running || queue.downloadId != null));
function friendlyState(s){
  if (!s?.items?.length) return ['Ready','idle','No active queue'];
  if (s.running && s.downloadId !== null) return ['Downloading','running','Transfer in progress'];
  if (s.running) return ['Processing','running','Waiting for host'];
  if (s.index >= s.items.length) return ['Completed','complete','All files processed'];
  if (/interrupt|error|cannot|failed/i.test(s.status||'')) return ['Attention','error','Check the status message'];
  if (s.index>0 || /paused/i.test(s.status||'')) return ['Paused','paused','Resume when ready'];
  return ['Ready','idle','Queue configured'];
}
function setStatus(msg,isError=false){$('status').textContent=msg;$('status').parentElement.classList.toggle('error',isError);$('statusSymbol').textContent=isError?'!':'i';}
async function send(type,extra={}){
  const r=await chrome.runtime.sendMessage({type,...extra});
  if(!r?.ok) throw new Error(r?.error||'The extension background worker did not respond');
  return r;
}
async function persistSelection(){await chrome.storage.local.set({[SELECT_KEY]:[...selectedUrls]});}
function sortedLinks(arr){return [...arr].sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true,sensitivity:'base'}));}
function visibleItems(){const q=$('filter').value.trim().toLowerCase();return links.filter(x=>!q||x.name.toLowerCase().includes(q));}
function queueBadge(url){
  const q=queue;
  if(!q?.items?.length) return {text:'Selected',kind:''};
  const at=q.items.findIndex(x=>x.url===url);
  if(at<0)return {text:'Not queued',kind:''};
  if(at<q.index)return {text:'Completed',kind:'done'};
  if(at===q.index && q.running)return {text:q.downloadId!==null?'Downloading':'Starting',kind:'active'};
  if(at===q.index && q.index>=q.items.length)return {text:'Completed',kind:'done'};
  if(at===q.index && !q.running)return {text:'Next up',kind:'active'};
  return {text:'Queued',kind:''};
}
function renderFiles(){
  const viewing = visibleItems();
  const root=$('fileList');root.replaceChildren();
  for (const [i,item] of viewing.entries()) {
    const row=document.createElement('div');row.className='file-item';
    const badge=queueBadge(item.url);
    if(badge.kind==='active')row.classList.add('current');
    const cb=document.createElement('input');cb.type='checkbox';cb.className='item-check';cb.checked=selectedUrls.has(item.url);cb.setAttribute('aria-label',`Select ${item.name}`);
    cb.addEventListener('change',async()=>{if(cb.checked)selectedUrls.add(item.url);else selectedUrls.delete(item.url);await persistSelection();updateSelection();});
    const title=document.createElement('div');const name=document.createElement('div');name.className='item-name';name.textContent=item.name;name.title=item.name;
    const meta=document.createElement('div');meta.className='item-meta';meta.textContent=`FILE ${String(links.indexOf(item)+1).padStart(2,'0')} · F*ckingFast`;
    title.append(name,meta);
    const badgeEl=document.createElement('span');badgeEl.className='item-badge '+badge.kind;badgeEl.textContent=badge.text;
    // A larger click target makes selection practical on desktop and touchscreens.
    // Chrome keeps the active queue separate from this editable draft selection.
    row.addEventListener('click',event=>{if(event.target!==cb)cb.click();});
    row.append(cb,title,badgeEl);root.append(row);
  }
  const hasFiles=links.length>0;const filteredOut=hasFiles && !viewing.length;
  $('emptyState').hidden=hasFiles && !filteredOut;
  if(filteredOut){$('emptyState').querySelector('h3').textContent='No matching filenames';$('emptyState').querySelector('p').textContent='Try a different search keyword.';}
  else {$('emptyState').querySelector('h3').textContent='No links detected yet';$('emptyState').querySelector('p').textContent='Open a supported game page, then use Scan game page to populate this list.';}
  $('fileCount').textContent=links.length;
  $('footerCount').textContent=`Showing ${viewing.length} of ${links.length} files`;
  updateSelection();
}
function updateSelection(){
  const view=visibleItems();const inView=view.filter(x=>selectedUrls.has(x.url)).length;
  $('selectionCount').textContent=`${selectedUrls.size} selected`;
  $('masterSelect').checked=view.length>0 && inView===view.length;
  $('masterSelect').indeterminate=inView>0 && inView<view.length;
  $('masterSelect').disabled=!view.length;
  $('none').disabled=!selectedUrls.size;
  $('load').disabled=isQueueLive()||!selectedUrls.size;
}
function renderQueue(){
  const s=queue;const total=s?.items?.length||0;const done=Math.min(total,s?.completed||0);
  const remaining=Math.max(0,total-done-(s?.downloadId!==null&&s?.downloadId!==undefined?1:0));
  $('statTotal').textContent=total;
  $('statDone').textContent=done;
  $('statRemaining').textContent=remaining;
  const [label,kind,detail]=friendlyState(s);
  $('statePill').className='state-pill '+kind;
  $('statePill').querySelector('.state-dot').nextSibling.textContent=' '+label;
  $('stateSub').textContent=detail;
  const percent=total?Math.round(done/total*100):0;
  $('progressPercent').textContent=percent+'%';
  $('progressFill').style.width=percent+'%';
  $('progressTrack').setAttribute('aria-valuenow',String(percent));
  $('progressDescription').textContent=total?`${done} of ${total} files completed${s?.index<total?` · File ${s.index+1} is next`:''}`:'Load selected files to begin.';
  if(s?.status){setStatus(s.status,/interrupt|error|cannot|failed/i.test(s.status));}
  else setStatus(links.length?`${links.length} files found. Select the parts you want, then click Start downloads.`:'Ready. Scan a game page to detect download links.');
  $('startText').textContent=s?.running?'Queue running':s?.items?.length && s.index<s.items.length && (s.index>0 || /paused/i.test(s.status||''))?'Resume downloads':'Start downloads';
  const finished=Boolean(total && s?.index>=total && !s?.running);
  $('start').disabled=busy || Boolean(s?.running) || ((finished || !total) && !selectedUrls.size);
  $('stop').disabled=busy || !s?.running;
  $('skip').disabled=busy || !s?.items?.length || s?.index>=total || s?.downloadId!==null;
  $('scan').disabled=busy || isQueueLive();
  $('actionHint').textContent=s?.running?'You can switch tabs. Keep Chrome open.':'The next file starts only after Chrome finishes the previous download.';
  $('queueNote').textContent=isQueueLive()?'Checkboxes prepare your NEXT queue; the running queue is unchanged.':'Only checked files will be added to a new queue.';
  $('fileDescription').textContent=isQueueLive()?'Your current download keeps running. File selection changes apply to your next batch.':'Select files for your next download batch.';
}
async function refresh(){
  const val=await chrome.storage.local.get(QUEUE_KEY);
  queue=val[QUEUE_KEY]||null;
  renderQueue();renderFiles();
}
async function scan(){
  if(isQueueLive()) throw new Error('Pause the queue before rescanning.');
  setStatus('Scanning supported game tabs…');
  const tabs=await chrome.tabs.query({});
  const gameTab=tabs.filter(t=>/^https:\/\/fitgirl-repacks\.site\//.test(t.url||'')).sort((a,b)=>(b.lastAccessed||0)-(a.lastAccessed||0))[0];
  if(!gameTab)throw new Error('Open a supported game page in another tab, then scan again.');
  const result=await chrome.scripting.executeScript({target:{tabId:gameTab.id},func:()=>{
    const found=new Map();
    for(const a of document.querySelectorAll('a[href]')){
      try{const u=new URL(a.href);if(u.protocol==='https:'&&u.hostname==='fuckingfast.co'&&/^\/(?:f\/)?[a-z0-9]+\/?$/i.test(u.pathname)){
        let name;try{name=decodeURIComponent(u.hash.slice(1));}catch{name=u.hash.slice(1)}
        found.set(u.href,{url:u.href,name:name||a.textContent.trim()||u.pathname});
      }}catch{}
    }return [...found.values()];
  }});
  links=sortedLinks(result[0]?.result||[]);
  selectedUrls=new Set(links.map(x=>x.url));
  await chrome.storage.local.set({[SCAN_KEY]:links,[SELECT_KEY]:[...selectedUrls]});
  renderFiles();
  setStatus(links.length?`Scan completed: ${links.length} direct download links detected.`:'Scan completed: no direct F*ckingFast links were found on this page.');
}
async function guard(fn){if(busy)return;busy=true;renderQueue();try{await fn();}catch(e){setStatus('Error: '+e.message,true);}finally{busy=false;renderQueue();}}
$('scan').addEventListener('click',()=>guard(scan));
$('filter').addEventListener('input',renderFiles);
$('masterSelect').addEventListener('change',async e=>{for(const x of visibleItems()){if(e.target.checked)selectedUrls.add(x.url);else selectedUrls.delete(x.url);}await persistSelection();renderFiles();});
$('none').addEventListener('click',async()=>{selectedUrls.clear();await persistSelection();renderFiles();renderQueue();});
$('load').addEventListener('click',()=>guard(async()=>{const items=links.filter(x=>selectedUrls.has(x.url));if(!items.length)throw Error('Select at least one file.');await send('setQueue',{items});await refresh();setStatus(`Queue loaded: ${items.length} files. Press Start downloads.`);}));
$('start').addEventListener('click',()=>guard(async()=>{
  const items=links.filter(x=>selectedUrls.has(x.url));
  const s=(await chrome.storage.local.get(QUEUE_KEY))[QUEUE_KEY];
  if(!s?.items?.length || (!s.running && s.index>=s.items.length) || (!s.running && s.index===0 && !sameList(s.items,items))){
    if(!items.length)throw Error('Select at least one file. Scan a game page first.');
    await send('setQueue',{items});
  }
  await send('start');await refresh();
}));
$('stop').addEventListener('click',()=>guard(async()=>{await send('stop');await refresh();}));
$('skip').addEventListener('click',()=>guard(async()=>{await send('skip');await refresh();}));
chrome.storage.onChanged.addListener(changes=>{
  if(changes[QUEUE_KEY]){queue=changes[QUEUE_KEY].newValue||null;renderQueue();renderFiles();}
  if(changes[SCAN_KEY]){links=sortedLinks((changes[SCAN_KEY].newValue||[]).filter(x=>x&&isValid(x.url)));renderFiles();}
  if(changes[SELECT_KEY]){selectedUrls=new Set(changes[SELECT_KEY].newValue||[]);renderFiles();renderQueue();}
});
(async()=>{try{
  const data=await chrome.storage.local.get([SCAN_KEY,SELECT_KEY,QUEUE_KEY]);
  links=sortedLinks((data[SCAN_KEY]||[]).filter(x=>x&&isValid(x.url)));
  selectedUrls=new Set(Array.isArray(data[SELECT_KEY])?data[SELECT_KEY]:links.map(x=>x.url));
  queue=data[QUEUE_KEY]||null;
  renderFiles();renderQueue();
}catch(e){setStatus('Initialization failed: '+e.message,true);}})();

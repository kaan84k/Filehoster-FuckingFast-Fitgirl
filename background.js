const KEY='queueV3';
const ALARM='queue-reconcile';
const valid=u=>{try{const x=new URL(u);return x.protocol==='https:'&&x.hostname==='fuckingfast.co'&&/^\/(?:f\/)?[a-z0-9]+\/?$/i.test(x.pathname)}catch{return false}};
const initial=()=>({items:[],index:0,running:false,downloadId:null,hostTab:null,status:'Ready',completed:0,startedAt:0,seenDownloadIds:[],retryCount:0});
let state=initial();
let lock=Promise.resolve();
function serialized(fn){const next=lock.then(fn,fn);lock=next.catch(console.error);return next;}
async function save(){await chrome.storage.local.set({[KEY]:state});}
const ready=(async()=>{const old=(await chrome.storage.local.get(KEY))[KEY];if(old){state={...initial(),...old};if(state.running){state.status='Restoring download queue';await save();}}})();
async function runNext(){
 if(!state.running||state.downloadId!==null)return;
 await chrome.alarms.create(ALARM,{periodInMinutes:0.5});
 if(state.index>=state.items.length){state.running=false;state.status='All files completed';await chrome.alarms.clear(ALARM);await save();return;}
 const item=state.items[state.index];state.startedAt=Date.now();state.seenDownloadIds=[];state.retryCount=0;state.status=`Preparing background download ${state.index+1}/${state.items.length}: ${item.name}`;await save();
 try{
  if(state.hostTab!==null){try{await chrome.tabs.get(state.hostTab);await chrome.tabs.update(state.hostTab,{url:item.url});return;}catch{state.hostTab=null;}}
  const tab=await chrome.tabs.create({url:item.url,active:false});state.hostTab=tab.id;await save();
 }catch(e){state.running=false;state.status='Cannot open download page: '+e.message;await save();}
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
 serialized(async()=>{
  await ready;
  if(m.type==='dashboard'){
   const tabs=await chrome.tabs.query({url:chrome.runtime.getURL('manager.html')});
   if(tabs.length)await chrome.tabs.update(tabs[0].id,{active:true});else await chrome.tabs.create({url:chrome.runtime.getURL('manager.html')});
  }else if(m.type==='setQueue'){
   if(state.running||state.downloadId!==null)throw Error('Pause and finish the current download before changing the queue');
   if(!Array.isArray(m.items)||!m.items.length||!m.items.every(x=>valid(x.url)))throw Error('No valid links selected');
   state={...initial(),items:m.items,status:'Queue loaded'};await save();
  }else if(m.type==='start'){
   if(!state.items.length)throw Error('Scan and select links first');
   if(state.downloadId!==null){state.running=true;state.status='Waiting for active download to finish';await save();}
   else{state.running=true;await save();await runNext();}
  }else if(m.type==='stop'){state.running=false;state.status='Paused (active download will continue)';await save();}
  else if(m.type==='skip'){
   if(state.downloadId!==null)throw Error('Cannot skip while Chrome is downloading');
   state.index++;state.status='Skipped current file';await save();if(state.running)await runNext();
  }else if(m.type==='hostClick'&&sender.tab?.id===state.hostTab&&state.running&&state.downloadId===null){state.status=`Host button clicked for ${state.index+1}/${state.items.length}; waiting for Chrome download event (background tabs may block the host)`;await save();}
  return {ok:true};
 }).then(respond,e=>respond({ok:false,error:e.message}));return true;
});
function belongs(d){
 if(state.seenDownloadIds.includes(d.id))return false;
 if(!d.startTime || Date.parse(d.startTime)<state.startedAt-5000)return false;
 if(d.tabId===state.hostTab)return true;
 const item=state.items[state.index];if(!item)return false;
 const expected=decodeURIComponent(new URL(item.url).hash.slice(1)).toLowerCase();
 const actual=(d.filename||'').split(/[\\/]/).pop().toLowerCase();
 if(expected && actual && (actual===expected || actual.startsWith(expected.replace(/\.rar$/i,''))))return true;
 const urls=[d.url,d.finalUrl,d.referrer].filter(Boolean);
 return urls.some(u=>{try{return new URL(u).hostname==='fuckingfast.co'}catch{return false}});
}
async function reconcile(){
 await ready;
 if(!state.running)return;
 if(state.downloadId!==null){
  const found=await chrome.downloads.search({id:state.downloadId});
  if(found[0]?.state==='complete')await finish(state.downloadId,'complete');
  else if(found[0]?.state==='interrupted')await finish(state.downloadId,'interrupted',found[0].error);
  return;
 }
 const recent=await chrome.downloads.search({orderBy:['-startTime'],limit:40});
 const match=recent.find(belongs);
 if(match){
  state.downloadId=match.id;state.seenDownloadIds.push(match.id);
  state.status=`Tracking download ${state.index+1}/${state.items.length}: ${match.filename}`;
  await save();
  if(match.state==='complete')await finish(match.id,'complete');
  else if(match.state==='interrupted')await finish(match.id,'interrupted',match.error);
 }else if(Date.now()-state.startedAt>15000 && state.retryCount<2){
  state.retryCount++;
  state.status=`No Chrome download detected for part ${state.index+1}; retrying host interaction (${state.retryCount}/2)`;await save();
  try{await chrome.tabs.sendMessage(state.hostTab,{type:'clickHost'});}catch(e){state.status='Cannot contact host tab: '+e.message;await save();}
 }else if(Date.now()-state.startedAt>45000){
  state.status=`Waiting for file ${state.index+1}/${state.items.length}. If the host requires another click, use its download tab.`;
  await save();
 }
}
chrome.alarms.onAlarm.addListener(a=>{if(a.name===ALARM)serialized(reconcile);});
chrome.runtime.onStartup.addListener(()=>serialized(async()=>{await ready;await reconcile();}));
chrome.downloads.onCreated.addListener(d=>serialized(async()=>{
 await ready;if(!state.running||state.downloadId!==null||state.hostTab===null||!belongs(d))return;
 state.downloadId=d.id;state.seenDownloadIds.push(d.id);state.status=`Downloading ${state.index+1}/${state.items.length}: ${d.filename||state.items[state.index].name}`;await save();
 // Handles very short downloads that finish before our async onCreated work completes.
 const result=await chrome.downloads.search({id:d.id});if(result[0]?.state==='complete')await finish(d.id,'complete');
 else if(result[0]?.state==='interrupted')await finish(d.id,'interrupted',result[0].error);
}));
async function finish(id,outcome,error){
 if(id!==state.downloadId)return;
 state.downloadId=null;
 if(outcome==='complete'){
  state.index++;state.completed++;state.status=`Completed ${state.completed}/${state.items.length}`;await save();
  if(state.running)await runNext();
 }else{state.running=false;state.status=`Download interrupted: ${error||'unknown error'}`;await save();}
}
chrome.downloads.onChanged.addListener(d=>serialized(async()=>{
 await ready;if(!d.state)return;
 if(state.running&&state.downloadId===null)await reconcile();
 if(d.id!==state.downloadId)return;
 if(d.state.current==='complete')await finish(d.id,'complete');
 else if(d.state.current==='interrupted')await finish(d.id,'interrupted',d.error?.current);
}));
chrome.tabs.onRemoved.addListener(id=>serialized(async()=>{
 await ready;if(id!==state.hostTab)return;state.hostTab=null;
 if(state.running&&state.downloadId===null){state.running=false;state.status='Host tab closed. Press Resume.';}await save();
}));

serialized(async()=>{await ready;await reconcile();});

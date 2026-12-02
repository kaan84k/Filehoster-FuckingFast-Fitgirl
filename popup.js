const status = document.getElementById('status');
const scanButton = document.getElementById('scanOpen');
async function dashboard() {
  const url = chrome.runtime.getURL('manager.html');
  const existing = await chrome.tabs.query({url});
  if (existing.length) await chrome.tabs.update(existing[0].id, {active:true});
  else await chrome.tabs.create({url});
  window.close();
}
document.getElementById('openDashboard').addEventListener('click', async () => {
  try {await dashboard();} catch(e) {status.textContent = e.message;}
});
scanButton.addEventListener('click', async () => {
  scanButton.disabled = true;
  status.textContent = 'Scanning game page…';
  try {
    const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
    if (!tab || !/^https:\/\/fitgirl-repacks\.site\//.test(tab.url || '')) {
      throw new Error('Open a supported game page in the active tab first.');
    }
    const results = await chrome.scripting.executeScript({target:{tabId:tab.id},func:() => {
      const found = new Map();
      for (const a of document.querySelectorAll('a[href]')) {
        try {
          const u = new URL(a.href);
          if (u.protocol==='https:' && u.hostname==='fuckingfast.co' && /^\/(?:f\/)?[a-z0-9]+\/?$/i.test(u.pathname)) {
            let name;
            try {name=decodeURIComponent(u.hash.slice(1));} catch {name=u.hash.slice(1);}
            name = name || a.textContent.trim() || u.pathname;
            found.set(u.href,{url:u.href,name});
          }
        } catch {}
      }
      return [...found.values()];
    }});
    const links = results[0]?.result || [];
    await chrome.storage.local.set({scannedLinksV3:links, selectedLinksV38:links.map(x=>x.url)});
    await dashboard();
  } catch (err) {
    status.textContent = err.message;
    scanButton.disabled = false;
  }
});

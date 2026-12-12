'use strict';
importScripts('codec.js','media.js');
const pending=new Map(),frames=new Map();
const reader=chrome.runtime.getURL('reader.html');
const mainOrigin='https://chatgpt.com';
const sendTo=(id,msg,frameId=0)=>chrome.tabs.sendMessage(id,msg,{frameId});
chrome.action.onClicked.addListener(()=>chrome.tabs.create({url:reader}));
chrome.runtime.onInstalled.addListener(()=>{
  chrome.contextMenus.removeAll(()=>chrome.contextMenus.create({
    id:'copy-part',title:'单篇阅读 · 复制选中内容',contexts:['selection'],documentUrlPatterns:['https://chatgpt.com/*']
  }));
});
chrome.contextMenus.onClicked.addListener((info,tab)=>{
  if(info.menuItemId==='copy-part'&&tab?.id)sendTo(tab.id,{op:'selection'}).catch(()=>{});
});
async function route(m,s){
  if(m.op==='take'&&s.url?.split(/[?#]/)[0]===reader){
    const item=pending.get(m.key);
    if(item&&(!item.tab||item.tab===s.tab?.id)){pending.delete(m.key);return item.md}
    return '';
  }
  if(!s.tab?.id)return;
  const id=s.tab.id;
  if(m.op==='identify'&&s.frameId){
    const entry=frames.get(m.key);
    if(entry&&entry.tab===id){frames.delete(m.key);entry.done(s.frameId)}
    return;
  }
  if(m.op==='image'&&s.id===chrome.runtime.id){
    if(!s.origin||!(s.origin===mainOrigin||AnswerMedia.supported(new URL(s.origin))))return {error:'页面来源不支持'};
    const url=new URL(m.url);
    if(!AnswerMedia.supported(url))return {error:'图片来源未获授权'};
    try{return {src:await AnswerMedia.download(url.href)}}
    catch(e){return {error:e.message||'图片下载失败'}}
  }
  if(s.frameId!==0||s.origin!==mainOrigin)return;
  if(m.op==='open'&&typeof m.md==='string'&&m.md.length<=(32*1024*1024+256)){
    const key=crypto.randomUUID(),value={md:m.md};
    pending.set(key,value);setTimeout(()=>pending.delete(key),25000);
    const tab=await chrome.tabs.create({url:reader+'?theme='+(m.theme==='dark'?'dark':'light')+'#'+key,openerTabId:id});
    value.tab=tab.id;return true;
  }
  if(m.op==='requestFrame'&&typeof m.key==='string'){
    const target=await new Promise(done=>{
      frames.set(m.key,{done,tab:id});
      setTimeout(()=>{frames.delete(m.key);done(null)},1200);
    });
    if(target)return sendTo(id,{op:'snapshotFrame'},target);
  }
}
chrome.runtime.onMessage.addListener((m,s,respond)=>{
  route(m,s).then(x=>respond(x??null),()=>respond(null));return true;
});

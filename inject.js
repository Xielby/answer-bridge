(()=>{
  'use strict';
  const send=msg=>chrome.runtime.sendMessage(msg);
  const opts={fetchImage:url=>send({op:'image',url})};
  if(top!==window){
    // Only the extension worker receives a frame's snapshot, never the host page.
    window.addEventListener('message',e=>{
      if(e.source===parent&&e.origin==='https://chatgpt.com'&&e.data?.abRequest?.length===36)send({op:'identify',key:e.data.abRequest}).catch(()=>{});
    });
    chrome.runtime.onMessage.addListener((msg,s,reply)=>{
      if(s.id!==chrome.runtime.id||msg.op!=='snapshotFrame')return;
      (async()=>{
        if(!document.body||document.querySelector('input[type=password],form[action*=login]'))return null;
        const result=await AnswerCapture.snapshot(document.body,AnswerCapture.context(opts));
        const scripts=document.querySelectorAll('script:not([src])');
        const hasExternal=document.querySelector('script[src],link[rel=stylesheet]');
        if(scripts.length&&!hasExternal&&document.documentElement.outerHTML.length<4000000){
          result.source=AnswerCapture.boundedSource(document.documentElement.outerHTML);
          result.warning='';
        }else if(hasExternal)result.warning='嵌入页依赖外部代码，已保留当前画面';
        return result;
      })().then(reply,()=>reply(null));return true;
    });
    return;
  }
  if(location.origin!=='https://chatgpt.com')return;
  opts.readFrame=async iframe=>{
    if(!iframe.contentWindow)return;
    const key=crypto.randomUUID();
    const wait=send({op:'requestFrame',key});
    const pulse=()=>iframe.contentWindow?.postMessage({abRequest:key},'*');
    const id=setInterval(pulse,110);
    try{return await wait}finally{clearInterval(id)}
  };
  let timer,toast;
  function note(s,retry){
    if(!toast){
      toast=document.createElement('div');toast.dataset.abTools='';toast.setAttribute('role','status');
      toast.style.cssText='position:fixed;bottom:76px;left:50%;transform:translateX(-50%);max-width:min(520px,90vw);z-index:2147483646;background:#191919f5;color:#fff;border-radius:12px;box-shadow:0 6px 25px #0002;padding:12px 18px;font:14px/1.6 system-ui;pointer-events:none';
    }
    document.body.append(toast);toast.textContent=s;
    toast.style.whiteSpace='pre-line';
    if(retry){
      const b=document.createElement('button');b.type='button';b.textContent='重新采集';
      b.style.cssText='pointer-events:auto;cursor:pointer;padding:3px 10px;border:1px solid #ffffff78;border-radius:12px;background:transparent;color:inherit;font:inherit;margin-left:10px';
      b.onclick=e=>{if(!e.isTrusted)return;b.disabled=true;note('正在重试…');retry().catch(err=>note(err.message))};
      toast.append(b);
    }
    clearTimeout(timer);timer=setTimeout(()=>toast.remove(),retry?18000:5500);
  }
  async function copy(md){
    try{await navigator.clipboard.writeText(md);return}catch{}
    const f=document.createElement('textarea');f.value=md;
    f.style.cssText='position:fixed;top:0;left:-3000px';document.body.append(f);f.select();
    let ok=false;try{ok=document.execCommand('copy')}finally{f.remove()}
    if(!ok)throw new Error('无法写入剪贴板，请点击「独立阅读」后复制或保存笔记。');
  }
  const assistant='[data-message-author-role=assistant]';
  const userTurn='[data-turn=user],[data-message-author-role=user]';
  const modernTurn='[data-turn-key]';
  const modernAnswer='[data-chatgpt-assistant-response],[data-turn-response="answer"]';
  const responseBody='[data-response-body]';
  const turn=modernTurn+',[data-turn=assistant],article[data-testid^="conversation-turn-"],section[data-testid^="conversation-turn-"]';
  const turnAttributes=['data-turn','data-message-author-role','data-turn-key','data-chatgpt-assistant-response','data-turn-response','data-response-body'];
  const hasContent=n=>n.querySelector('.markdown,pre,table,canvas,svg,iframe,img,[data-widget]')||n.innerText?.trim();
  const isAnswerBody=(body,root)=>body.closest(modernTurn)===root&&body.closest(modernAnswer)?.closest(modernTurn)===root&&
    !body.closest(AnswerCapture.toolbar+',[hidden],[aria-hidden=true]');
  function rootsFor(root){
    if(root.matches(modernTurn)){
      const bodies=Array.from(root.querySelectorAll(responseBody)).filter(n=>isAnswerBody(n,root)&&hasContent(n));
      if(bodies.length||!root.querySelector(assistant))return bodies;
    }
    const messages=Array.from(root.querySelectorAll(assistant)).filter(n=>!n.parentElement.closest(assistant)&&!n.closest(AnswerCapture.toolbar));
    if(!messages.length)return root.matches(assistant)?[root]:Array.from(root.querySelectorAll('.markdown')).filter(n=>!n.closest(AnswerCapture.toolbar+','+userTurn)&&!n.parentElement.closest('.markdown'));
    const candidates=messages.filter(hasContent);
    const siblings=Array.from(root.querySelectorAll('.markdown,figure,iframe,[data-widget],[data-artifact-id],[data-testid*="widget"]')).filter(n=>!n.closest(assistant+','+AnswerCapture.toolbar)&&!n.parentElement.closest('.markdown,figure,[data-widget],[data-artifact-id]'));
    return [...candidates,...siblings].sort((a,b)=>a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING?-1:1);
  }
  function currentRoots(root,host,previousCopy){
    const liveTurn=host.closest(turn);
    const scope=liveTurn||(root.isConnected?root:null);
    if(!scope||scope.closest(userTurn))return [];
    if(scope.matches(modernTurn))return rootsFor(scope);
    if(liveTurn||!previousCopy){
      const roots=rootsFor(scope);
      if(roots.length)return roots;
    }
    const copies=Array.from(scope.querySelectorAll(copySelector)).filter(n=>
      !n.closest('.markdown,pre,code,nav,aside,[data-ab-tools],'+userTurn)&&(!liveTurn||n.closest(turn)===liveTurn));
    const native=copies.filter(n=>n.matches('[data-testid="copy-turn-action-button"]'));
    const copy=copies.includes(previousCopy)?previousCopy:native.length===1?native[0]:copies.length===1?copies[0]:null;
    return copy?(identifyCopy(copy,scope)?.parts||[]):[];
  }
  async function waitForRoots(root,host,previousCopy){
    const roots=currentRoots(root,host,previousCopy);
    if(roots.length)return roots;
    return new Promise(resolve=>{
      const finish=parts=>{clearTimeout(timer);observer.disconnect();resolve(parts)};
      const observer=new MutationObserver(()=>{
        const parts=currentRoots(root,host,previousCopy);
        if(parts.length)finish(parts);
      });
      const timer=setTimeout(()=>finish(currentRoots(root,host,previousCopy)),900);
      observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,
        attributeFilter:[...turnAttributes,'class','aria-label','data-testid']});
    });
  }
  const seen=new WeakMap();
  async function action(roots,read,cards){
    if(!roots.length)throw new Error('没有找到这条回答，试试选中文字后用右键菜单复制。');
    const {md,stats}=await AnswerCapture.convert(roots,{...opts,cards});
    if(read){
      if(!await send({op:'open',md,theme:document.documentElement.matches('.dark,[data-theme=dark]')?'dark':'light'}))throw new Error('阅读页打开失败，请用「完整复制」后手动粘贴。');
    }else await copy(md);
    const needsRetry=stats.images.some(i=>i.status==='missing'||i.status==='fallback');
    if(read&&!needsRetry)return;
    const n=stats.warnings.length;
    let msg=read?'已打开阅读页':n?'已复制，'+n+' 处需核对':'已复制这条回答';
    if(stats.images.length)msg+='\n'+AnswerMedia.summary(stats.images).map(([key,val])=>key+' '+val).join(' · ');
    else if(!n)msg+='，可粘贴到 Obsidian 或单篇阅读页';
    const detail=stats.warnings[0]||AnswerMedia.describe(stats.images.find(i=>i.status==='missing')||{status:'ok'});
    if(detail)msg+='\n'+detail;
    note(msg,needsRetry?async()=>{
      if(roots.some(r=>!r.isConnected&&r.ownerDocument===document))throw new Error('原回答已变化，请在回答下重新操作');
      await action(roots,read,cards);
    }:null);
  }
  function setup(root,anchor,viaCopy){
    if(seen.get(root)?.host.isConnected)return;
    const old=seen.get(root);
    old?.record?.stop();
    const host=document.createElement('div');host.dataset.abTools='';host.setAttribute('aria-label','单篇阅读');
    host.style.cssText='display:block;max-width:100%;margin:5px 0 7px;flex-basis:100%';
    const state={host};seen.set(root,state);
    const sh=host.attachShadow({mode:'open'});
    const style=document.createElement('style');
    style.textContent=':host{color:inherit}.ab{display:flex;gap:4px;align-items:center;flex-wrap:wrap}button{cursor:pointer;font:12px/1.5 -apple-system,BlinkMacSystemFont,"PingFang SC",system-ui;color:inherit;display:inline-flex;gap:5px;align-items:center;padding:5px 9px;border:1px solid color-mix(in srgb,currentColor 14%,transparent);border-radius:17px;background:transparent}button:hover,button[aria-pressed=true]{background:color-mix(in srgb,currentColor 8%,transparent);border-color:currentColor}button:disabled{opacity:.5;cursor:wait}button:last-child{opacity:.77}svg{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}';
    const row=document.createElement('div');row.className='ab';sh.append(style,row);
    const button=(name,d,tip)=>{
      const b=document.createElement('button');b.type='button';b.title=tip;
      const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),line=document.createElementNS(ns,'path');
      svg.setAttribute('width','15');svg.setAttribute('height','15');svg.setAttribute('viewBox','0 0 24 24');line.setAttribute('d',d);svg.append(line);
      const t=document.createElement('span');t.textContent=name;b.append(svg,t);row.append(b);return b;
    };
    const c=button('完整复制','M8 8h13v13H8zM16 5V3H3v13h2','复制本条回答到 Obsidian 或单篇阅读页');
    const r=button('独立阅读','M4 4l8 3 8-3v14l-8 3-8-3zM12 7v14','在新标签页阅读、保存或补充 HTML');
    const a=button('记录交互','M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0','只记录本回答内可识别的图表操作，适用于未提供源码的控件');
    a.onclick=e=>{
      if(!e.isTrusted)return;
      if(state.record){
        state.record.stop();state.cards=state.record.cards;state.record=null;
        a.setAttribute('aria-pressed','false');a.lastChild.textContent='重新记录';note('已结束记录，点击「完整复制」或「独立阅读」带走已记录状态。');
      }else{
        state.record=AnswerCapture.makeRecorder(root,opts,(n,full)=>{
          a.lastChild.textContent='停止记录 · '+n;
          if(full)note('已达记录上限或图表无法读取，请停止记录。');
        });
        a.setAttribute('aria-pressed','true');a.lastChild.textContent='停止记录 · 0';
        note('请点击图表控件或调整滑块，稍停片刻再复制。只回放实际记录的状态。');
      }
    };
    for(const b of [c,r])b.onclick=async e=>{
      if(!e.isTrusted)return;
      const initial=b.lastChild.textContent;
      try{
        c.disabled=r.disabled=true;b.lastChild.textContent='正在采集…';
        await action(await waitForRoots(root,host,viaCopy),b===r,state.record?.cards||state.cards);
      }catch(err){note(err.message||'当前页面已更新，请刷新后重试')}
      finally{c.disabled=r.disabled=false;b.lastChild.textContent=initial}
    };
    if(root.matches(modernTurn)){
      if(!placeModernToolbar(root,host))anchor.after(host);
      return;
    }
    if(viaCopy){anchor.after(host);return}
    const native=root.querySelector('[data-testid="copy-turn-action-button"]');
    const bar=native?.closest('[role=group]')||native?.parentElement;
    if(bar&&bar!==root&&!bar.contains(anchor)&&!bar.closest('.markdown,pre')&&bar.parentElement&&!bar.parentElement.contains(anchor))bar.parentElement.after(host);
    else if(anchor===root)root.append(host);
    else anchor.after(host);
  }
  const copySelector='button[data-testid*="copy-turn"],button[aria-label="Copy" i],button[aria-label="复制"],button[aria-label="複製"],button[aria-label="Copy response" i],button[aria-label="复制回复"],button[aria-label="复制回答"]';
  function placeModernToolbar(root,host){
    const bar=Array.from(root.querySelectorAll('.turn-action-controls')).findLast(n=>n.closest(modernTurn)===root&&n.querySelector(copySelector));
    if(bar&&bar.nextElementSibling!==host)bar.after(host);
    return Boolean(bar);
  }
  const fallback=new WeakMap();
  function following(x,y){return !!(x.compareDocumentPosition(y)&Node.DOCUMENT_POSITION_FOLLOWING)}
  function identifyCopy(copy,scope){
    const boundary=copy.closest('main,[role=main]')||document.body;
    let origin=copy;
    for(let i=0;i<13&&origin?.parentElement&&origin!==boundary;i++){
      const p=origin.parentElement;
      if(scope&&!scope.contains(p))break;
      if(p.matches('[data-turn=user],[data-message-author-role=user],pre,code'))return;
      if(p.querySelectorAll(copySelector).length>1&&!p.matches('[data-turn=assistant]'))break;
      const markers=Array.from(p.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading],button[aria-label],[data-message-author-role=user],[data-turn=user]')).filter(n=>{
        if(!following(n,copy)||n.contains(copy)||n.closest('pre,.markdown,code'))return false;
        if(n.matches('[data-turn=user],[data-message-author-role=user]'))return true;
        if(n.matches('button')){
          return /^(?:(?:copy|edit) message|share prompt|user attachment|分享提示|分享指令|编辑消息|复制消息|編輯訊息|複製訊息)$/i.test((n.getAttribute('aria-label')||'').trim());
        }
        const title=(n.getAttribute('aria-label')||n.innerText||n.textContent).replace(/[\u200B-\u200F\uFEFF\s]/g,'');
        return /^(?:ChatGPT|GPT|Assistant|助手|助理|AI)(?:said|说|說|回复|回答|说了|回应|回覆)?[：:]?$/i.test(title);
      });
      const h=markers.at(-1);
      const content=Array.from(p.querySelectorAll('.markdown,[class*="markdown"],[data-message-author-role=assistant],p,pre,figure,iframe,table,[data-math-source]')).filter(n=>following(n,copy)&&!origin.contains(n)&&!n.closest('[data-turn=user],[data-message-author-role=user],nav,aside'));
      if(content.length&&(h||p.matches('article,section,[data-turn=assistant]')||content.some(n=>n.matches('.markdown,[data-message-author-role=assistant]'))||content.length>1)){
        const pieces=[];
        if(h&&origin.contains(h))return;
        function collect(node){
          for(const n of node.children){
            if(n===origin||n===h||n.contains(origin)||!following(n,origin))continue;
            if(h&&n.contains(h)){collect(n);continue}
            if(h&&!following(h,n))continue;
            if(n.matches(AnswerCapture.toolbar)||n.matches('[data-turn=user],nav,header,footer,style,script'))continue;
            if(n.matches('button')||n.querySelector('[data-message-author-role=user],[data-turn=user]'))continue;
            if(n.innerText?.trim()||n.querySelector('img,video,svg,iframe,canvas')||n.matches('img,svg,iframe,canvas,video'))pieces.push(n);
          }
        }
        collect(p);
        if(pieces.length){
          const safe=pieces.flatMap(el=>{
            if(!el.querySelector('button[aria-label="Copy message" i],[aria-label="User attachment" i],button[aria-label="Edit message" i]'))return [el];
            return Array.from(el.querySelectorAll('.markdown')).filter(part=>!part.parentElement.closest('.markdown')&&!part.closest('[data-turn=user],[data-message-author-role=user]'));
          });
          if(safe.length)return {root:p,anchor:origin,parts:safe};
        }
      }
      origin=p;
    }
  }
  function scan(){
    const targets=new Map();
    for(const body of document.querySelectorAll(responseBody)){
      const root=body.closest(modernTurn);
      if(root&&!targets.has(root)&&isAnswerBody(body,root))targets.set(root,body.closest(modernAnswer));
    }
    for(const n of document.querySelectorAll(assistant)){
      if(n.closest(AnswerCapture.toolbar))continue;
      const root=n.closest(turn)||n;
      if((!root.matches(modernTurn)||!targets.has(root))&&!n.parentElement.closest(assistant))targets.set(root,n);
    }
    for(const n of document.querySelectorAll('[data-turn=assistant]')){
      if(!targets.has(n)&&!n.querySelector(assistant)&&n.querySelector('.markdown'))targets.set(n,n.querySelector('.markdown'));
    }
    for(const [root,target]of targets){
      const host=seen.get(root)?.host;
      if(!target.isConnected)continue;
      if(!host?.isConnected)setup(root,target);
      else if(root.matches(modernTurn))placeModernToolbar(root,host);
    }
    for(const copy of document.querySelectorAll(copySelector)){
      if(copy.closest('pre,code,.markdown,[data-message-author-role=user],[data-turn=user],nav,aside,'+modernTurn))continue;
      if(copy.closest(turn)?.querySelector('[data-ab-tools]'))continue;
      const prev=fallback.get(copy);
      if(prev?.host.isConnected)continue;
      const found=identifyCopy(copy);
      if(!found||found.root.querySelector('[data-ab-tools]'))continue;
      setup(found.root,found.anchor,copy);
      fallback.set(copy,seen.get(found.root));
    }
  }

  let waiting=false;
  new MutationObserver(()=>{
    if(waiting)return;
    waiting=true;setTimeout(()=>{waiting=false;scan()},480);
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:turnAttributes});
  scan();
  chrome.runtime.onMessage.addListener((msg,s)=>{
    if(s.id!==chrome.runtime.id||msg.op!=='selection')return;
    const sel=getSelection();
    if(!sel.rangeCount||sel.isCollapsed)return note('请先选中需要复制的回答部分。');
    const range=sel.getRangeAt(0);
    const nearest=n=>{
      const el=n.nodeType===1?n:n.parentElement;
      for(let r=el;r;r=r.parentElement)if(seen.has(r))return r;
      return el?.closest(turn+','+assistant);
    };
    const a=nearest(range.startContainer),b=nearest(range.endContainer);
    if(!a||a!==b||a.closest('[data-turn=user]'))return note('请只选中同一条回答内的内容。');
    if(a.matches(modernTurn)&&!rootsFor(a).some(n=>n.contains(range.startContainer)&&n.contains(range.endContainer)))return note('请只选中同一条回答内的内容。');
    const wrapper=document.createElement('div');wrapper.append(range.cloneContents());
    action([wrapper],false).catch(e=>note(e.message));
  });
})();

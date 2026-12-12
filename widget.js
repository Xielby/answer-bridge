const AnswerWidget=(()=>{
  const embedded=/*__SANDBOX__*/null;
  const runtime=new WeakMap();
  function mount(holder,data,{onChange,plugin=false}={}){
    const doc=holder.ownerDocument, win=doc.defaultView;
    const make=(tag,classes,label)=>{
      const n=doc.createElement(tag);
      if(classes)n.className=classes;
      if(label)n.textContent=label;
      return n;
    };
    const card=make('div','ab-widget'), tools=make('div','ab-controls'),msg=make('span','ab-label');
    const hasSource=typeof data.source==='string'&&data.source.length>0;
    const recorded=data.states?.length||0;
    const warn=String(data.warning||'').trim();
    const title=String(data.title||'图示').slice(0,120);
    const original=warn||(hasSource?'附交互源码，确认来源可信后运行':recorded?'可回放 '+recorded+' 个已记录状态':'');
    if(warn)msg.classList.add('ab-warn');
    msg.textContent=original;
    const button=(name,cb)=>{
      const b=make('button','ab-tool',name);b.type='button';b.addEventListener('click',cb);tools.append(b);return b;
    };
    let frame=make('iframe','ab-frame');
    frame.setAttribute('sandbox','allow-scripts');
    frame.title=title;frame.referrerPolicy='no-referrer';frame.loading='lazy';
    frame.style.height=Math.max(50,Math.min(1600,Number(data.height)||220))+'px';
    tools.append(msg);card.append(tools,frame);holder.replaceChildren(card);
    let running=false;
    const reload=()=>{
      if(frame.hasAttribute('src')||frame.hasAttribute('srcdoc')){
        const fresh=frame.cloneNode(false);
        fresh.removeAttribute('src');fresh.removeAttribute('srcdoc');fresh.loading='eager';
        frame.replaceWith(fresh);frame=fresh;
      }
      if(embedded)frame.srcdoc=embedded;
      else frame.src=chrome.runtime.getURL('isolated.html')+'#'+crypto.randomUUID();
    };
    function theme(){
      const dark=doc.body.classList.contains('theme-dark')||doc.documentElement.dataset.theme==='dark';
      frame.contentWindow?.postMessage({channel:'answer-theme',dark},'*');
    }
    const observer=new win.MutationObserver(theme);
    observer.observe(plugin?doc.body:doc.documentElement,{attributes:true,attributeFilter:[plugin?'class':'data-theme']});
    const receive=e=>{
      if(e.source!==frame.contentWindow||e.data?.channel!=='answer-bridge-v1')return;
      if(e.data.kind==='ready'){
        theme();frame.contentWindow.postMessage({channel:'answer-show-v1',widget:data,run:running},'*');
      }else if(e.data.kind==='size'&&Number.isFinite(e.data.height)){
        frame.style.height=Math.max(30,Math.min(3000,e.data.height))+'px';
      }else if(e.data.kind==='state'&&Array.isArray(e.data.fields)){
        data.fields=e.data.fields.slice(0,100).map(x=>typeof x==='boolean'||Number.isFinite(x)?x:null);
        data.modified=true;
      }else if(e.data.kind==='issue'){
        msg.textContent='组件运行报错或需要外部资源';msg.classList.add('ab-warn');tools.hidden=false;
      }else if(e.data.kind==='unrecorded')msg.textContent='此操作没有记录，可返回原回答补录';
    };
    win.addEventListener('message',receive);
    if(hasSource){
      const toggle=button('运行交互',()=>{
        running=!running;toggle.textContent=running?'返回预览':'运行交互';
        msg.textContent=running?'隔离运行中':original;reload();
      });
      button('源码',()=>{
        const a=make('a');a.href=URL.createObjectURL(new Blob([data.source],{type:'text/plain'}));
        a.download='交互源码.html.txt';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),15000);
      });
    }
    if(recorded)button('复位',()=>{msg.textContent=original;reload()});
    if(onChange&&(warn||recorded||hasSource)){
      button('补充 HTML',()=>{
        const f=make('input');f.type='file';f.accept='.htm,.html,.txt,.svg';
        f.onchange=async()=>{
          const file=f.files?.[0];if(!file)return;
          if(file.size>8*1024*1024){msg.textContent='源码文件超过 8 MB';return}
          const source=await file.text();
          if(!/<[a-z!]/i.test(source)){msg.textContent='需要完整的 HTML 文件';return}
          onChange({...data,source,warning:''});
        };
        f.click();
      });
    }
    if(!plugin&&original)button('放大',async()=>{
      if(doc.fullscreenElement===card)await doc.exitFullscreen();else await card.requestFullscreen().catch(()=>{});
    });
    if(!tools.children.length||(!original&&tools.children.length===1))tools.hidden=true;
    runtime.set(card,{data,warn});
    reload();
    return ()=>{observer.disconnect();win.removeEventListener('message',receive);frame.remove()};
  }
  return {mount};
})();

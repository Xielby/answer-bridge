(()=>{
  'use strict';
  const root=document.querySelector('main');
  let loaded=false, active=null, current=0;
  const tell=(kind,extra={})=>parent.postMessage({channel:'answer-bridge-v1',kind,...extra},'*');
  function size(){tell('size',{height:Math.ceil(root.getBoundingClientRect().height)+3})}
  new ResizeObserver(size).observe(root);
  function adaptColors(node){
    // Re-map only the neutral UI scale. Keep semantic colors, diagrams and media intact.
    for(const el of node.querySelectorAll('[style]')){
      for(const key of ['color','backgroundColor','borderColor','fill','stroke']){
        const color=el.style?.[key]||'';
        const rgb=/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/.exec(color);
        if(!rgb)continue;
        const [r,g,b]=rgb.slice(1,4).map(Number);
        const alpha=rgb[4]===undefined?1:Number(rgb[4]);
        if(!alpha)continue;
        if(Math.max(r,g,b)-Math.min(r,g,b)>3)continue;
        const darkBackground=el.closest('[data-original-dark]');
        const inverse=alpha<1?255-r:darkBackground?
          (r<40?255:r<80?245:r<135?140:r<200?93:13):
          (r<50?236:r<128?183:r<175?127:r<238?65:r<254?47:33);
        const pair=darkBackground?[inverse,r]:[r,inverse];
        const value=v=>'rgba('+v+','+v+','+v+','+alpha+')';
        const mapped='light-dark('+pair.map(value).join(',')+')';
        if(CSS.supports('color',mapped))el.style[key]=mapped;
      }
    }
  }
  function show(html){
    const fragment=DOMPurify.sanitize(html,{RETURN_DOM_FRAGMENT:true,USE_PROFILES:{html:true,svg:true,svgFilters:true,mathMl:true},
      ADD_ATTR:['control','open','checked','selected','data-key','data-live','value','viewBox'],
      FORBID_TAGS:['script','style','link','iframe','object','embed','form','base','meta','title','noscript','template','foreignobject']});
    for(const n of fragment.querySelectorAll('*')){
      for(const attr of Array.from(n.attributes)){
        const k=attr.name, v=attr.value;
        if(['srcset','poster','formaction','action','target','autofocus','contenteditable','name','download','ping','autoplay','accesskey'].includes(k))n.removeAttribute(k);
        if(k==='src'&&!/^data:(?:image|audio|video)\/[a-z0-9+.-]+;base64,/i.test(v))n.removeAttribute(k);
        if((k==='href'||k==='xlink:href')&&!v.startsWith('#'))n.removeAttribute(k);
      }
      if(n.style&&/fixed|sticky/i.test(n.style.position))n.style.position='static';
    }
    adaptColors(fragment);
    root.replaceChildren(fragment);size();
  }
  function live(data){
    const box=document.createElement('iframe');
    box.setAttribute('sandbox','allow-scripts');
    box.title='独立交互组件';box.referrerPolicy='no-referrer';
    box.style.height=Math.min(1400,Math.max(150,Number(data.height)||380))+'px';
    active=box;
    const policy="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";
    const report=function(saved){
      let broken=false;
      function issue(){
        if(!broken)parent.postMessage({reported:'issue'},'*');broken=true;
      }
      window.addEventListener('securitypolicyviolation',issue);
      window.addEventListener('unhandledrejection',issue);
      window.addEventListener('error',issue);
      window.addEventListener('DOMContentLoaded',()=>{
        const report=()=>{
          if(document.body)parent.postMessage({reported:'size',h:Math.ceil(document.body.getBoundingClientRect().height+16)},'*');
        };
        const controls=()=>Array.from(document.querySelectorAll('input[type=range],input[type=checkbox],input[type=radio],select')).slice(0,100);
        const update=()=>{
          const fields=controls().map(el=>el.type==='range'?Number(el.value):el.localName==='select'?el.selectedIndex:el.checked);
          parent.postMessage({reported:'state',fields},'*');
        };
        if(Array.isArray(saved))controls().forEach((el,i)=>{
          if(i>=saved.length)return;
          const x=saved[i];
          if(el.type==='range'&&Number.isFinite(x))el.value=String(x);
          else if(el.localName==='select'&&Number.isInteger(x))el.selectedIndex=x;
          else if(typeof x==='boolean')el.checked=x;
          else return;
          el.dispatchEvent(new Event('input',{bubbles:true}));
          el.dispatchEvent(new Event('change',{bubbles:true}));
        });
        window.addEventListener('input',update);window.addEventListener('change',update);
        if(document.body)new ResizeObserver(report).observe(document.body);
        report();
      });
    };
    const saved=Array.isArray(data.fields)?data.fields.slice(0,100).map(x=>typeof x==='boolean'||Number.isFinite(x)?x:null):[];
    const code='<script>('+report.toString()+')('+JSON.stringify(saved)+');<'+'/script>';
    box.srcdoc='<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'">'+code+String(data.source).replace(/^\s*<!doctype[^>]*>/i,'');
    root.replaceChildren(box);size();
  }
  window.addEventListener('message',e=>{
    if(active&&e.source===active.contentWindow){
      if(e.data?.reported==='size'&&Number.isFinite(e.data.h)&&Math.abs(active.offsetHeight-e.data.h)>2){
        active.style.height=Math.min(2200,Math.max(80,e.data.h))+'px';size();
      }else if(e.data?.reported==='issue')tell('issue');
      else if(e.data?.reported==='state'&&Array.isArray(e.data.fields))tell('state',{fields:e.data.fields.slice(0,100)});
      return;
    }
    if(e.source===parent&&e.data?.channel==='answer-theme'){
      document.documentElement.style.colorScheme=e.data.dark?'dark':'light';
      document.body.style.backgroundColor=e.data.dark?'#212121':'#ffffff';
      document.body.style.color=e.data.dark?'#ececec':'#171717';
      return;
    }
    if(e.source!==parent||e.data?.channel!=='answer-show-v1'||loaded)return;
    loaded=true;
    const d=e.data.widget;
    if(e.data.run&&typeof d.source==='string'){live(d);return}
    show(d.html);
    if(!Array.isArray(d.states)||!d.states.length)return;
    const states=d.states;
    function play(e){
      const n=e.target.closest('[data-key]');
      if(!n)return;
      const key=n.dataset.key;
      const range=n.matches('input[type=range]');
      if(range&&e.type!=='change'||!range&&e.type==='change'&&!n.matches('select,input'))return;
      const value=n.matches('[type=checkbox],[type=radio]')?String(n.checked):n.value;
      const candidates=states.filter(s=>s.key===key);
      const next=range?candidates.sort((a,b)=>Math.abs(a.value-value)-Math.abs(b.value-value))[0]:
        candidates.find(s=>s.value===value&&s.from===current)||candidates.find(s=>s.value===value)||candidates[0];
      if(!next||!next.html){tell('unrecorded');return}
      current=next.id;show(next.html);
    }
    root.addEventListener('click',play);
    root.addEventListener('change',play);
    root.addEventListener('input',e=>{
      if(!e.target.matches('input[type=range]'))return;
      const n=e.target, key=n.dataset.key, value=+n.value;
      const closest=states.filter(s=>s.key===key).sort((a,b)=>Math.abs(a.value-value)-Math.abs(b.value-value))[0];
      if(!closest)return;
      const holder=document.createElement('div');
      const copy=DOMPurify.sanitize(closest.html,{RETURN_DOM_FRAGMENT:true,FORBID_TAGS:['style','script','iframe','form','object','embed','link','meta','base']});
      holder.append(copy);
      const all=Array.from(root.querySelectorAll('*')), target=Array.from(holder.querySelectorAll('*'));
      if(all.length!==target.length)return;
      // Keep the original range under the pointer until release.
      for(let i=0;i<all.length;i++){
        if(all[i]===n||all[i].localName!==target[i].localName)continue;
        if(!all[i].children.length&&all[i].textContent!==target[i].textContent)all[i].textContent=target[i].textContent;
        for(const k of ['d','x','y','x1','x2','y1','y2','cx','cy','transform','points','width','height','r','fill','stroke']){
          if(target[i].hasAttribute(k))all[i].setAttribute(k,target[i].getAttribute(k));
        }
      }
    });
  });
  tell('ready');
})();

const AnswerCapture=(()=>{
  'use strict';
  const math='.katex-display,.katex,math,mjx-container,[data-tex],[data-math-source],[data-math],[data-latex],script[type^="math/tex"]';
  const mermaidPreview='[data-chatgpt-mermaid-preview]';
  const mermaidPicture='[data-mermaid-render-status="ready"] svg';
  const codeCopy='[data-markdown-copy="code-block"][data-markdown-copy-text]';
  const control='button,[role=button],[role=slider],[role=tab],input[type=checkbox],input[type=radio],input[type=range],select,[aria-pressed],[data-ab-action]';
  const toolbar='[data-ab-tools],nav,aside[aria-label="Chat history"],[data-testid*="copy-turn"],[data-testid*="copy-code"],[data-testid*="feedback"],[data-testid*="regenerate"],[data-testid*="turn-action"],[data-testid*="share-turn"],[aria-label="Copy"],[aria-label="复制"],[aria-label="Copy code"],[aria-label="复制代码"],.sr-only,[data-message-author-role="user"],[data-message-author-role="system"],[data-testid*="thinking"],[data-testid*="thoughts"],[data-is-reasoning="true"]';
  const drop=toolbar+',button.gh-table-copy-btn,[data-code-block] [data-markdown-copy=exclude],[data-markdown-table] [data-markdown-copy=exclude],[data-markdown-table] button[aria-label=复制表格],[data-markdown-table] button[aria-label=展开表格],noscript,style,template,script:not([type^="math/tex"]),meta,link,object,embed,form input:not([type=range]):not([type=checkbox]):not([type=radio]),input[type=hidden],input[type=password]';
  const inlineTags='a,abbr,b,strong,i,em,small,s,del,sup,sub,mark,span,code,kbd,u,q,time,br';
  const gauge='[data-widget],[data-gpt-widget],[data-artifact-id],[data-component-type],figure,[role=figure],[role=group],[role=img],fieldset,.widget,.interactive,[data-testid*="widget"],[data-testid*="artifact"],[class*="rounded"][class*="border"]';
  const urlFor=(url,base)=>{
    try{
      const u=new URL(url,base||'https://chatgpt.com/');
      if(!/^https?:$/.test(u.protocol)||u.username||u.password)return '';
      return u.href;
    }catch{return ''}
  };
  const plain=(s='')=>s.replace(/\s+/g,' ').trim();
  const cleanTitle=s=>plain(s||'').replace(/[\[\]\n]/g,' ').slice(0,120);
  function label(n){
    return cleanTitle(n.getAttribute('aria-label')||n.getAttribute('title')||n.getAttribute('alt')||n.querySelector('figcaption,h3,h4,strong')?.textContent||'');
  }
  function hidden(n){
    return n.matches(drop)||n.hidden||n.style?.display==='none'||n.style?.visibility==='hidden'||n.matches('[aria-hidden=true]:not(svg):not([role=img])')&&!n.closest('svg')&&!n.querySelector('svg,canvas');
  }
  const getStyle=n=>n.isConnected&&n.ownerDocument?.defaultView?.getComputedStyle(n);
  function mathSource(n){
    const eq=n.matches('math')?n:n.querySelector('math');
    let tex=n.getAttribute('data-math-source')||n.getAttribute('data-tex')||n.getAttribute('data-latex')||
      n.querySelector('annotation[encoding="application/x-tex" i],annotation[encoding="application/tex" i]')?.textContent||
      eq?.getAttribute('alttext')||n.getAttribute('data-math')||(n.localName==='script'?n.textContent:'');
    if(!tex)return;
    const display=n.matches('.katex-display,[display=true],[display=block],[data-math-type=block],[data-math-display=true]')||
      eq?.getAttribute('display')==='block'||/mode\s*=\s*display/.test(n.type||'')||/^\s*(?:\$\$|\\\[)/.test(tex);
    tex=tex.trim().replace(/^\\\(([\s\S]*)\\\)$/,'$1').replace(/^\\\[([\s\S]*)\\\]$/,'$1').replace(/^\$\$([\s\S]*)\$\$$/,'$1');
    return {tex:tex.trim(),display};
  }
  function imageOverlay(n){
    if(n.matches('[data-d-image-loading]'))return true;
    if(!n.matches('button,[role=button]')&&!n.parentElement?.matches('[data-d-component="image"],[data-d-image-frame],[data-testid="image-viewer"]'))return false;
    const parent=n.closest('[data-d-component="image"],[data-d-image-frame],[data-testid="image-viewer"]');
    if(!parent||n===parent||!parent.querySelector('img')||n.matches('img,picture')||n.querySelector('img,picture'))return false;
    if(n.matches('button,[role=button]'))return /^(?:open |share image|add to favorites|download image|打开|分享图片|添加到收藏|下载图片)/i.test(n.getAttribute('aria-label')||'');
    return n.parentElement===parent&&n.querySelector('button')&&!n.textContent.trim()&&
      Array.from(n.querySelectorAll('button')).every(imageOverlay);
  }
  const isCitation=n=>n.matches('[data-d-component="popover-trigger"],[data-d-component="badge"],[data-testid*="citation"],[role="button"][aria-haspopup="dialog"]')&&
    n.querySelector('[data-d-component="favicon"],img[src*="/s2/favicons"]');
  const styleProps=('display flex-direction flex-wrap flex-grow flex-basis justify-content align-items align-content align-self justify-items grid-column grid-row gap row-gap column-gap border-top border-bottom border-left border-right border-radius background-color color font-size font-family font-weight font-style text-align text-decoration-line line-height letter-spacing padding margin vertical-align white-space word-break overflow-wrap aspect-ratio opacity transform transform-origin object-fit overflow-x overflow-y list-style-type place-content').split(' ');
  const paint=['fill','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-dasharray','text-anchor','font-size','font-style','font-weight','color','visibility','opacity','fill-opacity','stroke-opacity'];
  function styles(n,out){
    if(!n.style||!out.style)return;
    const css=getStyle(n)||n.style;
    const svg=n.namespaceURI==='http://www.w3.org/2000/svg';
    const keys=svg?(n.localName==='svg'?[...paint,'margin','display']:paint):styleProps;
    for(const k of keys){
      const v=css.getPropertyValue(k);
      if(!v||/^(?:normal|auto|none|0px|visible|nowrap|start|baseline|stretch|transparent|rgba\(0, 0, 0, 0\))$/.test(v)&&!['display','fill','stroke','white-space'].includes(k))continue;
      if(/url\s*\(/i.test(v)&&!/^url\(["']?#[\w:.-]+["']?\)/.test(v))continue;
      if(k==='font-family'&&v.length>150)continue;
      out.style.setProperty(k,v);
    }
    if(css.display?.includes('grid')){
      const cols=css.gridTemplateColumns;
      // Full-width grid children otherwise shrink to fit under a centered flex parent.
      if(css.display==='grid'&&!n.style.width)out.style.width='100%';
      if(cols&&cols!=='none'){
        const sizes=cols.split(' ').map(x=>parseFloat(x));
        if(sizes.every(n=>n>0)&&cols.split(' ').every(c=>c.endsWith('px')))out.style.gridTemplateColumns=sizes.map(v=>'minmax(0,'+v+'fr)').join(' ');
        else out.style.gridTemplateColumns=cols;
      }
    }
    if(!svg&&['absolute','relative'].includes(css.position)){
      out.style.position=css.position;
      for(const k of ['left','right','top','bottom','z-index'])if(css.getPropertyValue(k)!=='auto')out.style.setProperty(k,css.getPropertyValue(k));
    }
    if(!svg&&!n.style.width&&n.parentElement&&n.isConnected&&css.display==='flex'&&n.offsetWidth>0&&n.offsetWidth>=n.parentElement.clientWidth*.90)out.style.width='100%';
    for(const k of ['width','height','min-height','max-width','flex','grid-template-columns','background-image']){
      const v=n.style.getPropertyValue(k);
      if(v&&!/url\s*\(/i.test(v)&&!v.includes('var('))out.style.setProperty(k,v);
    }
    if(svg&&n.localName==='svg'&&n.hasAttribute('viewBox')&&!n.style.width&&+n.getAttribute('width')>800){
      out.style.width='100%';out.style.height='auto';
    }
  }
  function keyOf(root,el){
    return String(Array.from(root.querySelectorAll(control)).indexOf(el));
  }
  function inputValue(el){
    return el.matches('[type=checkbox],[type=radio]')?String(el.checked):
      el.localName==='select'||el.type==='range'?String(el.value):'';
  }
  function boundedSource(s){
    if(!s||s.length>8*1024*1024)return '';
    if(!/<(?:svg|body|main|html|button|canvas|section|div|input|article|p|script)\b/i.test(s))return '';
    return s;
  }
  async function snapshot(root,ctx,ignoreHidden=false){
    const imageStart=ctx.stats.images.length;
    const warnings=new Set(),document2=document.implementation.createHTMLDocument('');
    const keys=new Map(Array.from(root.querySelectorAll(control),(el,i)=>[el,String(i)]));
    let source='',fields=[],interactive=false;
    async function clone(n){
      if(n.nodeType===3)return document2.createTextNode(n.nodeValue);
      if(n.nodeType!==1||!ignoreHidden&&hidden(n)||n.matches(drop))return;
      const tag=n.localName;
      if(tag==='source'||imageOverlay(n))return;
      if(n.matches(math)){
        const m=n.matches('math')?n:n.querySelector('math');
        if(m){
          const clean=document2.importNode(m,true);
          clean.querySelectorAll('annotation,annotation-xml').forEach(c=>c.remove());
          if(n.matches('.katex-display'))clean.setAttribute('display','block');
          return clean;
        }
      }
      if(tag==='iframe'){
        let child;
        try{child=n.contentDocument?.body}catch{}
        let html='',inside;
        if(child?.querySelector('input[type=password],form[action*=login]')||child?.ownerDocument?.querySelector('main [data-message-author-role]')){
          warnings.add('嵌入内容超出本条回答，已跳过');
          return document2.createTextNode(label(n)||'嵌入内容未导入');
        }
        if(child){
          fields=Array.from(child.querySelectorAll('input[type=range],input[type=checkbox],input[type=radio],select')).slice(0,100).map(el=>el.type==='range'?Number(el.value):el.localName==='select'?el.selectedIndex:el.checked);
          const inner=await snapshot(child,ctx);
          html=inner.html;
          const raw=n.getAttribute('srcdoc');
          const inline=child.ownerDocument.querySelector('script:not([src])')&&!child.ownerDocument.querySelector('script[src],link[rel=stylesheet]');
          const orig=raw||(inline?child.ownerDocument.documentElement.outerHTML:'');
          source=boundedSource(orig);
          if(!source||!/<script\b| on\w+=/i.test(source)){
            if(inner.warning)warnings.add(inner.warning);
          }
        }else{
          source=boundedSource(n.getAttribute('srcdoc'));
          if(ctx.readFrame&&!source)try{inside=await ctx.readFrame(n)}catch{}
          if(inside){
            html=inside.html;
            source=boundedSource(inside.source);fields=inside.fields||[];
            if(inside.warning)warnings.add(inside.warning);
            if(Array.isArray(inside.media))ctx.stats.images.push(...inside.media);
          }
        }
        if(!html&&source){
          const tpl=document2.createElement('template');tpl.innerHTML=source;
          const wrapper=document2.createElement('div');wrapper.append(tpl.content);
          html=(await snapshot(wrapper,{...ctx,dom:false,readFrame:null})).html;
        }
        if(!html&&!source)warnings.add('未能读取嵌入内容，可补充 HTML 原文件');
        if(!source&&html&&!inside)warnings.add('只取得嵌入画面，交互未验证');
        if(source&&/<(?:script[^>]+src|link[^>]+href)\s*=/i.test(source))warnings.add('组件引用外部资源，独立运行可能不完整');
        const box=document2.createElement('div');
        if(html)box.innerHTML=html;
        if(!box.textContent.trim()&&!box.querySelector('svg,canvas,img,input,button,video')){
          box.textContent=label(n)||(source?'点击「运行交互」打开组件':'嵌入内容');
        }
        return box;
      }
      if(tag==='canvas'||tag==='img'){
        let src='',item;
        if(tag==='canvas'){
          try{if(n.width*n.height<16000000)src=n.toDataURL('image/png')}catch{}
          warnings.add('画布已保存为当前画面，未取得绘图程序');
          if(!src||src==='data:,'){warnings.add('画布无法读取');return document2.createTextNode(label(n)||'画布未保存')}
        }else{
          ({src,item}=await AnswerMedia.capture(n,ctx));
          const detail=AnswerMedia.describe(item);
          if(detail&&item.kind!=='icon')warnings.add(detail);
          if(!src&&item.kind==='icon')return;
        }
        const img=document2.createElement('img');
        if(src)img.src=src;
        img.alt=label(n)||(src?'':'图片暂缺');
        if(item&&item.status!=='ok')img.setAttribute('data-ab-slot',String(item.slot));
        AnswerMedia.layout(n,img,root===n);
        return img;
      }
      if(['video','audio','object','embed'].includes(tag)){warnings.add('媒体需要原始文件');return document2.createTextNode(label(n)||'媒体')}
      if(tag==='input'&&!n.matches('[type=range],[type=radio],[type=checkbox]')||tag==='textarea')return;
      const svg=n.namespaceURI==='http://www.w3.org/2000/svg';
      if(tag==='foreignObject'||tag==='image'&&svg){warnings.add('SVG 中的外部资源需原文件');return}
      const node=svg?document2.createElementNS(n.namespaceURI,tag):document2.createElement(tag==='body'||tag==='form'||tag.includes('-')?'div':tag);
      styles(n,node);
      for(const a of n.attributes){
        const v=a.value,k=a.name;
        if(/^on|^(?:style|href|xlink:href|src|srcdoc|srcset|class|nonce|name|form|value|autofocus|data-.*)$/i.test(k))continue;
        if(!svg&&!/^(?:aria-[\w-]+|id|role|title|alt|open|colspan|rowspan|type|for|checked|selected|max|min|step|start|dir|lang|width|height)$/.test(k))continue;
        if(/url\(/i.test(v)&&!/^url\(#[\w:.-]+\)$/.test(v))continue;
        try{node.setAttribute(k,v)}catch{}
      }
      if(svg&&tag==='use'&&/^#[\w:.-]+$/.test(n.getAttribute('href')||''))node.setAttribute('href',n.getAttribute('href'));
      if(keys.has(n)&&!isCitation(n)){
        node.setAttribute('data-key',keys.get(n));interactive=true;
        if(tag==='input'){node.setAttribute('value',n.value);node.toggleAttribute('checked',n.checked)}
      }
      if(tag==='option')node.toggleAttribute('selected',n.selected);
      if(tag==='button')node.type='button';
      for(const c of (n.shadowRoot||n).childNodes){
        const item=await clone(c);if(item)node.appendChild(item);
      }
      return node;
    }
    const copy=await clone(root);
    if(root.matches('iframe')&&!source&&root.getAttribute('srcdoc'))source=boundedSource(root.getAttribute('srcdoc'));
    if(root.querySelector(':scope > script:not([src])')&&root.matches(gauge)&&!root.matches('[data-message-author-role],.markdown'))source=boundedSource(root.outerHTML);
    if(interactive&&!source)warnings.add('仅有控件外观，未取得交互源码');
    if(source&&/<script\b| on\w+=/i.test(source))for(const w of warnings)if(w.includes('画布已保存')||w.includes('控件外观'))warnings.delete(w);
    if(copy?.style&&root.localName!=='svg'){
      copy.style.margin=root.localName==='img'?'0 auto':'0';copy.style.maxWidth='100%';
      if(copy.style.backgroundColor===''&&root.isConnected){
        for(let n=root;n;n=n.parentElement){
          const bg=getStyle(n)?.backgroundColor;
          if(bg&&bg!=='rgba(0, 0, 0, 0)'&&bg!=='transparent'){copy.style.backgroundColor=bg;break}
        }
      }
    }
    if(copy?.setAttribute&&root.ownerDocument?.documentElement?.matches('.dark,[data-theme=dark]'))copy.setAttribute('data-original-dark','yes');
    const html=copy?.outerHTML||'';
    const media=ctx.stats.images.slice(imageStart);
    return {title:label(root)||'图示',html,source,fields,...(media.length?{media}:{}),height:Math.ceil(root.getBoundingClientRect().height)||230,warning:Array.from(warnings).join(' · ')};
  }
  function isCard(n){
    if(n.matches('figure,details,svg,canvas,iframe,[data-widget],[data-gpt-widget],[data-artifact-id],[role=figure],.widget,.interactive,[data-testid*="widget"]'))return true;
    if(n.matches('table')&&n.querySelector('[rowspan],[colspan],input[type=range],img:not([src*="/s2/favicons"])'))return true;
    if(n.matches('pre,code,table,.markdown,[data-message-author-role],article,section[data-turn]')||n.closest('pre,code,math,.katex')||n.querySelector('iframe,pre,table,h1,h2,.markdown,[data-message-author-role]'))return false;
    if(!n.matches('div,section,fieldset,aside,span'))return false;
    if(n.matches(gauge)&&!n.querySelector('article')&&(n.children.length||n.shadowRoot))return true;
    if(n.shadowRoot)return true;
    const css=getStyle(n)||n.style;
    const parts=Array.from(n.children).filter(c=>c.matches('div,section,p,figure,article,aside,svg,button'));
    if(n.matches('[class*=grid-cols-],.grid')||css?.display==='grid'&&parts.length>1)return true;
    if((css?.display==='flex'||n.matches('.flex'))&&parts.length>1&&css.flexDirection!=='column'&&!n.classList.contains('flex-col')&&!n.querySelector('h1,h2,h3,ol,ul'))return true;
    if(n.querySelector(':scope > input[type=range],:scope > select,:scope > canvas,:scope > [role=slider]'))return true;
    if(n.matches('div,section,aside')&&n.children.length&&((parseFloat(css?.borderRadius)>2&&parseFloat(css?.borderTopWidth)>0)||n.classList.contains('border'))&&!n.querySelector('pre,code')&&!n.matches('[class*="overflow-"]'))return true;
    return false;
  }
  function inWidget(n,root){
    let result;
    for(let p=n;p&&p!==root;p=p.parentElement)if(isCard(p))result=p;
    return result;
  }
  function context(options={}){
    return {dom:true,images:new Map(),used:0,stats:{warnings:[],images:[],widgets:0,math:0,diagramsMissing:0},...options};
  }
  function makeRecorder(root,opts,onCount){
    const ctx=context(opts),cards=new Map(),timers=new Map();
    const groupSet=new Set();
    for(const n of root.querySelectorAll(control)){
      if(n.closest(toolbar)||n.closest('[aria-label="User attachment"],[data-turn=user]'))continue;
      if(imageOverlay(n)||isCitation(n))continue;
      const group=inWidget(n,root);
      if(group&&group!==n)groupSet.add(group);
    }
    for(const group of Array.from(groupSet).slice(0,30)){
      const state={states:[],id:0};cards.set(group,state);
      snapshot(group,ctx).then(s=>{state.initial=s.html}).catch(()=>{});
    }
    let count=0,total=0;
    function record(e){
      if(!(e.target instanceof Element)||e.target.closest(toolbar))return;
      const target=e.target.closest(control);
      if(!target||!root.contains(target))return;
      const group=inWidget(target,root);
      if(!group||group===target)return;
      if(target.matches('input,select')&&e.type==='click')return;
      const key=keyOf(group,target),value=inputValue(target);
      if(!cards.has(group))cards.set(group,{states:[],id:0});
      const holder=cards.get(group);
      clearTimeout(timers.get(group));
      timers.set(group,setTimeout(async()=>{
        try{
          if(!group.isConnected||count>=100||total>12*1024*1024){onCount(count,true);return}
          const {html}=await snapshot(group,ctx);
          if(!html||holder.states.at(-1)?.html===html)return;
          const id=++count;total+=html.length;
          holder.states.push({key,value,id,from:holder.id,html});holder.id=id;onCount(count);
        }catch{onCount(count,true)}
      },e.type==='input'?85:230));
    }
    for(const name of ['change','input','click'])root.addEventListener(name,record,true);
    return {cards,stop(){
      for(const name of ['change','input','click'])root.removeEventListener(name,record,true);
      timers.forEach(t=>clearTimeout(t));
    }};
  }
  function escapeText(text){
    return text.replace(/[\t\r\n ]+/g,' ').replace(/([\\\x60*_~\[\]<>$])/g,'\\$1').replace(/^([#>+-])(?=\s)/,'\\$1').replace(/^(\d+)\.(?= )/,'$1\\.');
  }
  const separate=s=>s.trim()?'\n\n'+s.trim()+'\n\n':'';
  function inlineCode(s){
    const mark=String.fromCharCode(96),delim=mark.repeat(Math.max(0,...Array.from(s.matchAll(/\x60+/g),m=>m[0].length))+1);
    return delim+(s.startsWith(mark)||s.endsWith(mark)?' '+s+' ':s)+delim;
  }
  function protectURL(s){return s.replace(/\(/g,'%28').replace(/\)/g,'%29').replace(/\s/g,'%20')}
  function mermaidSource(el){
    const markdown=el.getAttribute('data-markdown-copy-text')||'';
    return /^(\x60{3,}|~{3,})mermaid[ \t]*\r?\n([\s\S]*?)\r?\n\1[ \t]*$/i.exec(markdown.trim())?.[2];
  }
  function waitForMermaid(el,timeout){
    const picture=el.querySelector(mermaidPicture);
    if(picture)return Promise.resolve(picture);
    return new Promise(resolve=>{
      const finish=svg=>{clearTimeout(timer);watch.disconnect();resolve(svg)};
      const watch=new MutationObserver(()=>{
        const svg=el.querySelector(mermaidPicture);
        if(svg)finish(svg);
      });
      const timer=setTimeout(()=>finish(null),timeout);
      watch.observe(el,{subtree:true,childList:true,attributes:true,attributeFilter:['data-mermaid-render-status']});
    });
  }
  async function prepareMermaid(roots,ctx){
    const pending=new Map();
    for(const root of roots){
      const candidates=Array.from(root.querySelectorAll(mermaidPreview+','+codeCopy));
      if(root.matches(mermaidPreview+','+codeCopy))candidates.unshift(root);
      for(const el of candidates){
        if(el.querySelector(mermaidPicture)||hidden(el)||!el.getClientRects().length)continue;
        const source=mermaidSource(el);
        if(el.matches(mermaidPreview))pending.set(el,{source});
        if(source!==undefined&&el.parentElement&&el.parentElement!==root)pending.set(el.parentElement,{source});
      }
    }
    const scrolls=new Map(),deadline=performance.now()+16000;
    try{
      for(const [el,entry] of pending){
        const left=deadline-performance.now();
        if(left<=0)break;
        if(!el.isConnected)continue;
        let picture=el.querySelector(mermaidPicture);
        if(!picture){
          for(let node=el.parentElement;node;node=node.parentElement){
            if(scrolls.has(node))continue;
            const end=node.scrollHeight-node.clientHeight;
            if(node!==document.scrollingElement&&!/auto|scroll|hidden/.test(getStyle(node).overflow))continue;
            scrolls.set(node,{top:node.scrollTop,left:node.scrollLeft,bottom:end>0&&Math.abs(end-node.scrollTop)<2});
          }
          el.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});
          picture=await waitForMermaid(el,Math.min(2000,left));
        }
        if(picture)entry.data=await snapshot(picture,ctx);
      }
      return pending;
    }finally{
      for(const [node,{top,left,bottom}] of scrolls){
        node.scrollTo({top:bottom?node.scrollHeight-node.clientHeight:top,left,behavior:'instant'});
      }
    }
  }
  async function convert(roots,options={}){
    const ctx=context(options),blocks=[];
    const charts=ctx.dom?await prepareMermaid(roots,ctx):new Map();
    let prefix='AB'+crypto.randomUUID().replaceAll('-','')+'F';
    const special=str=>{const i=blocks.push(str)-1;return prefix+i+'Q'};
    const clean=s=>s.replace(/[ \t]*\n[ \t]*\n(?:[ \t]*\n)*/g,'\n\n').replace(/\n +(?=[^ \t])/g,(v)=>v.length===2?'\n':v).trim();
    const recordWarning=w=>{if(w)ctx.stats.warnings.push(w)};
    async function component(el,prepared){
      const d=prepared||await snapshot(el,ctx);
      const states=ctx.cards?.get(el)?.states;
      if(states?.length){
        d.states=states;d.html=ctx.cards.get(el).initial||d.html;
        d.warning=d.warning.split(' · ').filter(t=>!t.includes('控件外观')).join(' · ');
      }
      if(!d.html&&!d.source){recordWarning('图形未取得');return separate('> 图形未取得，请核对原回答。')}
      recordWarning(d.warning);ctx.stats.widgets++;
      let out=separate(special(await AnswerCodec.block(d)));
      const links=Array.from(el.querySelectorAll('a[href]')).map(a=>[cleanTitle(a.textContent)||'打开链接',urlFor(a.getAttribute('href'),a.baseURI)]).filter(x=>x[1]);
      if(links.length)out+=separate(links.map(([title,url])=>'['+title+']('+protectURL(url)+')').join(' · '));
      return out;
    }
    async function inlineIcon(icon){
      const {src}=await AnswerMedia.capture(icon,ctx);
      if(!src)return '';
      return special('![引用图标|12]('+src+')')+' ';
    }
    async function children(n,state={}){
      let res='';
      for(const child of n.childNodes)res+=await visit(child,state);
      return res;
    }
    function codeBlock(info,raw){
      const language=info.replace(/[^\w+#.-]/g,'');
      return separate(special(AnswerCodec.fence(/^gpt-/i.test(language)?'text':language,raw)));
    }
    function codeText(code){
      const copy=code.cloneNode(true);copy.querySelectorAll('button,[aria-hidden=true],[data-ab-tools],.line-numbers-rows').forEach(n=>n.remove());
      let raw=copy.textContent;
      if(copy.querySelector('br')||copy.querySelector('div')&&!raw.includes('\n')){
        copy.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));
        copy.querySelectorAll('div').forEach(b=>b.append('\n'));raw=copy.textContent;
      }
      return raw;
    }
    async function visit(el,state={}){
      if(el.nodeType===3)return state.code?el.nodeValue:escapeText(el.nodeValue);
      if(el.nodeType!==1||hidden(el))return '';
      const t=el.localName;
      if(el.matches(math)){
        const eq=mathSource(el);
        if(eq){
          ctx.stats.math++;
          const tex=state.cell?eq.tex.replace(/\\\|/g,'\\Vert ').replace(/\|/g,'\\vert ').replace(/\n/g,' ').trim():eq.tex;
          if(eq.display&&!state.cell)return separate(special('$$\n'+tex+'\n$$'));
          return special('$'+tex.replace(/\n/g,' ')+'$');
        }
        if(t==='math'||t==='mjx-container')return component(el);
      }
      if(el.matches('[data-chatgpt-copy-code],[data-code-block]')){
        const block=el.matches('[data-code-block]')?el:el.querySelector('[data-code-block]');
        const code=block?.querySelector('[data-code-block-source] code,pre code');
        const source=el.getAttribute('data-chatgpt-copy-code');
        if(block&&(source!==null||code))return codeBlock(block.getAttribute('data-language')||code?.getAttribute('data-language')||'',source??codeText(code));
      }
      const chart=charts.get(el);
      if(chart||el.matches(mermaidPreview)||el.matches(codeCopy)&&mermaidSource(el)!==undefined){
        const picture=el.querySelector(mermaidPicture);
        if(chart?.data||picture)return component(picture||el,chart?.data);
        ctx.stats.diagramsMissing++;
        recordWarning('流程图画面未取得');
        const source=chart?.source??mermaidSource(el);
        if(source!==undefined)return codeBlock('mermaid',source);
        const fallback=el.querySelector('pre');
        return fallback?visit(fallback,state):separate('> 流程图画面未取得，请在原回答重新采集。');
      }
      if(t==='pre'){
        const code=el.querySelector('code')||el;
        const maybe=String(code.className+' '+el.className).match(/(?:lang(?:uage)?-|brush:\s?)([\w+#.-]+)/i)?.[1]||code.getAttribute('data-language')||el.getAttribute('data-language')||'';
        return codeBlock(maybe,codeText(code));
      }
      if(t==='code'||t==='kbd')return special(inlineCode(el.textContent.replaceAll('\n',' ').replace(/\|/g,state.cell?'\\|':'|')));
      if(isCitation(el)){
        const icon=el.querySelector('[data-d-component="favicon"] img,img[src*="/s2/favicons"]');
        const text=plain(el.textContent).replace(/(\S)\+(\d+)$/,'$1 +$2');
        const href=el.querySelector('a[href]');
        const dest=href&&urlFor(href.getAttribute('href'),href.baseURI);
        const badge=dest?'['+escapeText(text)+']('+protectURL(dest)+')':escapeText(text);
        // A saved HTML page may have split a badge out of its paragraph.
        const join=el.previousElementSibling?.localName==='p'?prefix+'CITE':'';
        return join+' '+(icon?await inlineIcon(icon):'')+badge+' ';
      }
      if(t==='img'){
        if(AnswerMedia.isIcon(el))return inlineIcon(el);
        if(state.inline&&el.getAttribute('alt')===''&&el.closest('[data-chatgpt-copy-reference]'))return '';
        return component(el);
      }
      if(t==='br')return state.cell?' ': '  \n';
      if(t==='hr')return separate('---');
      if(!state.cell&&isCard(el)&&!state.inline)return component(el);
      if(t==='table'){
        const rows=[];let width=0;
        for(const row of el.rows){
          const cells=[];
          for(const cell of row.cells)cells.push((await children(cell,{cell:true})).trim().replace(/\n+/g,' ').replace(/(?<!\\)\|/g,'\\|'));
          width=Math.max(width,cells.length);rows.push(cells);
        }
        if(!rows.length)return '';
        rows.splice(1,0,Array(width).fill('---'));
        return separate(rows.map(cells=>'| '+cells.concat(Array(width-cells.length).fill('')).join(' | ')+' |').join('\n'));
      }
      if(t==='ol'||t==='ul'){
        const lines=[];let index=Number(el.getAttribute('start')||1);
        for(const li of el.children){
          if(!li.matches('li'))continue;
          const bullet=t==='ol'?index+++'. ':'- ';
          const text=clean(await children(li,state));
          lines.push(bullet+text.replace(/\n/g,'\n'+' '.repeat(bullet.length)));
        }
        return separate(lines.join('\n'));
      }
      if(t==='input'&&el.type==='checkbox')return el.checked?'[x] ':'[ ] ';
      if(t==='button'||el.matches('[role=button]')){
        if(imageOverlay(el))return '';
        if(el.querySelector('img')&&!el.querySelector('input,select'))return children(el,state);
        const href=el.querySelector('a[href]');
        if(href)return visit(href,state);
        const text=plain(el.textContent)||label(el);
        if(!text||/^(copy|copy code|edit|share|good response|bad response|复制|复制代码|编辑|分享)$/i.test(text))return '';
        if(el.closest('[data-testid*="citation"],[class*="citation"]'))return escapeText(text);
        if(!state.cell&&!state.inline&&!el.closest('a,pre'))return component(el);
        return escapeText(text);
      }
      if(t==='video'||t==='audio'){
        const url=urlFor(el.currentSrc||el.src||el.querySelector('source')?.src,el.baseURI);
        recordWarning('媒体未内嵌');return separate(url?'[查看原媒体（需联网）]('+protectURL(url)+')':'> 媒体未内嵌，请查看原回答');
      }
      if(t==='a'){
        const href=urlFor(el.getAttribute('href'),el.baseURI);
        const text=clean(await children(el,{...state,inline:true}))||label(el);
        return href?'['+(text||href)+']('+protectURL(href)+')':text;
      }
      if(t==='svg'&&el.closest('a,button')&&el.closest('a,button').textContent.trim())return '';
      if(!state.cell&&t==='svg'&&el.closest('a'))return '';
      if(t==='blockquote'){
        const inner=clean(await children(el,state));
        return separate(inner.split('\n').map(l=>'> '+l).join('\n'));
      }
      const heading=/^h[1-6]$/.test(t);
      const inner=await children(el,heading?{...state,inline:true}:state);
      if(!inner.trim())return inner?' ':'';
      if(heading)return separate('#'.repeat(+t[1])+' '+inner.trim().replace(/\s*\n\s*/g,' '));
      const emphasis={b:'**',strong:'**',em:'*',i:'*',s:'~~',del:'~~',mark:'=='};
      if(emphasis[t])return (inner.startsWith(' ')?' ':'')+emphasis[t]+inner.trim()+emphasis[t]+(inner.endsWith(' ')?' ':'');
      if(t==='sup'||t==='sub')return special('$'+(t==='sup'?'^':'_')+'{'+el.textContent.trim()+'}$');
      return state.cell||el.matches(inlineTags)?inner:separate(inner);
    }
    let out='';
    for(const r of roots)out+=await visit(r);
    out=clean(out).replace(new RegExp('\\s*'+prefix+'CITE','g'),'');
    const patterns=new RegExp(prefix+'(\\d+)Q','g');
    let lastBlock=-2;
    out=out.replace(patterns,(m,i,offset,all)=>{
      const before=all.slice(all.lastIndexOf('\n',offset)+1,offset);
      let part=blocks[+i];
      if(lastBlock===offset&&part.startsWith('$'))part=' '+part;
      lastBlock=offset+m.length;
      if(part.includes('\n')&&/^(?:[ >]*)(?:[-*] |\d+\. )?$/.test(before)){
        const indent=before.replace(/[-*] |\d+\. /g,t=>' '.repeat(t.length));
        part=part.replace(/\n/g,'\n'+indent);
      }
      return part;
    });
    if(!out.trim())throw new Error('未找到正文。请选中回答后使用右键菜单。');
    if(out.length>AnswerCodec.max)throw new Error('回答超过 32 MB，请分段复制');
    const lostIcons=ctx.stats.images.filter(item=>item.kind==='icon'&&item.status==='missing').length;
    const meta=lostIcons?'<!-- ab-missing-icons='+lostIcons+' -->\n\n':'';
    return {md:AnswerCodec.header+'\n\n'+meta+out+'\n',stats:ctx.stats};
  }
  return {snapshot,convert,makeRecorder,context,urlFor,toolbar,isCard,boundedSource};
})();

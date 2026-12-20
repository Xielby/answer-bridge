(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const list=(sel,root=document)=>Array.from(root.querySelectorAll(sel));
  const body=document.body, html=document.documentElement, small=matchMedia('(max-width:960px)');
  const pristine=location.protocol==='chrome-extension:'?'':'<!doctype html>\n'+html.outerHTML;
  let toastID;
  function notice(s){
    clearTimeout(toastID);
    $('message').textContent=s;
    $('message').hidden=false;
    toastID=setTimeout(()=>$('message').hidden=true,3000);
  }

  // Navigation and reading options
  let links=[];
  function progress(){
    if(!links.length)return;
    const end=html.scrollHeight-innerHeight;
    const percent=end<=0?100:Math.max(0,Math.min(100,Math.round(scrollY/end*100)));
    $('percent').value=percent+'%';
    $('readBar').style.width=percent+'%';
    let current=links[0];
    for(const link of links){
      const top=$(link.hash.slice(1)).getBoundingClientRect().top;
      if(top<Math.min(210,innerHeight*.27))current=link;
      link.removeAttribute('aria-current');
    }
    if(end>0&&scrollY>=end-2)current=links[links.length-1];
    current.setAttribute('aria-current','location');
  }
  let updating=false;
  function refresh(){
    if(!updating)requestAnimationFrame(()=>{progress();updating=false});
    updating=true;
  }
  addEventListener('scroll',refresh,{passive:true});
  new ResizeObserver(refresh).observe($('answer'));
  addEventListener('resize',refresh);
  function drawer(on=false){
    body.classList.toggle('showSide',on&&small.matches);
    $('scrim').hidden=!(on&&small.matches);
    $('toggleSide').setAttribute('aria-expanded',getComputedStyle($('side')).display!=='none');
    refresh();
  }
  function focusMode(on){
    drawer(false);
    body.classList.toggle('focus',on);
    $('focus').setAttribute('aria-pressed',on);
    $('focus').title=on?'退出专注阅读':'专注阅读';
    $('focus').setAttribute('aria-label',$('focus').title);
    $('focus').querySelector('use').setAttribute('href',on?'#close':'#expand');
    drawer(false);
  }
  small.onchange=()=>drawer();
  $('toggleSide').onclick=()=>{
    if(body.classList.contains('focus')){
      focusMode(false);
      body.classList.remove('noSide');
      return drawer(small.matches);
    }
    if(!small.matches)body.classList.toggle('noSide');
    drawer($('scrim').hidden);
  };
  $('focus').onclick=()=>focusMode(!body.classList.contains('focus'));
  $('scrim').onclick=()=>drawer();
  for(const link of list('nav a,.wordmark'))link.addEventListener('click',()=>drawer());
  drawer();progress();

  let panel=null;
  const openers=list('[data-popup]');
  function popup(name){
    panel=name;
    for(const button of openers){
      const id=button.dataset.popup;
      button.setAttribute('aria-controls',id);
      button.setAttribute('aria-expanded',name===id);
      $(id).hidden=name!==id;
    }
    if(name==='find'){
      $('query').focus();
      $('query').select();
      if($('query').value)search();
    }else clearMarks();
  }
  for(const btn of openers)btn.onclick=()=>{
    drawer();
    popup(panel===btn.dataset.popup?null:btn.dataset.popup);
  };
  document.addEventListener('click',e=>{
    if(panel&&!e.target.closest('.popup,[data-popup]'))popup(null);
  });
  document.querySelector('.dismiss').onclick=()=>popup(null);
  const mode=matchMedia('(prefers-color-scheme: dark)');
  const initialTheme=new URLSearchParams(location.search).get('theme');
  let chosen=initialTheme==='dark'||initialTheme==='light'?initialTheme:html.dataset.theme;
  function theme(){
    html.dataset.theme=chosen==='auto'?(mode.matches?'dark':'light'):chosen;
  }
  mode.addEventListener('change',theme);
  for(const key of ['theme','width']){
    const choices=list('#look [data-'+key+']');
    const choose=value=>{
      if(key==='theme'){chosen=value;theme()}else html.dataset[key]=value;
      for(const b of choices)b.setAttribute('aria-pressed',b.dataset[key]===value);
      refresh();
    };
    for(const btn of choices)btn.onclick=()=>choose(btn.dataset[key]);
    choose(key==='theme'?chosen:html.dataset.width||'normal');
  }
  function resizeText(delta=0){
    const fs=Math.max(15,Math.min(22,parseInt(html.style.getPropertyValue('--fs')||'16')+delta));
    html.style.setProperty('--fs',fs+'px');
    $('size').value=fs;
    $('plus').disabled=fs>=22;
    $('minus').disabled=fs<=15;
  }
  resizeText();
  $('plus').onclick=()=>resizeText(1);
  $('minus').onclick=()=>resizeText(-1);

  // Find text within this answer, leaving the HTML and code untouched.
  let hits=[],position=0;
  function clearMarks(){
    if(CSS.highlights){CSS.highlights.delete('found');CSS.highlights.delete('current')}
  }
  function jump(direction=0){
    $('prev').disabled=$('next').disabled=hits.length<2;
    if(!hits.length){
      $('matched').value=$('query').value.trim()?'0 / 0':'';
      return;
    }
    position=(position+direction+hits.length)%hits.length;
    const range=hits[position];
    if(CSS.highlights)CSS.highlights.set('current',new Highlight(range));
    $('matched').value=(position+1)+' / '+hits.length;
    const box=range.getBoundingClientRect();
    if(box.top<140||box.bottom>innerHeight-45)
      scrollBy({top:box.top-innerHeight*.43,behavior:'instant'});
  }
  function search(){
    clearMarks();
    hits=[];position=0;
    const term=$('query').value.toLowerCase().trim();
    if(term){
      const walk=document.createTreeWalker($('answer'),NodeFilter.SHOW_TEXT);
      while(walk.nextNode()){
        const node=walk.currentNode;
        if(node.parentElement.closest('button,[hidden],svg,script,style,.katex-mathml'))continue;
        const content=node.data.toLowerCase();
        for(let i=content.indexOf(term);i!==-1;i=content.indexOf(term,i+term.length)){
          const r=new Range();
          r.setStart(node,i);r.setEnd(node,i+term.length);
          hits.push(r);
        }
      }
      if(CSS.highlights)CSS.highlights.set('found',new Highlight(...hits));
    }
    jump();
  }
  $('query').oninput=search;
  $('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();jump(e.shiftKey?-1:1)}};
  $('prev').onclick=()=>jump(-1);
  $('next').onclick=()=>jump(1);
  popup(null);jump();


  const make=(name,text,cls)=>{
    const node=document.createElement(name);
    if(cls)node.className=cls;
    if(text)node.textContent=text;
    return node;
  };
  const svg=id=>'<svg aria-hidden="true"><use href="#'+id+'"></use></svg>';
  for(const button of list('[data-close]'))button.onclick=()=>button.closest('dialog').close();
  $('status').onclick=()=>{drawer();$('resources').showModal()};
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||e.isComposing||document.fullscreenElement)return;
    if(e.key==='Escape'){
      if(panel)popup(null);
      else if(!$('scrim').hidden)drawer();
      else if(body.classList.contains('focus'))focusMode(false);
    }else if(e.key==='/'&&!e.metaKey&&!e.ctrlKey&&!e.altKey&&e.target!==$('query')){
      e.preventDefault();drawer();popup('find');
    }
  });
  const article=$('answer');
  let md='', disposers=[], revision=0, name='单条回答', rendered=[], problems=[];
  let missedIcons=0;
  const parser=markdownit({html:false,linkify:false,typographer:false});
  const esc=parser.utils.escapeHtml;
  function formula(src,display){
    let value;
    try{
      value=katex.renderToString(src,{displayMode:display,trust:false,strict:'ignore',throwOnError:true,maxExpand:800,maxSize:200});
    }catch{
      problems.push('无法解析公式，已保留原文');
      value='<code class="error">'+esc(src)+'</code>';
    }
    const t=display?'div':'span';
    return '<'+t+' data-formula="'+esc(src)+'" class="'+(display?'display':'inlineMath')+'">'+value+'</'+t+'>';
  }
  parser.inline.ruler.before('escape','answer-math',(state,silent)=>{
    const i=state.pos, s=state.src;
    if(s[i]!=='$'||/\s/.test(s[i+1]||''))return false;
    const d=s.startsWith('$$',i)?'$$':'$';
    const start=i+d.length;
    let j=s.indexOf(d,start);
    while(j>start&&s[j-1]==='\\')j=s.indexOf(d,j+d.length);
    if(j<=start||j>=state.posMax||/\s/.test(s[j-1])||s.slice(start,j).includes('\n'))return false;
    if(!silent){const tok=state.push('answer-inline','',0);tok.content=s.slice(start,j)}
    state.pos=j+d.length;return true;
  });
  parser.renderer.rules['answer-inline']=(tokens,i)=>formula(tokens[i].content,false);
  parser.block.ruler.before('fence','answer-display',(state,line,end,silent)=>{
    const first=state.bMarks[line]+state.tShift[line];
    if(!state.src.startsWith('$$',first))return false;
    let n=line;
    for(;n<end;n++){
      const s=state.src.slice(state.bMarks[n]+state.tShift[n],state.eMarks[n]).trimEnd();
      if(s.endsWith('$$')&&(line!==n||s.length>4))break;
    }
    if(n===end)return false;if(silent)return true;
    const token=state.push('answer-display','',0);
    token.map=[line,n+1];token.block=true;
    token.content=state.getLines(line,n+1,state.blkIndent,false).trim().slice(2,-2).trim();
    state.line=n+1;return true;
  },{alt:['paragraph','reference','blockquote','list']});
  parser.renderer.rules['answer-display']=(tokens,i)=>formula(tokens[i].content,true);
  parser.renderer.rules.fence=(tokens,i)=>{
    const src=tokens[i].content,lang=tokens[i].info.trim().split(/\s+/)[0];
    if(lang==='mermaid'){
      const n=rendered.push({mermaid:src,data:{title:'Mermaid 图表'}})-1;
      return '<figure class="widget" data-id="'+n+'"></figure>\n';
    }
    if(lang==='gpt-widget'){
      const n=rendered.push({src})-1;
      return '<figure class="widget" data-id="'+n+'"></figure>\n';
    }
    if(lang==='gpt-html'){
      const n=rendered.push({data:{html:'<p>此处包含 HTML 组件</p>',title:'HTML 组件',source:src,height:160}})-1;
      return '<figure class="widget" data-id="'+n+'"></figure>\n';
    }
    let code=esc(src);
    if(src.length<80000&&lang&&hljs.getLanguage(lang)){
      try{code=hljs.highlight(src,{language:lang,ignoreIllegals:true}).value}catch{}
    }
    return '<div class="codeBox"><div><span>'+esc(lang||'代码')+'</span><button>'+svg('copy')+'复制代码</button></div><pre><code>'+code+'</code></pre></div>\n';
  };
  parser.renderer.rules.image=(tokens,i)=>{
    const t=tokens[i],src=t.attrGet('src')||'',label=esc(t.content||'原图');
    if(t.content==='引用图标|12'&&/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(src))return '<img class="ab-site-icon" width="12" height="12" alt="" src="'+esc(src)+'">';
    if(/^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(src))return '<img src="'+esc(src)+'" alt="'+label+'">';
    problems.push('图片未内嵌');
    const link=AnswerCapture.urlFor(src);
    return link?'<a href="'+esc(link)+'">'+label+'（需联网）</a>':label;
  };
  parser.renderer.rules.link_open=(ts,i)=>{
    const value=ts[i].attrGet('href')||'';
    const href=/^https?:\/\//i.test(value)?AnswerCapture.urlFor(value):/^#[\w-]*$/.test(value)?value:'';
    return '<a'+(href?' href="'+esc(href)+'" target="_blank" rel="noreferrer noopener"':'')+'>';
  };
  function short(el){
    const copy=el.cloneNode(true);
    for(const n of list('.katex-mathml,button,svg',copy))n.remove();
    return copy.textContent.replace(/\s+/g,' ').trim().slice(0,90);
  }
  function contents(){
    const heads=list('h1,h2,h3,h4,h5,h6',article);
    $('toc').replaceChildren();
    if(!heads.length||heads[0]!==article.firstElementChild)heads.unshift(article);
    const level=Math.min(...heads.filter(x=>x!==article).map(x=>+x.tagName[1]),6);
    const labels=heads.map(h=>h===article?'正文':short(h));
    const numbered=labels.some(t=>/^\s*(?:\d+[.、．)](?!\d)|[一二三四五六七八九十百]+、|第.{1,6}[章节篇部]|§\s*\d)/.test(t));
    links=heads.map((h,i)=>{
      const title=labels[i]||'第 '+(i+1)+' 节';
      if(h!==article)h.id='section-'+i;
      const a=make('a');a.href='#'+h.id;a.title=title;
      if(h!==article&&+h.tagName[1]>level)a.style.paddingLeft=(13+Math.min(32,(+h.tagName[1]-level)*13))+'px';
      if(!numbered)a.append(make('span',String(i+1).padStart(2,'0')));
      a.append(document.createTextNode(title.length>32?title.slice(0,31)+'…':title));
      a.onclick=()=>drawer();$('toc').append(a);return a;
    });
    const widgets=list('.widget',article);
    const groups=[['chart','图形与组件',widgets],['eq','独立公式',list('.display',article)],['table','表格',list('.tableScroll',article)],['code','代码块',list('.codeBox',article)]];
    $('index').replaceChildren();
    for(const [icon,title,items]of groups){
      if(!items.length)continue;
      const button=make('button');button.innerHTML=svg(icon);button.append(title,make('span',String(items.length)));
      button.onclick=()=>{
        drawer();
        if(items.length===1){items[0].scrollIntoView({block:'center'});return}
        $('eqsTitle').textContent=title;$('eqLinks').replaceChildren();
        items.forEach((n,i)=>{
          const b=make('button',title+' '+String(i+1).padStart(2,'0'));
          const preview=make('span','','miniEq');
          if(icon==='eq'&&n.firstElementChild)preview.append(n.firstElementChild.cloneNode(true));
          else preview.textContent=(icon==='chart'?rendered[+n.dataset.id]?.data?.title:short(n))||title;
          b.append(preview);b.onclick=()=>{$('equations').close();n.scrollIntoView({block:'center'})};
          $('eqLinks').append(b);
        });
        $('equations').showModal();
      };
      $('index').append(button);
    }
    if(!$('index').children.length)$('index').append(make('span','仅正文','hint'));
    const errors=[...problems];
    let scripts=0,states=0;
    for(const row of rendered){
      if(row.data?.warning)errors.push(row.data.warning);
      if(row.data?.source)scripts++;
      if(row.data?.states?.length)states++;
    }
    const images=rendered.flatMap(row=>Array.isArray(row.data?.media)?row.data.media.filter(i=>i&&typeof i==='object'&&(i.kind!=='icon'||i.status!=='missing')):[]);
    for(const icon of list('.ab-site-icon',article))images.push({kind:'icon',status:'ok'});
    for(let i=0;i<missedIcons;i++)images.push({kind:'icon',status:'missing'});
    const imageCount=images.filter(i=>i.kind!=='icon').length;
    const smallStatus=errors.length?errors.length+' 处需核对':scripts?'有 '+scripts+' 个可运行组件':states?'含记录的交互状态':imageCount?imageCount+' 张图片已保存':'已在本地渲染';
    $('status').querySelector('span').textContent=smallStatus;
    $('status').classList.toggle('bad',!!errors.length);
    $('status').querySelector('use').setAttribute('href',errors.length?'#alert':'#ok');
    $('resList').replaceChildren(make('p','仅统计导入的内容。组件来自本地文件或剪贴板，请只运行你信任的源码。'));
    for(const [key,val] of [...AnswerMedia.summary(images),['全部公式',list('[data-formula]',article).length],['图形与组件',widgets.length],['附运行源码',scripts],['可回放状态的组件',states],['表格与代码块',groups[2][2].length+groups[3][2].length]]){
      const line=make('div','','resLine');line.append(make('span',key),make('span',String(val)));$('resList').append(line);
    }
    if(missedIcons)$('resList').append(make('p','有 '+missedIcons+' 枚来源图标无法离线读取，来源文字仍保留。','hint'));
    for(const err of new Set(errors))$('resList').append(make('p',err,'error'));
    progress();
  }
  // The exported picture is already self-contained. Zoom without making new network requests.
  const preview=$('original'),photo=$('photoImage'),pane=$('photoPane');
  let album=[],indexInAlbum=0,zoomLevel=1;
  function zoom(level){
    zoomLevel=level;
    const ratio=photo.naturalWidth/Math.max(photo.naturalHeight,1);
    const available=Math.min(pane.clientWidth,pane.clientHeight*ratio);
    const fit=photo.src.startsWith('data:image/svg+xml;')?available:Math.min(available,photo.naturalWidth);
    photo.style.width=Math.floor(fit*zoomLevel)+'px';
    photo.style.cursor=zoomLevel===3?'zoom-out':'zoom-in';
    $('photoZoom').textContent=zoomLevel===3?'还原':'放大 '+(zoomLevel+1)+'×';
    if(level===1){pane.scrollTop=0;pane.scrollLeft=0}
  }
  function showPhoto(index){
    indexInAlbum=(index+album.length)%album.length;
    const {src,alt}=album[indexInAlbum];
    $('photoNav').hidden=album.length<2;
    $('photoCount').textContent=(indexInAlbum+1)+' / '+album.length;
    $('photoMeta').textContent='';
    photo.alt=alt||'图片';photo.style.removeProperty('width');
    photo.onload=()=>{
      $('photoMeta').textContent=src.startsWith('data:image/svg+xml;')?'SVG 矢量图':photo.naturalWidth+' × '+photo.naturalHeight;
      zoom(1);
    };
    photo.src=src;
    if(!preview.open)preview.showModal();
  }
  function pictureButton(fig,data){
    if(!Array.isArray(data.media)||!data.media.some(i=>i&&i.kind!=='icon'&&i.status!=='missing'))return;
    const b=make('button','','view-image');
    b.innerHTML=svg('expand')+'查看原图';
    b.type='button';
    b.onclick=()=>{
      const tpl=make('template');tpl.innerHTML=data.html;
      album=list('img[src]',tpl.content).map(n=>({src:n.getAttribute('src'),alt:n.alt})).filter(i=>/^data:image\/(?:png|jpeg|svg\+xml|bmp|avif|gif|webp);base64,/i.test(i.src));
      if(album.length)showPhoto(0);else notice('组件中没有可单独查看的图片');
    };
    fig.append(b);
  }
  $('photoPrev').onclick=()=>showPhoto(indexInAlbum-1);
  $('photoNext').onclick=()=>showPhoto(indexInAlbum+1);
  $('photoFit').onclick=()=>zoom(1);
  $('photoZoom').onclick=photo.onclick=()=>zoom(zoomLevel%3+1);
  preview.addEventListener('keydown',e=>{
    if(album.length<2||zoomLevel!==1||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();showPhoto(indexInAlbum+(e.key==='ArrowLeft'?-1:1));
  });
  preview.onclose=()=>{album=[];photo.onload=null;photo.removeAttribute('src')};
  new ResizeObserver(()=>{if(preview.open&&photo.complete&&photo.naturalWidth)zoom(zoomLevel)}).observe(pane);
  function offerImages(fig,data,repair,amend){
    const tools=fig.querySelector('.ab-controls');
    for(const [index,item] of repair.entries()){
      const b=make('button',(item.status==='missing'?'补入图片':'替换图片')+(repair.length>1?' '+(index+1):''),'ab-tool');
      b.type='button';
      b.onclick=()=>{
        const input=make('input');input.type='file';input.accept='image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml,image/bmp';
        input.onchange=async()=>{
          const file=input.files?.[0];if(!file)return;
          try{
            const result=await AnswerMedia.fromFile(file);
            const template=make('template');template.innerHTML=data.html;
            const img=template.content.querySelector('img[data-ab-slot="'+item.slot+'"]');
            if(!img)return notice('没有找到原图片位置，请回原回答重新采集');
            img.src=result.src;img.removeAttribute('data-ab-slot');
            if(img.alt==='图片暂缺')img.alt='';
            const media=data.media.map(x=>x===item?{...item,kind:result.type==='image/svg+xml'?'svg':'local',status:result.changed?'filtered':'ok',detail:result.changed?'已过滤 SVG 中的活动内容或外部引用':''}:x);
            const warnings=(data.warning||'').split(' · ').filter(w=>w&&w!==AnswerMedia.describe(item));
            for(const info of media)if(info?.kind!=='icon'&&info?.status!=='ok')warnings.push(AnswerMedia.describe(info));
            await amend({...data,media,html:template.innerHTML,warning:Array.from(new Set(warnings)).join(' · ')},true);
          }catch(e){notice(e.message||'补图失败')}
        };
        input.click();
      };
      tools.hidden=false;tools.append(b);
    }
  }
  async function copyValue(text,msg){
    try{await navigator.clipboard.writeText(text);notice(msg);return}catch{}
    const tmp=make('textarea');tmp.value=text;tmp.style.cssText='position:fixed;left:-9999px;top:0';body.append(tmp);tmp.select();
    let success=false;try{success=document.execCommand('copy')}catch{}tmp.remove();
    notice(success?msg:'未获得剪贴板权限，请使用下载笔记');
  }
  let mermaidDocument;
  function mountMermaid(fig,source){
    const frame=make('iframe','','mermaid-frame');
    frame.title='Mermaid 图表';
    frame.loading='lazy';
    frame.setAttribute('sandbox','allow-scripts');
    let ready=false;
    const draw=()=>{
      if(ready)frame.contentWindow?.postMessage({channel:'answer-mermaid-draw-v1',source,dark:html.dataset.theme==='dark'},'*');
    };
    const receive=e=>{
      if(e.source!==frame.contentWindow||e.data?.channel!=='answer-mermaid-v1')return;
      if(e.data.kind==='ready'){ready=true;draw()}
      if(e.data.kind==='size'&&Number.isFinite(e.data.height))frame.style.height=Math.min(3000,Math.max(30,e.data.height))+'px';
    };
    window.addEventListener('message',receive);
    const observer=new MutationObserver(draw);
    observer.observe(html,{attributes:true,attributeFilter:['data-theme']});
    const embedded=$('mermaid-runtime');
    if(embedded){
      mermaidDocument??=new TextDecoder().decode(AnswerCodec.fromBase64(embedded.textContent));
      frame.srcdoc=mermaidDocument;
    }else frame.src=chrome.runtime.getURL('mermaid.html');
    fig.append(frame);
    return ()=>{observer.disconnect();window.removeEventListener('message',receive);frame.remove()};
  }
  function cleanUp(){
    disposers.forEach(fn=>fn());disposers=[];rendered=[];problems=[];
    popup(null);$('query').value='';drawer();links=[];
    document.querySelector('dialog[open]')?.close();
  }
  async function load(text,keep=false){
    if(!text.trim())return;
    if(text.length>AnswerCodec.max+256)throw new Error('文件过大，请分条导入');
    const gen=++revision;
    const raw=text.replace(/^\uFEFF/,'').replace(/\r\n/g,'\n').trim();
    const supplied=raw.startsWith(AnswerCodec.header);
    const content=supplied?raw.slice(AnswerCodec.header.length).trim():normalizeMarkdown(raw);
    if(!content)return;
    cleanUp();
    md=AnswerCodec.header+'\n\n'+content+'\n';
    if(location.protocol==='chrome-extension:')try{sessionStorage.removeItem('current');sessionStorage.setItem('current',md)}catch{}
    body.classList.remove('empty');
    const marker=/^<!-- ab-missing-icons=(\d{1,4}) -->\s*/;
    missedIcons=Math.min(1000,Number(content.match(marker)?.[1]||0));
    article.innerHTML=parser.render(content.replace(marker,''));
    if(!article.children.length)article.append(make('p',content));
    name=short(article.querySelector('h1')||article.querySelector('h2,h3')||article.querySelector('p')||make('p','单条回答')).replace(/^\d+[.、]\s*/,'').slice(0,46)||'单条回答';
    document.title=name+' · 单篇阅读';
    document.querySelector('.crumb span:last-child').textContent=name;
    for(const table of list('table',article)){
      const wrapper=make('div','','tableScroll');table.replaceWith(wrapper);wrapper.append(table);
    }
    for(const box of list('.codeBox',article))box.querySelector('button').onclick=()=>copyValue(box.querySelector('code').textContent,'已复制代码');
    for(const eq of list('.display',article)){
      const b=make('button','','icon');b.innerHTML=svg('copy');b.title='复制 LaTeX';b.setAttribute('aria-label',b.title);
      b.onclick=()=>copyValue(eq.dataset.formula,'已复制 LaTeX 公式');eq.append(b);
    }
    for(const fig of list('.widget',article)){
      const row=rendered[+fig.dataset.id];
      try{
        if(row.mermaid!==undefined){disposers.push(mountMermaid(fig,row.mermaid));continue}
        row.data=row.data||await AnswerCodec.decode(row.src);
        if(gen!==revision)return;
        const amend=row.src?async (data,photo=false)=>{
          if(gen!==revision)return;
          const next=await AnswerCodec.encode(data);
          const before=md.indexOf(row.src.trim());
          if(before<0)return notice('此处为嵌套组件，请先下载笔记再单独编辑');
          await load(md.slice(0,before)+next+md.slice(before+row.src.trim().length),true);
          notice(photo?'已补入图片，重新复制或保存即可。':'已添加源码。请确认可信后运行，并重新复制或保存。');
        }:null;
        const items=Array.isArray(row.data.media)?row.data.media:[];
        const repair=items.filter(item=>item&&Number.isInteger(item.slot)&&item.kind!=='icon'&&['missing','fallback','small','filtered'].includes(item.status));
        const imageOnly=items.length&&!row.data.source&&!row.data.states?.length&&!(row.data.warning||'').split(' · ').some(s=>s&&!items.some(i=>i&&AnswerMedia.describe(i)===s));
        disposers.push(AnswerWidget.mount(fig,row.data,{onChange:imageOnly?null:amend}));
        pictureButton(fig,row.data);
        if(amend&&repair.length)offerImages(fig,row.data,repair,amend);
      }catch{
        if(gen!==revision)return;
        problems.push('组件无法解码');fig.append(make('p','组件数据不完整，请重新复制这一条回答。','error'));
      }
    }
    if(gen!==revision)return;
    if(/图片未内嵌|媒体未内嵌|图片未能获取|未能获取图像|图形未取得/.test(content))problems.push('原回答中有未内嵌的资源');
    contents();
    if(!keep)scrollTo(0,0);
    for(const b of ['savePage','copyMD','saveNote','print'])$(b).disabled=false;
  }

  function download(bodyText,type,ext){
    const link=make('a');link.download=name.replace(/[\\/:*?"<>|]/g,'').slice(0,50)+ext;
    link.href=URL.createObjectURL(new Blob([bodyText],{type}));body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),20000);
  }
  async function currentMarkdown(){
    let text=md;
    for(const {data,src}of rendered){
      if(!src||!data?.modified)continue;
      const {modified,...rest}=data;
      text=text.replace(src.trim(),await AnswerCodec.encode(rest));
    }
    return text;
  }
  $('saveNote').onclick=async()=>{popup(null);download(await currentMarkdown(),'text/markdown;charset=utf-8','.md')};
  $('copyMD').onclick=async()=>copyValue(await currentMarkdown(),'已复制到剪贴板，在 Obsidian 笔记的空行粘贴即可');
  $('print').onclick=()=>{popup(null);window.print()};
  $('savePage').onclick=async()=>{
    popup(null);
    try{
      const portable=pristine||await (await fetch('portable.html')).text();
      const payload=AnswerCodec.bytesToBase64(new TextEncoder().encode(await currentMarkdown()));
      const clean=portable.replace(/(<html\b[^>]*\bdata-theme=")(auto|light|dark)"/i,'$1'+chosen+'"').replace(/<div id="initial" hidden(?:="")?>[a-zA-Z0-9+/=]*<\/div>/,'<div id="initial" hidden>'+payload+'</div>');
      if(!clean.includes(payload))throw new Error();
      download(clean,'text/html;charset=utf-8','.html');
    }catch{notice('未能保存网页，请下载 Markdown 文件')}
  };
  $('import').onclick=()=>{popup(null);$('openFile').click()};
  async function openFile(file){
    if(!file)return;
    if(file.size>AnswerCodec.max+256||!/\.(md|txt|markdown)$/i.test(file.name))return notice('请选择 32 MB 以内的 Markdown 或文本文件');
    await load(await file.text());
  }
  const fail=e=>notice(e?.message||'导入失败，请重新复制');
  $('openFile').onchange=()=>{openFile($('openFile').files[0]).catch(fail);$('openFile').value=''};
  document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()});
  document.addEventListener('drop',e=>{if(e.dataTransfer.files.length){e.preventDefault();openFile(e.dataTransfer.files[0]).catch(fail)}});
  document.addEventListener('paste',async e=>{
    if(e.target.closest('input,textarea,[contenteditable=true]'))return;
    const data=e.clipboardData,raw=data.getData('text/plain'),rich=data.getData('text/html');
    if(!rich&&!raw)return;
    e.preventDefault();
    try{
      if(raw.trim().startsWith(AnswerCodec.header)||!rich)return await load(raw);
      const tpl=make('template');tpl.innerHTML=rich;
      const box=tpl.content.ownerDocument.createElement('div');box.append(tpl.content);
      if(box.querySelector('h1,h2,h3,blockquote,ul,ol,table,pre,img,svg,figure,math,.katex,[data-math-source]')){
        const result=await AnswerCapture.convert([box],{dom:false});return await load(result.md);
      }
      await load(raw||box.textContent);
    }catch(err){fail(err)}
  });
  function empty(){
    body.classList.add('empty');$('readBar').style.width='0%';
    article.innerHTML='<div class="landing"><div class="badge">'+svg('doc')+'</div><h1>在这里阅读一条回答</h1><p>在 ChatGPT 回答下点击「完整复制」，回到这里按 <kbd>⌘ V</kbd>。<br>也可以直接粘贴 Markdown，或把笔记拖到页面中。</p><button id="choose">'+svg('doc')+'打开 Markdown 文件</button><small>所有内容在本机处理。粘贴新内容会替换当前阅读页。</small></div>';
    $('choose').onclick=()=>$('openFile').click();
    $('toc').append(make('span','导入后显示章节','hint'));$('index').append(make('span','图形、公式、表格与代码','hint'));
    for(const b of ['savePage','copyMD','saveNote','print'])$(b).disabled=true;
    $('resList').replaceChildren(make('p','导入一条回答后，可在这里核对图形、交互组件和公式。'));
  }
  async function init(){
    empty();
    if($('initial').textContent)return load(new TextDecoder().decode(AnswerCodec.fromBase64($('initial').textContent.trim())));
    if(location.protocol==='chrome-extension:'){
      const key=location.hash.slice(1);
      if(/^[a-f0-9-]{36}$/.test(key)){
        const data=await chrome.runtime.sendMessage({op:'take',key});
        history.replaceState(null,'',location.pathname);
        if(data)return load(data);
        notice('这条回答已过期，请重新点击「独立阅读」或粘贴内容。');
      }else if(sessionStorage.getItem('current'))return load(sessionStorage.getItem('current'));
    }
  }
  init().catch(fail);
})();

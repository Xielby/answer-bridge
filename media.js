// Only the capturing document parses SVG. The worker only transfers bounded image bytes.
const AnswerMedia=(()=>{
  'use strict';
  const maxFile=8*1024*1024, maxTotal=24*1024*1024;
  const types=/^image\/(?:svg\+xml|png|jpeg|webp|gif|bmp|avif)$/i;
  const vector='image/svg+xml';
  const title={svg:'矢量图',web:'网络图片',icon:'引用图标',local:'内嵌图片'};
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const error=reason=>{throw new Error(reason)};
  function supported(url){
    return url.protocol==='https:'&&!url.port&&!url.username&&!url.password&&
      (url.hostname==='images.openai.com'||/^(?:[\w-]+\.)+(?:oaiusercontent\.com|oaistatic\.com)$/.test(url.hostname));
  }
  async function read(response){
    if(!response.ok)error('HTTP '+response.status);
    const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if(!types.test(type))error('响应不是支持的图片格式');
    if(+response.headers.get('content-length')>maxFile)error('单张图片超过 8 MB');
    const reader=response.body.getReader(),parts=[];
    let size=0;
    for(;;){
      const {done,value}=await reader.read();if(done)break;
      if((size+=value.length)>maxFile){await reader.cancel();error('单张图片超过 8 MB')}
      parts.push(value);
    }
    if(!size)error('图片文件为空');
    const bytes=new Uint8Array(size);
    let pos=0;
    for(const part of parts){bytes.set(part,pos);pos+=part.length}
    return 'data:'+type+';base64,'+AnswerCodec.bytesToBase64(bytes);
  }
  async function download(url,options={}){
    // Retry only transient errors. Never let a redirect escape the worker allowlist.
    for(let attempt=0;attempt<2;attempt++){
      let response;
      try{
        response=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',
          cache:attempt?'reload':'force-cache',...options,signal:AbortSignal.timeout(6000)});
      }catch(e){
        if(e.name==='TimeoutError'||e.name==='AbortError')error('请求超时');
        if(attempt)error('网络或跨域限制');
      }
      if(response&&(attempt||![408,500,502,503,504].includes(response.status)))return read(response);
      await pause(180);
    }
  }
  function parseData(source){
    const comma=source.indexOf(',');
    if(comma<0||comma>256||!/^data:/i.test(source))error('图片编码无效');
    const [type,...params]=source.slice(5,comma).toLowerCase().split(';').map(x=>x.trim());
    if(!types.test(type))error('图片类型不支持');
    let body=source.slice(comma+1), bytes;
    if(body.length>maxFile*3)error('单张图片超过 8 MB');
    if(params.includes('base64')){
      if(body.includes('%'))body=decodeURIComponent(body);
      body=body.replace(/\s/g,'');
      if(body.length>Math.ceil(maxFile/3)*4)error('单张图片超过 8 MB');
      try{bytes=AnswerCodec.fromBase64(body)}catch{error('Base64 编码无效')}
    }else{
      // Percent-encoded UTF-8, literal UTF-8 and mixed data URLs (including width="100%").
      const raw=new TextEncoder().encode(body);
      let j=0;
      for(let i=0;i<raw.length;i++){
        if(raw[i]===37&&i+2<raw.length){
          const hex=String.fromCharCode(raw[i+1],raw[i+2]);
          if(/^[0-9a-f]{2}$/i.test(hex)){raw[j++]=parseInt(hex,16);i+=2;continue}
        }
        raw[j++]=raw[i];
      }
      bytes=raw.subarray(0,j);
    }
    if(!bytes.length)error('图片文件为空');
    if(bytes.length>maxFile)error('单张图片超过 8 MB');
    return {type,bytes};
  }
  function safeVector(bytes){
    const xml=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    if(/<!ENTITY|<\?xml-stylesheet|<!DOCTYPE[^>]*\[/i.test(xml))error('SVG 含外部声明');
    const declared=/<svg\b[^>]*\sxmlns\s*=/i.test(xml);
    const doc=new DOMParser().parseFromString(declared?xml:xml.replace(/<svg\b/,'<svg xmlns="http://www.w3.org/2000/svg"'),'image/svg+xml');
    const root=doc.documentElement;
    if(root?.localName!=='svg'||doc.querySelector('parsererror'))error('SVG 解析失败');
    const ns='http://www.w3.org/2000/svg';
    if(root.namespaceURI!==ns)error('SVG 命名空间无效');
    const local=/^#[^\s"'()<>]+$/;
    const unsafeCSS=value=>{
      const css=value.replace(/\/\*[\s\S]*?\*\//g,'');
      if(/@import|@font-face|image-set\s*\(|expression\s*\(|\\|(?:https?|javascript|file|blob|data):/i.test(css))return true;
      return /url\s*\(/i.test(css.replace(/url\s*\(\s*(['"]?)#[\w:.-]+\1\s*\)/ig,''));
    };
    // Keep harmless documents byte-for-byte. Never insert SVG as active page markup.
    let changed=false;
    const nodes=[root,...root.querySelectorAll('*')];
    if(nodes.length>100000)error('SVG 元素过多');
    for(const n of nodes){
      if(n.namespaceURI!==ns||/^(?:script|foreignObject|iframe|object|embed|audio|video|handler|set|animate.*|discard)$/i.test(n.localName)||
         n.localName==='style'&&unsafeCSS(n.textContent)){n.remove();changed=true;continue}
      for(const a of Array.from(n.attributes)){
        const k=a.localName.toLowerCase(),v=a.value.trim();
        if(a.namespaceURI==='http://www.w3.org/2000/xmlns/')continue;
        if(k.startsWith('on')||k==='base'||k==='src'||k==='href'&&!local.test(v)||
           (k==='style'||/url\s*\(/i.test(v))&&unsafeCSS(v)){
          n.removeAttributeNode(a);changed=true;
        }
      }
    }
    if(changed||!declared)bytes=new TextEncoder().encode(new XMLSerializer().serializeToString(root));
    return {bytes,changed};
  }
  async function decode(img,ms){
    let timer;
    try{
      return await Promise.race([img.decode().then(()=>true,()=>false),new Promise(resolve=>timer=setTimeout(()=>resolve(false),ms))]);
    }finally{clearTimeout(timer)}
  }
  async function normalize(source){
    let {type,bytes}=parseData(source),changed=false;
    if(type===vector)({bytes,changed}=safeVector(bytes));
    if(bytes.length>maxFile)error('单张图片超过 8 MB');
    const src='data:'+type+';base64,'+AnswerCodec.bytesToBase64(bytes);
    const check=new Image();check.src=src;
    if(!await decode(check,4500)||!check.naturalWidth)error('图片解码失败');
    return {src,type,changed,size:bytes.length,width:check.naturalWidth,height:check.naturalHeight};
  }
  async function fromFile(file){
    if(file.size>maxFile)error('单张图片超过 8 MB');
    if(!types.test(file.type))error('请选择 SVG、PNG、JPEG、WebP、GIF、BMP 或 AVIF 文件');
    return normalize('data:'+file.type+';base64,'+AnswerCodec.bytesToBase64(new Uint8Array(await file.arrayBuffer())));
  }
  function isIcon(img){
    return !!img.closest('[data-d-component="favicon"],[data-testid*="favicon"],[class~="favicon"]')||
      /^https:\/\/www\.google\.com\/s2\/favicons(?:[?#]|$)/i.test(img.getAttribute('src')||'');
  }
  function resolve(src,img){
    if(!src)return '';
    try{
      const u=new URL(src,img.baseURI);
      if(u.username||u.password||!['https:','http:','blob:','data:'].includes(u.protocol))return '';
      return u.href;
    }catch{return ''}
  }
  function choices(img){
    const current=resolve(img.currentSrc,img);
    const original=resolve(img.getAttribute('src'),img);
    const sources=Array.from(img.closest('picture')?.querySelectorAll('source[srcset]')||[]);
    const parse=el=>{
      const choices=[];
      // Do not split the comma inside a data URL or use an unrelated picture art direction.
      const re=/(?:^|,\s*)(\S+?)\s+(\d+(?:\.\d+)?)(w|x)\s*(?=,|$)/g;
      for(const m of (el.getAttribute('srcset')||'').trim().matchAll(re)){
        const href=resolve(m[1],img);
        if(href)choices.push({href,weight:Number(m[2])*(m[3]==='x'?Math.max(img.width,1):1)});
      }
      return choices;
    };
    const list=sources.map(parse).find(items=>items.some(c=>c.href===current))||parse(img);
    const selected=list.find(c=>c.href===current)?.weight||0;
    const preferred=list.filter(c=>c.weight>=selected).sort((a,b)=>b.weight-a.weight).slice(0,3);
    const urls=[...preferred.map(c=>c.href),current,original];
    if(!current||current.startsWith('data:')&&img.naturalWidth<=2){
      for(const k of ['data-src','data-original','data-lazy-src'])urls.unshift(resolve(img.getAttribute(k),img));
    }
    return Array.from(new Set(urls.filter(Boolean)));
  }
  async function obtain(src,img,ctx){
    if(src.startsWith('data:'))return normalize(src);
    if(!ctx.dom)error('粘贴内容没有附带图片数据');
    const url=new URL(src);
    let value;
    if(url.protocol==='blob:'||url.origin===location.origin){
      if(url.origin!==location.origin)error('临时图片来自其他页面');
      value=await download(src,{credentials:'same-origin'});
    }else if(supported(url)&&ctx.fetchImage){
      const result=await ctx.fetchImage(src);
      if(result?.error)error(result.error);
      value=result?.src||result;
    }else if(url.protocol==='https:'&&img.currentSrc===src&&img.isConnected){
      // Public CORS only, for the existing image the page selected. No arbitrary host privilege.
      value=await download(src,{mode:'cors',redirect:isIcon(img)?'follow':'error'});
    }else error('图片来源未获授权');
    if(!value||typeof value!=='string')error('原图未能下载');
    return normalize(value);
  }
  function raster(img,vectorSource){
    const scale=Math.max(2,Math.min(devicePixelRatio||1,4));
    let width=img.naturalWidth,height=img.naturalHeight;
    if(!width||!height)return;
    if(vectorSource){
      const ratio=width/height;
      width=Math.max(width,Math.ceil((img.width||width)*scale));
      height=Math.round(width/ratio);
    }
    if(width*height>16000000||width>16384||height>16384)return;
    const c=document.createElement('canvas');c.width=width;c.height=height;
    c.getContext('2d').drawImage(img,0,0,width,height);
    const src=c.toDataURL('image/png');
    if(!src.startsWith('data:image/png;base64,'))return;
    return {src,width,height,type:'image/png',size:Math.floor((src.length-src.indexOf(',')-1)*.75),raster:true};
  }
  async function capture(img,ctx){
    if(ctx.dom&&img.isConnected&&(!img.complete||!img.currentSrc)&&!img.getAttribute('src')?.startsWith('data:')){
      const was=img.getAttribute('loading');
      if(was==='lazy')img.loading='eager';
      try{await decode(img,1500)}finally{if(was==='lazy'&&img.loading==='eager')img.loading=was}
    }
    const urls=choices(img),initial=urls[0]||'';
    const isSVG=/^data:image\/svg\+xml[;,]|\.svg(?:$|[?#])/i.test(initial);
    const icon=isIcon(img);
    let info,reason='未找到图片地址',url='';
    if(ctx.used>=maxTotal){urls.length=0;reason='图片合计超过 24 MB'}
    for(const candidate of urls){
      let promise=ctx.images.get(candidate);
      if(!promise){
        promise=obtain(candidate,img,ctx);ctx.images.set(candidate,promise);
      }
      try{
        info=await promise;
        url=candidate;
        break;
      }catch(e){
        ctx.images.delete(candidate);
        reason=e.message||'无法读取图片';
      }
    }
    if(!info&&ctx.dom&&img.localName==='img'&&!/(超过|外部声明|元素过多)/.test(reason)){
      try{info=raster(img,isSVG)}catch(e){if(e.name==='SecurityError'&&reason==='网络或跨域限制')reason='跨域读取受限'}
    }
    const kind=icon?'icon':info?.type===vector||isSVG&&(!info||info.raster)?'svg':/^https?:/.test(url||initial)?'web':'local';
    if(info&&(info.size>maxFile||ctx.used+info.size>maxTotal)){
      ctx.images.delete(url);
      reason=info.size>maxFile?'单张图片超过 8 MB':'图片合计超过 24 MB';info=null;
    }
    if(info)ctx.used+=info.size;
    const small=!!(info&&!icon&&info.type!==vector&&img.width>info.width*1.1);
    const status=!info?'missing':info.changed?'filtered':info.raster?'fallback':small?'small':'ok';
    const detail=status==='missing'?reason:status==='filtered'?'已过滤 SVG 中的活动内容或外部引用':
      status==='fallback'?'已用画面代替原文件':small?'原图宽度小于显示宽度':'';
    const item={kind,status,detail,slot:ctx.stats.images.length};
    ctx.stats.images.push(item);
    return {src:info?.src||'',item};
  }
  function describe(item){
    const prefix=title[item.kind]||'图片';
    return item.status==='ok'?'':prefix+(item.status==='missing'?'未保存':'')+'（'+item.detail+'）';
  }
  function summary(items){
    const rows=[];
    for(const [kind,name] of Object.entries(title)){
      const all=items.filter(i=>i.kind===kind);
      if(!all.length)continue;
      const saved=all.filter(i=>i.status!=='missing'&&(kind!=='svg'||i.status!=='fallback')).length;
      rows.push([name,saved+'/'+all.length]);
    }
    if(items.length){
      rows.push(['画面替代或低清',items.filter(i=>['fallback','small'].includes(i.status)).length]);
      rows.push(['缺失',items.filter(i=>i.status==='missing').length]);
    }
    return rows;
  }
  function layout(n,out,standalone=false){
    const style=out.style;
    const raw=n.style,css=n.isConnected?n.ownerDocument.defaultView?.getComputedStyle(n):raw;
    const ref=n.parentElement;
    const large=n.width>=64&&ref?.clientWidth>0&&n.width>=ref.clientWidth*.9;
    const full=/^100(?:\.0+)?%$/.test(raw.width||n.getAttribute('width'))||large;
    const crop=/^(cover|contain|scale-down|none)$/.test(css?.objectFit);
    const percent=v=>/^(?:\d+(?:\.\d+)?|\.\d+)%$/.test(v);
    const ratio=raw.aspectRatio||css?.aspectRatio;
    style.maxWidth='100%';style.minWidth='0';
    style.width=percent(raw.width)?raw.width:full?'100%':n.width?n.width+'px':(standalone?'100%':'auto');
    style.height='auto';
    style.display=standalone||full?'block':css?.display||'inline';
    if(standalone)style.margin='0 auto';
    if(ratio&&ratio!=='auto')style.aspectRatio=ratio;
    if(crop){
      style.objectFit=css.objectFit;style.objectPosition=css.objectPosition;
      if(percent(raw.height)&&!standalone)style.height=raw.height;
      else if(!ratio||ratio==='auto'){
        if(n.width&&n.height)style.aspectRatio=n.width+' / '+n.height;
      }
    }
    if(css?.borderRadius)style.borderRadius=css.borderRadius;
    if(css?.gridArea&&css.gridArea!=='auto')style.gridArea=css.gridArea;
    if(n.localName==='canvas'&&n.clientWidth>0&&!full)style.width=n.clientWidth+'px';
  }
  return {capture,fromFile,summary,describe,layout,isIcon,supported,download,normalize};
})();


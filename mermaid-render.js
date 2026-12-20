(()=>{
  'use strict';
  const root=document.querySelector('main');
  const send=(kind,extra={})=>parent.postMessage({channel:'answer-mermaid-v1',kind,...extra},'*');
  new ResizeObserver(()=>send('size',{height:Math.ceil(root.getBoundingClientRect().height)+4})).observe(root);
  let revision=0;
  window.addEventListener('message',async e=>{
    const {source,dark}=e.data||{};
    if(e.source!==parent||e.data?.channel!=='answer-mermaid-draw-v1'||typeof source!=='string')return;
    const current=++revision;
    document.documentElement.style.colorScheme=dark?'dark':'light';
    try{
      if(source.length>50000)throw new Error('Mermaid 图表过大');
      mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,theme:dark?'dark':'default',suppressErrorRendering:true});
      const {svg}=await mermaid.render('mermaid-'+current,source);
      if(current!==revision)return;
      const safe=DOMPurify.sanitize(svg,{RETURN_DOM_FRAGMENT:true,USE_PROFILES:{svg:true,svgFilters:true},
        FORBID_TAGS:['a','foreignobject','image','script','iframe']});
      root.replaceChildren(safe);
    }catch{
      if(current!==revision)return;
      const label=document.createElement('p'),pre=document.createElement('pre');
      label.textContent='图表绘制失败，已显示 Mermaid 源码。';
      pre.textContent=source;
      root.replaceChildren(label,pre);
    }
  });
  send('ready');
})();

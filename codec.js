const AnswerCodec = (() => {
  const header='<!-- single-answer:v1 -->';
  const max=32*1024*1024;
  function bytesToBase64(bytes){
    let parts=[];
    for(let i=0;i<bytes.length;i+=32768)parts.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
    return btoa(parts.join(''));
  }
  function fromBase64(text){
    if(text.length>max*1.4)throw new Error('内容超过本地导入上限');
    return Uint8Array.from(atob(text),c=>c.charCodeAt(0));
  }
  function fence(lang,body){
    const mark=String.fromCharCode(96);
    let size=3;
    for(const m of body.matchAll(/\x60+/g))size=Math.max(size,m[0].length+1);
    const line=mark.repeat(size);
    return line+lang+'\n'+body.replace(/\n$/,'')+'\n'+line;
  }
  async function encode(data){
    const json=JSON.stringify(data);
    if(json.length>max||new Blob([json]).size>max)throw new Error('组件超过 32 MB，请分段复制');
    const stream=new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    return 'v1\n'+bytesToBase64(bytes).match(/.{1,144}/g).join('\n');
  }
  async function decode(raw){
    if(!/^v1\s/.test(raw))throw new Error('未知的组件版本');
    const bytes=fromBase64(raw.slice(2).replace(/\s/g,''));
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    let total=0, chunks=[];
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      total+=value.length;if(total>max){await reader.cancel();throw new Error('组件解压后超过 32 MB')}
      chunks.push(value);
    }
    const data=JSON.parse(await new Blob(chunks).text());
    if(!data||typeof data.html!=='string')throw new Error('组件内容不完整');
    return data;
  }
  const block=async data=>fence('gpt-widget',await encode(data));
  return {header,bytesToBase64,fromBase64,max,fence,encode,decode,block};
})();

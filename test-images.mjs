import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import path from 'node:path';
import {gunzipSync} from 'node:zlib';
import {fileURLToPath,pathToFileURL} from 'node:url';
const base=path.dirname(fileURLToPath(import.meta.url));
process.chdir(base);
process.env.PLAYWRIGHT_BROWSERS_PATH||=path.resolve('.browsers');
const {chromium}=await import('playwright');
const out=path.resolve(process.env.ANSWER_OUTPUT||'dist');
const extension=path.join(out,'answer-bridge');
const local=path.resolve('test-results/media-tests');
await mkdir(local,{recursive:true});
const manifest=JSON.parse(await readFile(path.join(extension,'manifest.json'),'utf8'));
const imageHost='https://images.openai.com';
assert.ok(manifest.host_permissions.includes(imageHost+'/*'));
assert.ok(!manifest.content_scripts.some(s=>s.matches.includes(imageHost+'/*')));
assert.ok(!manifest.host_permissions.some(x=>x.includes('google')||x.includes('<all_urls>')));
assert.match(manifest.content_security_policy.sandbox,/connect-src 'none'/);
const ctx=await chromium.launchPersistentContext('',{headless:true,channel:'chromium',
  viewport:{width:1320,height:900},acceptDownloads:true,
  args:['--disable-extensions-except='+extension,'--load-extension='+extension,
    '--host-resolver-rules=MAP * ~NOTFOUND','--disable-background-networking','--disable-sync','--no-first-run']});
ctx.setDefaultTimeout(6500);
const iconFile=path.join(extension,'icon128.png');
const large=await readFile(iconFile),small=await readFile(path.join(extension,'icon16.png'));
const xml='<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 600 450"><defs><linearGradient id="shade"><stop stop-color="#3180bc"/></linearGradient></defs><rect width="600" height="450" fill="url(#shade)"/><text x="20" y="45">中文 ∑ 100%</text></svg>';
const raw='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(xml);
const safe='data:image/svg+xml;base64,'+Buffer.from(xml).toString('base64');
const broken=imageHost+'/fail.png';
const fixture=content=>'<!doctype html><meta charset=utf-8><style>article{width:560px;margin:auto;font:16px system-ui}figure{width:100%;margin:0} img{display:block}</style><main><article data-turn="assistant"><div data-message-author-role="assistant"><div class="markdown"><h1>Example</h1>'+content+'<p>Sample end</p></div></div></article></main>';
const samples={
  charts:fixture('<figure><img style="width:100%" src="'+raw+'"><span>Legend</span></figure>'+
    '<figure style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+
    '<div data-d-component="image" style="width:100%;aspect-ratio:4 / 3;overflow:hidden"><img alt="web" style="width:100%;height:100%;object-fit:cover;object-position:50% 85%" src="'+imageHost+'/high.png"><div data-d-image-loading></div><div><button aria-label="Open image"></button><button aria-label="Share image"></button></div></div>'+
    '<img style="width:100%" src="'+safe+'"></figure>'+
    '<p>From <span role="button" aria-haspopup="dialog"><span data-d-component="favicon"><img width="12" src="https://www.google.com/s2/favicons?sz=32"></span>sample.org+1</span></p>'),
  srcset:fixture('<picture><source srcset="'+imageHost+'/low.png 1x, '+imageHost+'/high.png 2x"><img width="60" src="'+imageHost+'/low.png"></picture>'),
  fail:fixture('<figure><img alt="missing" width="68" src="'+broken+'"></figure>'),
  retry:fixture('<img width="50" src="https://cdn.oaistatic.com/retry.png">'),
  denied:fixture('<figure><img alt="denied" width="60" src="https://not-allowed.example/photo.png"></figure>'),
  icon:fixture('<p>Text <span role="button" aria-haspopup="dialog"><span data-d-component="favicon"><img src="https://www.google.com/s2/favicons?blocked"></span>site.example</span></p>'),
  large:fixture('<img alt="size" width="60" src="'+imageHost+'/large.png">')
}; 
const blocks=md=>Array.from(md.matchAll(/gpt-widget\nv1\n([a-zA-Z0-9+/=\n]+)/g),m=>JSON.parse(gunzipSync(Buffer.from(m[1],'base64'))));
let nRetry=0,canSave=false;
const calls=[];
try{
  await ctx.route(/^https?:/,async r=>{
    const req=r.request(),u=new URL(req.url()),worker=!!req.serviceWorker();
    if(u.host==='chatgpt.com'&&u.pathname.startsWith('/c/'))return r.fulfill({contentType:'text/html;charset=utf-8',body:samples[u.pathname.slice(3)]});
    if(worker){
      calls.push(u.host+u.pathname);
      assert.ok(['images.openai.com','cdn.oaistatic.com'].includes(u.host));
      assert.equal(req.headers().cookie,undefined);assert.equal(req.headers().referer,undefined);
      if(u.pathname==='/retry.png'&&++nRetry===1)return r.fulfill({status:503,body:''});
      if(u.href===broken&&!canSave)return r.fulfill({status:403,body:''});
      if(u.pathname==='/large.png')return r.fulfill({status:200,contentType:'image/png',headers:{'content-length':'9100000'},body:small});
    }
    return r.fulfill({contentType:'image/png',body:['/low.png','/s2/favicons'].includes(u.pathname)?small:large,
      headers:u.host==='www.google.com'&&!u.search.includes('blocked')?{'access-control-allow-origin':'*'}:{'access-control-allow-origin':'https://elsewhere.example'}});
  });
  const p=await ctx.newPage();
  const reader=async key=>{
    await p.bringToFront();
    await p.goto('https://chatgpt.com/c/'+key);
    const event=ctx.waitForEvent('page',{timeout:14000});
    await p.locator('article [data-ab-tools]').getByText('独立阅读').click();
    const t=await event;
    await t.locator('#answer').getByText('Sample end').waitFor();
    await t.waitForFunction(()=>!document.querySelector('#saveNote').disabled);
    return t;
  };
  const save=async (tab,id,filename)=>{
    const done=tab.waitForEvent('download');
    await tab.locator('#'+id).evaluate(n=>n.click());
    const name=path.join(local,filename);
    await (await done).saveAs(name);
    return readFile(name,'utf8');
  };
  const page=await reader('charts');
  const md=await save(page,'saveNote','images.md');
  const data=blocks(md);
  assert.equal(data.length,2);
  assert.ok(data[0].html.includes(safe)&&data[1].html.includes(safe));
  assert.ok(data[1].html.includes(large.toString('base64')));
  assert.doesNotMatch(data[1].html,/Share image|<button|data-key|<source/);
  assert.equal(data[0].warning,'');assert.match(data[1].warning,/原图宽度小于显示宽度/);
  assert.doesNotMatch(data[1].warning,/控件外观/);
  assert.equal(await page.locator('p img.ab-site-icon').count(),1);
  assert.match(await page.locator('#resList').textContent(),/矢量图2\/2网络图片1\/1引用图标1\/1/);
  const checkLayout=async tab=>{
    const chart=tab.frameLocator('#answer .ab-frame').nth(0).locator('img');
    await chart.waitFor();
    const metrics=await chart.evaluate(im=>({container:im.parentElement.clientWidth,width:im.clientWidth,vector:im.src.startsWith('data:image/svg+xml;base64,')}));
    assert.ok(metrics.vector&&metrics.width===metrics.container);
    const pair=tab.frameLocator('#answer .ab-frame').nth(1).locator('img');
    await pair.first().waitFor();
    const pics=await pair.evaluateAll(nodes=>nodes.map(n=>[n.clientWidth,n.clientHeight,n.style.objectFit,n.style.objectPosition]));
    assert.equal(pics.length,2);assert.equal(pics[0][2],'cover');assert.equal(pics[0][3],'50% 85%');
    assert.ok(Math.abs(pics[0][0]-pics[1][0])<=1&&Math.abs(pics[0][1]-pics[1][1])<=1);
  };
  await checkLayout(page);
  await save(page,'savePage','images.html');
  const offline=await ctx.newPage();
  await offline.goto(pathToFileURL(path.join(local,'images.html')).href);
  await offline.setViewportSize({width:440,height:880});
  await checkLayout(offline);
  const gallery=offline.locator('#answer .widget').nth(1);
  await gallery.hover();
  await gallery.getByText('查看原图').click();
  await offline.getByText('128 × 128',{exact:true}).waitFor();
  await offline.locator('#photoNext').click();
  await offline.getByText('SVG 矢量图',{exact:true}).waitFor();
  const picture=offline.locator('#photoImage');
  const normalWidth=await picture.evaluate(n=>n.width);
  await offline.locator('#photoZoom').click();
  assert.ok(await picture.evaluate(n=>n.width)>=2*normalWidth-1);
  assert.equal(await picture.getAttribute('src'),safe);
  await offline.keyboard.press('Escape');
  await offline.locator('#original').waitFor({state:'hidden'});
  console.log('SVG byte preservation, responsive charts, paired crop, icons, offline HTML passed');
  const setpage=await reader('srcset');
  assert.equal(await setpage.frameLocator('#answer iframe').first().locator('img').evaluate(n=>n.src.split(',')[1]),large.toString('base64'));
  const retried=await reader('retry');
  assert.equal(nRetry,2);assert.equal(await retried.locator('.ab-warn').count(),0);
  const denied=await reader('denied');
  assert.match(await denied.locator('#answer').innerText(),/网络图片未保存/);
  assert.ok(!calls.some(x=>x.includes('not-allowed')));
  const icon=await reader('icon');
  assert.equal(await icon.locator('.ab-widget').count(),0);
  assert.match(await icon.locator('#answer').innerText(),/site\.example/);
  assert.match(await icon.locator('#resList').textContent(),/引用图标0\/1/);
  assert.doesNotMatch(await icon.locator('#answer').innerText(),/未保存|ab-missing/);
  const tooBig=await reader('large');
  assert.match(await tooBig.locator('#answer').innerText(),/超过 8 MB/);
  const failed=await reader('fail');
  assert.match(await failed.locator('#answer').innerText(),/HTTP 403/);
  assert.equal(await failed.getByText('补充 HTML').count(),0);
  const fileEvent=failed.waitForEvent('filechooser');
  await failed.getByText('补入图片').click();
  await (await fileEvent).setFiles(iconFile);
  await failed.getByText('已补入图片',{exact:false}).waitFor();
  const repaired=blocks(await save(failed,'saveNote','repair.md'))[0];
  assert.equal(repaired.warning,'');assert.equal(repaired.media[0].status,'ok');
  assert.ok(repaired.html.includes(large.toString('base64'))&&!repaired.html.includes('data-ab-slot'));
  canSave=true;
  await p.bringToFront();
  const next=ctx.waitForEvent('page');
  await p.getByRole('button',{name:'重新采集'}).click();
  const again=await next;
  await again.frameLocator('#answer iframe').first().locator('img').waitFor();
  assert.equal(await again.locator('.ab-warn').count(),0);
  assert.equal(await again.frameLocator('#answer iframe').first().locator('img').evaluate(n=>n.src.split(',')[1]),large.toString('base64'));
  console.log('srcset selection, isolated worker permissions, transient errors, size limit, missing favicon, repair and retry passed');
  await p.addScriptTag({path:path.join(extension,'codec.js')});
  await p.addScriptTag({path:path.join(extension,'media.js')});
  const checks=await p.evaluate(async ({xml,safe})=>{
    const utf=encodeURIComponent(xml);
    const samples=['data:image/svg+xml;utf8,'+utf,'data:image/svg+xml;charset=UTF-8,'+utf,'data:image/svg+xml;charset=utf-8;base64,'+safe.split(',')[1],safe, 'data:image/svg+xml,'+xml];
    const matches=await Promise.all(samples.map(async s=>(await AnswerMedia.normalize(s)).src===safe));
    const bad=xml.replace('</svg>','<script>alert(1)</script><image href="https://blocked.example/track"/><foreignObject/><text onload="alert(1)">ok</text></svg>');
    const clean=await AnswerMedia.normalize('data:image/svg+xml,'+encodeURIComponent(bad));
    const serialized=atob(clean.src.split(',')[1]);
    const blocked=['https://images.openai.com.evil.example/','https://other.example@images.openai.com/x','https://images.openai.com:8443/x','http://images.openai.com/x','https://www.google.com/'].every(x=>!AnswerMedia.supported(new URL(x)));
    const wrong=await AnswerMedia.normalize('data:image/png;base64,AAAA').then(()=>false,()=>true);
    return {matches,clean:clean.changed&&!/script|blocked.example|onload|foreignObject/.test(serialized)&&serialized.includes('url(#shade)'),blocked,wrong};
  },{xml,safe});
  assert.ok(checks.matches.every(Boolean)&&checks.clean&&checks.blocked&&checks.wrong,JSON.stringify(checks));
  console.log('SVG encoding variants, gradients, local references, active content removal, malformed files and host validation passed');
}finally{await ctx.close()}


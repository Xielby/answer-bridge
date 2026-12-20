from pathlib import Path
import os,base64,json,re,shutil,sys,subprocess,zlib,struct
src=Path(__file__).resolve().parent
out=Path(os.environ.get('ANSWER_OUTPUT',src/'dist')).resolve()
ext=out/'answer-bridge'
ext.mkdir(parents=True,exist_ok=True)
nm=src/'node_modules'
def read(name):return (src/name).read_text()
def write(name,content):(ext/name).write_text(content)
def b64(data):return base64.b64encode(data).decode('ascii')
def icon(size):
    def chunk(tag,b):
        return struct.pack('>I',len(b))+tag+b+struct.pack('>I',zlib.crc32(tag+b))
    def pixel(x,y):
        if (max(0,abs(x-16)-9)**2+max(0,abs(y-16)-9)**2)>49:return [0,0,0,0]
        if 5<x<15 and 7+(x-5)*.34<y<22+(x-5)*.34:
            if 7<x<13 and (12<y-(x-5)*.34<13.3 or 16<y-(x-5)*.34<17.3):return [19,19,19,255]
            return [255,255,255,255]
        if 17<x<27 and 10.4-(x-17)*.34<y<25.4-(x-17)*.34:
            return [211,211,211,255] if x>22 else [245,245,245,255]
        return [19,19,19,255]
    rows=bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            cols=[pixel((x+j/4)*32/size,(y+i/4)*32/size) for j in range(4) for i in range(4)]
            rows.extend(sum(c)//16 for c in zip(*cols))
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',size,size,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(bytes(rows)))+chunk(b'IEND',b'')
for i in (16,32,48,128):(ext/('icon%d.png'%i)).write_bytes(icon(i))
for f in ['worker.js','inject.js','manifest.json','codec.js','media.js','capture.js','widget.js','reader.js']:
    shutil.copy2(src/f,ext/f)
shutil.copy2(src/'LICENSE',ext/'LICENSE')
pkg=['dompurify','markdown-it','katex','@highlightjs/cdn-assets','@mermaid-js/tiny']
notices=[]
for lib in pkg:
    v=json.loads((nm/lib/'package.json').read_text())['version']
    notices.append(lib+' '+v+'\n'+(nm/lib/'LICENSE').read_text())
write('THIRD-PARTY.txt','\n\n'.join(notices))
def library(name):return re.sub(r'\n?//# sourceMappingURL=[^\n]*','',(nm/name).read_text())
puri=library('dompurify/dist/purify.min.js')
def script(code):return '<script>'+code.replace('</script','<\\/script')+'\n</script>'
policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src 'self' about:; img-src data:; font-src data:; media-src data:; base-uri 'none'; form-action 'none'; connect-src 'none'"
def csp(p):return '<meta http-equiv="Content-Security-Policy" content="'+p+'">'
isolated='<!doctype html><meta charset="utf-8">'+csp(policy)+'''<style>
body{margin:0;background:white;color:#202020;font:15px/1.55 system-ui}*{box-sizing:border-box}main{display:flow-root;max-width:100%;overflow:auto}iframe{display:block;width:100%;border:none}img,svg{max-width:100%}svg[viewBox]{height:auto}math{font-size:1.1em}button,[data-key]{cursor:pointer}p{margin:8px}table{border-collapse:collapse}summary{cursor:pointer}
</style><main></main>'''+script(puri)+script(read('isolate.js'))
write('isolated.html',isolated)
mermaid='<!doctype html><meta charset="utf-8">'+csp(policy)+'''<style>
body{margin:0;color:CanvasText;font:15px system-ui}main{display:flow-root;text-align:center}svg{display:block;max-width:100%;height:auto;margin:auto}pre{margin:8px;text-align:left;white-space:pre-wrap;overflow-wrap:anywhere}
</style><main></main>'''+script(puri)+script(library('@mermaid-js/tiny/dist/mermaid.tiny.js'))+script(read('mermaid-render.js'))
write('mermaid.html',mermaid)
bundled=read('widget.js').replace('/*__SANDBOX__*/null',json.dumps(isolated,ensure_ascii=False)).replace("else frame.src=chrome.runtime.getURL('isolated.html')+'#'+crypto.randomUUID();","")
for k,v in [('markdown-it','markdown-it/dist/markdown-it.min.js'),('katex','katex/dist/katex.min.js'),('highlight','@highlightjs/cdn-assets/highlight.min.js')]:write(k+'.js',library(v))
normalize=read('normalizer.js')
write('normalizer.js',normalize)
css=(nm/'katex/dist/katex.min.css').read_text()
css=re.sub(r'src:url\((fonts/[^)]+\.woff2)\)[^}]*',lambda m:'src:url(data:font/woff2;base64,'+b64((nm/'katex/dist'/m[1]).read_bytes())+') format("woff2")',css)
css+='\n'+read('reader.css')+'\n'+read('widget.css')
write('reader.css',css)
page=read('reader.html')
scripts=['markdown-it','highlight','katex','normalizer','codec','media','capture','widget','reader']
head='<title>单篇阅读 · Answer Bridge</title>'
write('reader.html',page.replace('@@HEAD@@',head+'<link rel="stylesheet" href="reader.css">').replace('@@SCRIPTS@@','\n'.join('<script src="'+k+'.js"></script>' for k in scripts)))
portable=page.replace('@@HEAD@@',csp(policy)+head+'<style>'+css+'</style>').replace('@@SCRIPTS@@','\n'.join(script(bundled if k=='widget' else (ext/(k+'.js')).read_text()) for k in scripts))
portable=portable.replace('<div id="initial" hidden></div>','<div id="mermaid-runtime" hidden>'+b64(mermaid.encode('utf-8'))+'</div>\n<div id="initial" hidden></div>')
portable=portable.replace('</head>','<!--\n'+('\n\n'.join(notices)).replace('--','—')+'\n--></head>',1)
write('portable.html',portable)
(out/'单条回答阅读器.html').write_text(portable)
for f in ext.glob('*.js'):subprocess.run(['node','--check',str(f)],check=True)
# Also produce the source module consumed by the separate Obsidian build.
bridge=read('codec.js')+'\n'+bundled+'\n'+read('obsidian.js')
bridge+='/*\n'+notices[0].replace('*/','* /')+'\n*/\n'
(out/'generated-widget.js').write_text(bridge)
from zipfile import ZipFile, ZIP_DEFLATED
version=json.loads(read('manifest.json'))['version']
assert version==json.loads(read('package.json'))['version']
files="""manifest.json media.js capture.js codec.js inject.js worker.js reader.html reader.css reader.js
normalizer.js widget.js isolated.html mermaid.html portable.html highlight.js markdown-it.js katex.js
icon16.png icon32.png icon48.png icon128.png THIRD-PARTY.txt LICENSE""".split()
archive=out/('answer-bridge-'+version+'.zip')
with ZipFile(archive,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
    for file in files:
        z.write(ext/file,'answer-bridge/'+file)
print('Built', archive)

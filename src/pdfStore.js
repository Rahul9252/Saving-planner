// Downloads PDFs into the app's own storage and prepares the pdf.js viewer page next to them.
import { File, Directory, Paths } from 'expo-file-system';

export const SUJAS_URL = 'https://dipr.rajasthan.gov.in/department-order/85/10/2583';

export const isPdfUrl = (url) => /\.pdf(\?|#|$)/i.test(url || '');

function pdfDir() {
  const dir = new Directory(Paths.document, 'pdfs');
  if (!dir.exists) dir.create();
  return dir;
}

/** Readable name from a URL, e.g. ".../Sujas%20Nov%202026.pdf" -> "Sujas Nov 2026". */
export function titleFromUrl(url) {
  try {
    const last = decodeURIComponent((url.split('?')[0].split('/').pop() || '').trim());
    return last.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim() || 'Document';
  } catch {
    return 'Document';
  }
}

export function pdfFile(name) {
  return new File(pdfDir(), name);
}

/** Downloads a PDF (overwriting any older copy). Returns the saved file name. */
export async function downloadPdf(url) {
  const name = `${Date.now().toString(36)}.pdf`;
  const file = await File.downloadFileAsync(url, pdfFile(name), { idempotent: true });
  if (!file.exists || !file.size) throw new Error('Download failed');
  return name;
}

export function deletePdf(name) {
  try {
    const f = pdfFile(name);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

/** Copies a picked file (e.g. from the document picker) into app storage. Returns the saved name. */
export function importPdf(uri) {
  const name = `${Date.now().toString(36)}.pdf`;
  new File(uri).copy(pdfFile(name));
  return name;
}

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';
const LIBS = ['pdf.min.js', 'pdf.worker.min.js'];

/** Keeps a copy of pdf.js next to the PDFs so the reader works offline after the first time. */
async function ensureLibs(dir) {
  try {
    for (const lib of LIBS) {
      const f = new File(dir, lib);
      if (!f.exists || f.size < 10000) {
        if (f.exists) f.delete();
        await File.downloadFileAsync(`${PDFJS}/${lib}`, f, { idempotent: true });
      }
    }
    return true;
  } catch {
    return false;
  }
}

/** Writes the viewer page beside the PDFs and returns its file URI + the folder URI. */
export async function viewerFor(name, page = 1) {
  const dir = pdfDir();
  const local = await ensureLibs(dir);
  const html = new File(dir, 'viewer.html');
  if (html.exists) html.delete();
  html.create();
  await html.write(viewerHtml(local ? '' : `${PDFJS}/`));
  return { uri: `${html.uri}?f=${encodeURIComponent(name)}&p=${page}`, dirUri: dir.uri };
}

const viewerHtml = (base) => `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=6,user-scalable=yes">
<style>
html,body{margin:0;background:#4b4f56;-webkit-text-size-adjust:100%}
#msg{color:#fff;text-align:center;padding:60px 20px;font:16px -apple-system,Roboto,sans-serif}
#pages{padding:8px}
.pg{position:relative;margin:0 auto 8px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.pg canvas{display:block;width:100%;height:100%}
.hl{position:absolute;background:rgba(255,214,0,.45);border-radius:2px;pointer-events:none}
.hl.cur{background:rgba(255,120,0,.6);outline:2px solid #ff7800}
</style>
<script src="${base}pdf.min.js"></script></head><body>
<div id="msg">Opening…</div><div id="pages"></div>
<script>
var post=function(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));};
var pdf=null,zoom=1,ratios=[],divs=[],obs=null,dpr=Math.min(window.devicePixelRatio||1,3);
var texts=[],hits=[],cur=-1,mctx=document.createElement('canvas').getContext('2d');mctx.font='16px Helvetica, Arial, sans-serif';
function frac(s,k){var all=mctx.measureText(s).width;return all?mctx.measureText(s.slice(0,k)).width/all:k/s.length;}
function baseW(){return document.documentElement.clientWidth-16;}
function canvasOf(d){return d.querySelector('canvas');}
function unrender(i){var c=canvasOf(divs[i]);if(c){c.width=0;c.height=0;divs[i].removeChild(c);}divs[i].dataset.r='';}
function render(i){
  var d=divs[i];if(d.dataset.r)return;d.dataset.r='1';var z=zoom;
  pdf.getPage(i+1).then(function(page){
    if(z!==zoom||!d.dataset.r)return;
    var vp1=page.getViewport({scale:1});var cssW=baseW()*zoom;
    var s=cssW/vp1.width*dpr;var area=vp1.width*vp1.height*s*s;if(area>12e6)s=s*Math.sqrt(12e6/area);
    var vp=page.getViewport({scale:s});var c=document.createElement('canvas');
    c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);d.insertBefore(c,d.firstChild);
    page.render({canvasContext:c.getContext('2d'),viewport:vp});
  });
}
function layout(){
  var w=baseW()*zoom;
  document.getElementById('pages').style.width=(w)+'px';
  for(var i=0;i<divs.length;i++){unrender(i);divs[i].style.width=w+'px';divs[i].style.height=(w*ratios[i])+'px';}
  if(obs){obs.disconnect();}
  obs=new IntersectionObserver(function(es){es.forEach(function(e){var i=+e.target.dataset.i;if(e.isIntersecting)render(i);else unrender(i);});},{rootMargin:'800px 400px'});
  divs.forEach(function(d){obs.observe(d);});
}
function curPage(){var y=window.scrollY+window.innerHeight/3,p=1;for(var i=0;i<divs.length;i++){if(divs[i].offsetTop<=y)p=i+1;else break;}return p;}
window.setZoom=function(z){
  z=Math.max(0.5,Math.min(4,z));if(!pdf||z===zoom)return;
  var p=curPage(),d=divs[p-1],frac=(window.scrollY-d.offsetTop)/Math.max(1,d.offsetHeight);
  zoom=z;layout();var d2=divs[p-1];window.scrollTo(0,d2.offsetTop+frac*d2.offsetHeight);post({type:'zoom',zoom:zoom});
};
window.goPage=function(n){if(!divs.length)return;n=Math.max(1,Math.min(divs.length,n|0));window.scrollTo(0,divs[n-1].offsetTop-8);};
var lastPage=0;
window.addEventListener('scroll',function(){
  if(!divs.length)return;var p=curPage();
  if(p!==lastPage){lastPage=p;post({type:'page',page:p});}
},{passive:true});
function getText(i){
  if(!texts[i])texts[i]=pdf.getPage(i+1).then(function(pg){return pg.getTextContent().then(function(tc){return {vp:pg.getViewport({scale:1}),items:tc.items};});});
  return texts[i];
}
function clearHits(){document.querySelectorAll('.hl').forEach(function(e){e.remove();});hits=[];cur=-1;}
function showCur(){
  document.querySelectorAll('.hl.cur').forEach(function(e){e.classList.remove('cur');});
  var h=hits[cur];if(!h)return;h.el.classList.add('cur');
  var d=divs[h.p];window.scrollTo(Math.max(0,d.offsetLeft+h.left*d.offsetWidth-window.innerWidth/4),d.offsetTop+h.top*d.offsetHeight-window.innerHeight/3);
  post({type:'find',count:hits.length,idx:cur+1});
}
window.findText=function(q){
  clearHits();q=(q||'').trim().toLowerCase();
  if(!q||!pdf){post({type:'find',count:0,idx:0,done:true});return;}
  var all=[];for(var i=0;i<divs.length;i++)all.push(getText(i));
  Promise.all(all).then(function(pages){
    pages.forEach(function(pg,pi){
      var vp=pg.vp;
      pg.items.forEach(function(it){
        var s=(it.str||'');var low=s.toLowerCase();if(!low)return;
        var from=0,k;
        while((k=low.indexOf(q,from))>=0){
          var tx=it.transform,h=it.height||Math.hypot(tx[2],tx[3]),w=it.width||0;
          var x0=tx[4]+w*frac(s,k),x1=tx[4]+w*frac(s,k+q.length);
          var r=vp.convertToViewportRectangle([x0,tx[5]-h*0.25,x1,tx[5]+h]);
          var L=Math.min(r[0],r[2])/vp.width,T=Math.min(r[1],r[3])/vp.height;
          var W=Math.abs(r[2]-r[0])/vp.width,H=Math.abs(r[3]-r[1])/vp.height;
          var el=document.createElement('div');el.className='hl';
          el.style.left=(L*100)+'%';el.style.top=(T*100)+'%';el.style.width=(W*100)+'%';el.style.height=(H*100)+'%';
          divs[pi].appendChild(el);hits.push({p:pi,top:T,left:L,el:el});from=k+q.length;
        }
      });
    });
    if(!hits.length){post({type:'find',count:0,idx:0,done:true});return;}
    var p=curPage()-1;cur=0;for(var j=0;j<hits.length;j++){if(hits[j].p>=p){cur=j;break;}}
    showCur();
  }).catch(function(){post({type:'find',count:0,idx:0,done:true});});
};
window.findStep=function(dir){if(!hits.length)return;cur=(cur+dir+hits.length)%hits.length;showCur();};
window.findClear=function(){clearHits();};
function start(){
  var qs=new URLSearchParams(location.search),f=qs.get('f'),startPage=+qs.get('p')||1;
  if(!window.pdfjsLib){post({type:'error',message:'Reader needs internet the first time'});return;}
  var W='${base}pdf.worker.min.js';
  new Promise(function(res,rej){var x=new XMLHttpRequest();x.open('GET',W);x.onload=function(){x.responseText?res(x.responseText):rej();};x.onerror=rej;x.send();})
  .then(function(t){
    pdfjsLib.GlobalWorkerOptions.workerPort=new Worker(URL.createObjectURL(new Blob([t],{type:'text/javascript'})));
  }).catch(function(){pdfjsLib.GlobalWorkerOptions.workerSrc=W;}).then(function(){
    return pdfjsLib.getDocument({url:f}).promise;
  }).then(function(doc){
    pdf=doc;var ps=[];for(var i=1;i<=doc.numPages;i++)ps.push(doc.getPage(i));
    return Promise.all(ps);
  }).then(function(pages){
    var box=document.getElementById('pages');
    pages.forEach(function(p,i){var v=p.getViewport({scale:1});ratios.push(v.height/v.width);
      var d=document.createElement('div');d.className='pg';d.dataset.i=i;box.appendChild(d);divs.push(d);});
    document.getElementById('msg').style.display='none';layout();
    if(startPage>1)window.goPage(startPage);
    post({type:'loaded',pages:pages.length});lastPage=curPage();post({type:'page',page:lastPage});
  }).catch(function(e){post({type:'error',message:String(e&&e.message||e)});});
}
start();
</script></body></html>`;

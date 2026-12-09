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

/** Writes the viewer page beside the PDFs and returns its file URI + the folder URI. */
export async function viewerFor(name) {
  const dir = pdfDir();
  const html = new File(dir, 'viewer.html');
  if (html.exists) html.delete();
  html.create();
  await html.write(VIEWER_HTML);
  return { uri: `${html.uri}?f=${encodeURIComponent(name)}`, dirUri: dir.uri };
}

const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174';

const VIEWER_HTML = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=6,user-scalable=yes">
<style>
html,body{margin:0;background:#4b4f56;-webkit-text-size-adjust:100%}
#msg{color:#fff;text-align:center;padding:60px 20px;font:16px -apple-system,Roboto,sans-serif}
#pages{padding:8px}
.pg{margin:0 auto 8px;background:#fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}
.pg canvas{display:block;width:100%;height:100%}
</style>
<script src="${PDFJS}/pdf.min.js"></script></head><body>
<div id="msg">Opening…</div><div id="pages"></div>
<script>
var post=function(o){window.ReactNativeWebView&&window.ReactNativeWebView.postMessage(JSON.stringify(o));};
var pdf=null,zoom=1,ratios=[],divs=[],obs=null,dpr=Math.min(window.devicePixelRatio||1,3);
function baseW(){return document.documentElement.clientWidth-16;}
function unrender(i){var c=divs[i].firstChild;if(c){c.width=0;c.height=0;divs[i].removeChild(c);}divs[i].dataset.r='';}
function render(i){
  var d=divs[i];if(d.dataset.r)return;d.dataset.r='1';var z=zoom;
  pdf.getPage(i+1).then(function(page){
    if(z!==zoom||!d.dataset.r)return;
    var vp1=page.getViewport({scale:1});var cssW=baseW()*zoom;
    var s=cssW/vp1.width*dpr;var area=vp1.width*vp1.height*s*s;if(area>12e6)s=s*Math.sqrt(12e6/area);
    var vp=page.getViewport({scale:s});var c=document.createElement('canvas');
    c.width=Math.floor(vp.width);c.height=Math.floor(vp.height);d.appendChild(c);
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
window.setZoom=function(z){
  z=Math.max(0.5,Math.min(4,z));if(!pdf||z===zoom)return;
  var el=document.scrollingElement,fy=el.scrollTop/Math.max(1,el.scrollHeight);
  zoom=z;layout();el.scrollTop=fy*el.scrollHeight;post({type:'zoom',zoom:zoom});
};
var lastPage=0;
window.addEventListener('scroll',function(){
  if(!divs.length)return;var y=window.scrollY+window.innerHeight/3,p=1;
  for(var i=0;i<divs.length;i++){if(divs[i].offsetTop<=y)p=i+1;else break;}
  if(p!==lastPage){lastPage=p;post({type:'page',page:p});}
},{passive:true});
function start(){
  var f=new URLSearchParams(location.search).get('f');
  if(!window.pdfjsLib){post({type:'error',message:'Viewer needs internet the first time'});return;}
  var W='${PDFJS}/pdf.worker.min.js';
  fetch(W).then(function(r){return r.text();}).then(function(t){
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
    post({type:'loaded',pages:pages.length});post({type:'page',page:1});
  }).catch(function(e){post({type:'error',message:String(e&&e.message||e)});});
}
start();
</script></body></html>`;

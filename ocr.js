// Nemokamas dokumentų skaitymas telefone (Tesseract OCR + taisyklės). Nuotraukos niekur nesiunčiamos.
(()=>{
let loading=null;
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no({code:'upstream_error'});document.head.append(s)});
async function prep(blob){
  const b=await createImageBitmap(blob,{imageOrientation:'from-image'});
  const k=Math.min(2,2400/Math.max(b.width,b.height)),c=document.createElement('canvas');
  c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);
  const g=c.getContext('2d');g.filter='grayscale(1) contrast(1.35)';g.drawImage(b,0,0,c.width,c.height);
  return c;
}
function binarize(src){
  const w=src.width,h=src.height,c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d');g.drawImage(src,0,0);
  const im=g.getImageData(0,0,w,h),d=im.data,gray=new Uint8Array(w*h);
  for(let i=0;i<w*h;i++)gray[i]=d[i*4];
  const I=new Float64Array((w+1)*(h+1));
  for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){row+=gray[y*w+x];I[(y+1)*(w+1)+x+1]=I[y*(w+1)+x+1]+row}}
  const r=Math.max(12,Math.round(Math.min(w,h)/40));
  for(let y=0;y<h;y++){const y0=Math.max(0,y-r),y1=Math.min(h,y+r+1);
    for(let x=0;x<w;x++){const x0=Math.max(0,x-r),x1=Math.min(w,x+r+1);
      const sum=I[y1*(w+1)+x1]-I[y0*(w+1)+x1]-I[y1*(w+1)+x0]+I[y0*(w+1)+x0];
      const mean=sum/((x1-x0)*(y1-y0)),v=gray[y*w+x]>mean*0.88?255:0,o=(y*w+x)*4;
      d[o]=d[o+1]=d[o+2]=v;d[o+3]=255}}
  g.putImageData(im,0,0);return c;
}
async function readText(blobs,signal){
  if(!window.Tesseract){loading=loading||load('ocr/tesseract.min.js');await loading}
  let worker=null;
  const stop=()=>{try{worker&&worker.terminate()}catch(e){}};
  signal&&signal.addEventListener('abort',stop);
  try{
    worker=await Tesseract.createWorker('lit',1,{workerPath:'ocr/worker.min.js',corePath:'ocr/',langPath:'ocr/',gzip:true,workerBlobURL:false});
    let out='';
    for(const b of blobs){
      if(signal&&signal.aborted)throw{code:'cancelled'};
      const a=await prep(b);
      await worker.setParameters({tessedit_pageseg_mode:'3'});
      const r1=await worker.recognize(a);
      await worker.setParameters({tessedit_pageseg_mode:'11'});
      const r2=await worker.recognize(binarize(a));
      const seen=new Set();
      out+=(r1.data.text+'\n'+r2.data.text).split('\n').filter(l=>{const k=l.trim();if(!k||seen.has(k))return false;seen.add(k);return true}).join('\n')+'\n';
    }
    return out;
  }catch(e){if(signal&&signal.aborted)throw{code:'cancelled'};throw e&&e.code?e:{code:'upstream_error'}}
  finally{stop()}
}

// ---- taisyklės ----
const MONTH=(d,m,y)=>{d=+d;m=+m;y=+y;if(y<100)y+=2000;if(m<1||m>12||d<1||d>31||y<1990||y>2100)return '';return y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')};
function dates(t){
  const out=[],re=/(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(\d{4})|(\d{4})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(\d{1,2})/g;let m;
  while((m=re.exec(t))){const d=m[1]?MONTH(m[1],m[2],m[3]):MONTH(m[6],m[5],m[4]);if(d)out.push({d,i:m.index})}
  return out;
}
function findVin(t){
  const ok=c=>/^[A-HJ-NPR-Z0-9]{17}$/.test(c)&&/\d/.test(c)&&/[A-Z]/.test(c)&&/\d{4}$/.test(c);
  const fix=x=>x.replace(/[OQ]/g,'0').replace(/I/g,'1');
  for(const raw of t.toUpperCase().split(/\n/)){
    const tk=raw.split(/\s+/).map(x=>x.replace(/[^A-Z0-9]/g,'')).filter(Boolean);
    for(let i=0;i<tk.length;i++){
      if(tk[i].length===17&&ok(fix(tk[i])))return fix(tk[i]);
      if(i+1<tk.length&&tk[i].length+tk[i+1].length===17&&/\d/.test(tk[i])&&/\d/.test(tk[i+1])&&ok(fix(tk[i]+tk[i+1])))return fix(tk[i]+tk[i+1]);
    }
  }
  return '';
}
const FUEL={benz:'Benzinas',dyz:'Dyzelinas',dizel:'Dyzelinas',diesel:'Dyzelinas',petrol:'Benzinas',elektr:'Elektra',hibr:'Hibridas',dujos:'Dujos',lpg:'Dujos'};
function field(t,code,pat){const m=t.match(new RegExp('(?:^|[\\s|])'+code+'\\s*[.:)\\-]?\\s*'+pat,'im'));return m?m[1].trim():''}
function parse(text){
  const t=text.replace(/\r/g,'');
  const low=t.toLowerCase();
  const vin=findVin(t);
  const noVin=vin?t.toUpperCase().replace(/[^A-Z0-9\n ]/g,' ').split(vin).join(' '):t.toUpperCase();
  const pm=noVin.match(/\b([A-Z]{3})\s?-?\s?(\d{3})\b/);
  const plate=pm?pm[1]+pm[2]:'';
  const ds=dates(t);
  const r={type:'other',plate,make:'',model:'',year:'',vin,engine_cc:'',power_kw:'',fuel:'',color:'',valid_until:'',date:'',odometer_km:null,total_eur:null,title:'',parts:'',note:''};
  const isReg=/registracijos\s+liudijim|registration\s+cert|\bD\s?\.\s?1\b/i.test(t)||(vin&&/\bP\s?\.\s?[12]\b/i.test(t));
  if(isReg){
    r.type='registration';
    r.make=field(t,'D\\s?\\.?\\s?1','([A-ZĄČĘĖĮŠŲŪŽa-z][A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž0-9\\- ]{1,20})').replace(/\s+\S{0,2}$/,'');
    r.model=field(t,'D\\s?\\.?\\s?2','([A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž0-9][A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž0-9\\- ]{0,25})');
    r.engine_cc=(field(t,'P\\s?\\.?\\s?1','(\\d{3,5})')||'');
    r.power_kw=(field(t,'P\\s?\\.?\\s?2','(\\d{2,3})')||'');
    const f=field(t,'P\\s?\\.?\\s?3','([A-Za-ząčęėįšųūž]{3,20})').toLowerCase();
    for(const k in FUEL)if(f.startsWith(k)||low.includes('p.3 '+k)){r.fuel=FUEL[k];break}
    const b=field(t,'B','(\\d{1,2}[.\\-/]\\d{1,2}[.\\-/]\\d{4}|\\d{4}[.\\-/]\\d{1,2}[.\\-/]\\d{1,2})');
    const by=b&&b.match(/\d{4}/);r.year=by?by[0]:'';
    if(!r.year&&ds.length){r.year=ds.map(x=>x.d.slice(0,4)).sort()[0]}
    return r;
  }
  const kw=(re)=>{const m=re.exec(low);return m?m.index:-1};
  const idxUntil=kw(/galioja\s+iki|tinka\s+iki|valid\s+until|iki\s+\d/);
  if(/draudim|polis|insurance/.test(low)&&!/čekis|kvitas|sąskait/.test(low)){
    r.type='insurance';
  }else if(/apžiūr|apziur|inspection|\btа\b|ta\s+talon/.test(low)){
    r.type='inspection';
  }else if(/čekis|kvitas|sąskait|saskait|pvm|iš viso|is viso|total|invoice|receipt/.test(low)){
    r.type='invoice';
  }
  if(r.type==='insurance'||r.type==='inspection'){
    const after=idxUntil>=0?ds.find(x=>x.i>=idxUntil):null;
    r.valid_until=(after||ds.slice().sort((a,b)=>a.d<b.d?1:-1)[0]||{}).d||'';
    const om=low.match(/(?:rida|odometr\w*|odometer)[^\d]{0,15}(\d[\d ]{2,8})/);
    if(om)r.odometer_km=Number(om[1].replace(/ /g,''))||null;
    return r;
  }
  if(r.type==='invoice'){
    r.date=(ds[0]||{}).d||'';
    const tot=[...low.matchAll(/(?:iš viso|is viso|viso mokėti|mokėti|total|suma)[^\d\n]{0,25}(\d{1,6}[.,]\d{2})/g)].map(m=>m[1]);
    const all=[...low.matchAll(/\b(\d{1,6}[.,]\d{2})\b/g)].map(m=>Number(m[1].replace(',','.')));
    r.total_eur=tot.length?Number(tot[tot.length-1].replace(',','.')):(all.length?Math.max(...all):null);
    const om=low.match(/(?:rida|odometr\w*|odometer|ridos)[^\d]{0,15}(\d[\d ]{2,8})\s*(?:km)?/);
    if(om)r.odometer_km=Number(om[1].replace(/ /g,''))||null;
    if(/pavar.{0,14}(alyv|tepal)/.test(low))r.title='Pavarų dėžės alyvos keitimas';
    else if(/stabdž.{0,14}skys[tč]/.test(low))r.title='Stabdžių skysčio keitimas';
    else if(/alyv|tepal|\boil\b/.test(low))r.title='Tepalų keitimas';
    else if(/kaladė|diskai|diskas|stabdž/.test(low))r.title='Stabdžiai';
    else if(/padang|ratai|ratų/.test(low))r.title='Padangos';
    const parts=t.split('\n').map(x=>x.trim()).filter(x=>/filtr|alyv|tepal|kaladė|diskas|žvak|diržas|skysti|antifriz|lemput/i.test(x)).map(x=>x.replace(/\s+/g,' ').slice(0,80)).slice(0,6);
    r.parts=parts.join('\n');
    return r;
  }
  r.note=t.replace(/\s+/g,' ').trim().slice(0,200);
  return r;
}
window.localOcr=async(blobs,signal)=>{const text=await readText(blobs,signal);const o=parse(text);o._text=text;return o};
window.__ocrParse=parse;
})();

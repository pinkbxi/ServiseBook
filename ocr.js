// Nemokamas dokumentų skaitymas telefone (Tesseract OCR + taisyklės). Nuotraukos niekur nesiunčiamos.
(()=>{
let loading=null;
const load=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no({code:'upstream_error'});document.head.append(s)});
async function bitmap(blob,rot){
  const b0=await createImageBitmap(blob,{imageOrientation:'from-image'});
  if(!rot)return b0;
  const c=document.createElement('canvas'),sw=rot%180!==0;c.width=sw?b0.height:b0.width;c.height=sw?b0.width:b0.height;
  const g=c.getContext('2d');g.translate(c.width/2,c.height/2);g.rotate(rot*Math.PI/180);g.drawImage(b0,-b0.width/2,-b0.height/2);return c;
}
// kokybiškas mažinimas pusėmis (kitaip didelės telefono nuotraukos fono raštas virsta triukšmu)
function scaleTo(src,w,h){
  let cur=src,cw=src.width,ch=src.height;
  while(cw/2>=w*1.05&&ch/2>=h*1.05){const t=document.createElement('canvas');t.width=Math.round(cw/2);t.height=Math.round(ch/2);const g=t.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(cur,0,0,t.width,t.height);cur=t;cw=t.width;ch=t.height}
  const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);const g=c.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(cur,0,0,c.width,c.height);return c;
}
// pilka + kontrastas rankiniu būdu (Safari nepalaiko canvas filtrų)
function grayContrast(c){
  const g=c.getContext('2d'),im=g.getImageData(0,0,c.width,c.height),d=im.data;
  for(let i=0;i<d.length;i+=4){let v=(0.299*d[i]+0.587*d[i+1]+0.114*d[i+2]-128)*1.35+128;v=v<0?0:v>255?255:v;d[i]=d[i+1]=d[i+2]=v}
  g.putImageData(im,0,0);return c;
}
async function prep(blob,D=0,rot=0){
  const b=await bitmap(blob,rot),M=Math.max(b.width,b.height);
  const k=Math.min(2,2400/M),W=b.width*k,H=b.height*k;
  let c;
  if(D&&M>D){const s=D/M;c=scaleTo(scaleTo(b,b.width*s,b.height*s),W,H)}
  else c=scaleTo(b,W,H);
  grayContrast(c);
  const kh=Math.min(1,4200/M);
  if(kh>k*1.15){c.hi=grayContrast(scaleTo(b,b.width*kh,b.height*kh));c.f=c.hi.width/c.width}
  return c;
}
function binarize(src,K=0.88){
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
      const mean=sum/((x1-x0)*(y1-y0)),v=gray[y*w+x]>mean*K?255:0,o=(y*w+x)*4;
      d[o]=d[o+1]=d[o+2]=v;d[o+3]=255}}
  g.putImageData(im,0,0);return c;
}
const VINWL='ABCDEFGHJKLMNPRSTUVWXYZ0123456789';
function crop(src,b,scale){
  if(src.hi){const f=src.f;return crop(src.hi,{x0:b.x0*f,y0:b.y0*f,x1:b.x1*f,y1:b.y1*f},Math.max(1,scale/f))}
  const px=Math.round((b.x1-b.x0)*0.06)+8,py=Math.round((b.y1-b.y0)*0.45)+4;
  const x0=Math.max(0,b.x0-px),y0=Math.max(0,b.y0-py),x1=Math.min(src.width,b.x1+px),y1=Math.min(src.height,b.y1+py);
  const c=document.createElement('canvas');c.width=Math.round((x1-x0)*scale);c.height=Math.round((y1-y0)*scale);
  const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(src,x0,y0,x1-x0,y1-y0,0,0,c.width,c.height);return c;
}
const nearVin=t=>{const tk=String(t).toUpperCase().split(/\s+/).map(x=>x.replace(/[^A-Z0-9]/g,'')).filter(Boolean);
  const ok=x=>/\d/.test(x)&&/[A-Z]/.test(x);
  return tk.some((x,i)=>(x.length>=13&&x.length<=19&&ok(x))||(i+1<tk.length&&x.length+tk[i+1].length>=15&&x.length+tk[i+1].length<=19&&ok(x+tk[i+1])))};
function vote(c){
  c=c.filter(x=>x&&x.length===17);if(!c.length)return null;
  const all=c.length,known=c.filter(x=>WMI[x.slice(0,3)]);if(known.length)c=known;
  let vin='';for(let i=0;i<17;i++){const n={};for(const x of c)n[x[i]]=(n[x[i]]||0)+1;vin+=Object.entries(n).sort((a,b)=>b[1]-a[1])[0][0]}
  return{vin,agree:c.filter(x=>x===vin).length,total:all};
}
// papildomi skaitymai vien VIN eilutei: iškirpta, padidinta, su leidžiamų simbolių sąrašu
async function vinCheck(worker,a,first){
  const f0=first?findVin(first.text):'',ham=(x,y)=>{let n=0;for(let i=0;i<17;i++)if(x[i]!==y[i])n++;return n};
  const cands=[],add=t=>{const v=findVin(t);if(v&&(!f0||ham(v,f0)<=6))cands.push(v)};
  if(f0)cands.push(f0);
  const targets=((first&&first.lines)||[]).filter(l=>!/[\/*]/.test(l.text)&&nearVin(l.text)).slice(0,2);
  try{
    await worker.setParameters({tessedit_char_whitelist:VINWL});
    if(targets.length){
      for(const l of targets){
        const bb=l.bbox,sc=Math.max(2,Math.min(6,90/Math.max(10,bb.y1-bb.y0))),c=crop(a,bb,sc);
        for(const v of [c,binarize(c)]){await worker.setParameters({tessedit_pageseg_mode:'7'});add((await worker.recognize(v)).data.text)}
      }
    }else{
      for(const v of [a,binarize(a)])for(const m of ['6','11']){await worker.setParameters({tessedit_pageseg_mode:m});add((await worker.recognize(v)).data.text)}
    }
  }finally{await worker.setParameters({tessedit_char_whitelist:''})}
  return vote(cands);
}

// ---- registracijos liudijimo laukai: randamas laukų kodas (A, B, D.1, D.3, P.1...), iškerpama reikšmė dešinėje ir perskaitoma atskirai ----
const LT_UP='AĄBCČDEĘĖFGHIĮYJKLMNOPRSŠTUŲŪVZŽ',DIG='0123456789',AZ='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const FIELDS={
  A:{re:/^A$/,wl:AZ+DIG,clean:x=>x.replace(/[^A-Z0-9]/g,''),ok:x=>/^[A-Z]{2,3}\d{2,3}$/.test(x)},
  B:{re:/^B$/,wl:DIG+'-.',clean:x=>x.replace(/[^0-9]/g,''),ok:x=>/^(19|20)\d{6}$/.test(x)},
  D1:{re:/^D[.,]?1$/,wl:AZ+'- ',clean:x=>x.replace(/[^A-Z\- ]/g,'').trim(),ok:x=>/^[A-Z][A-Z\- ]{1,18}$/.test(x)},
  D3:{re:/^D[.,]?3$/,wl:AZ+DIG+'- ',clean:x=>x.replace(/[^A-Z0-9\- ]/g,'').trim(),ok:x=>/^[A-Z0-9][A-Z0-9\- ]{0,18}$/.test(x)&&/[A-Z0-9]{2}/.test(x)&&!/\dO|O\d/.test(x)},
  P1:{re:/^P[.,]?1$/,wl:DIG,clean:x=>x.replace(/\D/g,''),ok:x=>/^\d{3,4}$/.test(x)&&+x>=500&&+x<=8500},
  P2:{re:/^P[.,]?2$/,wl:DIG,clean:x=>x.replace(/\D/g,''),ok:x=>/^\d{2,3}$/.test(x)&&+x>=20&&+x<=700},
  P3:{re:/^P[.,]?3$/,wl:LT_UP+LT_UP.toLowerCase(),clean:x=>x.replace(/[^A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž]/g,''),ok:x=>x.length>=4},
  R:{re:/^R$/,wl:LT_UP+LT_UP.toLowerCase(),clean:x=>x.replace(/[^A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž]/g,''),ok:x=>x.length>=3}
};
const MAXLEN={A:6,B:8,P1:4,P2:3,D3:4};
const labelOf=t=>{const n=String(t).replace(/[^A-Za-z0-9.,]/g,'');for(const k in FIELDS)if(FIELDS[k].re.test(n))return k;return null};
const anyLabel=t=>/^([A-Z]|[A-Z][.,]\d(\.\d)?|C\.\d\.\d)$/.test(String(t).replace(/[^A-Za-z0-9.,]/g,''));
const EXTRACT={
  A:t=>{const m=t.match(/(?:^|\s)A\s+([A-Z]{2,3})\s?(\d{2,3})(?!\d)/)||t.match(/([A-Z]{3})\s?(\d{3})(?!\d)/);return m?m[1]+m[2]:''},
  B:t=>{const m=t.match(/((?:19|20)\d{2})\s?[-.]\s?(\d{2})\s?[-.]\s?(\d{2})/);return m?m[1]+m[2]+m[3]:''},
  D1:t=>{const m=t.match(/D\s?[.,]?\s?1\s+([A-Z][A-Z\-]{1,15})/);return m?m[1]:''},
  D3:t=>{const m=t.match(/D\s?[.,]?\s?3\s+([A-Z0-9][A-Z0-9\-]{1,12})/);return m?m[1]:''},
  P1:t=>{const m=t.match(/P\s?[.,]?\s?1\s+(\d{3,4})(?!\d)/);return m?m[1]:''},
  P2:t=>{const m=t.match(/P\s?[.,]?\s?2\s+(\d{2,3})(?!\d)/);return m?m[1]:''},
  P3:t=>{const m=t.match(/P\s?[.,]?\s?3\s+([A-ZĄČĘĖĮŠŲŪŽ]{4,})/);return m?m[1].toLowerCase():''},
  R:t=>{const m=t.match(/(?:^|\s)R\s+([A-ZĄČĘĖĮŠŲŪŽ]{3,})/);return m?m[1].toLowerCase():''}
};
const ZWL=AZ+DIG+'ĄČĘĖĮŠŲŪŽ.-/ ';
async function zonal(worker,a,datas,need){
  const jobs=[];
  for(const data of datas)for(const line of (data.lines||[])){
    const ws=line.words||[];
    for(let i=0;i<ws.length;i++){
      const k=labelOf(ws[i].text);if(!k||(need&&!need.has(k)))continue;
      if((k==='A'||k==='B'||k==='R')&&i>0&&(ws[i].bbox.x0-ws[i-1].bbox.x1)<(ws[i].bbox.y1-ws[i].bbox.y0)*1.5)continue;
      const lh=Math.max(8,ws[i].bbox.y1-ws[i].bbox.y0);
      let box=null,prev=ws[i],got=0;
      for(let j=i+1;j<ws.length;j++){
        const w=ws[j],gap=w.bbox.x0-prev.bbox.x1;
        if(gap>lh*(box?3:9)||(box&&anyLabel(w.text)))break;
        if(Math.abs((w.bbox.y0+w.bbox.y1)/2-(ws[i].bbox.y0+ws[i].bbox.y1)/2)>lh*1.2)break;
        box=box?{x0:box.x0,y0:Math.min(box.y0,w.bbox.y0),x1:w.bbox.x1,y1:Math.max(box.y1,w.bbox.y1)}:{...w.bbox};prev=w;
        got+=String(w.text).replace(/[^A-Za-z0-9ĄČĘĖĮŠŲŪŽąčęėįšųūž]/g,'').length;if(MAXLEN[k]&&got>=MAXLEN[k])break;
      }
      if(!box||box.x1-box.x0<lh*0.8)continue;
      jobs.push({k,box,lh:Math.max(lh,box.y1-box.y0)});
    }
  }
  const per={};
  try{
    for(const j of jobs.slice(0,16)){
      if(per[j.k]&&per[j.k].filter(Boolean).length>=3)continue;
      const F=FIELDS[j.k],sc=Math.max(1.5,Math.min(5,48/j.lh)),c=crop(a,j.box,sc);
      await worker.setParameters({tessedit_char_whitelist:F.wl,tessedit_pageseg_mode:'7'});
      const soft=(()=>{const t=document.createElement('canvas');t.width=Math.max(1,c.width>>1);t.height=Math.max(1,c.height>>1);t.getContext('2d').drawImage(c,0,0,t.width,t.height);const u=document.createElement('canvas');u.width=c.width;u.height=c.height;const g=u.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(t,0,0,u.width,u.height);return u})();
      const lo=a.hi?(()=>{const hi=a.hi;a.hi=null;const r=crop(a,j.box,sc);a.hi=hi;return r})():null;
      for(const v of [c,soft,binarize(soft,0.88),lo].filter(Boolean)){
        const raw=(await worker.recognize(v)).data.text.trim();
        (per[j.k]=per[j.k]||[]).push(F.clean(j.k==='P3'||j.k==='R'?raw:raw.toUpperCase()));
      }
    }
  }finally{await worker.setParameters({tessedit_char_whitelist:''})}
  const found={};
  for(const k in per){
    const n={};for(const v of per[k])if(v&&FIELDS[k].ok(v))n[v]=(n[v]||0)+1;
    const best=Object.entries(n).sort((x,y)=>y[1]-x[1])[0];
    if(best)found[k]={v:best[0],n:best[1],of:per[k].length};
  }
  return found;
}
// skaitymo „variklis“ paleidžiamas vieną kartą ir laikomas atmintyje, kad kitas skenavimas prasidėtų iškart
let wk=null;
async function withWorker(signal,fn){
  if(!window.Tesseract){loading=loading||load('ocr/tesseract.min.js');await loading}
  if(!wk)wk=Tesseract.createWorker('lit',1,{workerPath:'ocr/worker.min.js',corePath:'ocr/',langPath:'ocr/',gzip:true,workerBlobURL:false}).catch(e=>{wk=null;throw e});
  let worker;
  const kill=()=>{const w=wk;wk=null;if(w)w.then(x=>x.terminate()).catch(()=>{})};
  signal&&signal.addEventListener('abort',kill);
  try{worker=await wk;return await fn(worker)}
  catch(e){if(signal&&signal.aborted)throw{code:'cancelled'};kill();throw e&&e.code?e:{code:'upstream_error'}}
  finally{signal&&signal.removeEventListener('abort',kill)}
}
const SIGNAL_RE=/registracij|liudijim|regitra|\bD[.,]\s?[13]\b|\bP[.,]\s?[123]\b|dyzel|benzin/i;
async function readText(blobs,signal,progress){
  return withWorker(signal,async worker=>{
    const runs=[],votes=[];let step=0;const total=blobs.length*3;
    const score=t=>{const tk=t.split(/\s+/).filter(x=>/^[A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž0-9]{4,}$/.test(x)).length;return Math.min(tk,20)*0.5+(findVin(t)?50:0)+(/registracij|liudijim|viso|čekis|kvitas|pvm|apžiūr|draud|galioja/i.test(t)?30:0)};
    const chk=()=>{if(signal&&signal.aborted)throw{code:'cancelled'}};
    for(const b of blobs){
      chk();progress&&progress(++step,total);
      await worker.setParameters({tessedit_pageseg_mode:'3'});
      let rot=0,a=await prep(b,1500,0),r1=await worker.recognize(a);
      if(score(r1.data.text)<40){
        let best=score(r1.data.text);
        for(const r of [90,270,180]){chk();const a2=await prep(b,1500,r),r2=await worker.recognize(a2),sc=score(r2.data.text);if(sc>best+10){best=sc;rot=r;a=a2;r1=r2}}
      }
      // 1) pagrindinis skaitymas + atskirų laukų perskaitymas
      let text=r1.data.text,zones={};
      if(SIGNAL_RE.test(text)){chk();const p0=parse(text),need=new Set(['A','D3']);if(!p0.engine_cc)need.add('P1');if(!p0.power_kw)need.add('P2');if(!p0.fuel)need.add('P3');if(!p0.year)need.add('B');if(!p0.make)need.add('D1');try{zones=await zonal(worker,a,[r1.data],need)}catch(e){if(e&&e.code==='cancelled')throw e}}
      if(!votes.length&&(nearVin(text)||findVin(text))){chk();const v=await vinCheck(worker,a,{text,lines:r1.data.lines});if(v)votes.push(v)}
      runs.push({text,zones});
      // 2) antras skaitymas kitu masteliu balsavimui
      chk();progress&&progress(++step,total);
      const a3=await prep(b,1800,rot);
      await worker.setParameters({tessedit_pageseg_mode:'3'});
      const r3=await worker.recognize(a3);
      let z3={};
      {const zf=runs[runs.length-1].zones||{},need=new Set();if(!zf.D3)need.add('D3');if(!zf.A)need.add('A');
       if(need.size&&SIGNAL_RE.test(r3.data.text)){chk();try{z3=await zonal(worker,a3,[r3.data],need)}catch(e){if(e&&e.code==='cancelled')throw e}}}
      runs.push({text:r3.data.text,zones:z3});
      if(!votes.length&&(nearVin(r3.data.text)||findVin(r3.data.text))){const v=await vinCheck(worker,a3,{text:r3.data.text,lines:r3.data.lines});if(v)votes.push(v)}
      // 3) silpnas rezultatas: dar vienas skaitymas pilna raiška
      {
        chk();progress&&progress(++step,total);const a4=await prep(b,2400,rot);await worker.setParameters({tessedit_pageseg_mode:'3'});
        runs.push({text:(await worker.recognize(binarize(a4))).data.text,zones:{}});
      }
      // trūksta svarbių laukų: dar vienas lėtesnis, bet kruopštesnis skaitymas
      {const all=runs.map(r=>parse(r.text)),z=Object.assign({},...runs.map(r=>r.zones||{}));
       const has=k=>all.some(o=>o[k]);
       if(all.some(o=>o.type==='registration')&&(!has('engine_cc')&&!z.P1||!has('year')&&!z.B||!has('plate')&&!z.A)){
         chk();progress&&progress(step,total+1);const a5=await prep(b,0,rot);await worker.setParameters({tessedit_pageseg_mode:'11'});
         runs.push({text:(await worker.recognize(binarize(a5))).data.text,zones:{}});
       }}
    }
    return{runs,vote:votes[0]||null};
  });
}
async function readVin(blobs,signal){
  return withWorker(signal,async worker=>{
    const all=[];
    for(const b of blobs){
      const a=await prep(b);
      await worker.setParameters({tessedit_pageseg_mode:'11'});
      const r1=await worker.recognize(a);
      const v=await vinCheck(worker,a,{text:r1.data.text,lines:r1.data.lines});
      if(v)all.push(v);
    }
    all.sort((x,y)=>y.agree-x.agree);return all[0]||null;
  });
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
      if(tk[i].length===18||tk[i].length===19){for(const k of [1,2]){const c=fix(tk[i].slice(k,k+17));if(c.length===17&&ok(c)&&tk[i].length-k===17)return c}}
      if(i+1<tk.length&&tk[i].length>=3&&tk[i+1].length>=3&&tk[i].length+tk[i+1].length===17&&/\d/.test(tk[i])&&/\d/.test(tk[i+1])&&ok(fix(tk[i]+tk[i+1])))return fix(tk[i]+tk[i+1]);
    }
  }
  return '';
}
const FUEL={benz:'Benzinas',dyz:'Dyzelinas',dizel:'Dyzelinas',diesel:'Dyzelinas',petrol:'Benzinas',elektr:'Elektra',hibr:'Hibridas',dujos:'Dujos',lpg:'Dujos'};
function field(t,code,pat){const m=t.match(new RegExp('(?:^|[^A-Za-z0-9])'+code+'\\s*[.:)\\-]?\\s*'+pat,'im'));return m?m[1].trim():''}

const MAKES=['Volvo','BMW','Audi','Volkswagen','Opel','Ford','Toyota','Honda','Mercedes-Benz','Škoda','Renault','Peugeot','Citroën','Fiat','Nissan','Mazda','Hyundai','Kia','Seat','Saab','Lexus','Subaru','Suzuki','Mitsubishi','Mini','Land Rover','Jaguar','Porsche','Dacia','Chevrolet','Chrysler','Jeep','Alfa Romeo','Lancia','Smart'];
const WMI={YV1:'Volvo',YV4:'Volvo',YV2:'Volvo',WBA:'BMW',WBS:'BMW',WBY:'BMW',WAU:'Audi',WUA:'Audi',WVW:'Volkswagen',WV1:'Volkswagen',WV2:'Volkswagen',WVG:'Volkswagen',W0L:'Opel',W0V:'Opel',WF0:'Ford',WDB:'Mercedes-Benz',WDD:'Mercedes-Benz',WDC:'Mercedes-Benz',WDF:'Mercedes-Benz',TMB:'Škoda',VF1:'Renault',VF3:'Peugeot',VF7:'Citroën',ZFA:'Fiat',VSS:'Seat',JHM:'Honda',JTD:'Toyota',SB1:'Toyota',JN1:'Nissan',JMZ:'Mazda',KMH:'Hyundai',KNA:'Kia',KND:'Kia',YS3:'Saab',SAL:'Land Rover',SAJ:'Jaguar',WP0:'Porsche',UU1:'Dacia',VNK:'Toyota',JF1:'Subaru',TSM:'Suzuki'};
const lev=(a,b)=>{const m=[...Array(a.length+1)].map((_,i)=>[i,...Array(b.length).fill(0)]);for(let j=1;j<=b.length;j++)m[0][j]=j;for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++)m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return m[a.length][b.length]};
function makeOf(raw,vin){
  const toks=String(raw||'').toLowerCase().replace(/[^a-ząčęėįšųūž\- ]/g,' ').split(/\s+/).filter(x=>x.length>=3);
  for(const mk of MAKES){const n=mk.toLowerCase().replace(/[^a-zšë]/g,'');for(const tk of toks){if(lev(tk,n)<=(n.length>=5?1:0))return mk}}
  return (vin&&WMI[vin.slice(0,3)])||'';
}
const COLORS=[['mėlyn','Mėlyna'],['juod','Juoda'],['balt','Balta'],['pilk','Pilka'],['raudon','Raudona'],['žal','Žalia'],['sidabr','Sidabrinė'],['geltoni','Geltona'],['rud','Ruda'],['violet','Violetinė'],['oranž','Oranžinė']];
function parse(text){
  const t=text.replace(/\r/g,'');
  const low=t.toLowerCase();
  const vin=findVin(t);
  const noVin=vin?t.toUpperCase().replace(/[^A-Z0-9\n ]/g,' ').split(vin).join(' '):t.toUpperCase();
  const pm=noVin.match(/\b([A-Z]{3})\s?-?\s?(\d{3})\b/);
  const plate=pm?pm[1]+pm[2]:'';
  const ds=dates(t);
  const r={type:'other',plate,make:'',model:'',year:'',vin,engine_cc:'',power_kw:'',fuel:'',color:'',valid_until:'',date:'',odometer_km:null,total_eur:null,title:'',parts:'',note:''};
  const isReg=/registracij\w*\s+liudijim|liudijimas|regitra|registration\s+cert|\bD\s?[.,]\s?[13]\b/i.test(t)||(vin&&(/\bP\s?[.,]\s?[123]\b|dyzel|benzin|\bEURO\s?\d|\b[DFJGKS][.,]\s?\d\b/i.test(t)||!/čekis|kvitas|sąskait|saskait|pvm|iš viso|is viso|apžiūr|apziur|draud|polis/i.test(t)));
  if(isReg){
    r.type='registration';
    const al=t.match(/(?:^|\n)[^\S\n]*A[^\S\n]+(\S+)(?:[^\S\n]+(\S+))?/);
    r.plate='';
    if(al){for(const c of [al[1]+(al[2]||''),al[1]]){const x=c.toUpperCase().replace(/[^A-Z0-9]/g,'');if(/^[A-Z]{3}\d{3}$/.test(x)||/^[A-Z]{2}\d{3}$/.test(x)){r.plate=x;break}}}
    const d1=field(t,'D\\s?\\.?\\s?1(?!\\d)','([A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž][A-Za-zĄČĘĖĮŠŲŪŽąčęėįšųūž0-9\\- ]{1,20})');
    r.make=makeOf(d1,vin)||makeOf(low,vin);
    r.model=field(t,'D\\s?\\.?\\s?3(?!\\d)','([A-Za-z0-9ĄČĘĖĮŠŲŪŽąčęėįšųūž][A-Za-z0-9ĄČĘĖĮŠŲŪŽąčęėįšųūž\\- ]{0,20})').replace(/\s+/g,' ').trim();
    r.engine_cc=field(t,'P\\s?\\.?\\s?1(?!\\d)','(\\d{3,5})')||(t.match(/P\s?\.\s*\n\s*(\d{3,4})\b/)||[])[1]||'';
    r.power_kw=field(t,'P\\s?\\.?\\s?2(?!\\d)','(\\d{2,3})')||'';
    for(const k in FUEL)if(low.includes(k)){r.fuel=FUEL[k];break}
    for(const[k,v]of COLORS)if(low.includes(k)){r.color=v;break}
    const b=field(t,'B','(\\d{1,2}[.\\-/]\\d{1,2}[.\\-/]\\d{4}|\\d{4}[.\\-/]\\d{1,2}[.\\-/]\\d{1,2})');
    r.year='';
    for(const line of t.split('\n')){const dl=dates(line);if(dl.length>=2){r.year=dl[0].d.slice(0,4);break}}
    if(!r.year){const by=b&&b.match(/\d{4}/);r.year=by?by[0]:''}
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
function zoneObj(z){
  const o={};if(!z)return o;
  if(z.A)o.plate=z.A.v;
  if(z.D1){const m=makeOf(z.D1.v,'');if(m)o.make=m}
  if(z.D3)o.model=z.D3.v;
  if(z.P1)o.engine_cc=z.P1.v;
  if(z.P2)o.power_kw=z.P2.v;
  if(z.P3){const f=z.P3.v.toLowerCase();for(const k in FUEL)if(f.startsWith(k)){o.fuel=FUEL[k];break}}
  if(z.R){const c=z.R.v.toLowerCase();for(const[k,val]of COLORS)if(c.startsWith(k)){o.color=val;break}}
  if(z.B)o.year=z.B.v.slice(0,4);
  if(z.D1||z.D3||z.P1)o.type='registration';
  return o;
}
const PLATE_OK=x=>/^[A-Z]{3}\d{3}$/.test(x)||/^[A-Z]{2}\d{3}$/.test(x)||/^[A-Z]{1,2}\d{4,5}$/.test(x);
const MODEL_OK=x=>/^[A-Z0-9][A-Z0-9 \-]{0,15}$/.test(x)&&/\d|^[A-Z]{2,}$/.test(x)&&!/\dO|O\d/.test(x);
const LABELS={plate:'valstybinis numeris',make:'markė',model:'modelis',year:'metai',engine_cc:'variklis',power_kw:'galia',fuel:'kuras',color:'spalva',valid_until:'galiojimo data',date:'data',total_eur:'suma',odometer_km:'rida'};
window.localOcr=async(blobs,signal,progress)=>{
  const {runs,vote:v}=await readText(blobs,signal,progress);
  const zo=runs.map(r=>zoneObj(r.zones));
  const objs=[...runs.map(r=>parse(r.text)),...zo,...zo];
  const conf={};
  const pick=(key,valid=()=>true)=>{const n=new Map();objs.forEach((o,i)=>{const x=o[key];if(x===null||x===undefined||x===''||!valid(x))return;const k=JSON.stringify(x);const e=n.get(k)||{c:0,first:i,x};e.c++;n.set(k,e)});const best=[...n.values()].sort((a,b)=>b.c-a.c||a.first-b.first)[0];conf[key]=best?best.c:0;return best?best.x:''};
  const types=objs.map(o=>o.type).filter(Boolean);
  const o={type:types.includes('registration')?'registration':pick('type')||'other'};
  for(const k of ['make','year','vin','engine_cc','power_kw','fuel','color','valid_until','date','title','parts','note'])o[k]=pick(k);
  o.plate=pick('plate',PLATE_OK);
  {const kn=objs.some(x=>x.vin&&WMI[x.vin.slice(0,3)]);if(kn)o.vin=pick('vin',x=>!!WMI[x.slice(0,3)])}
  o.model=pick('model',MODEL_OK);
  o.odometer_km=pick('odometer_km')||null;o.total_eur=pick('total_eur')||null;
  if(!o.make&&o.vin)o.make=WMI[o.vin.slice(0,3)]||'';
  if(o.type!=='other')o.note='';
  o._text=runs.map(r=>r.text).join('\n');
  if(v){if(!o.vin||(v.agree>=2&&v.vin!==o.vin))o.vin=v.vin;o._vinCheck=v}
  const want=o.type==='registration'?['plate','model','year','engine_cc','power_kw','fuel','color']:o.type==='invoice'?['date','total_eur','odometer_km']:['valid_until','odometer_km'];
  o._unsureKeys=want.filter(k=>conf[k]<2||(k==='plate'&&o.type==='registration'));o._unsure=o._unsureKeys.map(k=>LABELS[k]);
  return o;
};
window.localVin=async(blobs,signal)=>{const v=await readVin(blobs,signal);if(!v)return null;return{...v,make:WMI[v.vin.slice(0,3)]||''}};
window.__ocrParse=parse;
})();

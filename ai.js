// Nebūtinas AI raktas (Gemini arba Claude) tikslesniam skaitymui ir duomenims pagal modelį. Raktas saugomas tik šiame įrenginyje.
(()=>{
const KEY='serviso-ai';
const cfg=(()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}})();
function parseJson(t){
  try{return JSON.parse(t)}catch(e){}
  const m=t.match(/```(?:json)?\s*([\s\S]*?)```/);if(m){try{return JSON.parse(m[1])}catch(e){}}
  const a=t.indexOf('{'),b=t.lastIndexOf('}');if(a>=0&&b>a){try{return JSON.parse(t.slice(a,b+1))}catch(e){}}
  throw{code:'invalid_json',text:t};
}
const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=()=>no({code:'image_rejected'});r.readAsDataURL(blob)});
const httpErr=s=>s===429?{code:'rate_limited'}:(s===400||s===401||s===403)?{code:'bad_key'}:{code:'upstream_error'};
async function gemini(prompt,{images=[],signal,webSearch}={}){
  if(webSearch)prompt+='\n\nNOTE: web search is not available to you. Use your own knowledge of the manufacturer specifications only where you are confident, leave other fields "", set confidence honestly, and put "sources": [] unless you know the official manual URL.';
  const parts=[{text:prompt}];
  for(const im of [].concat(images||[]))parts.push({inline_data:{mime_type:im.type||'image/jpeg',data:await b64(im)}});
  const models=cfg.model?[cfg.model]:['gemini-3.6-flash','gemini-3.5-flash-lite','gemini-2.5-flash'];
  for(const m of models){
    let r;
    try{r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(m)+':generateContent',{method:'POST',signal,headers:{'Content-Type':'application/json','x-goog-api-key':cfg.key},body:JSON.stringify({contents:[{role:'user',parts}],generationConfig:{temperature:0.1}})})}
    catch(e){if(signal&&signal.aborted)throw{code:'cancelled'};throw{code:'upstream_error'}}
    if(r.status===404)continue;
    if(!r.ok)throw httpErr(r.status);
    const j=await r.json();
    const t=((j.candidates&&j.candidates[0]&&j.candidates[0].content&&j.candidates[0].content.parts)||[]).map(p=>p.text||'').join('');
    if(!t)throw{code:'empty_completion'};
    return t;
  }
  throw{code:'bad_model'};
}
async function claudeApi(prompt,{images=[],signal,webSearch}={}){
  const content=[];
  for(const im of [].concat(images||[]))content.push({type:'image',source:{type:'base64',media_type:im.type||'image/jpeg',data:await b64(im)}});
  content.push({type:'text',text:prompt});
  const body={model:cfg.model||'claude-sonnet-5-5',max_tokens:2000,messages:[{role:'user',content}]};
  if(webSearch)body.tools=[{type:'web_search_20250305',name:'web_search',max_uses:5}];
  let r;
  try{r=await fetch('https://api.anthropic.com/v1/messages',{method:'POST',signal,headers:{'content-type':'application/json','x-api-key':cfg.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},body:JSON.stringify(body)})}
  catch(e){if(signal&&signal.aborted)throw{code:'cancelled'};throw{code:'upstream_error'}}
  if(r.status===404)throw{code:'bad_model'};
  if(!r.ok)throw httpErr(r.status);
  const j=await r.json();
  const t=(j.content||[]).filter(c=>c.type==='text').map(c=>c.text).join('\n');
  if(!t)throw{code:'empty_completion'};
  return t;
}
window.aiSample=null;
if(cfg.key&&(cfg.provider==='gemini'||cfg.provider==='claude')){
  const call=cfg.provider==='claude'?claudeApi:gemini;
  const text=i=>typeof i==='string'?i:i.map(m=>m.content).join('\n\n');
  const f=async(input,o={})=>({text:await call(text(input),o)});
  f.json=async(input,o={})=>parseJson(await call(text(input),o));
  f.limits=async()=>({images:{maxCount:3},webSearch:true});
  f.provider=cfg.provider;
  window.aiSample=f;
}

// ---- pagalba: kaip įsidiegti programėlę ir kaip gauti AI raktą ----
let installEvt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvt=e});
function el(tag,attrs,...kids){const e=document.createElement(tag);for(const[k,v]of Object.entries(attrs||{})){if(k.startsWith('on'))e[k]=v;else if(v!=null)e.setAttribute(k,v)}e.append(...kids.flat().filter(x=>x!=null&&x!==false));return e}
const steps=(...li)=>el('ol',{style:'margin:0;padding-left:22px;display:flex;flex-direction:column;gap:6px'},li.map(x=>el('li',{},...[].concat(x))));
const link=(href,text)=>el('a',{href,target:'_blank',rel:'noopener',style:'color:var(--accent);font-weight:600'},text||href.replace(/^https:\/\//,''));
const sec=(title,...kids)=>el('section',{style:'padding:12px;gap:8px'},el('h3',{style:'font-size:18px'},title),...kids);
const note=t=>el('p',{class:'mute',style:'margin:0'},t);
window.aiHelp=(focus)=>{
  const d=document.getElementById('dlg');
  const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),android=/Android/.test(ua);
  const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  const iphone=sec('📱 iPhone',steps(['Atidarykite šią svetainę naršyklėje ',el('b',{},'Safari'),'.'],['Apačioje paspauskite ',el('b',{},'Bendrinti'),' (kvadratas su rodykle į viršų).'],['Slinkite žemyn ir pasirinkite ',el('b',{},'„Į pradžios ekraną“'),' („Add to Home Screen“).'],['Paspauskite ',el('b',{},'„Pridėti“'),'. Ekrane atsiras piktograma „Knygelė“.']));
  const andr=sec('🤖 Android',installEvt?el('div',{},el('button',{type:'button',class:'p',onclick:async()=>{try{installEvt.prompt();await installEvt.userChoice}catch(e){}installEvt=null;d.close()}},'Įdiegti dabar')):null,
    steps(['Atidarykite šią svetainę naršyklėje ',el('b',{},'Chrome'),'.'],['Viršuje dešinėje paspauskite ',el('b',{},'⋮'),' (trys taškai).'],['Pasirinkite ',el('b',{},'„Įdiegti programą“'),' arba ',el('b',{},'„Pridėti prie pagrindinio ekrano“'),'.'],['Patvirtinkite. Programa atsiras tarp kitų programų.']),
    note('Samsung naršyklėje: meniu ☰ → „Pridėti puslapį į“ → „Pradžios ekranas“.'));
  const install=el('div',{style:'display:flex;flex-direction:column;gap:12px'},
    el('h2',{},'1. Kaip įsidiegti programėlę'),
    installed?note('✅ Programa jau įdiegta šiame telefone.'):note('Programėlė įsidiegia tiesiai iš svetainės, be „App Store“ ar „Google Play“. Po įdiegimo ji atsidaro per visą ekraną ir veikia be interneto.'),
    ...(android?[andr,iphone]:[iphone,andr]),
    note('Visi įrašai saugomi tik jūsų telefone. Retkarčiais paspauskite „Viskas (JSON)“ apačioje, kad turėtumėte atsarginę kopiją.'));
  const keys=el('div',{id:'help_keys',style:'display:flex;flex-direction:column;gap:12px'},
    el('h2',{},'2. AI raktas (nebūtinas)'),
    note('Be rakto programa veikia pilnai: dokumentus skaito pats telefonas (nemokamai, bet mažiau tiksliai). Įvedus raktą:'),
    el('ul',{style:'margin:0;padding-left:22px'},el('li',{},'dokumentų nuotraukas skaito dirbtinis intelektas, todėl daug tiksliau (numeris, modelis, sumos);'),el('li',{},'skiltyje „Duomenys“ atsiranda mygtukas „Užpildyti pagal modelį“, kuris pats užpildo alyvą, skysčius, padangas.')),
    sec('🆓 Nemokamas raktas: Google Gemini',steps(['Atidarykite ',link('https://aistudio.google.com/apikey'),' ir prisijunkite su Google paskyra.'],['Jei paprašys, sutikite su sąlygomis.'],['Paspauskite ',el('b',{},'„Create API key“'),' (Sukurti raktą).'],['Nukopijuokite raktą (ilgas tekstas, prasideda „AIza…“).'],['Šioje programoje apačioje atidarykite ',el('b',{},'„Išmanusis režimas (AI raktas)“'),', pasirinkite „Google Gemini“, įklijuokite raktą ir paspauskite ',el('b',{},'Išsaugoti'),'.']),
      note('Svarbu: nemokamame plane Google gali naudoti siunčiamus duomenis (juos gali peržiūrėti ir žmonės), todėl dokumentų nuotraukos su vardu ir adresu keliauja į Google. Nemokamas Gemini neieško internete, todėl skysčių duomenis pateikia iš savo žinių: prieš pildydami alyvą ar skysčius patikrinkite savininko vadove. Yra dienos užklausų limitas.')),
    sec('💳 Mokamas raktas: Claude',steps(['Atidarykite ',link('https://console.anthropic.com'),' ir susikurkite paskyrą.'],['Skiltyje ',el('b',{},'Billing'),' papildykite sąskaitą (pakanka kelių eurų).'],['Skiltyje ',el('b',{},'API Keys'),' paspauskite ',el('b',{},'„Create Key“'),'.'],['Nukopijuokite raktą (prasideda „sk-ant-…“). Jis rodomas tik vieną kartą.'],['Programoje atidarykite „Išmanusis režimas (AI raktas)“, pasirinkite „Claude“, įklijuokite ir paspauskite Išsaugoti.']),
      note('Claude ieško duomenų internete ir parodo šaltinius. Viena paieška ar dokumentas kainuoja apie kelis centus.')),
    note('🔒 Raktas saugomas tik šiame telefone ir siunčiamas tik pasirinktai paslaugai. Niekam jo nesiųskite. Norėdami ištrinti, nustatymuose pasirinkite „Neįjungta“ ir paspauskite Išsaugoti.'));
  d.replaceChildren(el('div',{style:'display:flex;flex-direction:column;gap:16px'},el('div',{style:'display:flex;justify-content:space-between;align-items:center;gap:8px'},el('h2',{style:'font-size:24px'},'Pagalba'),el('button',{type:'button',onclick:()=>d.close()},'Uždaryti')),install,keys,el('div',{},el('button',{type:'button',class:'p',onclick:()=>d.close()},'Supratau'))));
  d.style.overflow='auto';if(!d.open)d.showModal();
  if(focus==='keys')setTimeout(()=>{const k=document.getElementById('help_keys');if(k)k.scrollIntoView()},50);else d.scrollTop=0;
};

let node=null;
window.aiSettings=(h,btn)=>{
  if(node)return node;
  const prov=h('select',{id:'ai_prov'},h('option',{value:''},'Neįjungta'),h('option',{value:'gemini'},'Google Gemini (nemokamas raktas)'),h('option',{value:'claude'},'Claude (mokamas raktas)'));
  prov.value=cfg.provider||'';
  const key=h('input',{id:'ai_key',type:'password',autocomplete:'off',placeholder:'API raktas'});key.value=cfg.key||'';
  const model=h('input',{id:'ai_model',placeholder:'Modelis (nebūtina)'});model.value=cfg.model||'';
  const info=h('div',{class:'mute'});
  const upd=()=>{info.textContent=prov.value==='gemini'?'Nemokamą raktą gausite aistudio.google.com („Get API key“). Nemokamame plane Google gali naudoti siunčiamus duomenis, juos gali peržiūrėti ir žmonės, todėl dokumentų nuotraukos su asmens duomenimis keliauja į Google. Gemini nemokamai neieško internete, todėl skysčių duomenis pateikia iš savo žinių: būtinai patikrinkite.':prov.value==='claude'?'Mokamas raktas iš console.anthropic.com. Ieško internete ir parodo šaltinius. Kaina apie kelis centus už dokumentą ar paiešką, moka rakto savininkas.':'Be rakto dokumentus skaito pats telefonas (nemokamai, bet mažiau tiksliai). Įvedus raktą skaitymas tampa tikslesnis ir atsiranda „Užpildyti pagal modelį“.'};
  prov.onchange=upd;upd();
  const save=btn('Išsaugoti',()=>{try{if(prov.value&&key.value.trim())localStorage.setItem(KEY,JSON.stringify({provider:prov.value,key:key.value.trim(),model:model.value.trim()}));else localStorage.removeItem(KEY)}catch(e){}location.reload()},'p');
  node=h('details',{},h('summary',{},'Išmanusis režimas (AI raktas)'+(window.aiSample?' · įjungtas':'')),
    h('div',{style:'display:flex;flex-direction:column;gap:8px;margin-top:8px'},h('label',{},'Paslauga',prov),h('label',{},'Raktas',key),h('label',{},'Modelis',model),info,h('p',{class:'mute'},'Raktas saugomas tik šiame įrenginyje ir siunčiamas tik pasirinktai paslaugai.'),h('div',{class:'row'},save,h('button',{type:'button',onclick:()=>window.aiHelp('keys')},'Kaip gauti raktą?'))));
  return node;
};
})();

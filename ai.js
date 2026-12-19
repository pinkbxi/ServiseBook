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
let node=null;
window.aiSettings=(h,btn)=>{
  if(node)return node;
  const prov=h('select',{id:'ai_prov'},h('option',{value:''},'Neįjungta'),h('option',{value:'gemini'},'Google Gemini (nemokamas raktas)'),h('option',{value:'claude'},'Claude (mokamas raktas)'));
  prov.value=cfg.provider||'';
  const key=h('input',{id:'ai_key',type:'password',autocomplete:'off',placeholder:'API raktas'});key.value=cfg.key||'';
  const model=h('input',{id:'ai_model',placeholder:'Modelis (nebūtina)'});model.value=cfg.model||'';
  const info=h('div',{class:'mute'});
  const upd=()=>{info.textContent=prov.value==='gemini'?'Nemokamą raktą gausite aistudio.google.com („Get API key“). Nemokamame plane Google gali naudoti siunčiamus duomenis, juos gali peržiūrėti ir žmonės, todėl dokumentų nuotraukos su asmens duomenimis keliauja į Google. Gemini nemokamai neieško internete, todėl skysčių duomenis pateikia iš savo žinių: būtinai patikrinkite.':prov.value==='claude'?'Mokamas raktas iš console.anthropic.com. Ieško internete ir parodo šaltinius. Kaina apie kelis centus už dokumentą ar paiešką, moka rakto savininkas.':'Be rakto dokumentus skaito pats telefonas (nemokamai, bet mažiau tiksliai), o duomenims pagal modelį atidaroma paieška.'};
  prov.onchange=upd;upd();
  const save=btn('Išsaugoti',()=>{try{if(prov.value&&key.value.trim())localStorage.setItem(KEY,JSON.stringify({provider:prov.value,key:key.value.trim(),model:model.value.trim()}));else localStorage.removeItem(KEY)}catch(e){}location.reload()},'p');
  node=h('details',{},h('summary',{},'Išmanusis režimas (AI raktas)'+(window.aiSample?' · įjungtas':'')),
    h('div',{style:'display:flex;flex-direction:column;gap:8px;margin-top:8px'},h('label',{},'Paslauga',prov),h('label',{},'Raktas',key),h('label',{},'Modelis',model),info,h('p',{class:'mute'},'Raktas saugomas tik šiame įrenginyje ir siunčiamas tik pasirinktai paslaugai.'),h('div',{},save)));
  return node;
};
})();

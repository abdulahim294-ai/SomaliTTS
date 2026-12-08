let createClient;
try {
  ({createClient}=await import("https://esm.sh/@supabase/supabase-js@2.57.4"));
} catch (primaryImportError) {
  try {
    ({createClient}=await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.57.4/+esm"));
  } catch (fallbackImportError) {
    const connection=document.getElementById("connection");
    if(connection){connection.textContent="تعذر تحميل مكتبة الاتصال";connection.title="تعذر تحميل Supabase JS من مزودي CDN. تحقق من اتصال الإنترنت أو جرّب شبكة أخرى.";}
    throw fallbackImportError;
  }
}
window.__somalittsBooted=true;
if(window.__somalittsBootTimer)clearTimeout(window.__somalittsBootTimer);
if(location.hostname.endsWith(".somalitts.pages.dev")&&location.hostname!=="somalitts.pages.dev"){location.replace("https://somalitts.pages.dev"+location.pathname+location.search+location.hash)}
const URL="https://eczhhuhwrxfuzfczycug.supabase.co",KEY="sb_publishable_NduGBJGnHbxZPOJz1eYQgg_IWDy0wRa",VB="voice-samples",AB="generated-audio",IB="voice-avatars",LIMIT=8*1024*1024,$=id=>document.getElementById(id);
const FASTAPI_BASE=(document.querySelector('meta[name="somalitts-api-base"]')?.content||"").trim().replace(/\/+$/,"");
const db=createClient(URL,KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let user,profiles=[],recorded=null,recorder=null,stream=null,recordUrl=null,avatarUrl=null;
const msg=(id,t,k="")=>{const e=$(id);e.textContent=t;e.className="status show"+(k?" "+k:"")};
const safe=s=>(s||"audio-file").normalize("NFKC").replace(/[^a-zA-Z0-9\u0600-\u06FF_-]+/g,"-").replace(/^-+|-+$/g,"").slice(0,45)||"audio-file";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function tab(t){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===t));document.querySelectorAll(".panel").forEach(p=>p.classList.toggle("active",p.id==="panel-"+t));if(t==="voices")loadVoices();if(t==="library")loadAudio()}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>tab(b.dataset.tab));

const VOICE_CATALOG=[
 {lang:"so",name:"الصومالية",voices:[["so-SO-MuuseNeural","Muuse · رجالي"],["so-SO-UbaxNeural","Ubax · نسائي"]]},
 {lang:"ar-EG",name:"العربية المصرية",voices:[["ar-EG-ShakirNeural","Shakir · رجالي"],["ar-EG-SalmaNeural","Salma · نسائي"]]},
 {lang:"ar-SA",name:"العربية السعودية",voices:[["ar-SA-HamedNeural","Hamed · رجالي"],["ar-SA-ZariyahNeural","Zariyah · نسائي"]]},
 {lang:"ar-AE",name:"العربية الإماراتية",voices:[["ar-AE-HamdanNeural","Hamdan · رجالي"],["ar-AE-FatimaNeural","Fatima · نسائي"]]},
 {lang:"ar-JO",name:"العربية الأردنية",voices:[["ar-JO-TaimNeural","Taim · رجالي"],["ar-JO-SanaNeural","Sana · نسائي"]]},
 {lang:"ar-LB",name:"العربية اللبنانية",voices:[["ar-LB-RamiNeural","Rami · رجالي"],["ar-LB-LaylaNeural","Layla · نسائي"]]},
 {lang:"ar-IQ",name:"العربية العراقية",voices:[["ar-IQ-BasselNeural","Bassel · رجالي"],["ar-IQ-RanaNeural","Rana · نسائي"]]},
 {lang:"ar-KW",name:"العربية الكويتية",voices:[["ar-KW-FahedNeural","Fahed · رجالي"],["ar-KW-NouraNeural","Noura · نسائي"]]},
 {lang:"ar-MA",name:"العربية المغربية",voices:[["ar-MA-JamalNeural","Jamal · رجالي"],["ar-MA-MounaNeural","Mouna · نسائي"]]},
 {lang:"ar-TN",name:"العربية التونسية",voices:[["ar-TN-HediNeural","Hedi · رجالي"],["ar-TN-ReemNeural","Reem · نسائي"]]},
 {lang:"ar-YE",name:"العربية اليمنية",voices:[["ar-YE-SalehNeural","Saleh · رجالي"],["ar-YE-MaryamNeural","Maryam · نسائي"]]},
 {lang:"ar-LY",name:"العربية الليبية",voices:[["ar-LY-OmarNeural","Omar · رجالي"],["ar-LY-ImanNeural","Iman · نسائي"]]},
 {lang:"ar-SY",name:"العربية السورية",voices:[["ar-SY-LaithNeural","Laith · رجالي"],["ar-SY-AmanyNeural","Amany · نسائي"]]},
 {lang:"ar-DZ",name:"العربية الجزائرية",voices:[["ar-DZ-IsmaelNeural","Ismael · رجالي"],["ar-DZ-AminaNeural","Amina · نسائي"]]},
 {lang:"ar-BH",name:"العربية البحرينية",voices:[["ar-BH-AliNeural","Ali · رجالي"],["ar-BH-LailaNeural","Laila · نسائي"]]},
 {lang:"ar-OM",name:"العربية العُمانية",voices:[["ar-OM-AbdullahNeural","Abdullah · رجالي"],["ar-OM-AyshaNeural","Aysha · نسائي"]]},
 {lang:"ar-QA",name:"العربية القطرية",voices:[["ar-QA-MoazNeural","Moaz · رجالي"],["ar-QA-AmalNeural","Amal · نسائي"]]},
 {lang:"en-US",name:"الإنجليزية الأمريكية",voices:[["en-US-GuyNeural","Guy · رجالي"],["en-US-AriaNeural","Aria · نسائي"]]},
 {lang:"en-GB",name:"الإنجليزية البريطانية",voices:[["en-GB-RyanNeural","Ryan · رجالي"],["en-GB-SoniaNeural","Sonia · نسائي"]]},
 {lang:"sw-KE",name:"السواحيلية الكينية",voices:[["sw-KE-RafikiNeural","Rafiki · رجالي"],["sw-KE-ZuriNeural","Zuri · نسائي"]]},
 {lang:"fr-FR",name:"الفرنسية",voices:[["fr-FR-HenriNeural","Henri · رجالي"],["fr-FR-DeniseNeural","Denise · نسائي"]]},
 {lang:"tr-TR",name:"التركية",voices:[["tr-TR-AhmetNeural","Ahmet · رجالي"],["tr-TR-EmelNeural","Emel · نسائي"]]},
 {lang:"hi-IN",name:"الهندية",voices:[["hi-IN-MadhurNeural","Madhur · رجالي"],["hi-IN-SwaraNeural","Swara · نسائي"]]},
 {lang:"ur-PK",name:"الأردية",voices:[["ur-PK-AsadNeural","Asad · رجالي"],["ur-PK-UzmaNeural","Uzma · نسائي"]]},
 {lang:"id-ID",name:"الإندونيسية",voices:[["id-ID-ArdiNeural","Ardi · رجالي"],["id-ID-GadisNeural","Gadis · نسائي"]]},
 {lang:"es-ES",name:"الإسبانية",voices:[["es-ES-AlvaroNeural","Alvaro · رجالي"],["es-ES-ElviraNeural","Elvira · نسائي"]]},
 {lang:"de-DE",name:"الألمانية",voices:[["de-DE-ConradNeural","Conrad · رجالي"],["de-DE-KatjaNeural","Katja · نسائي"]]},
 {lang:"pt-BR",name:"البرتغالية البرازيلية",voices:[["pt-BR-AntonioNeural","Antonio · رجالي"],["pt-BR-FranciscaNeural","Francisca · نسائي"]]},
 {lang:"ja-JP",name:"اليابانية",voices:[["ja-JP-KeitaNeural","Keita · رجالي"],["ja-JP-NanamiNeural","Nanami · نسائي"]]},
 {lang:"ko-KR",name:"الكورية",voices:[["ko-KR-InJoonNeural","InJoon · رجالي"],["ko-KR-SunHiNeural","SunHi · نسائي"]]},
 {lang:"zh-CN",name:"الصينية المبسطة",voices:[["zh-CN-YunxiNeural","Yunxi · رجالي"],["zh-CN-XiaoxiaoNeural","Xiaoxiao · نسائي"]]},
 {lang:"am-ET",name:"الأمهرية",voices:[["am-ET-AmehaNeural","Ameha · رجالي"],["am-ET-MekdesNeural","Mekdes · نسائي"]]}
].filter(v=>v.lang==="so"||v.lang.startsWith("ar-")||v.lang.startsWith("en-"));
const OMNI_LANGUAGES=[["so","Somali"],["arb","Standard Arabic"],["en","English"]];
const PERFORMANCE={
 neutral:{speed:1,pitch:0,volume:100,instruct:""},
 calm:{speed:.9,pitch:-3,volume:92,instruct:"Speak calmly, gently, and clearly, with measured pacing."},
 serious:{speed:.94,pitch:-2,volume:100,instruct:"Use a serious, confident, composed documentary narration style."},
 sad:{speed:.9,pitch:-5,volume:88,instruct:"Speak with restrained sadness and a reflective, subdued delivery."},
 cheerful:{speed:1.08,pitch:4,volume:105,instruct:"Speak warmly and cheerfully with a bright, friendly delivery."},
 energetic:{speed:1.16,pitch:5,volume:110,instruct:"Use an energetic, enthusiastic, dynamic delivery."},
 story:{speed:.96,pitch:1,volume:102,instruct:"Use expressive cinematic storytelling with natural pauses and clear emphasis."},
 whisper:{speed:.92,pitch:-8,volume:72,instruct:"Use a very soft, intimate, quiet delivery."},
 custom:{speed:1,pitch:0,volume:100,instruct:""}
};
function populateLanguages(){
 const l=$("languageSelect");l.replaceChildren();
 for(const [value,label] of [["so","الصومالية"],["ar-all","العربية — جميع اللهجات"],["en-all","الإنجليزية — الأمريكية والبريطانية"]])l.append(new Option(label,value));
 try{const saved=localStorage.getItem("somalitts_language");if(saved==="so"||saved==="ar-all"||saved==="en-all")l.value=saved;else if(saved?.startsWith("ar-"))l.value="ar-all";else if(saved?.startsWith("en-"))l.value="en-all"}catch{}
 populateVoices();
}
function populateVoices(){
 const lang=$("languageSelect").value,v=$("voiceSelect");v.replaceChildren();let choices=[];
 if(lang==="ar-all"||lang==="en-all"){
  const prefix=lang==="ar-all"?"ar-":"en-";
  choices=VOICE_CATALOG.filter(x=>x.lang.startsWith(prefix)).flatMap(item=>item.voices.map(([id,label])=>({id,label:item.name+" · "+label})));
 }else{
  const item=VOICE_CATALOG.find(x=>x.lang==="so")||VOICE_CATALOG[0];
  choices=item.voices.map(([id,label])=>({id,label}));
 }
 for(const choice of choices){const o=document.createElement("option");o.value=choice.id;o.textContent=choice.label;v.append(o)}
 try{const saved=localStorage.getItem("somalitts_voice_"+lang);if(saved)v.value=saved;}catch{}
 if(!v.value)v.selectedIndex=0;
}

const VOICE_COUNTRIES={"so":"الصومال","ar-EG":"مصر","ar-SA":"السعودية","ar-AE":"الإمارات","ar-JO":"الأردن","ar-LB":"لبنان","ar-IQ":"العراق","ar-KW":"الكويت","ar-MA":"المغرب","ar-TN":"تونس","ar-YE":"اليمن","ar-LY":"ليبيا","ar-SY":"سوريا","ar-DZ":"الجزائر","ar-BH":"البحرين","ar-OM":"عُمان","ar-QA":"قطر","en-US":"الولايات المتحدة","en-GB":"المملكة المتحدة","sw-KE":"كينيا","fr-FR":"فرنسا","tr-TR":"تركيا","hi-IN":"الهند","ur-PK":"باكستان","id-ID":"إندونيسيا","es-ES":"إسبانيا","de-DE":"ألمانيا","pt-BR":"البرازيل","ja-JP":"اليابان","ko-KR":"كوريا الجنوبية","zh-CN":"الصين","am-ET":"إثيوبيا"};
const VOICE_SAMPLES={"so":"Salaan. Ku soo dhowaada barnaamijkeenna. Maanta waxaan idiin haynaa sheeko xiiso leh.","ar-EG":"إزيكم؟ النهارده عندنا حكاية مهمة، وهنحكيها لكم بطريقة بسيطة وواضحة.","ar-SA":"يا هلا ومرحبا فيكم. اليوم عندنا سالفة تستاهل تسمعونها للنهاية.","ar-AE":"مرحبا الساع. اليوم بنحكي لكم قصة فيها تفاصيل تستحق نسمعها.","ar-KW":"هلا والله. شلونكم؟ اليوم عندنا سالفة حلوة بنحكيها لكم.","ar-LB":"أهلا فيكم. اليوم بدنا نحكيلكم قصة فيها تفاصيل كتير مهمة.","ar-JO":"يعطيكم العافية. اليوم بدنا نحكي قصة ونفهم شو صار فيها.","ar-SY":"أهلا وسهلا فيكم. اليوم رح نحكي حكاية ونشوف شو وراها.","ar-IQ":"شلونكم؟ اليوم عدنا سالفة مهمة ونريد نحچي تفاصيلها وياكم.","ar-MA":"السلام عليكم. لاباس عليكم؟ اليوم غادي نحكيو ليكم حكاية مميزة.","ar-TN":"عسلامة. اليوم باش نحكيلكم حكاية فيها برشا تفاصيل مهمة.","ar-DZ":"سلام عليكم. واش راكم؟ اليوم نحكيو لكم حكاية تستاهل تسمعوها.","ar-LY":"أهلا بيكم. شن أخباركم؟ اليوم بنحكوا لكم حكاية مهمة.","ar-YE":"مرحبا بكم. كيف حالكم؟ اليوم بنحكي لكم قصة جميلة.","ar-BH":"هلا والله فيكم. شخباركم؟ اليوم بنقول لكم سالفة مميزة.","ar-OM":"مرحبا الساع. كيف حالكم؟ اليوم بنحكي لكم قصة تستحق المتابعة.","ar-QA":"هلا وغلا. اليوم بنشارك معاكم قصة فيها تفاصيل مهمة.","en-US":"Welcome. Today, we have a story worth hearing until the very end.","en-GB":"Welcome. Today, we explore a story worth listening to.","sw-KE":"Karibu. Leo tuna hadithi muhimu ya kusikiliza.","fr-FR":"Bonjour et bienvenue. Aujourd'hui, nous découvrons une histoire remarquable.","tr-TR":"Merhaba. Bugün dinlemeye değer bir hikâyeyi keşfediyoruz.","hi-IN":"नमस्कार। आज हम एक दिलचस्प कहानी सुनेंगे।","ur-PK":"خوش آمدید۔ آج ہم ایک دلچسپ کہانی سنیں گے۔","es-ES":"Bienvenidos. Hoy descubriremos una historia fascinante.","de-DE":"Willkommen. Heute entdecken wir eine bemerkenswerte Geschichte.","pt-BR":"Bem-vindos. Hoje vamos conhecer uma história fascinante.","ja-JP":"こんにちは。今日は興味深い物語をご紹介します。","ko-KR":"안녕하세요. 오늘은 흥미로운 이야기를 들려드리겠습니다.","zh-CN":"大家好。今天我们来听一个值得关注的故事。","am-ET":"እንኳን ደህና መጡ። ዛሬ አስደሳች ታሪክ እናቀርባለን።"};
let activeVoice=null,previewBlobUrl=null;

let recordedHumanSamples=[];
function recordedGenderName(g){return g==="male"?"ذكر":g==="female"?"أنثى":"غير موثق"}
function renderRecordedSamples(){
 const root=$("recordedVoiceCards");if(!root)return;
 const q=($("recordedSearch")?.value||"").trim().toLowerCase();
 const lang=$("recordedLanguage")?.value||"all";
 const gender=$("recordedGender")?.value||"all";
 const list=recordedHumanSamples.filter(s=>(lang==="all"||s.language===lang)&&(gender==="all"||s.gender===gender)&&(!q||[s.id,s.speaker,s.language,s.text,s.source].join(" ").toLowerCase().includes(q)));
 root.replaceChildren();
 $("recordedTotal").textContent=recordedHumanSamples.length+" عينة";
 if(!list.length){root.innerHTML='<div class="empty">لا توجد عينات تطابق الفلاتر الحالية.</div>';return}
 for(const sample of list){
  const card=document.createElement("article");card.className="recorded-card";
  const head=document.createElement("div");head.className="recorded-card-head";
  const avatar=document.createElement("div");avatar.className="recorded-avatar";avatar.textContent=sample.gender==="male"?"♂":sample.gender==="female"?"♀":"♫";
  const info=document.createElement("div");
  const title=document.createElement("div");title.className="recorded-card-title";title.textContent=sample.speaker?"متحدث "+sample.speaker:"تسجيل "+sample.id;
  const sub=document.createElement("div");sub.className="recorded-card-sub";sub.textContent=sample.language+" · "+recordedGenderName(sample.gender);
  info.append(title,sub);head.append(avatar,info);
  const tags=document.createElement("div");tags.className="recorded-tags";
  const real=document.createElement("span");real.className="recorded-tag real";real.textContent="تسجيل بشري";
  const license=document.createElement("span");license.className="recorded-tag";license.textContent="CC BY 4.0";
  const source=document.createElement("span");source.className="recorded-tag";source.textContent=sample.source.split("·")[0].trim();
  tags.append(real,license,source);
  const transcript=document.createElement("div");transcript.className="recorded-transcript";transcript.dir=sample.language==="الإنجليزية"?"ltr":"auto";transcript.textContent=sample.text||"لا يتوفر تفريغ نصي لهذه العينة.";
  const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.src=sample.audio_url;audio.setAttribute("aria-label","تشغيل تسجيل بشري "+sample.id);
  const foot=document.createElement("div");foot.className="recorded-card-foot";
  const origin=document.createElement("span");origin.textContent=sample.speaker?"معرّف متحدث مجهول":"رقم عينة: "+sample.id;
  const link=document.createElement("a");link.href=sample.source_url;link.target="_blank";link.rel="noopener noreferrer";link.textContent="المصدر والترخيص ↗";
  foot.append(origin,link);card.append(head,tags,transcript,audio,foot);root.append(card);
 }
}
function initRecordedFilters(){
 ["recordedSearch","recordedLanguage","recordedGender"].forEach(id=>{const el=$(id);if(el)el.addEventListener(id==="recordedSearch"?"input":"change",renderRecordedSamples)});
}
async function loadHumanVoiceSamples(){
 const status=$("recordedVoiceStatus");if(!status)return;
 status.textContent="جارٍ جلب تسجيلات بشرية من مجموعات البيانات المفتوحة…";status.classList.remove("error");
 try{
  const {data,error}=await db.functions.invoke("voice-samples",{body:{}});
  if(error)throw error;
  if(!Array.isArray(data?.samples))throw Error(data?.error||"لم تُرجع خدمة العينات قائمة صالحة.");
  recordedHumanSamples=data.samples.filter(s=>s.audio_url&&s.source_url&&s.text);
  renderRecordedSamples();
  status.textContent="تم تحميل "+recordedHumanSamples.length+" عينة مسجلة من مصادر مفتوحة. التسجيلات البشرية هنا للاستماع فقط؛ اختيار صوت للتوليد يتم من قسم أصوات Neural أو مكتبتك المستنسخة.";
 }catch(e){
  status.classList.add("error");
  status.textContent="تعذر تحميل العينات الآن: "+(e.message||e)+". لم نستبدلها بأصوات مولدة أو عينات وهمية. أعد تحميل الصفحة لاحقاً.";
  $("recordedVoiceCards").innerHTML='<div class="empty">لم يتم تحميل التسجيلات البشرية. لا توجد معاينات اصطناعية بديلة معروضة على أنها تسجيلات حقيقية.</div>';
 }
}

function voiceInfo(item,id,index){const gender=index%2===0?"male":"female",name=id.split("-").slice(-1)[0].replace("Neural","");return {id,name,gender,country:VOICE_COUNTRIES[item.lang]||item.name,language:item.name,locale:item.lang,description:gender==="male"?"صوت قياسي رجالي. اختبر وضوح الحروف، ثبات النبرة، وسرعة القراءة في المعاينة.":"صوت قياسي نسائي. اختبر وضوح الحروف، ثبات النبرة، وسرعة القراءة في المعاينة."}}
function allVoiceItems(){return VOICE_CATALOG.flatMap(item=>item.voices.map((v,i)=>({item,...voiceInfo(item,v[0],i)})))}
function voiceDefaultSample(v){if(VOICE_SAMPLES[v.locale])return VOICE_SAMPLES[v.locale];if(v.locale.startsWith("ar-"))return "مرحباً بكم. في هذه التجربة نستمع إلى وضوح الصوت وطريقة نطقه للجمل العربية.";return "Hello. Welcome to this short voice preview. Listen for clear pronunciation and natural pacing.";}
function setActiveVoice(v){activeVoice=v;$("voicePreviewName").textContent=v.name+" · "+(v.gender==="male"?"رجالي":"نسائي");$("voicePreviewMeta").textContent=v.country+" · "+v.language+" · "+v.locale+" — "+v.description+" الاستخدامات التي يستحق اختبارها: السرد والوثائقي والتعليم والمقدمات. هذا اقتراح تحريري وليس حكماً على جودة الصوت أو قدرته العاطفية.";const fav=getVoiceFavorites().includes(v.id);$("voiceFavoriteBtn").textContent=fav?"★ في المفضلة":"☆ أضف للمفضلة";const sample=VOICE_SAMPLES[v.locale]||voiceDefaultSample(v);$("voicePreviewText").value=sample;$("voicePreviewText").dir=/^(ar|ur|fa)/.test(v.locale)?"rtl":"auto";}
function getVoiceFavorites(){try{return JSON.parse(localStorage.getItem("somalitts_voice_favorites")||"[]")}catch{return []}}
function renderVoiceCatalog(){
 const root=$("voiceCatalogCards");if(!root)return;
 const q=$("voiceSearch").value.trim().toLowerCase(),gender=$("voiceGenderFilter").value,base=$("voiceBaseLanguage").value,locale=$("voiceLangFilter").value,favs=getVoiceFavorites();
 const all=allVoiceItems();
 const filtered=all.filter(v=>{
  const baseOk=base==="all"||(base==="ar"&&v.locale.startsWith("ar-"))||(base==="so"&&v.locale==="so")||(base==="en"&&v.locale.startsWith("en-"));
  return baseOk&&(gender==="all"||v.gender===gender)&&(locale==="all"||v.locale===locale)&&(!q||[v.name,v.country,v.language,v.id].join(" ").toLowerCase().includes(q));
 });
 root.replaceChildren();
 const count=document.getElementById("voiceCatalogCount");if(count)count.textContent="تم العثور على "+filtered.length+" صوت";
 if(!filtered.length){root.innerHTML='<div class="empty">لا توجد أصوات تطابق هذه الفلاتر. غيّر اللغة أو الجنس أو اللهجة.</div>';return}
 for(const v of filtered){
  const card=document.createElement("article");card.className="card voice-card";
  const top=document.createElement("div");top.className="voice-card-top";
  const avatar=document.createElement("div");avatar.className="voice-avatar";avatar.textContent=v.gender==="male"?"♂":"♀";
  const info=document.createElement("div");
  const nm=document.createElement("div");nm.className="voice-card-name";nm.textContent=v.name;
  const meta=document.createElement("div");meta.className="voice-card-meta";meta.textContent=v.country+" · "+v.language;
  info.append(nm,meta);top.append(avatar,info);
  const tags=document.createElement("div");tags.className="voice-tags";
  for(const tag of [v.gender==="male"?"ذكر":"أنثى","Microsoft Neural",v.locale]){const t=document.createElement("span");t.className="voice-tag";t.textContent=tag;tags.append(t)}
  const desc=document.createElement("div");desc.className="voice-card-desc";desc.textContent=v.description+" جرّب العينة بنفسك للحكم على النطق والملاءمة؛ لا نضع تقييماً صوتياً غير مختبَر.";
  const actions=document.createElement("div");actions.className="card-actions";
  const preview=document.createElement("button");preview.className="btn small";preview.textContent="▶ أنشئ معاينة";preview.onclick=()=>previewVoiceCard(v,card,preview);
  const choose=document.createElement("button");choose.className="btn primary small";choose.textContent="اختيار هذا الصوت";choose.onclick=()=>chooseVoice(v);
  const fav=document.createElement("button");fav.className="btn small";fav.textContent=favs.includes(v.id)?"★":"☆";fav.title="إضافة إلى المفضلة";fav.onclick=()=>toggleVoiceFavorite(v);
  actions.append(preview,choose,fav);
  const audio=document.createElement("audio");audio.controls=true;audio.preload="none";audio.className="voice-card-audio";audio.hidden=true;
  const status=document.createElement("div");status.className="hint voice-card-status";status.setAttribute("role","status");status.textContent="اضغط «أنشئ معاينة» لسماع هذا الصوت.";
  card.append(top,tags,desc,actions,audio,status);root.append(card);
 }
}
async function previewVoiceCard(v,card,button){
 const audio=card.querySelector("audio"),status=card.querySelector(".voice-card-status");
 if(card.dataset.audioReady==="true"){
  try{await audio.play();status.textContent="يتم تشغيل عينة "+v.name+"."}catch(e){status.textContent="العينة جاهزة؛ اضغط زر التشغيل في مشغل الصوت أسفل البطاقة."}
  return;
 }
 button.disabled=true;button.textContent="جارٍ تجهيز العينة…";status.textContent="نحوّل جملة قصيرة إلى صوت "+v.name+"…";
 try{
  const sample=voiceDefaultSample(v);
  const blob=await edgeTTS(sample,v.id,{rate:0,pitch:0,volume:0});
  if(card.dataset.audioUrl)URL.revokeObjectURL(card.dataset.audioUrl);
  const url=URL.createObjectURL(blob);card.dataset.audioUrl=url;audio.src=url;audio.hidden=false;audio.load();card.dataset.audioReady="true";
  button.textContent="▶ تشغيل العينة";status.textContent="تم تجهيز العينة. اضغط الزر مرة أخرى لتشغيلها، أو استخدم مشغل الصوت.";
 }catch(e){status.textContent="تعذر إنشاء العينة: "+(e.message||e);button.textContent="حاول مرة أخرى"}
 finally{button.disabled=false}
}
function chooseVoice(v){$("engine").value="edge";$("engine").dispatchEvent(new Event("change"));const base=v.locale==="so"?"so":v.locale.startsWith("ar-")?"ar-all":"en-all";$("languageSelect").value=base;populateVoices();$("voiceSelect").value=v.id;try{localStorage.setItem("somalitts_language",base);localStorage.setItem("somalitts_voice_"+base,v.id)}catch{}setActiveVoice(v);tab("generate");$("voicePreviewStatus").textContent="تم اختيار "+v.name+" · "+v.country}
function toggleVoiceFavorite(v){let a=getVoiceFavorites();a=a.includes(v.id)?a.filter(x=>x!==v.id):[...a,v.id];try{localStorage.setItem("somalitts_voice_favorites",JSON.stringify(a))}catch{}if(activeVoice?.id===v.id)$("voiceFavoriteBtn").textContent=a.includes(v.id)?"★ في المفضلة":"☆ أضف للمفضلة";renderVoiceCatalog()}
async function previewSelectedVoice(){if(!activeVoice)return;const btn=$("voicePreviewBtn"),text=$("voicePreviewText").value.trim()||voiceDefaultSample(activeVoice);if(text.length>450){$("voicePreviewStatus").textContent="للمعاينة استخدم 450 حرفاً أو أقل.";return}btn.disabled=true;$("voicePreviewStatus").textContent="جارٍ إنشاء معاينة قصيرة…";try{const blob=await edgeTTS(text,activeVoice.id,{rate:0,pitch:0,volume:0});if(previewBlobUrl)URL.revokeObjectURL(previewBlobUrl);previewBlobUrl=URL.createObjectURL(blob);const player=$("voicePreviewPlayer");player.src=previewBlobUrl;player.load();$("voicePreviewStatus").textContent="المعاينة جاهزة. اضغط زر التشغيل داخل مشغل الصوت. لم يتم حفظها."}catch(e){$("voicePreviewStatus").textContent="تعذر إنشاء المعاينة: "+(e.message||e)}finally{btn.disabled=false}}
function initVoiceExplorer(){const lang=$("voiceLangFilter");for(const item of VOICE_CATALOG){const o=document.createElement("option");o.value=item.lang;o.textContent=item.name;lang.append(o)}$("voiceBaseLanguage").onchange=()=>{const base=$("voiceBaseLanguage").value;lang.replaceChildren(new Option("كل اللهجات والبلدان","all"));for(const item of VOICE_CATALOG){const ok=base==="all"||(base==="ar"&&item.lang.startsWith("ar-"))||(base==="so"&&item.lang==="so")||(base==="en"&&item.lang.startsWith("en-"));if(ok)lang.append(new Option(item.name,item.lang))}renderVoiceCatalog()};$("voiceSearch").oninput=renderVoiceCatalog;$("voiceGenderFilter").onchange=renderVoiceCatalog;$("voiceLangFilter").onchange=renderVoiceCatalog;$("voicePreviewBtn").onclick=previewSelectedVoice;$("voiceUseBtn").onclick=()=>activeVoice&&chooseVoice(activeVoice);$("voiceFavoriteBtn").onclick=()=>activeVoice&&toggleVoiceFavorite(activeVoice);$("languageSelect").addEventListener("change",()=>{const id=$("voiceSelect").value,item=VOICE_CATALOG.find(x=>x.voices.some(v=>v[0]===id));if(item){const index=item.voices.findIndex(x=>x[0]===id);setActiveVoice(voiceInfo(item,id,index))}});$("voiceSelect").addEventListener("change",()=>{const id=$("voiceSelect").value,item=VOICE_CATALOG.find(x=>x.voices.some(v=>v[0]===id));if(item){const index=item.voices.findIndex(x=>x[0]===id);setActiveVoice(voiceInfo(item,id,index))}});renderVoiceCatalog();const item=VOICE_CATALOG[0];setActiveVoice(voiceInfo(item,item.voices[0][0],0))}

async function previewGeneratorVoice(){const id=$("voiceSelect").value,item=VOICE_CATALOG.find(x=>x.voices.some(v=>v[0]===id));if(!item||!id)return;const sample=VOICE_SAMPLES[item.lang]||(item.lang.startsWith("ar-")?"مرحباً بكم. هذه معاينة قصيرة للصوت العربي المختار.":"Welcome. This is a short preview of the selected voice.");const btn=$("generatorVoicePreviewBtn"),status=$("generatorVoicePreviewStatus");btn.disabled=true;status.textContent="جارٍ إنشاء معاينة للصوت…";try{const blob=await edgeTTS(sample,id,{rate:0,pitch:0,volume:0});const player=$("generatorVoicePreviewPlayer");if(player.dataset.objectUrl)URL.revokeObjectURL(player.dataset.objectUrl);const url=URL.createObjectURL(blob);player.dataset.objectUrl=url;player.src=url;player.load();await player.play();status.textContent="استمع إلى العينة، ثم غيّر الصوت إن أردت. لم يتم حفظ أي تسجيل."}catch(e){status.textContent="تعذر تشغيل المعاينة: "+(e.message||e)}finally{btn.disabled=false}}
$("generatorVoicePreviewBtn").onclick=previewGeneratorVoice;
function selectedOmniLanguage(){const selected=$("cloneLanguageSelect").value;return OMNI_LANGUAGES.find(x=>x[0]===selected)?.[1]||"Somali";}
function populateCloneLanguages(){const el=$("cloneLanguageSelect");el.replaceChildren();for(const [code,name] of OMNI_LANGUAGES){const o=document.createElement("option");o.value=code;o.textContent=name;el.append(o)}try{el.value=localStorage.getItem("somalitts_clone_language")||"so"}catch{}if(!el.value)el.value="so";}
populateCloneLanguages();
$("cloneLanguageSelect").onchange=()=>{try{localStorage.setItem("somalitts_clone_language",$("cloneLanguageSelect").value)}catch{}};
function updateControlLabels(){
 $("speedValue").textContent=Number($("speedControl").value).toFixed(2)+"×";
 $("pitchValue").textContent=Number($("pitchControl").value)+" Hz";
 $("volumeValue").textContent=$("volumeControl").value+"%";
 $("stepsValue").textContent=$("stepsControl").value;
 $("guidanceValue").textContent=Number($("guidanceControl").value).toFixed(1);
}
function applyPerformancePreset(){
 const p=PERFORMANCE[$("emotionPreset").value]||PERFORMANCE.neutral;
 $("speedControl").value=p.speed;$("pitchControl").value=p.pitch;$("volumeControl").value=p.volume;
 $("customInstruction").value=p.instruct;
 $("customInstructionWrap").hidden=$("emotionPreset").value!=="custom";
 updateControlLabels();
}
function selectedInstruction(){
 const custom=$("customInstruction").value.trim();
 if(custom)return custom;
 return (PERFORMANCE[$("emotionPreset").value]||PERFORMANCE.neutral).instruct;
}
populateLanguages();
initVoiceExplorer();
initRecordedFilters();
$("languageSelect").onchange=()=>{populateVoices();try{localStorage.setItem("somalitts_language",$("languageSelect").value)}catch{};const id=$("voiceSelect").value,item=VOICE_CATALOG.find(x=>x.voices.some(v=>v[0]===id));if(item){const index=item.voices.findIndex(x=>x[0]===id);setActiveVoice(voiceInfo(item,id,index))}};
$("voiceSelect").onchange=()=>{const id=$("voiceSelect").value;try{localStorage.setItem("somalitts_voice_"+$("languageSelect").value,id)}catch{};const item=VOICE_CATALOG.find(x=>x.voices.some(v=>v[0]===id));if(item){const index=item.voices.findIndex(x=>x[0]===id);setActiveVoice(voiceInfo(item,id,index))}};
$("emotionPreset").onchange=applyPerformancePreset;
["speedControl","pitchControl","volumeControl","stepsControl","guidanceControl"].forEach(id=>$(id).oninput=updateControlLabels);
$("engine").onchange=()=>{
 const selected=$("engine").value,clone=selected==="clone",egyptian=selected==="voicetut";
 $("cloneChoiceWrap").hidden=!clone;$("edgeVoiceWrap").hidden=clone||egyptian;$("edgeLanguageWrap").hidden=clone||egyptian;$("cloneLanguageWrap").hidden=!clone;$("voicetutVoiceWrap").hidden=!egyptian;
 $("pitchControl").disabled=clone||egyptian;$("volumeControl").disabled=clone||egyptian;
 $("pitchHint").textContent=clone?"تعديل الطبقة المستقل غير متاح في OmniVoice حالياً.":egyptian?"صوت حسن يستخدم إعدادات النموذج الداخلية؛ تعديل الطبقة غير متاح.":"رفع أو خفض طبقة الصوت في محرك Neural القياسي.";
 $("volumeHint").textContent=clone||egyptian?"مستوى الإخراج يضبطه محرك الصوت ومعالجة MP3.":"تحكم في شدة إخراج محرك Neural القياسي.";
 $("advancedCloneSettings").hidden=!clone;
};
$("engine").onchange();
applyPerformancePreset();

$("speechText").oninput=updateTextStats;
function wavHeader(samples,rate){const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b),w=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i))};w(0,"RIFF");v.setUint32(4,36+samples.length*2,true);w(8,"WAVE");w(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,"data");v.setUint32(40,samples.length*2,true);for(let i=0;i<samples.length;i++){const x=Math.max(-1,Math.min(1,samples[i]));v.setInt16(44+i*2,x<0?x*32768:x*32767,true)}return new Blob([b],{type:"audio/wav"})}
async function toWav(blobs,gain=1){
 const C=window.AudioContext||window.webkitAudioContext;
 if(!C)throw Error("استخدم Chrome محدّثاً لمعالجة الصوت.");
 const c=new C();
 try{
  const decoded=[];
  for(const b of blobs)decoded.push(await c.decodeAudioData(await b.arrayBuffer()));
  if(!decoded.length)throw Error("لم يصل أي جزء صوتي من المحرك.");
  const rate=decoded[0].sampleRate;
  if(decoded.some(a=>a.sampleRate!==rate))throw Error("أعاد المحرك أجزاء بمعدلات عينات مختلفة؛ أوقفنا الدمج لتجنب تشويه الصوت.");
  const segments=decoded.map(a=>{
   const mono=new Float32Array(a.length);
   for(let ch=0;ch<a.numberOfChannels;ch++){
    const data=a.getChannelData(ch);
    for(let i=0;i<a.length;i++)mono[i]+=data[i]/a.numberOfChannels;
   }
   let peak=0;for(let i=0;i<mono.length;i++)peak=Math.max(peak,Math.abs(mono[i]));
   const threshold=Math.max(0.0025,peak*0.012);
   let first=0,last=mono.length-1;
   while(first<mono.length&&Math.abs(mono[first])<threshold)first++;
   while(last>first&&Math.abs(mono[last])<threshold)last--;
   const pad=Math.round(rate*0.012);
   first=Math.max(0,first-pad);last=Math.min(mono.length-1,last+pad);
   return mono.slice(first,last+1);
  });
  const fade=Math.max(1,Math.round(rate*0.025));
  const total=segments.reduce((n,x)=>n+x.length,0)-fade*Math.max(0,segments.length-1);
  const out=new Float32Array(Math.max(1,total));
  let pos=0;
  for(let k=0;k<segments.length;k++){
   const seg=segments[k];
   if(k===0){out.set(seg,pos);pos+=seg.length;continue}
   const overlap=Math.min(fade,seg.length, pos);
   for(let i=0;i<overlap;i++){
    const t=(i+1)/(overlap+1),a=Math.cos(t*Math.PI/2),b=Math.sin(t*Math.PI/2);
    out[pos-overlap+i]=out[pos-overlap+i]*a+seg[i]*b;
   }
   out.set(seg.subarray(overlap),pos);
   pos+=seg.length-overlap;
  }
  for(let i=0;i<out.length;i++)out[i]=Math.max(-1,Math.min(1,out[i]*gain));
  return wavHeader(out,rate);
 }finally{await c.close().catch(()=>{})}
}
async function normalized(file){msg("voiceStatus","جارٍ تحويل التسجيل إلى WAV قياسي…");const b=await toWav([file]);if(b.size>LIMIT)throw Error("العينة بعد التحويل أكبر من 8 MB؛ قلّل مدة التسجيل.");return new File([b],safe(file.name)+".wav",{type:"audio/wav"})}
async function withTimeout(promise,ms,message){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(message)),ms)})])}finally{clearTimeout(timer)}}
async function init(){
 const connection=$("connection");
 connection.textContent="جارٍ فحص اتصال Supabase…";
 try{
  let {data,error}=await withTimeout(db.auth.getSession(),15000,"تأخر رد المصادقة من Supabase لأكثر من 15 ثانية. تحقق من اتصال الإنترنت ثم أعد تحميل الصفحة.");
  if(error)throw error;
  if(!data.session){
   connection.textContent="إنشاء جلسة المكتبة…";
   const a=await withTimeout(db.auth.signInAnonymously(),20000,"تعذر إنشاء جلسة المكتبة خلال 20 ثانية. تحقق من تفعيل Anonymous Sign-Ins في Supabase > Authentication > Providers.");
   if(a.error)throw a.error;
   data={session:a.data.session};
  }
  user=data.session.user;
  connection.textContent="المكتبة الخاصة متصلة";
  connection.classList.add("ok");
  await Promise.allSettled([loadVoices(),loadAudio(),loadHumanVoiceSamples()]);
 }catch(e){
  connection.textContent="تعذر الاتصال بالمكتبة";
  connection.classList.remove("ok");
  connection.title=e.message||"خطأ غير معروف";
  msg("voiceStatus","تعذر الاتصال بـ Supabase: "+(e.message||"خطأ غير معروف"),"error");
 }
}
async function loadVoices(){if(!user)return;const {data,error}=await db.from("voice_models").select("id,name,metadata,created_at").eq("user_id",user.id).eq("provider","omnivoice").eq("status","ready").is("deleted_at",null).order("created_at",{ascending:false});const root=$("voiceCards"),sel=$("cloneChoice");root.replaceChildren();sel.replaceChildren();if(error){root.innerHTML='<div class="empty">'+esc(error.message)+'</div>';return}profiles=data||[];if(!profiles.length){root.innerHTML='<div class="empty">لا توجد أصوات مستنسخة بعد. أنشئ أول صوت من تبويب إنشاء صوت مستنسخ.</div>';sel.innerHTML='<option value="">لا توجد أصوات</option>';return}for(const p of profiles){const o=document.createElement("option");o.value=p.id;o.textContent=p.name;sel.append(o);const {data:samples}=await db.from("voice_samples").select("storage_path,size_bytes").eq("user_id",user.id).eq("voice_model_id",p.id).order("created_at",{ascending:false}).limit(1);const sample=samples?.[0];let avatar="",audio="";if(p.metadata?.avatar_path){const r=await db.storage.from(IB).createSignedUrl(p.metadata.avatar_path,3600);avatar=r.data?.signedUrl||""}if(sample){const r=await db.storage.from(VB).createSignedUrl(sample.storage_path,3600);audio=r.data?.signedUrl||""}const card=document.createElement("article");card.className="card";const head=document.createElement("div");head.className="card-head";const img=avatar?document.createElement("img"):document.createElement("div");img.className="avatar";if(avatar){img.src=avatar;img.alt=p.name}else img.textContent=p.name.slice(0,1);const info=document.createElement("div");info.innerHTML='<div class="card-title">'+esc(p.name)+'</div><div class="card-sub">OmniVoice · '+(sample?(sample.size_bytes/1048576).toFixed(2)+" MB":"بدون عينة")+'</div>';head.append(img,info);card.append(head);if(audio){const a=document.createElement("audio");a.controls=true;a.src=audio;card.append(a)}const actions=document.createElement("div");actions.className="card-actions";const use=document.createElement("button");use.className="btn primary small";use.textContent="استخدم الصوت";use.onclick=()=>{$("engine").value="clone";$("engine").dispatchEvent(new Event("change"));sel.value=p.id;tab("generate")};const rename=document.createElement("button");rename.className="btn small";rename.textContent="تسمية";rename.onclick=async()=>{const n=prompt("اسم الصوت الجديد:",p.name);if(n?.trim()){const r=await db.from("voice_models").update({name:n.trim().slice(0,80)}).eq("id",p.id).eq("user_id",user.id);if(r.error)msg("voiceStatus",r.error.message,"error");else loadVoices()}};const del=document.createElement("button");del.className="btn danger small";del.textContent="حذف";del.onclick=()=>removeVoice(p);actions.append(use,rename,del);card.append(actions);root.append(card)}}
async function removeVoice(p){if(!confirm("حذف الصوت وعينته وصورته من مكتبتك؟"))return;const {data:s,error}=await db.from("voice_samples").select("id,storage_path").eq("user_id",user.id).eq("voice_model_id",p.id);if(error)return msg("voiceStatus",error.message,"error");if(s?.length){const r=await db.storage.from(VB).remove(s.map(x=>x.storage_path));if(r.error)return msg("voiceStatus",r.error.message,"error");const d=await db.from("voice_samples").delete().eq("user_id",user.id).eq("voice_model_id",p.id);if(d.error)return msg("voiceStatus",d.error.message,"error")}if(p.metadata?.avatar_path){const r=await db.storage.from(IB).remove([p.metadata.avatar_path]);if(r.error)return msg("voiceStatus",r.error.message,"error")}const u=await db.from("voice_models").update({status:"deleted",deleted_at:new Date().toISOString(),source_sample_path:null,metadata:{}}).eq("id",p.id).eq("user_id",user.id);if(u.error)return msg("voiceStatus",u.error.message,"error");loadVoices()}
async function loadAudio(){if(!user)return;const {data,error}=await db.from("generated_audio").select("id,title,provider,storage_path,mime_type,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(100);const root=$("audioCards");root.replaceChildren();if(error){root.innerHTML='<div class="empty">'+esc(error.message)+'</div>';return}if(!data?.length){root.innerHTML='<div class="empty">لم تنشئ ملفات صوتية بعد. ستظهر هنا كل نتيجة توليد ناجحة.</div>';return}for(const x of data){const card=document.createElement("article");card.className="card";card.innerHTML='<div class="card-title">'+esc(x.title||"تسجيل صوتي")+'</div><div class="card-sub">'+esc(x.provider||"صوت")+' · '+new Date(x.created_at).toLocaleString("ar")+'</div>';const signed=await db.storage.from(AB).createSignedUrl(x.storage_path,3600);if(signed.data?.signedUrl){const a=document.createElement("audio");a.controls=true;a.src=signed.data.signedUrl;card.append(a)}const actions=document.createElement("div");actions.className="card-actions";const dl=document.createElement("button");dl.className="btn small";dl.textContent="تنزيل";dl.onclick=async()=>{const r=await db.storage.from(AB).download(x.storage_path);if(r.error)return msg("generateStatus",r.error.message,"error");const u=window.URL.createObjectURL(r.data),a=document.createElement("a");a.href=u;a.download=safe(x.title)+"."+(x.mime_type?.includes("mpeg")?"mp3":"wav");a.click();setTimeout(()=>window.URL.revokeObjectURL(u),1500)};const rm=document.createElement("button");rm.className="btn danger small";rm.textContent="حذف";rm.onclick=async()=>{if(!confirm("حذف التسجيل نهائياً؟"))return;const r=await db.storage.from(AB).remove([x.storage_path]);if(r.error)return msg("generateStatus",r.error.message,"error");const d=await db.from("generated_audio").delete().eq("id",x.id).eq("user_id",user.id);if(d.error)return msg("generateStatus",d.error.message,"error");loadAudio()};actions.append(dl,rm);card.append(actions);root.append(card)}}
async function saveProfile(file){const name=$("voiceName").value.trim(),transcript=$("referenceText").value.trim(),image=$("voiceAvatar").files[0];if(!name)throw Error("أدخل اسماً للصوت.");if(image&&(!["image/png","image/jpeg","image/webp"].includes(image.type)||image.size>2*1024*1024))throw Error("الصورة يجب أن تكون PNG أو JPG أو WebP وأقل من 2 MB.");const wav=await normalized(file);const created=await db.from("voice_models").insert({user_id:user.id,name,provider:"pending",status:"pending",consent_status:"pending",language_code:"so",metadata:{}}).select("id").single();if(created.error)throw created.error;const id=created.data.id;let samplePath="",avatarPath="",sampleRowCreated=false;try{samplePath=user.id+"/"+id+"/reference.wav";let r=await db.storage.from(VB).upload(samplePath,wav,{contentType:"audio/wav"});if(r.error)throw r.error;r=await db.from("voice_samples").insert({user_id:user.id,voice_model_id:id,storage_path:samplePath,mime_type:"audio/wav",size_bytes:wav.size,reference_text:transcript,validation_status:"uploaded"});if(r.error)throw r.error;sampleRowCreated=true;if(image){avatarPath=user.id+"/"+id+"/avatar."+({ "image/png":"png","image/jpeg":"jpg","image/webp":"webp"}[image.type]);r=await db.storage.from(IB).upload(avatarPath,image,{contentType:image.type});if(r.error)throw r.error}r=await db.from("voice_models").update({provider:"omnivoice",status:"ready",consent_status:"verified",consent_version:"self-recorded-v1",consent_recorded_at:new Date().toISOString(),source_sample_path:samplePath,metadata:avatarPath?{avatar_path:avatarPath}:{}}).eq("id",id).eq("user_id",user.id);if(r.error)throw r.error;return id}catch(e){if(sampleRowCreated)await db.from("voice_samples").delete().eq("user_id",user.id).eq("voice_model_id",id);if(samplePath)await db.storage.from(VB).remove([samplePath]);if(avatarPath)await db.storage.from(IB).remove([avatarPath]);await db.from("voice_models").update({status:"failed",deleted_at:new Date().toISOString()}).eq("id",id);throw e}}
async function getSample(id){const {data:s,error}=await db.from("voice_samples").select("storage_path,mime_type,reference_text").eq("user_id",user.id).eq("voice_model_id",id).order("created_at",{ascending:false}).limit(1).maybeSingle();if(error)throw error;if(!s)throw Error("لم نعثر على العينة المرجعية لهذا الصوت.");const {data:file,error:e}=await db.storage.from(VB).download(s.storage_path);if(e)throw e;return {file:new File([file],"reference.wav",{type:s.mime_type||"audio/wav"}),text:s.reference_text||""}}
function chunks(text,max=420){const out=[];let cur="";for(const sentence of (text.match(/[^.!?؟\n]+[.!?؟\n]*/gu)||[text])){const s=sentence.trim();if(!s)continue;if((cur+" "+s).trim().length>max&&cur){out.push(cur);cur=s}else cur=(cur+" "+s).trim();while(cur.length>max){out.push(cur.slice(0,max));cur=cur.slice(max)}}if(cur)out.push(cur);return out}
async function cloneTTS(text,id,instruction,language,speed){const ref=await getSample(id);const {data:{session},error}=await db.auth.getSession();if(error||!session?.access_token)throw Error("انتهت جلسة مكتبتك. حدّث الصفحة وحاول مجدداً.");const parts=[],cs=chunks(text,420);for(let i=0;i<cs.length;i++){msg("generateStatus","الاتصال الآمن بـ OmniVoice: إنشاء الجزء "+(i+1)+" من "+cs.length+"…");const form=new FormData();form.append("text",cs[i]);form.append("ref_text",ref.text||"");form.append("instruction",instruction||"");form.append("language",language||"Somali");form.append("speed",String(speed||1));form.append("steps",$("stepsControl").value);form.append("guidance",$("guidanceControl").value);form.append("denoise",String($("denoiseControl").checked));form.append("preprocess",String($("preprocessControl").checked));form.append("postprocess",String($("postprocessControl").checked));form.append("reference",ref.file,"reference.wav");const res=await fetch(URL+"/functions/v1/omnivoice-tts",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+session.access_token},body:form});if(!res.ok){let detail={};try{detail=await res.json()}catch{}throw Error(detail.error?.message||"تعذر الاتصال بخدمة OmniVoice (HTTP "+res.status+").");}const blob=await res.blob();if(!blob.size||(!blob.type.startsWith("audio/")&&!blob.type.includes("octet-stream")))throw Error("أعاد OmniVoice ملفاً غير صوتي.");parts.push(blob)}return toWav(parts,Number($("volumeControl").value)/100)}
async function voiceTutTTS(text,speed){
 if(text.length>12000)throw Error("الحد الأقصى لصوت حسن هو 12,000 حرف في الطلب الواحد.");
 if(location.hostname.endsWith(".pages.dev")&&!FASTAPI_BASE)throw Error("لم يُضبط عنوان FastAPI بعد. يجب ربط واجهة Pages بعنوان خدمة SomaliTTS API.");
 const base=FASTAPI_BASE||location.origin,form=new FormData();
 form.append("text",text);form.append("speed",String(speed||0.95));
 msg("generateStatus","FastAPI → VoiceTut-TTS · صوت حسن المصري…");
 const response=await fetch(base+"/api/v1/egyptian-tts",{method:"POST",body:form});
 if(!response.ok){let detail={};try{detail=await response.json()}catch{}throw Error(detail.detail||"فشل طلب FastAPI لصوت حسن (HTTP "+response.status+").")}
 const blob=await response.blob();
 if(!blob.size||!blob.type.includes("mpeg"))throw Error("لم يُرجع FastAPI ملف MP3 صالحاً.");
 return blob;
}
async function edgeTTS(text,voice,controls){const {data:{session},error}=await db.auth.getSession();if(error||!session?.access_token)throw Error("انتهت جلسة مكتبتك. حدّث الصفحة وحاول مجدداً.");const parts=[],cs=chunks(text,1800);for(let i=0;i<cs.length;i++){msg("generateStatus","Microsoft Neural: إنشاء الجزء "+(i+1)+" من "+cs.length+"…");const r=await fetch(URL+"/functions/v1/edge-tts",{method:"POST",headers:{apikey:KEY,Authorization:"Bearer "+session.access_token,"Content-Type":"application/json"},body:JSON.stringify({text:cs[i],voice,rate:controls.rate,pitch:controls.pitch,volume:controls.volume})});if(!r.ok){let e={};try{e=await r.json()}catch{}throw Error(e.error?.message||e.error||"فشل Microsoft Edge TTS في الجزء "+(i+1))}const blob=await r.blob();if(!blob.size||(!blob.type.startsWith("audio/")&&!blob.type.includes("octet-stream")))throw Error("أعاد Microsoft Edge TTS ملفاً غير صوتي في الجزء "+(i+1));parts.push(blob)}return parts.length===1?parts[0]:toWav(parts,1)}
async function storeAudio(blob,text,title,provider,modelId){const mp3=blob.type.includes("mpeg"),mime=mp3?"audio/mpeg":"audio/wav",path=user.id+"/"+crypto.randomUUID()+"."+(mp3?"mp3":"wav");let r=await db.storage.from(AB).upload(path,blob,{contentType:mime});if(r.error)throw r.error;r=await db.from("generated_audio").insert({user_id:user.id,voice_model_id:modelId||null,title:(title||text.slice(0,55)).slice(0,80),text_content:text,provider,storage_path:path,mime_type:mime,size_bytes:blob.size});if(r.error){await db.storage.from(AB).remove([path]);throw r.error}}
function updateTextStats(){const v=$("speechText").value;const words=(v.trim().match(/\S+/gu)||[]).length;const seconds=Math.round(words/125*60);$("textCount").textContent=v.length+" / 50,000";$("textStats").textContent=words+" كلمة · مدة تقديرية "+Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0")+" عند 125 كلمة/دقيقة";}
function cleanSomaliText(v){return v.replace(/\r\n?/g,"\n").split("\n").map(line=>line.replace(/[\t ]+/g," ").trim().replace(/\s+([،,.!?؟:;])/gu,"$1").replace(/([،,.!?؟:;])(?=\S)/gu,"$1 ")).join("\n").replace(/\n{3,}/g,"\n\n").trim();}
function applyPronunciationMap(v){let out=v;for(const line of $("pronunciationMap").value.split(/\r?\n/)){const i=line.indexOf("=");if(i<1)continue;const from=line.slice(0,i).trim(),to=line.slice(i+1).trim();if(!from||!to)continue;out=out.split(from).join(to);}return out;}
try{$("pronunciationMap").value=localStorage.getItem("somalitts_pronunciation_map")||"";}catch{}
$("pronunciationMap").oninput=()=>{try{localStorage.setItem("somalitts_pronunciation_map",$("pronunciationMap").value)}catch{}};
$("cleanTextBtn").onclick=()=>{$("speechText").value=cleanSomaliText($("speechText").value);updateTextStats()};
$("paragraphTextBtn").onclick=()=>{const v=cleanSomaliText($("speechText").value).replace(/\s+/g," ");const sentences=v.match(/[^.!?؟]+[.!?؟]?/gu)||[];const paragraphs=[];for(let i=0;i<sentences.length;i+=2)paragraphs.push(sentences.slice(i,i+2).join(" ").trim());$("speechText").value=paragraphs.join("\n\n");updateTextStats()};
$("testTextBtn").onclick=()=>{$("speechText").value="مرحباً بكم. اليوم لدينا قصة تستحق أن نستمع إليها حتى النهاية، لأن وراء كل شخصية حكاية لا نراها من النظرة الأولى.";updateTextStats()};
$("clearTextBtn").onclick=()=>{$("speechText").value="";updateTextStats()};
$("playbackRate").onchange=()=>$("generatedPlayer").playbackRate=Number($("playbackRate").value);
updateTextStats();
$("ttsForm").onsubmit=async e=>{e.preventDefault();const btn=$("generateBtn"),rawText=$("speechText").value.trim(),text=applyPronunciationMap(cleanSomaliText(rawText)),engine=$("engine").value,title=$("audioTitle").value.trim()||text.slice(0,48)||"تسجيل صوتي";if(!text)return;btn.disabled=true;$("generatedPreview").classList.remove("show");try{let blob,provider,model=null;if(engine==="clone"){model=$("cloneChoice").value;if(!model)throw Error("اختر صوتاً مستنسخاً من مكتبتك.");blob=await cloneTTS(text,model,selectedInstruction(),selectedOmniLanguage(),Number($("speedControl").value));provider="omnivoice:"+selectedOmniLanguage()}else if(engine==="voicetut"){blob=await voiceTutTTS(text,Number($("speedControl").value));provider="voicetut:Hassan"}else{const voice=$("voiceSelect").value,rate=Math.round((Number($("speedControl").value)-1)*100),pitch=Number($("pitchControl").value),volume=Number($("volumeControl").value)-100;msg("generateStatus","جارٍ إنشاء الصوت عبر Microsoft Neural · "+voice+"…");blob=await edgeTTS(text,voice,{rate,pitch,volume});provider="microsoft-edge:"+voice}msg("generateStatus","جارٍ حفظ الملف في مكتبة التسجيلات…");await storeAudio(blob,text,title,provider,model);const u=window.URL.createObjectURL(blob);$("generatedPlayer").src=u;$("generatedDownload").href=u;$("generatedDownload").download=safe(title)+(blob.type.includes("mpeg")?".mp3":".wav");$("generatedPreview").classList.add("show");msg("generateStatus","تم التوليد والحفظ في مكتبة التسجيلات.","good");await loadAudio()}catch(err){msg("generateStatus",err.message||"حدث خطأ أثناء التوليد.","error")}finally{btn.disabled=false}};
$("voiceAvatar").onchange=()=>{const f=$("voiceAvatar").files[0];if(avatarUrl)window.URL.revokeObjectURL(avatarUrl);avatarUrl=f?window.URL.createObjectURL(f):null;$("avatarPreview").src=avatarUrl||"";$("avatarPreview").classList.toggle("show",!!avatarUrl)};
$("voiceFile").onchange=()=>{recorded=null;const f=$("voiceFile").files[0];$("fileInfo").textContent=f?f.name+" · "+(f.size/1048576).toFixed(2)+" MB":"اختر ملفاً صوتياً."};
$("recordStart").onclick=async()=>{try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});const mime=["audio/webm;codecs=opus","audio/webm","audio/mp4"].find(x=>MediaRecorder.isTypeSupported(x));recorder=new MediaRecorder(stream,mime?{mimeType:mime}:undefined);const parts=[];recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data)};recorder.onstop=()=>{const b=new Blob(parts,{type:recorder.mimeType||"audio/webm"});recorded=new File([b],"browser-recording.webm",{type:b.type});if(recordUrl)window.URL.revokeObjectURL(recordUrl);recordUrl=window.URL.createObjectURL(b);$("recordPreview").src=recordUrl;$("recordPreview").hidden=false;$("recordStatus").textContent="تم التسجيل ("+(b.size/1048576).toFixed(2)+" MB). سيتم تحويله إلى WAV عند الحفظ.";$("voiceFile").value=""};recorder.start(500);$("recordStart").disabled=true;$("recordStop").disabled=false;$("recordStatus").textContent="جارٍ التسجيل…"}catch(e){msg("voiceStatus","تعذر تشغيل الميكروفون: "+e.message,"error")}};
$("recordStop").onclick=()=>{if(recorder&&recorder.state!=="inactive")recorder.stop();stream?.getTracks().forEach(t=>t.stop());stream=null;$("recordStart").disabled=false;$("recordStop").disabled=true};
$("cloneForm").onsubmit=async e=>{e.preventDefault();const btn=$("saveVoiceBtn"),file=recorded||$("voiceFile").files[0];btn.disabled=true;try{if(!file)throw Error("سجّل صوتك أو ارفع ملفاً أولاً.");const id=await saveProfile(file);$("cloneForm").reset();$("avatarPreview").classList.remove("show");$("recordPreview").hidden=true;$("recordStatus").textContent="لا يوجد تسجيل جديد.";recorded=null;msg("voiceStatus","حُفظ الصوت في مكتبتك. يمكنك استخدامه الآن في التوليد.","good");await loadVoices();$("cloneChoice").value=id;tab("voices")}catch(e){msg("voiceStatus",e.message||"فشل حفظ الصوت.","error")}finally{btn.disabled=false}};
$("refreshVoices").onclick=loadVoices;$("refreshAudio").onclick=loadAudio;init();

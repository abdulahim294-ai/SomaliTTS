(() => {
"use strict";
const $ = id => document.getElementById(id);
const state = { tracks: [], playhead: 0, playing: false, startedAt: 0, startPosition: 0, raf: 0, audioContext: null, masterNode: null, activeSources: [], activeChains: [], recorder: null, mediaStream: null, recordParts: [], projectName: "مشروع صوتي جديد", zoom: 70 };
const DB_NAME = "SomaliTTS-Studio";
const DB_STORE = "projects";
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const clamp = (n,min,max) => Math.min(max,Math.max(min,Number(n)||0));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-"+Date.now()+"-"+Math.random().toString(16).slice(2));
const formatTime = seconds => {const s=Math.max(0,Number(seconds)||0);const m=Math.floor(s/60);const sec=s-m*60;return String(m).padStart(2,"0")+":"+sec.toFixed(2).padStart(5,"0");};
function setStatus(message,kind="") { const el=$("exportStatus"); el.textContent=message; el.className="export-status"+(kind?" "+kind:""); }
function setProjectStatus(message) { $("projectStatus").textContent=message; }
function ensureAudioContext() {
 if (!state.audioContext) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) throw new Error("متصفحك لا يدعم Web Audio API؛ جرّب Chrome محدثاً.");
  state.audioContext = new Ctx();
 }
 return state.audioContext;
}
function projectDuration() {
 let end=0;
 for(const track of state.tracks) for(const clip of track.clips) end=Math.max(end,clip.start+(clip.out-clip.in));
 return end;
}
function updateReadouts() {
 $("timeReadout").textContent=formatTime(state.playhead);
 $("durationReadout").textContent=formatTime(projectDuration());
 $("trackCount").textContent=state.tracks.length;
 $("timelineHint").textContent=state.tracks.length ? "يمكن تقسيم المقاطع وتعديل بدايتها ونهايتها" : "لا توجد مقاطع بعد";
 $("playToggle").textContent=state.playing?"Ⅱ":"▶";
 $("playToggle").setAttribute("aria-label",state.playing?"إيقاف مؤقت":"تشغيل");
 $("playToggle").title=state.playing?"إيقاف مؤقت":"تشغيل";
}
function createElement(tag, className, text) {
 const el=document.createElement(tag);
 if(className) el.className=className;
 if(text!==undefined) el.textContent=text;
 return el;
}
async function addFiles(fileList) {
 const files=Array.from(fileList||[]);
 if(!files.length)return;
 const btn=$("importFilesBtn");btn.disabled=true;
 let added=0,errors=[];
 try {
  const ctx=ensureAudioContext();
  for(const file of files) {
   try {
    if(file.size>MAX_FILE_BYTES) throw new Error("الملف أكبر من 50 MB؛ قلّل حجمه أولاً لتجنّب استهلاك ذاكرة الهاتف.");
    if(!file.type.startsWith("audio/")&&!/\.(wav|mp3|m4a|aac|ogg|opus|webm|flac)$/i.test(file.name)) throw new Error("صيغة الملف لا تبدو صوتية.");
    const bytes=await file.arrayBuffer();
    let buffer;
    try { buffer=await ctx.decodeAudioData(bytes.slice(0)); }
    catch { throw new Error("تعذّر فك ترميز هذا الملف. حوّله إلى WAV أو MP3 ثم أعد المحاولة."); }
    if(!buffer.length||!buffer.duration) throw new Error("الملف الصوتي فارغ أو غير صالح.");
    const track={id:uid(),name:file.name.replace(/\.[^.]+$/,"").slice(0,70)||"مسار صوتي",buffer,audioBytes:bytes.slice(0),mimeType:file.type||"audio/unknown",gain:1,pan:0,muted:false,solo:false,clips:[{id:uid(),start:0,in:0,out:buffer.duration}]};
    state.tracks.push(track);added++;
   } catch(e) { errors.push(file.name+": "+e.message); }
  }
  render();
  if(added) setStatus("تم استيراد "+added+" ملف صوتي إلى المسارات.", "good");
  if(errors.length) setStatus((added?"تم استيراد "+added+" ملف/ملفات. ":"")+errors.slice(0,3).join(" — "), "error");
 } catch(e) { setStatus(e.message,"error"); }
 finally { btn.disabled=false; $("audioFiles").value=""; }
}
function drawWaveform(canvas, buffer, sourceIn, sourceOut) {
 const rect=canvas.getBoundingClientRect();
 const cssWidth=Math.max(80,Math.round(rect.width||canvas.parentElement?.clientWidth||300));
 const cssHeight=64,dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=cssWidth*dpr;canvas.height=cssHeight*dpr;
 const ctx=canvas.getContext("2d");
 ctx.setTransform(dpr,0,0,dpr,0,0);
 ctx.clearRect(0,0,cssWidth,cssHeight);
 const data=buffer.getChannelData(0);
 const start=Math.floor(clamp(sourceIn,0,buffer.duration)*buffer.sampleRate);
 const end=Math.max(start+1,Math.floor(clamp(sourceOut,0,buffer.duration)*buffer.sampleRate));
 const span=end-start;
 const mid=cssHeight/2;
 ctx.strokeStyle="#8df1e4";
 ctx.lineWidth=1;
 ctx.beginPath();
 for(let x=0;x<cssWidth;x++){
  const a=start+Math.floor((x/cssWidth)*span);
  const b=Math.min(end,start+Math.floor(((x+1)/cssWidth)*span));
  let peak=0;
  const step=Math.max(1,Math.floor((b-a)/48));
  for(let i=a;i<b;i+=step) peak=Math.max(peak,Math.abs(data[i]||0));
  const amp=Math.max(1,peak*(mid-5));
  ctx.moveTo(x+.5,mid-amp);ctx.lineTo(x+.5,mid+amp);
 }
 ctx.stroke();
 ctx.strokeStyle="#ffffff17";ctx.beginPath();ctx.moveTo(0,mid+.5);ctx.lineTo(cssWidth,mid+.5);ctx.stroke();
}
function makeSliderLabel(label,value) {
 const wrap=createElement("div","track-slider");
 const head=createElement("label");
 const name=createElement("span","",label);
 const output=createElement("output","",value);
 head.append(name,output);wrap.append(head);
 return {wrap,output};
}
function renderTrack(track, laneWidth, pxPerSec) {
 const row=createElement("section","track-row");
 row.style.gridTemplateColumns="218px "+laneWidth+"px";
 const meta=createElement("div","track-meta");
 const name=createElement("div","track-name",track.name);
 const buttons=createElement("div","track-buttons");
 const mute=createElement("button","mini-button"+(track.muted?" active":""),"M");
 mute.title="كتم المسار";mute.setAttribute("aria-label","كتم "+track.name);
 mute.onclick=()=>{const wasPlaying=state.playing;if(wasPlaying)stopPlayback(false);track.muted=!track.muted;render();if(wasPlaying)startPlayback();};
 const solo=createElement("button","mini-button"+(track.solo?" active":""),"S");
 solo.title="عزل المسار";solo.setAttribute("aria-label","عزل "+track.name);
 solo.onclick=()=>{const wasPlaying=state.playing;if(wasPlaying)stopPlayback(false);track.solo=!track.solo;render();if(wasPlaying)startPlayback();};
 const remove=createElement("button","mini-button danger","حذف");
 remove.title="حذف المسار";remove.onclick=()=>{if(confirm("حذف المسار «"+track.name+"» من المشروع؟")){stopPlayback(false);state.tracks=state.tracks.filter(t=>t.id!==track.id);render();}};
 buttons.append(mute,solo,remove);
 const sliders=createElement("div","track-sliders");
 const gain=makeSliderLabel("المستوى",Math.round(track.gain*100)+"%");
 const gainInput=document.createElement("input");gainInput.type="range";gainInput.min="0";gainInput.max="150";gainInput.value=String(Math.round(track.gain*100));gainInput.setAttribute("aria-label","مستوى المسار "+track.name);
 gainInput.oninput=()=>{track.gain=Number(gainInput.value)/100;gain.output.textContent=gainInput.value+"%";syncLiveMix();};
 gain.wrap.append(gainInput);
 const pan=makeSliderLabel("يمين / يسار",Math.round(track.pan*100));
 const panInput=document.createElement("input");panInput.type="range";panInput.min="-100";panInput.max="100";panInput.value=String(Math.round(track.pan*100));panInput.setAttribute("aria-label","توزيع المسار "+track.name);
 panInput.oninput=()=>{track.pan=Number(panInput.value)/100;pan.output.textContent=panInput.value;syncLiveMix();};
 pan.wrap.append(panInput);
 sliders.append(gain.wrap,pan.wrap);
 meta.append(name,buttons,sliders);
 const lane=createElement("div","track-lane");lane.style.width=laneWidth+"px";lane.style.height=(116+track.clips.length*42)+"px";lane.style.setProperty("--beat-width",Math.max(35,pxPerSec*5)+"px");
 for(const clip of track.clips) {
  const clipDuration=Math.max(.01,clip.out-clip.in);
  const block=createElement("div","clip-block");
  const left=clip.start*pxPerSec,width=Math.max(80,clipDuration*pxPerSec);
  block.style.left=left+"px";block.style.width=width+"px";
  const title=createElement("div","clip-title",track.name);
  const canvas=document.createElement("canvas");canvas.className="clip-wave";canvas.setAttribute("aria-label","موجة صوتية "+track.name);
  const pos=createElement("span","clip-position",formatTime(clip.start));
  block.append(title,canvas,pos);lane.append(block);
  requestAnimationFrame(()=>drawWaveform(canvas,track.buffer,clip.in,clip.out));
  const edit=createElement("div","clip-edit");const clipIndex=track.clips.indexOf(clip);
  const fields=[["بداية المقطع","start",clip.start,0,99999],["قص البداية","in",clip.in,0,track.buffer.duration],["قص النهاية","out",clip.out,0,track.buffer.duration]];
  for(const [label,key,value,min,max] of fields) {
   const field=createElement("label","",label);
   const input=document.createElement("input");input.type="number";input.min=String(min);input.max=String(max);input.step="0.05";input.value=Number(value).toFixed(2);
   input.addEventListener("change",()=>{
    const next=clamp(input.value,min,max);
    if(key==="start")clip.start=next;
    else if(key==="in")clip.in=Math.min(next,clip.out-.02);
    else clip.out=Math.max(next,clip.in+.02);
    clip.in=clamp(clip.in,0,track.buffer.duration);clip.out=clamp(clip.out,clip.in+.02,track.buffer.duration);
    stopPlayback(false);render();
   });
   field.append(input);edit.append(field);
  }
  const removeClip=createElement("button","clip-remove","حذف المقطع");
  removeClip.onclick=()=>{stopPlayback(false);track.clips=track.clips.filter(c=>c.id!==clip.id);if(!track.clips.length)state.tracks=state.tracks.filter(t=>t.id!==track.id);render();};
  edit.append(removeClip);
  const clipWrap=createElement("div","clip-edit-wrap");clipWrap.style.top=(108+clipIndex*42)+"px";clipWrap.append(edit);lane.append(clipWrap);
 }
 row.append(meta,lane);
 return row;
}
function renderRuler(laneWidth,pxPerSec) {
 const ruler=$("timelineRuler");ruler.replaceChildren();ruler.style.width=(218+laneWidth)+"px";ruler.style.setProperty("--beat-width",Math.max(35,pxPerSec*5)+"px");
 const end=projectDuration();
 const step=pxPerSec<45?10:5;
 const last=Math.max(10,Math.ceil(end/step)*step);
 for(let t=0;t<=last;t+=step){const label=createElement("span","ruler-label",t===0?"00:00":formatTime(t).slice(0,5));label.style.left=(218+t*pxPerSec)+"px";ruler.append(label);}
}
function render() {
 const root=$("tracksContainer");root.replaceChildren();
 const duration=Math.max(12,projectDuration()+4),pxPerSec=state.zoom;
 const laneWidth=Math.max(900,Math.ceil(duration*pxPerSec+30));
 $("timelineContent").style.width=(218+laneWidth)+"px";
 $("timelineContent").style.minWidth=(218+laneWidth)+"px";
 renderRuler(laneWidth,pxPerSec);
 if(!state.tracks.length) {
  const empty=createElement("div","empty-timeline");
  empty.append(createElement("div","empty-wave","▂▅▃▇▅▂▆"),createElement("strong","","المساحة جاهزة للعمل"),createElement("span","","استورد ملفاً صوتياً أو سجّل من الميكروفون لبدء أول مسار."));
  empty.style.width=(218+laneWidth)+"px";root.append(empty);
 } else {
  for(const track of state.tracks)root.append(renderTrack(track,laneWidth,pxPerSec));
 }
 $("playhead").style.left=(218+state.playhead*pxPerSec)+"px";
 updateReadouts();
 $("exportBtn").disabled=!state.tracks.some(t=>t.clips.length);
}
function createTrackChain(ctx,track,master) {
 const low=ctx.createBiquadFilter();low.type="lowshelf";low.frequency.value=120;low.gain.value=Number($("eqLow").value);
 const mid=ctx.createBiquadFilter();mid.type="peaking";mid.frequency.value=1800;mid.Q.value=.85;mid.gain.value=Number($("eqMid").value);
 const high=ctx.createBiquadFilter();high.type="highshelf";high.frequency.value=7000;high.gain.value=Number($("eqHigh").value);
 const comp=ctx.createDynamicsCompressor();const amount=Number($("compressor").value);comp.threshold.value=amount===0?0:-24;comp.knee.value=amount===0?0:10;comp.ratio.value=amount===0?1:1+amount/3;comp.attack.value=.004;comp.release.value=.22;
 const gain=ctx.createGain();gain.gain.value=track.gain;
 const pan=ctx.createStereoPanner?ctx.createStereoPanner():null;if(pan)pan.pan.value=track.pan;
 low.connect(mid);mid.connect(high);high.connect(comp);comp.connect(gain);if(pan){gain.connect(pan);pan.connect(master);}else gain.connect(master);
 return {low,mid,high,comp,gain,pan,trackId:track.id};
}
function syncLiveMix() {
 for(const chain of state.activeChains) {
  const track=state.tracks.find(t=>t.id===chain.trackId);if(!track)continue;
  chain.gain.gain.setTargetAtTime(track.gain,state.audioContext.currentTime,.015);
  if(chain.pan)chain.pan.pan.setTargetAtTime(track.pan,state.audioContext.currentTime,.015);
  chain.low.gain.setTargetAtTime(Number($("eqLow").value),state.audioContext.currentTime,.02);
  chain.mid.gain.setTargetAtTime(Number($("eqMid").value),state.audioContext.currentTime,.02);
  chain.high.gain.setTargetAtTime(Number($("eqHigh").value),state.audioContext.currentTime,.02);
  const amount=Number($("compressor").value);chain.comp.threshold.setTargetAtTime(amount===0?0:-24,state.audioContext.currentTime,.02);chain.comp.knee.setTargetAtTime(amount===0?0:10,state.audioContext.currentTime,.02);chain.comp.ratio.setTargetAtTime(amount===0?1:1+amount/3,state.audioContext.currentTime,.02);
 }
 if(state.masterNode)state.masterNode.gain.setTargetAtTime(Number($("masterGain").value)/100,state.audioContext.currentTime,.02);
}
function stopPlayback(reset=false) {
 if(state.playing) {
  state.playhead=clamp(state.startPosition+(state.audioContext.currentTime-state.startedAt),0,projectDuration());
 }
 state.playing=false;cancelAnimationFrame(state.raf);
 for(const source of state.activeSources){try{source.stop();}catch{}}
 state.activeSources=[];state.activeChains=[];
 state.masterNode=null;
 if(reset)state.playhead=0;
 render();
}
async function startPlayback() {
 if(!state.tracks.length||!state.tracks.some(t=>t.clips.length))return;
 try {
  const ctx=ensureAudioContext();await ctx.resume();
  if(state.playhead>=projectDuration())state.playhead=0;
  const master=ctx.createGain();master.gain.value=Number($("masterGain").value)/100;master.connect(ctx.destination);
  state.masterNode=master;state.activeSources=[];state.activeChains=[];
  const soloExists=state.tracks.some(t=>t.solo);
  for(const track of state.tracks) {
   if(track.muted||(soloExists&&!track.solo))continue;
   const chain=createTrackChain(ctx,track,master);state.activeChains.push(chain);
   for(const clip of track.clips) {
    const clipEnd=clip.start+(clip.out-clip.in);
    if(clipEnd<=state.playhead)continue;
    const skipped=Math.max(0,state.playhead-clip.start);
    const sourceOffset=clip.in+skipped;
    const remaining=clip.out-sourceOffset;
    if(remaining<=.01)continue;
    const source=ctx.createBufferSource();source.buffer=track.buffer;source.connect(chain.low);
    const delay=Math.max(0,clip.start-state.playhead);
    source.start(ctx.currentTime+delay,sourceOffset,remaining);
    state.activeSources.push(source);
   }
  }
  state.playing=true;state.startedAt=ctx.currentTime;state.startPosition=state.playhead;
  render();
  tickPlayhead();
 } catch(e) {setStatus("تعذّر تشغيل المشروع: "+e.message,"error");}
}
function tickPlayhead() {
 if(!state.playing)return;
 const elapsed=state.audioContext.currentTime-state.startedAt;
 state.playhead=Math.min(projectDuration(),state.startPosition+elapsed);
 $("playhead").style.left=(218+state.playhead*state.zoom)+"px";
 $("timeReadout").textContent=formatTime(state.playhead);
 if(state.playhead>=projectDuration()-.03){stopPlayback(true);return;}
 state.raf=requestAnimationFrame(tickPlayhead);
}
function togglePlayback(){if(state.playing)stopPlayback(false);else startPlayback();}
function splitAtPlayhead() {
 let splitCount=0;
 for(const track of state.tracks) {
  const next=[];
  for(const clip of track.clips) {
   const clipDuration=clip.out-clip.in;
   const clipEnd=clip.start+clipDuration;
   if(state.playhead>clip.start+.05&&state.playhead<clipEnd-.05) {
    const sourceSplit=clip.in+(state.playhead-clip.start);
    next.push({...clip,out:sourceSplit});
    next.push({id:uid(),start:state.playhead,in:sourceSplit,out:clip.out});
    splitCount++;
   } else next.push(clip);
  }
  track.clips=next;
 }
 if(splitCount){stopPlayback(false);render();setStatus("تم تقسيم "+splitCount+" مقطعاً عند مؤشر التشغيل.","good");}
 else setStatus("ضع مؤشر التشغيل داخل مقطع صوتي ثم اضغط تقسيم.","error");
}
function dbOpen() {
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open(DB_NAME,1);
  request.onupgradeneeded=()=>{const db=request.result;if(!db.objectStoreNames.contains(DB_STORE))db.createObjectStore(DB_STORE,{keyPath:"id"});};
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
 });
}
async function saveProject() {
 if(!state.tracks.length){setStatus("لا توجد مسارات لحفظها بعد.","error");return;}
 try {
  const payload={id:"autosave",name:$("projectName").value.trim()||"مشروع صوتي",savedAt:new Date().toISOString(),zoom:state.zoom,tracks:state.tracks.map(t=>({id:t.id,name:t.name,audioBytes:t.audioBytes.slice(0),mimeType:t.mimeType,gain:t.gain,pan:t.pan,muted:t.muted,solo:t.solo,clips:t.clips.map(c=>({...c}))})),mix:{master:$("masterGain").value,low:$("eqLow").value,mid:$("eqMid").value,high:$("eqHigh").value,compressor:$("compressor").value,stereo:$("stereoExport").checked}};
  const db=await dbOpen();
  await new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,"readwrite");tx.objectStore(DB_STORE).put(payload);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  db.close();state.projectName=payload.name;setProjectStatus("حُفظ محلياً");setStatus("تم حفظ المشروع على هذا الجهاز والمتصفح. لن يظهر تلقائياً على جهاز آخر.","good");
 } catch(e) {setStatus("تعذّر حفظ المشروع محلياً: "+e.message,"error");}
}
async function restoreProject() {
 if(!("indexedDB" in window))return;
 try {
  const db=await dbOpen();
  const saved=await new Promise((resolve,reject)=>{const tx=db.transaction(DB_STORE,"readonly");const req=tx.objectStore(DB_STORE).get("autosave");req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  db.close();if(!saved||!Array.isArray(saved.tracks)||!saved.tracks.length)return;
  const ctx=ensureAudioContext();const restored=[];
  for(const raw of saved.tracks) {
   const bytes=raw.audioBytes instanceof ArrayBuffer?raw.audioBytes:raw.audioBytes?.buffer;
   if(!bytes)continue;
   const buffer=await ctx.decodeAudioData(bytes.slice(0));
   restored.push({...raw,audioBytes:bytes.slice(0),buffer,clips:(raw.clips||[]).map(c=>({...c}))});
  }
  if(restored.length) {
   state.tracks=restored;state.zoom=saved.zoom||70;$("zoomControl").value=String(state.zoom);$("projectName").value=saved.name||"مشروع مستعاد";
   const mix=saved.mix||{};for(const [id,key] of [["masterGain","master"],["eqLow","low"],["eqMid","mid"],["eqHigh","high"],["compressor","compressor"]])if(mix[key]!==undefined)$(id).value=mix[key];
   $("stereoExport").checked=!!mix.stereo;syncMixLabels();render();setProjectStatus("تم استرجاع الحفظ المحلي");
   setStatus("استعدنا آخر مشروع محفوظ في هذا المتصفح.","good");
  }
 } catch(e) {setStatus("تعذّر استرجاع الحفظ المحلي: "+e.message,"error");}
}
async function newProject() {
 if(state.tracks.length&&!confirm("بدء مشروع جديد؟ احفظ مشروعك الحالي أولاً إن كنت تحتاج إليه."))return;
 stopPlayback(true);state.tracks=[];$("projectName").value="مشروع صوتي جديد";render();setProjectStatus("مشروع جديد");setStatus("تم إنشاء مشروع فارغ. لم يُحذف الحفظ السابق من المتصفح.");
}
function syncMixLabels() {
 $("masterGainValue").textContent=$("masterGain").value+"%";
 $("eqLowValue").textContent=$("eqLow").value+" dB";
 $("eqMidValue").textContent=$("eqMid").value+" dB";
 $("eqHighValue").textContent=$("eqHigh").value+" dB";
 const c=Number($("compressor").value);$("compressorValue").textContent=c===0?"إيقاف":c<=8?"خفيف":c<=16?"متوسط":"قوي";
 syncLiveMix();
}
function resetMix() {
 $("masterGain").value=100;$("eqLow").value=0;$("eqMid").value=0;$("eqHigh").value=0;$("compressor").value=6;syncMixLabels();
}
function audioBufferToWav(buffer,channels) {
 const sampleRate=buffer.sampleRate,frames=buffer.length,bytesPerSample=2,dataBytes=frames*channels*bytesPerSample;
 const arrayBuffer=new ArrayBuffer(44+dataBytes),view=new DataView(arrayBuffer);
 const write=(offset,str)=>{for(let i=0;i<str.length;i++)view.setUint8(offset+i,str.charCodeAt(i));};
 write(0,"RIFF");view.setUint32(4,36+dataBytes,true);write(8,"WAVE");write(12,"fmt ");view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,channels,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*channels*bytesPerSample,true);view.setUint16(32,channels*bytesPerSample,true);view.setUint16(34,16,true);write(36,"data");view.setUint32(40,dataBytes,true);
 const channelData=[];for(let c=0;c<channels;c++)channelData.push(buffer.getChannelData(Math.min(c,buffer.numberOfChannels-1)));
 let offset=44;
 for(let i=0;i<frames;i++)for(let c=0;c<channels;c++){
  const sample=clamp(channelData[c][i],-1,1);
  view.setInt16(offset,sample<0?sample*32768:sample*32767,true);offset+=2;
 }
 return new Blob([arrayBuffer],{type:"audio/wav"});
}
async function exportMix() {
 if(!state.tracks.length){setStatus("أضف مقطعاً صوتياً أولاً.","error");return;}
 const total=projectDuration();if(!total){setStatus("المشروع لا يحتوي مقاطع قابلة للتصدير.","error");return;}
 const stereo=$("stereoExport").checked;
 const maxDuration=stereo?360:720;
 if(total>maxDuration){setStatus("مدة المشروع "+formatTime(total)+". حد التصدير الآمن لهذا الجهاز هو "+(stereo?"6 دقائق ستيريو":"12 دقيقة مونو")+". قلّص المشروع أو اختر مونو.","error");return;}
 const btn=$("exportBtn");btn.disabled=true;setStatus("جارٍ تجهيز مزيج Offline Audio…");
 try {
  const sampleRate=44100,channels=stereo?2:1,frames=Math.ceil((total+.05)*sampleRate);
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  if(!Offline)throw new Error("متصفحك لا يدعم التصدير الصوتي غير المتصل.");
  const offline=new Offline(channels,frames,sampleRate);
  const master=offline.createGain();master.gain.value=Number($("masterGain").value)/100;master.connect(offline.destination);
  const soloExists=state.tracks.some(t=>t.solo);
  for(const track of state.tracks) {
   if(track.muted||(soloExists&&!track.solo))continue;
   const chain=createTrackChain(offline,track,master);
   for(const clip of track.clips) {
    const len=clip.out-clip.in;if(len<=.01)continue;
    const source=offline.createBufferSource();source.buffer=track.buffer;source.connect(chain.low);
    source.start(clip.start,clip.in,len);
   }
  }
  const rendered=await offline.startRendering();
  setStatus("جارٍ تحويل المزيج إلى WAV PCM 16-bit…");
  const wav=audioBufferToWav(rendered,channels);
  const url=URL.createObjectURL(wav),link=document.createElement("a");
  const base=($("projectName").value.trim()||"somalitts-mix").replace(/[\\/:*?"<>|]+/g,"-").slice(0,70);
  link.href=url;link.download=base+"-mix.wav";document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
  setStatus("اكتمل التصدير: "+(wav.size/1048576).toFixed(1)+" MB · WAV PCM 16-bit · "+(stereo?"ستيريو":"مونو")+" · 44.1 kHz.","good");
 } catch(e) {setStatus("فشل التصدير: "+e.message,"error");}
 finally {btn.disabled=false;}
}
async function startRecording() {
 try {
  if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error("التسجيل من الميكروفون غير مدعوم في هذا المتصفح.");
  state.mediaStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  const mime=["audio/webm;codecs=opus","audio/webm","audio/mp4"].find(t=>MediaRecorder.isTypeSupported(t));
  state.recorder=new MediaRecorder(state.mediaStream,mime?{mimeType:mime}:undefined);state.recordParts=[];
  state.recorder.ondataavailable=e=>{if(e.data?.size)state.recordParts.push(e.data);};
  state.recorder.onstop=async()=>{
   const blob=new Blob(state.recordParts,{type:state.recorder?.mimeType||"audio/webm"});
   state.mediaStream?.getTracks().forEach(t=>t.stop());state.mediaStream=null;state.recorder=null;
   $("recordIndicator").hidden=true;$("recordBtn").disabled=false;
   if(blob.size){const file=new File([blob],"تسجيل-الميكروفون-"+new Date().toISOString().slice(0,19).replace(/[:T]/g,"-")+".webm",{type:blob.type});await addFiles([file]);}
  };
  state.recorder.start(500);$("recordIndicator").hidden=false;$("recordBtn").disabled=true;
  setStatus("بدأ التسجيل. اضغط «إيقاف وحفظ التسجيل» لإضافة الصوت كمسار جديد.","good");
 } catch(e) {state.mediaStream?.getTracks().forEach(t=>t.stop());state.mediaStream=null;$("recordBtn").disabled=false;setStatus("تعذّر بدء التسجيل: "+e.message,"error");}
}
function stopRecording() {if(state.recorder&&state.recorder.state!=="inactive")state.recorder.stop();}
function setUpEvents() {
 $("importFilesBtn").onclick=()=>$("audioFiles").click();
 $("audioFiles").addEventListener("change",e=>addFiles(e.target.files));
 $("recordBtn").onclick=startRecording;$("stopRecordBtn").onclick=stopRecording;
 $("openGeneratorBtn").onclick=()=>window.open("/","_blank","noopener");
 $("playToggle").onclick=togglePlayback;$("stopBtn").onclick=()=>stopPlayback(true);
 $("toStartBtn").onclick=()=>{stopPlayback(true);$("timelineScroll").scrollLeft=0;};
 $("splitBtn").onclick=splitAtPlayhead;
 $("saveProjectBtn").onclick=saveProject;$("newProjectBtn").onclick=newProject;
 $("exportBtn").onclick=exportMix;$("resetMixBtn").onclick=resetMix;
 $("zoomControl").oninput=()=>{state.zoom=Number($("zoomControl").value);render();};
 ["masterGain","eqLow","eqMid","eqHigh","compressor"].forEach(id=>$(id).addEventListener("input",syncMixLabels));
 $("timelineRuler").addEventListener("click",e=>{
  if(state.playing)stopPlayback(false);
  const rect=$("timelineRuler").getBoundingClientRect(),x=e.clientX-rect.left+ $("timelineScroll").scrollLeft-218;
  state.playhead=clamp(x/state.zoom,0,projectDuration());render();
 });
 $("timelineContent").addEventListener("dragover",e=>{e.preventDefault();});
 $("timelineContent").addEventListener("drop",e=>{e.preventDefault();const files=e.dataTransfer?.files;if(files?.length)addFiles(files);});
 $("projectName").addEventListener("input",()=>{state.projectName=$("projectName").value;setProjectStatus("تعديلات غير محفوظة");});
 window.addEventListener("beforeunload",()=>{if(state.recorder&&state.recorder.state!=="inactive")state.recorder.stop();state.mediaStream?.getTracks().forEach(t=>t.stop());});
}
function init() {
 setUpEvents();syncMixLabels();render();restoreProject();
}
document.addEventListener("DOMContentLoaded",init,{once:true});
})();
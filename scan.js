"use strict";
const dialog=$("scannerDialog"), video=$("scannerVideo"), statusLine=$("scannerStatus");
let session,engine;
function remember({ean,name,quantity,location,kind}){
  try{localStorage.setItem("fm.product."+ean,JSON.stringify({name,quantity,location,kind}))}catch{}
}
async function lookup(code){
  try{
    const known=JSON.parse(localStorage.getItem("fm.product."+code));
    if(known)return {...known,source:"Auf diesem Gerät gemerkt"};
  }catch{}
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4800);
  try{
    const response=await fetch("https://world.openfoodfacts.org/api/v2/product/"+code+".json?fields=product_name_de,product_name,brands,quantity",{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer"});
    const p=(await response.json()).product;
    const name=p?.product_name_de||p?.product_name;
    if(name)return {name,quantity:p.quantity,source:"Open Food Facts · ODbL"};
  }catch{}finally{clearTimeout(timeout)}
  return {source:"Kein Treffer oder offline. Namen einmal ergänzen."};
}
function dateFrom(text){
  const found=new Set();
  for(const match of text.matchAll(/(?<!\d)(\d{1,2})\s*[.\/-]\s*(\d{1,2})\s*[.\/-]\s*(\d{4}|\d{2})(?!\d)/g)){
    const [,d,m,y]=match, year=y.length===2?"20"+y:y;
    const iso=year+"-"+m.padStart(2,"0")+"-"+d.padStart(2,"0");
    const stamp=Date.parse(iso+"T00:00:00Z");
    if(+year>=2000 && +year<2100 && Number.isFinite(stamp) && new Date(stamp).toISOString().startsWith(iso))found.add(iso);
  }
  return found.size===1?[...found][0]:"";
}
function frame(dating){
  const w=video.videoWidth,h=video.videoHeight;
  const scale=Math.max(video.clientWidth/w,video.clientHeight/h);
  const width=video.clientWidth*.9/scale,height=video.clientHeight*.34/scale;
  const c=document.createElement("canvas");
  c.width=Math.min(1200,Math.round(width*(dating?2:1)));c.height=Math.round(height*c.width/width);
  const ctx=c.getContext("2d");
  ctx.drawImage(video,(w-width)/2,(h-height)/2,width,height,0,0,c.width,c.height);
  return c;
}
function barcode(canvas){
  const {width:w,height:h}=canvas;
  const rgba=canvas.getContext("2d").getImageData(0,0,w,h).data;
  const pixels=new Uint8ClampedArray(w*h);
  for(let i=0;i<pixels.length;i++) pixels[i]=(rgba[4*i]+2*rgba[4*i+1]+rgba[4*i+2])>>2;
  const z=ZXing,bitmap=new z.BinaryBitmap(new z.HybridBinarizer(new z.RGBLuminanceSource(pixels,w,h)));
  try{
    const reader=new z.MultiFormatReader();
    const hints=new Map([[z.DecodeHintType.POSSIBLE_FORMATS,[z.BarcodeFormat.EAN_13,z.BarcodeFormat.EAN_8,z.BarcodeFormat.UPC_A]]]);
    const raw=reader.decode(bitmap,hints).getText();
    if(/^(?:\d{8}|\d{12,13})$/.test(raw))return raw;
  }catch{}
  return "";
}
async function ocr(){
  const url=file=>new URL(file,document.baseURI).href;
  const worker=await Tesseract.createWorker("eng",1,{
    workerPath:url("worker.min.js"),corePath:url("tesseract-core-lstm.wasm.js"),langPath:url(".").replace(/\/$/,""),workerBlobURL:false
  });
  await worker.setParameters({tessedit_pageseg_mode:"7",tessedit_char_whitelist:"0123456789./- "});
  return worker;
}
function stop(){
  const old=session;session=null;
  clearTimeout(old?.timer);
  old?.stream?.getTracks().forEach(t=>t.stop());
  video.srcObject=null;
}
function finish(s,date=""){
  if(session!==s)return;
  stop();dialog.close();resetForm();
  $("dialogTitle").textContent="Angaben prüfen";
  $("foodName").value=(s.item?.name||"").slice(0,80);
  $("foodQuantity").value=(s.item?.quantity||"1 Stück").slice(0,30);
  if(s.item?.location && activeLocation==="Alle")$("foodLocation").value=s.item.location;
  $("ean").value=s.code||"";
  $("kind").value=s.item?.kind||"MHD";
  $("foodDate").value=date;
  $("origin").textContent=[s.code,s.item?.source,"Bitte Datum und Datumsart mit der Packung vergleichen."].filter(Boolean).join(" · ");
  foodDialog.showModal();foodDialog.scrollTop=0;
}
async function startDate(s,code){
  s.phase="loading";s.code=code;
  $("step").textContent="2 / 2 · Datum";
  $("guide").textContent="Nur das Datum waagerecht im Rahmen zeigen, z. B. 24.12.2027. Kurz stillhalten.";
  $("skip").textContent="Datum selbst eintragen";
  statusLine.textContent="Erkennung startet …";
  $("product").textContent=code?"Suche Produkt …":"Name später ergänzen";
  const loaded=engine ||= ocr();
  loaded.catch(()=>{if(engine===loaded)engine=null});
  s.item=code?await lookup(code):{};
  if(session!==s)return;
  $("product").textContent=s.item.name||s.item.source||"Name später ergänzen";
  try{
    s.worker=await loaded;
    if(session!==s)return;
    s.phase="date";statusLine.textContent="Suche Datum …";
    tick(s);
  }catch{if(session===s)statusLine.textContent="Texterkennung nicht verfügbar. Bitte Datum selbst eintragen."}
}
async function tick(s){
  if(session!==s || s.phase==="loading")return;
  const dating=s.phase==="date";
  if(video.readyState>=2 && video.clientWidth){
    try{
      const c=frame(dating);
      const value=dating?dateFrom((await s.worker.recognize(c)).data.text):barcode(c);
      if(session!==s)return;
      if(value && value===s.previous){
        s.previous="";
        if(dating)finish(s,value);else startDate(s,value);
        return;
      }
      s.previous=value;
      statusLine.textContent=value?"Stillhalten … "+value:dating?"Suche Datum …":"Suche Barcode …";
    }catch{if(session===s)statusLine.textContent="Erkennung fehlgeschlagen. Bitte manuell ergänzen.";return}
  }
  if(session===s)s.timer=setTimeout(()=>tick(s),dating?450:220);
}
$("scanBtn").onclick=async()=>{
  const s=session={phase:"code"};
  $("step").textContent="1 / 2 · Barcode";
  $("guide").textContent="Den ganzen Strichcode mit etwas Platz links und rechts in den Rahmen halten.";
  $("skip").textContent="Direkt zum Datum";
  $("product").textContent="";statusLine.textContent="Kamera startet …";dialog.showModal();
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"},width:{ideal:1920},height:{ideal:1080}},audio:false});
    if(session!==s){stream.getTracks().forEach(t=>t.stop());return}
    s.stream=stream;video.srcObject=stream;await video.play();
    if(session===s && s.phase==="code")tick(s);
  }catch{
    if(session!==s)return;
    s.phase="error";statusLine.textContent="Kein Kamerazugriff. Bitte Kamera für diese Seite erlauben oder manuell erfassen.";
    $("skip").textContent="Manuell erfassen";
  }
};
$("skip").onclick=()=>{
  const s=session;if(!s)return;
  if(s.phase==="code"){clearTimeout(s.timer);s.previous="";startDate(s,"")}
  else finish(s);
};
$("closeScanner").onclick=()=>{stop();dialog.close()};
dialog.onclose=()=>{if(!dialog.open)stop()};
document.addEventListener("visibilitychange",()=>{
  if(document.hidden && dialog.open){stop();dialog.close()}
  if(!document.hidden && db)render();
});

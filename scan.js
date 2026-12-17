"use strict";
const dialog=$("scannerDialog"), video=$("scannerVideo"), statusLine=$("scannerStatus");
let session,engine;
function remember({ean,name,packageSize,location,kind}){
  try{localStorage.setItem("fm.product."+ean,JSON.stringify({name,packageSize,location,kind}))}catch{}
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
    if(name)return {name,packageSize:p.quantity,source:"Open Food Facts · ODbL"};
  }catch{}finally{clearTimeout(timeout)}
  return {source:"Kein Treffer oder offline. Namen einmal ergänzen."};
}
function frame(dating){
  const w=video.videoWidth,h=video.videoHeight;
  const scale=Math.max(video.clientWidth/w,video.clientHeight/h);
  const width=video.clientWidth*.9/scale,height=video.clientHeight*.34/scale;
  const c=document.createElement("canvas");
  c.width=Math.min(1600,Math.round(width*(dating?3:1)));c.height=Math.round(height*c.width/width);
  const ctx=c.getContext("2d");
  ctx.drawImage(video,(w-width)/2,(h-height)/2,width,height,0,0,c.width,c.height);
  return c;
}
function enhance(canvas) {
  const ctx=canvas.getContext("2d"),im=ctx.getImageData(0,0,canvas.width,canvas.height),a=im.data;
  const hist=new Uint32Array(256);
  for(let i=0;i<a.length;i+=4){const g=(a[i]+2*a[i+1]+a[i+2])>>2; a[i]=a[i+1]=a[i+2]=g; hist[g]++;}
  const limit=canvas.width*canvas.height*.025;
  let low=0,high=255,n=0;
  while(low<255 && (n+=hist[low])<limit)low++;
  n=0;while(high>0 && (n+=hist[high])<limit)high--;
  if(high-low>10)for(let i=0;i<a.length;i+=4){const g=Math.max(0,Math.min(255,(a[i]-low)*255/(high-low)));a[i]=a[i+1]=a[i+2]=g;}
  ctx.putImageData(im,0,0);
  return canvas;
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
  await worker.setParameters({tessedit_pageseg_mode:"6",tessedit_char_whitelist:"0123456789./-,: "});
  return worker;
}
function stop(){
  const old=session;session=null;
  clearTimeout(old?.timer);
  old?.stream?.getTracks().forEach(t=>t.stop());
  video.srcObject=null;
}
function finish(s,candidates=[]){
  if(session!==s)return;
  stop();dialog.close();resetForm();
  $("dialogTitle").textContent="Angaben prüfen";
  $("foodName").value=(s.item?.name||"").slice(0,80);
  setQuantity(1);
  // Old barcode cache may contain text quantities; do not reuse old counts.
  $("packageSize").value=String(s.item?.packageSize ?? quantityInfo({quantity:s.item?.quantity}).packageSize).slice(0,40);
  if(s.item?.location && activeLocation==="Alle")$("foodLocation").value=s.item.location;
  $("ean").value=s.code||"";
  $("kind").value=s.item?.kind||"MHD";
  const origin=[s.code,s.item?.source].filter(Boolean).join(" · ");
  function pick(candidate) {
    $("foodDate").value=candidate.iso;
    $("origin").textContent=[origin,candidate.inferred?"Jahreszahl geschätzt – bitte unbedingt prüfen.":"Datum erkannt – bitte prüfen.","Datumsart mit der Packung vergleichen."].filter(Boolean).join(" · ");
  }
  $("origin").textContent=[origin,"Bitte Datum und Datumsart mit der Packung vergleichen."].filter(Boolean).join(" · ");
  if(candidates.length===1) pick(candidates[0]);
  if(candidates.length>1){
    const choices=$("dateChoices");
    choices.classList.remove("hidden");
    const label=document.createElement("p");label.textContent="Mehrere mögliche Daten erkannt – bitte das richtige auswählen.";choices.append(label);
    for(const c of candidates){
      const button=document.createElement("button");button.type="button";button.className="secondary-button";
      button.textContent=c.iso.split("-").reverse().join(".")+(c.inferred?" (Jahr geschätzt)":"");
      button.onclick=()=>{pick(c);choices.classList.add("hidden");};choices.append(button);
    }
  }
  foodDialog.showModal();foodDialog.scrollTop=0;
}
async function startDate(s,code){
  s.phase="loading";s.code=code;
  $("step").textContent="2 / 2 · Datum";
  $("guide").textContent="Datum waagerecht in den Rahmen halten, z. B. 24.12.27 oder 24.12. Auch ohne Jahreszahl möglich.";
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
    s.phase="date";s.previous="";s.frames=0;statusLine.textContent="Suche Datum …";
    tick(s);
  }catch{if(session===s)statusLine.textContent="Texterkennung nicht verfügbar. Bitte Datum selbst eintragen."}
}
async function tick(s){
  if(session!==s || s.phase==="loading")return;
  const dating=s.phase==="date";
  if(video.readyState>=2 && video.clientWidth){
    try{
      const c=frame(dating);
      if(dating){
        // Alternate contrast-enhanced and raw frames. A single valid reading
        // is enough to prefill the editable form; nothing is saved automatically.
        const improved=(s.frames++ % 2===0);
        await s.worker.setParameters({tessedit_pageseg_mode:improved?"6":"7"});
        if(session!==s)return;
        const result=await s.worker.recognize(improved?enhance(c):c);
        if(session!==s)return;
        const candidates=dateCandidates(result.data.text);
        if(candidates.length){finish(s,candidates);return;}
        statusLine.textContent="Suche Datum … bitte näher heranhalten und auf Schärfe achten.";
      }else{
        const value=barcode(c);
        if(session!==s)return;
        if(value && value===s.previous){s.previous="";startDate(s,value);return;}
        s.previous=value;statusLine.textContent=value?"Stillhalten … "+value:"Suche Barcode …";
      }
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

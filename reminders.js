"use strict";
const reminderDays=$("reminderDays");
let reminderBusy=false;
const reminderKey="fm.reminders.enabled", reminderDaysKey="fm.reminders.days", notifiedKey="fm.reminders.notified";
function setting(key,fallback=""){try{return localStorage.getItem(key)??fallback}catch{return fallback}}
function writeSetting(key,value){try{localStorage.setItem(key,value)}catch{}}
reminderDays.value=["1","3","7"].includes(setting(reminderDaysKey))?setting(reminderDaysKey):"3";
function updateReminderStatus(){
  const allowed=typeof Notification!=="undefined"&&Notification.permission==="granted";
  const supported=typeof Notification!=="undefined"&&"serviceWorker" in navigator;
  const enabled=allowed&&setting(reminderKey)==="1";
  $("enableReminders").classList.toggle("hidden",enabled);
  $("disableReminders").classList.toggle("hidden",!enabled);
  $("enableReminders").disabled=!supported;
  $("reminderStatus").textContent=enabled?"Mitteilungen bei App-Nutzung aktiv.":!supported?"Systemmitteilungen hier nicht verfügbar. Auf dem iPhone als Home-Bildschirm-App öffnen oder Kalenderexport verwenden.":Notification.permission==="denied"?"Berechtigung fehlt. In den Systemeinstellungen Mitteilungen erlauben oder Kalenderexport verwenden.":"Mitteilungen sind ausgeschaltet.";
}
$("enableReminders").onclick=async()=>{
  try{
    if(await Notification.requestPermission()==="granted"){
      writeSetting(reminderKey,"1");
      showToast("Mitteilungen aktiviert");
      await checkReminders();
    }
  }catch{showToast("Mitteilungen nicht verfügbar")}
  updateReminderStatus();
};
$("disableReminders").onclick=()=>{
  writeSetting(reminderKey,"0");
  if(navigator.clearAppBadge)navigator.clearAppBadge().catch(()=>{});
  updateReminderStatus();
};
reminderDays.onchange=()=>{writeSetting(reminderDaysKey,reminderDays.value);void checkReminders();};
async function checkReminders(foods){
  if(!db||document.hidden||reminderBusy||setting(reminderKey)!=="1"||typeof Notification==="undefined"||Notification.permission!=="granted"||!("serviceWorker" in navigator))return;
  reminderBusy=true;
  try{
    foods=foods||await getFoods();
    const due=foods.filter(f=>daysUntil(f.expiry)<=Number(reminderDays.value));
    if(navigator.setAppBadge&&due.length)await navigator.setAppBadge(sumQuantity(due)).catch(()=>{});
    else if(navigator.clearAppBadge&&!due.length)await navigator.clearAppBadge().catch(()=>{});
    const now=new Date(),today=[now.getFullYear(),now.getMonth()+1,now.getDate()].join("-");
    let notified={};
    try{notified=JSON.parse(setting(notifiedKey,"{}"))||{}}catch{}
    if(notified.day!==today)notified={day:today,items:[]};
    const keys=new Set(Array.isArray(notified.items)?notified.items:[]);
    const key=f=>JSON.stringify([f.id,f.expiry,quantityInfo(f).count]);
    const fresh=due.filter(f=>!keys.has(key(f)));
    if(!fresh.length)return;
    const reg=await navigator.serviceWorker.getRegistration();
    if(!reg?.active)return;
    const total=sumQuantity(fresh),names=fresh.slice(0,3).map(f=>f.name).join(", ");
    await reg.showNotification("FridgeMate · Lebensmittel prüfen",{body:total+" Stück bald fällig oder Datum vorbei: "+names+(fresh.length>3?" …":""),tag:"fm-due",icon:"./icon.svg",data:{url:new URL("./",document.baseURI).href}});
    fresh.forEach(f=>keys.add(key(f)));
    writeSetting(notifiedKey,JSON.stringify({day:today,items:[...keys]}));
  }catch{}finally{reminderBusy=false}
}
$("exportReminders").onclick=async()=>{
  const {count,text}=buildCalendar(await getFoods(),Number(reminderDays.value));
  if(!count){showToast("Keine zukünftigen Termine vorhanden");return;}
  const file=new File([text],"FridgeMate-Erinnerungen.ics",{type:"text/calendar"});
  if(navigator.canShare?.({files:[file]})){
    try{await navigator.share({files:[file],title:"FridgeMate-Erinnerungen"});return;}catch(e){if(e.name==="AbortError")return;}
  }
  const url=URL.createObjectURL(file),a=document.createElement("a");a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
};
document.addEventListener("visibilitychange",()=>{if(!document.hidden){updateReminderStatus();void checkReminders();}});
setInterval(()=>{if(!document.hidden&&db){void render();}},60000);
updateReminderStatus();

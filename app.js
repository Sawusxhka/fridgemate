const DB_NAME = "FridgeMateDB";
const STORE = "foods";
let db;
let activeLocation = "Alle";
let toastTimer;
const $ = (id) => document.getElementById(id);
const foodDialog = $("foodDialog");
const foodForm = $("foodForm");
const qtySelect = $("foodQuantity");
function setQuantity(count = 1) {
  qtySelect.replaceChildren();
  const max = 100;
  for (let i=1;i<=max;i++) qtySelect.add(new Option(i+" Stück",String(i)));
  if(count>max) qtySelect.add(new Option(count+" Stück",String(count)));
  qtySelect.value=String(count);
}
setQuantity();

function openDB() {
  return new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) return reject(new Error("Dieser Browser unterstützt keine lokale Datenbank."));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) {
        const store = database.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("expiry", "expiry", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
function storeRequest(mode, action, item) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const store = tx.objectStore(STORE);
    const req = action === "all" ? store.getAll() : action === "delete" ? store.delete(item) : store.put(item);
    tx.oncomplete = () => resolve(req.result); tx.onabort = () => reject(tx.error);
    req.onerror = () => reject(req.error);
  });
}
const getFoods = () => storeRequest("readonly", "all");
const saveFood = (food) => storeRequest("readwrite", "put", food);
const deleteFood = (id) => storeRequest("readwrite", "delete", id);

function dateOnly(dateString) {
  const [y,m,d] = dateString.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function daysUntil(dateString) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((dateOnly(dateString) - today) / 86400000);
}
function dateLabel(dateString) {
  const days = daysUntil(dateString);
  if (days < 0) return `Seit ${Math.abs(days)} ${Math.abs(days) === 1 ? "Tag" : "Tagen"} überschritten`;
  if (days === 0) return "Heute fällig";
  if (days === 1) return "Morgen fällig";
  return `In ${days} Tagen fällig`;
}
function urgencyClass(dateString) {
  const days = daysUntil(dateString);
  return days < 0 ? "expired" : days <= 3 ? "soon" : "";
}
function emojiFor(name) {
  const n = name.toLowerCase();
  const map = [["milch","🥛"],["käse","🧀"],["joghurt","🥣"],["butter","🧈"],["eier","🥚"],["apfel","🍎"],["banane","🍌"],["tomate","🍅"],["paprika","🫑"],["gurke","🥒"],["salat","🥬"],["brot","🍞"],["fleisch","🥩"],["hähn","🍗"],["fisch","🐟"],["pizza","🍕"],["saft","🧃"],["wasser","💧"],["nudel","🍝"],["reis","🍚"],["erdbeer","🍓"],["traube","🍇"]];
  return (map.find(([key]) => n.includes(key)) || [null,"🍽️"])[1];
}
function locationEmoji(location) {
  return location === "Kühlschrank" ? "❄️" : location === "Gefrierschrank" ? "🧊" : "🧺";
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function showToast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2400);
}
async function render() {
  const foods = await getFoods();
  const expired = sumQuantity(foods.filter(f => daysUntil(f.expiry) < 0));
  const soon = sumQuantity(foods.filter(f => daysUntil(f.expiry) >= 0 && daysUntil(f.expiry) <= 3));
  $("totalCount").textContent = sumQuantity(foods);
  $("soonCount").textContent = soon;
  $("expiredCount").textContent = expired;
  const query = $("searchInput").value.trim().toLocaleLowerCase("de");
  const visible = foods.filter(f => (activeLocation === "Alle" || f.location === activeLocation) &&
    (f.name.toLocaleLowerCase("de").includes(query) || (f.note || "").toLocaleLowerCase("de").includes(query)))
    .sort((a,b) => a.expiry.localeCompare(b.expiry));
  $("visibleCount").textContent = sumQuantity(visible);
  $("emptyState").classList.toggle("hidden", visible.length !== 0);
  $("foodList").innerHTML = visible.map(food => {
    const urgency = urgencyClass(food.expiry);
    const {count,packageSize} = quantityInfo(food);
    const quantity = ` · ${count} Stk.${packageSize ? " · "+escapeHTML(packageSize) : ""}`;
    const note = food.note ? ` · ${escapeHTML(food.note)}` : "";
    return `<article class="food-card">
      <div class="food-emoji">${emojiFor(food.name)}</div>
      <div class="food-main">
        <div class="food-title">${escapeHTML(food.name)}</div>
        <div class="food-meta">${locationEmoji(food.location)} ${escapeHTML(food.location)}${quantity}${note}</div>
        <div class="food-date ${urgency}">${escapeHTML(food.kind||"Datum")} · ${food.expiry.split("-").reverse().join(".")} · ${dateLabel(food.expiry)}</div>
      </div>
      <div class="card-actions">
        <button class="small-action" data-edit="${escapeHTML(food.id)}" aria-label="Bearbeiten">✎</button>
      </div>
    </article>`;
  }).join("");
  if(typeof checkReminders==="function") void checkReminders(foods);
  $("foodList").querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => editFood(btn.dataset.edit)));
}
function resetForm() {
  foodForm.reset(); setQuantity(); $("dateChoices").replaceChildren(); $("dateChoices").classList.add("hidden"); $("foodId").value = ""; $("dialogTitle").textContent = "Hinzufügen";
  $("deleteBtn").classList.add("hidden"); $("foodLocation").value = "Kühlschrank";
  $("foodDate").value = ""; $("ean").value=""; $("origin").textContent=""; $("kind").value="Bitte prüfen"; $("foodLocation").value=activeLocation==="Alle"?"Kühlschrank":activeLocation;
}
function addFood() { resetForm(); foodDialog.showModal(); setTimeout(() => $("foodName").focus(), 100); }
async function editFood(id) {
  const food = (await getFoods()).find(f => f.id === id); if (!food) return;
  resetForm(); $("kind").value=food.kind||"Bitte prüfen"; $("ean").value=food.ean||""; $("foodId").value = food.id; $("foodName").value = food.name; setQuantity(quantityInfo(food).count); $("packageSize").value=quantityInfo(food).packageSize;
  $("foodLocation").value = food.location; $("foodDate").value = food.expiry; $("foodNote").value = food.note || "";
  $("dialogTitle").textContent = "Bearbeiten"; $("deleteBtn").classList.remove("hidden"); foodDialog.showModal();
}
foodForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("foodId").value || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  const existing = (await getFoods()).find(f => f.id === id);
  const food = { id, kind:$("kind").value, ean:$("ean").value, name: $("foodName").value.trim(), quantity: Number($("foodQuantity").value), packageSize: $("packageSize").value.trim(),
    location: $("foodLocation").value, expiry: $("foodDate").value, note: $("foodNote").value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (!food.name || !food.expiry) return;
  if(food.kind==="Bitte prüfen"){alert("Bitte MHD oder Verbrauchsdatum auswählen.");return} try{await saveFood(food)}catch{alert("Speichern fehlgeschlagen. Prüfe den freien Speicher.");return} if(food.ean) remember(food); foodDialog.close(); await render(); showToast("Lebensmittel gespeichert");
});
$("deleteBtn").addEventListener("click", async () => {
  const id = $("foodId").value; if (!id) return;
  if (confirm("Diesen Eintrag mit allen zugehörigen Stückzahlen wirklich löschen?")) { await deleteFood(id); foodDialog.close(); await render(); showToast("Lebensmittel gelöscht"); }
});
$("addBtn").addEventListener("click", addFood);
$("emptyAddBtn").addEventListener("click", addFood);
$("addNav").addEventListener("click", addFood);
$("closeDialog").addEventListener("click", () => foodDialog.close());
$("searchInput").addEventListener("input", render);
$("locationFilters").querySelectorAll("[data-location]").forEach(btn => btn.addEventListener("click", () => {
  activeLocation = btn.dataset.location;
  $("locationFilters").querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b === btn));
  render();
}));
$("settingsBtn").addEventListener("click", () => { if(typeof updateReminderStatus==="function")updateReminderStatus(); $("infoDialog").showModal(); });
$("closeInfo").addEventListener("click", () => $("infoDialog").close());
$("closeInfo2").addEventListener("click", () => $("infoDialog").close());
$("tipsNav").addEventListener("click", () => $("tipsDialog").showModal());
$("closeTips").addEventListener("click", () => $("tipsDialog").close());
$("closeTips2").addEventListener("click", () => $("tipsDialog").close());
$("homeNav").addEventListener("click", () => { activeLocation = "Alle"; $("searchInput").value = ""; $("locationFilters").querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b.dataset.location === "Alle")); render(); });

$("todayLabel").textContent = new Intl.DateTimeFormat("de-DE",{weekday:"long",day:"numeric",month:"long"}).format(new Date()).toUpperCase();

(async function init() {
  try {
    db = await openDB();
    await render();
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").then(()=>{if(typeof checkReminders==="function") void checkReminders();}).catch(() => {});
    }
  } catch (error) {
    $("emptyState").classList.remove("hidden");
    $("emptyState").querySelector("h3").textContent = "Speicher konnte nicht gestartet werden";
    $("emptyState").querySelector("p").textContent = error.message;
  }
})();

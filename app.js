const DB_NAME = "FridgeMateDB";
const STORE = "foods";
let db;
let activeLocation = "Alle";
let toastTimer;
const $ = (id) => document.getElementById(id);
const foodDialog = $("foodDialog");
const foodForm = $("foodForm");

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
    req.onsuccess = () => resolve(req.result);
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
  if (days < 0) return `Seit ${Math.abs(days)} ${Math.abs(days) === 1 ? "Tag" : "Tagen"} abgelaufen`;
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
  const map = [["milch","🥛"],["käse","🧀"],["joghurt","🥣"],["butter","🧈"],["ei","🥚"],["apfel","🍎"],["banane","🍌"],["tomate","🍅"],["paprika","🫑"],["gurke","🥒"],["salat","🥬"],["brot","🍞"],["fleisch","🥩"],["hähn","🍗"],["fisch","🐟"],["pizza","🍕"],["saft","🧃"],["wasser","💧"],["nudel","🍝"],["reis","🍚"],["erdbeer","🍓"],["traube","🍇"]];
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
  const expired = foods.filter(f => daysUntil(f.expiry) < 0).length;
  const soon = foods.filter(f => daysUntil(f.expiry) >= 0 && daysUntil(f.expiry) <= 3).length;
  $("totalCount").textContent = foods.length;
  $("soonCount").textContent = soon;
  $("expiredCount").textContent = expired;
  const query = $("searchInput").value.trim().toLocaleLowerCase("de");
  const visible = foods.filter(f => (activeLocation === "Alle" || f.location === activeLocation) &&
    (f.name.toLocaleLowerCase("de").includes(query) || (f.note || "").toLocaleLowerCase("de").includes(query)))
    .sort((a,b) => a.expiry.localeCompare(b.expiry));
  $("visibleCount").textContent = visible.length;
  $("emptyState").classList.toggle("hidden", visible.length !== 0);
  $("foodList").innerHTML = visible.map(food => {
    const urgency = urgencyClass(food.expiry);
    const quantity = food.quantity ? ` · ${escapeHTML(food.quantity)}` : "";
    const note = food.note ? ` · ${escapeHTML(food.note)}` : "";
    return `<article class="food-card">
      <div class="food-emoji">${emojiFor(food.name)}</div>
      <div class="food-main">
        <div class="food-title">${escapeHTML(food.name)}</div>
        <div class="food-meta">${locationEmoji(food.location)} ${escapeHTML(food.location)}${quantity}${note}</div>
        <div class="food-date ${urgency}">${dateLabel(food.expiry)}</div>
      </div>
      <div class="card-actions">
        <button class="small-action" data-edit="${escapeHTML(food.id)}" aria-label="Bearbeiten">✎</button>
      </div>
    </article>`;
  }).join("");
  $("foodList").querySelectorAll("[data-edit]").forEach(btn => btn.addEventListener("click", () => editFood(btn.dataset.edit)));
}
function resetForm() {
  foodForm.reset(); $("foodId").value = ""; $("dialogTitle").textContent = "Hinzufügen";
  $("deleteBtn").classList.add("hidden"); $("foodLocation").value = "Kühlschrank";
  $("foodDate").value = new Date().toISOString().slice(0,10);
}
function addFood() { resetForm(); foodDialog.showModal(); setTimeout(() => $("foodName").focus(), 100); }
async function editFood(id) {
  const food = (await getFoods()).find(f => f.id === id); if (!food) return;
  $("foodId").value = food.id; $("foodName").value = food.name; $("foodQuantity").value = food.quantity || "";
  $("foodLocation").value = food.location; $("foodDate").value = food.expiry; $("foodNote").value = food.note || "";
  $("dialogTitle").textContent = "Bearbeiten"; $("deleteBtn").classList.remove("hidden"); foodDialog.showModal();
}
foodForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const id = $("foodId").value || (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
  const existing = (await getFoods()).find(f => f.id === id);
  const food = { id, name: $("foodName").value.trim(), quantity: $("foodQuantity").value.trim(),
    location: $("foodLocation").value, expiry: $("foodDate").value, note: $("foodNote").value.trim(),
    createdAt: existing?.createdAt || new Date().toISOString(), updatedAt: new Date().toISOString() };
  if (!food.name || !food.expiry) return;
  await saveFood(food); foodDialog.close(); await render(); showToast("Lebensmittel gespeichert");
});
$("deleteBtn").addEventListener("click", async () => {
  const id = $("foodId").value; if (!id) return;
  if (confirm("Dieses Lebensmittel wirklich löschen?")) { await deleteFood(id); foodDialog.close(); await render(); showToast("Lebensmittel gelöscht"); }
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
$("settingsBtn").addEventListener("click", () => $("infoDialog").showModal());
$("closeInfo").addEventListener("click", () => $("infoDialog").close());
$("closeInfo2").addEventListener("click", () => $("infoDialog").close());
$("tipsNav").addEventListener("click", () => $("tipsDialog").showModal());
$("closeTips").addEventListener("click", () => $("tipsDialog").close());
$("closeTips2").addEventListener("click", () => $("tipsDialog").close());
$("homeNav").addEventListener("click", () => { activeLocation = "Alle"; $("searchInput").value = ""; $("locationFilters").querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b.dataset.location === "Alle")); render(); });

let scanStream = null;
let scanTimer = null;
async function stopScanner() {
  clearTimeout(scanTimer);
  if (scanStream) scanStream.getTracks().forEach(track => track.stop());
  scanStream = null; $("scannerVideo").srcObject = null;
  if ($("scannerDialog").open) $("scannerDialog").close();
}
$("scanBtn").addEventListener("click", () => {
  $("scannerStatus").textContent = ("BarcodeDetector" in window) ? "Bereit zum Scannen." : "Dein Browser unterstützt die native Barcode-Erkennung nicht. Du kannst den Scanner trotzdem öffnen, sofern eine kompatible Bibliothek später ergänzt wird.";
  $("scannerDialog").showModal();
});
$("closeScanner").addEventListener("click", stopScanner);
$("stopScanner").addEventListener("click", stopScanner);
$("startScanner").addEventListener("click", async () => {
  if (!navigator.mediaDevices?.getUserMedia) { $("scannerStatus").textContent = "Kamerazugriff ist hier nicht verfügbar. Öffne die App über eine HTTPS-Adresse in Safari."; return; }
  if (!("BarcodeDetector" in window)) { $("scannerStatus").textContent = "Diese iOS-/Browser-Version bietet BarcodeDetector nicht. Bitte Produkt manuell hinzufügen; ein alternativer Scanner kann später ergänzt werden."; return; }
  try {
    const detector = new BarcodeDetector({formats:["ean_13","ean_8","upc_a","upc_e","code_128"]});
    scanStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
    $("scannerVideo").srcObject = scanStream; await $("scannerVideo").play();
    $("scannerStatus").textContent = "Suche Barcode …";
    const scan = async () => {
      if (!scanStream) return;
      try {
        const codes = await detector.detect($("scannerVideo"));
        if (codes.length) {
          const code = codes[0].rawValue;
          await stopScanner();
          $("foodName").value = "";
          addFood();
          showToast(`Barcode erkannt: ${code} – Produktname bitte prüfen/eintragen`);
          $("foodName").focus();
          return;
        }
      } catch (_) {}
      scanTimer = setTimeout(scan, 350);
    };
    scan();
  } catch (error) {
    $("scannerStatus").textContent = error.name === "NotAllowedError" ? "Kamerazugriff wurde verweigert. Erlaube Safari den Kamerazugriff in den Einstellungen." : "Kamera konnte nicht gestartet werden. Prüfe die HTTPS-Verbindung und Kameraberechtigung.";
  }
});
$("todayLabel").textContent = new Intl.DateTimeFormat("de-DE",{weekday:"long",day:"numeric",month:"long"}).format(new Date()).toUpperCase();

(async function init() {
  try {
    db = await openDB();
    await render();
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  } catch (error) {
    $("emptyState").classList.remove("hidden");
    $("emptyState").querySelector("h3").textContent = "Speicher konnte nicht gestartet werden";
    $("emptyState").querySelector("p").textContent = error.message;
  }
})();

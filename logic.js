"use strict";
// Pure helpers, also used by the regression tests.
function isoDate(year, month, day) {
  if (!Number.isInteger(year) || year < 2000 || year > 2099 ||
      month < 1 || month > 12 || day < 1 || day > 31) return "";
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return "";
  return [year, String(month).padStart(2,"0"), String(day).padStart(2,"0")].join("-");
}
function inferYear(day, month, now = new Date()) {
  const year = now.getFullYear();
  const today = Date.UTC(year, now.getMonth(), now.getDate());
  // Keep recently passed dates (up to 30 days) rather than silently making
  // an expired item look fresh. Otherwise choose the next valid occurrence.
  const possibilities = [];
  for (let y = year - 1; y <= year + 8; y++) {
    const iso = isoDate(y, month, day);
    if (iso) possibilities.push(iso);
  }
  return possibilities.find(iso => Date.parse(iso + "T00:00:00Z") >= today - 30*86400000) || "";
}
function dateCandidates(text, now = new Date()) {
  const found = new Map();
  function add(raw, d, m, y) {
    const inferred = y == null;
    const iso = inferred ? inferYear(+d,+m,now) : isoDate(y.length === 2 ? 2000 + +y : +y,+m,+d);
    if (iso && (!found.has(iso) || !inferred)) found.set(iso,{iso,inferred,raw:raw.trim()});
  }
  for (const original of String(text).split(/\r?\n/)) {
    const line = original.normalize("NFKC").replace(/[·•,:]/g,".").replace(/[–—]/g,"-");
    // Match the longest numeric run first, even if it is an invalid date.
    // This prevents 31.02.2027 becoming a plausible yearless suffix.
    const re = /(?<![\d.\/-])(?:\d{4}[.\/-]\d{1,2}[.\/-]\d{1,2}|\d{1,2}(?:\s*[.\/-]\s*|[ \t]+)\d{1,4}(?:(?:\s*[.\/-]\s*|[ \t]+)\d{1,4})?|\d+)(?!\d)/g;
    for (const match of line.matchAll(re)) {
      const raw = match[0], parts = raw.split(/[.\/\-\s]+/);
      if (parts.length === 3) {
        const [a,b,c] = parts;
        if (a.length === 4 && b.length <= 2 && c.length <= 2) add(raw,c,b,a);
        else if (a.length <= 2 && b.length <= 2 && [2,4].includes(c.length)) add(raw,a,b,c);
      } else if (parts.length === 2) {
        const [a,b] = parts;
        if (a.length <= 2 && b.length <= 2) add(raw,a,b);
      } else if (parts.length === 1) {
        const v=parts[0];
        if (v.length === 8 && /^20\d{2}/.test(v)) {
          add(raw,v.slice(6),v.slice(4,6),v.slice(0,4)); // YYYYMMDD
          add(raw,v.slice(0,2),v.slice(2,4),v.slice(4)); // DDMMYYYY if valid too
        } else if ([6,8].includes(v.length)) {
          add(raw,v.slice(0,2),v.slice(2,4),v.slice(4));
        } else if (v.length === 4) {
          add(raw,v.slice(0,2),v.slice(2)); // DDMM; always flagged as inferred
        }
      }
    }
  }
  return [...found.values()];
}
function quantityInfo(food) {
  const value = food?.quantity;
  const legacy = typeof value === "string" ? value.trim() : "";
  const parsed = legacy.match(/^(\d+)\s*(?:st(?:ück|k\.?)?|pack(?:ung(?:en)?)?|flasche[n]?|dose[n]?|becher|glas|gläser|karton[s]?|päckchen)?\s*$/i);
  const multiple = legacy.match(/^(\d+)\s*[x×]\s*(.+)$/i);
  const valid = n => Number.isSafeInteger(n) && n > 0;
  let count = typeof value === "number" ? value : parsed ? Number(parsed[1]) : multiple ? Number(multiple[1]) : 1;
  if (!valid(count)) count = 1;
  const size = food?.packageSize ?? (multiple ? multiple[2] : legacy && !parsed ? legacy : "");
  return {count,packageSize:String(size || "")};
}
function sumQuantity(foods) {
  return foods.reduce((sum,food) => sum + quantityInfo(food).count, 0);
}
function calendarEscape(value) {
  return String(value).replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");
}
function foldCalendarLine(line) {
  const encoder = new TextEncoder();
  const chunks = [];
  let chunk="", bytes=0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) { chunks.push(chunk); chunk=" "; bytes=1; }
    chunk += char; bytes += size;
  }
  chunks.push(chunk);
  return chunks.join("\r\n");
}
function buildCalendar(foods, leadDays, now = new Date()) {
  const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,"");
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,"0"),String(now.getDate()).padStart(2,"0")].join("-");
  const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//FridgeMate//Erinnerungen//DE","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  let count=0;
  for (const food of foods) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(food.expiry) || food.expiry<today) continue;
    const [y,m,d]=food.expiry.split("-").map(Number);
    const date=new Date(y,m-1,d,9,0);
    const end=new Date(y,m-1,d,9,15);
    const isoLocal = t => [t.getFullYear(),String(t.getMonth()+1).padStart(2,"0"),String(t.getDate()).padStart(2,"0")].join("")+"T"+String(t.getHours()).padStart(2,"0")+String(t.getMinutes()).padStart(2,"0")+"00";
    // If today's 09:00 has already passed, leave today's item to the app overview.
    if(date <= now) continue;
    const title=calendarEscape(food.name+" · "+quantityInfo(food).count+" Stk. · "+(food.kind||"Datum"));
    lines.push("BEGIN:VEVENT","UID:"+calendarEscape(food.id)+"@fridgemate.local","DTSTAMP:"+stamp,"DTSTART:"+isoLocal(date),"DTEND:"+isoLocal(end),"SUMMARY:"+title,"DESCRIPTION:Datum auf der Packung prüfen. Änderungen in FridgeMate werden nicht automatisch synchronisiert.");
    const leadDate=new Date(y,m-1,d-leadDays,9,0);
    if (leadDays > 0 && leadDate > now) lines.push("BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:-P"+leadDays+"D","DESCRIPTION:"+title,"END:VALARM");
    lines.push("BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:PT0M","DESCRIPTION:"+title,"END:VALARM","END:VEVENT");
    count++;
  }
  lines.push("END:VCALENDAR");
  return {count,text:lines.map(foldCalendarLine).join("\r\n")+"\r\n"};
}
if (typeof module !== "undefined") module.exports={isoDate,inferYear,dateCandidates,quantityInfo,sumQuantity,buildCalendar};

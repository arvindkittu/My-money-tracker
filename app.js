"use strict";
const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s), KEY = "mm3", TW = 9;
const pad = n => String(n).padStart(2, "0");
const iso = d => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const today = () => iso(new Date());
const r2 = n => Math.round(n * 100) / 100;
const NF2 = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }); // one formatter, reused for every amount
const fmt = n => "₹" + NF2.format(+n);
const sgn = n => (n >= 0 ? "+" : "−") + fmt(r2(Math.abs(n)));
const sfmt = n => { const v = Math.round((+n || 0) * 100) / 100, a = Math.abs(v), sg = v < 0 ? "−" : "", tr = x => x.toFixed(2).replace(/\.?0+$/, ""); if (a >= 1e7) return sg + "₹" + tr(a / 1e7) + " Cr"; if (a >= 1e5) return sg + "₹" + tr(a / 1e5) + "L"; if (a >= 1000) return sg + "₹" + tr(a / 1000) + "K"; return sg + "₹" + a.toLocaleString("en-IN", { maximumFractionDigits: 2 }); };
const ssgn = n => (n >= 0 ? "+" : "−") + sfmt(Math.abs(n));
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const DTFS = {}; // date formatters are made once per option set, not once per call
const mname = (k, o) => { const key = JSON.stringify(o || { month: "long" }), f = DTFS[key] || (DTFS[key] = new Intl.DateTimeFormat("en-IN", o || { month: "long" })); return f.format(new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1)); };
const TIMEF = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
const sum = a => r2(a.reduce((s, t) => s + t.amount, 0));
const DC = {
  expense: [["Food", "🍔", "#f59e0b"], ["Bills", "🧾", "#a78bfa"], ["Home", "🏠", "#34d399"], ["Health", "🏥", "#f87171"], ["EMI", "🏦", "#fb923c"], ["Travel", "🚗", "#60a5fa"], ["Shopping", "🛍️", "#f472b6"], ["Investment", "📈", "#22d3ee"], ["Other", "📦", "#9ca3af"]],
  income: [["Salary", "💼", "#34d399"], ["Business", "🏢", "#f59e0b"], ["Side income", "💻", "#60a5fa"], ["Bonus", "🎉", "#f472b6"], ["Interest", "📈", "#a78bfa"], ["Other", "💰", "#9ca3af"]]
};
const fresh = () => ({ tx: [], budgets: {}, cats: JSON.parse(JSON.stringify(DC)), name: "My Money", del: {}, su: 0, rec: [], goals: [], loans: [], gent: [], cb: {} });
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
if (!S || !Array.isArray(S.tx)) S = fresh();
S.del = S.del || {}; S.iq = S.iq || {}; S.su = S.su || 0; S.rec = S.rec || []; S.goals = S.goals || []; S.loans = S.loans || []; S.gent = S.gent || []; delete S.inv; delete S.snaps; try { localStorage.removeItem("mm3pk"); } catch (e) {} S.cb = S.cb || {};
const saveLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { alert("Could not save data on this device."); } };
const save = () => { saveLocal(); schedSync(); };
let type = "expense", range = "1M", vm = today().slice(0, 7), D = null, B = 0, tab = "insights";
const budgetFor = m => { const k = Object.keys(S.budgets).filter(x => x <= m).sort().pop(); return k ? S.budgets[k] : 0; };
const catInfo = (t, n) => S.cats[t].find(c => c[0] === n) || ["Other", "📦", "#9ca3af"];
const sheet = $("#sheet"), scrim = $("#scrim");
const ICO_ED = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg>', ICO_DEL = '<svg viewBox="0 0 24 24"><path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6"/></svg>', CHECK = '<svg viewBox="0 0 24 24" style="width:26px;height:26px;stroke:#000;fill:none;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const showSheet = () => { scrim.classList.add("on"); sheet.classList.add("open"); };
const hideSheet = () => { MS = null; GF = null; scrim.classList.remove("on"); sheet.classList.remove("open"); if (document.activeElement) document.activeElement.blur(); };
scrim.onclick = hideSheet;

/* ---------- Dashboard ---------- */
function render() {
  const selV = type + "|" + range + "|" + vm;
  if (selV !== selKey) { selIdx = -1; fltOn = false; selKey = selV; }
  $$("#typeSeg button").forEach(b => b.classList.toggle("on", b.dataset.t === type));
  $$("#rangeSeg button").forEach(b => b.classList.toggle("on", b.dataset.r === range));
  const yr = String(new Date().getFullYear()), all = type === "net" ? S.tx : S.tx.filter(t => t.type === type), isN = type === "net";
  const list = range === "1M" ? all.filter(t => t.date.startsWith(vm)) : range === "1Y" ? all.filter(t => t.date.startsWith(yr)) : all;
  $("#period").textContent = range === "1M" ? mname(vm) + (vm.slice(0, 4) !== yr ? " " + vm.slice(0, 4) : "") : range === "1Y" ? yr : "All time";
  $("#mPrev").classList.toggle("hide", range !== "1M"); $("#mNext").classList.toggle("hide", range !== "1M"); $("#mNext").disabled = vm >= today().slice(0, 7);
  const tot = sum(list), bud = budgetFor(vm), isB = type === "expense" && range === "1M";
  const iS = sum(list.filter(t => t.type === "income")), eS = sum(list.filter(t => t.type === "expense")), nv = r2(iS - eS);
  $("#total").textContent = isN ? sgn(nv) : fmt(tot); $("#total").className = "total" + (isN ? (nv >= 0 ? " pos" : " neg") : "");
  const bl = $("#bl");
  const inScope = t => range === "1M" ? t.date.startsWith(vm) : range === "1Y" ? t.date.startsWith(yr) : true, any = S.tx.some(inScope);
  const net = r2(sum(S.tx.filter(t => t.type === "income" && inScope(t))) - sum(S.tx.filter(t => t.type === "expense" && inScope(t))));
  bl.textContent = isN ? (list.length ? "Income " + fmt(iS) + " · Spent " + fmt(eS) : "") : isB ? (bud ? "of " + fmt(bud) + " budget" : "Set a budget") : (any ? "Net saved " + sgn(net) : "");
  bl.className = "bl" + (isB && bud && tot > bud ? " over" : "") + (!isB && !isN && any ? (net >= 0 ? " pos" : " over") : "");
  const vk = type + "|" + range + "|" + vm, viewChanged = vk !== lastVK; lastVK = vk;
  if (viewChanged) animateChart(list); else chart(list);
  applySelectedHeader();
  const L = $("#list"); if (viewChanged) { L.classList.remove("enter"); void L.offsetWidth; L.classList.add("enter"); }
  syncFilterBtn();
  const fkey = fltOn && selIdx >= 0 && chartGeo ? chartGeo.keys[selIdx] : "";
  const rowsL = fkey ? list.filter(t => t.date.startsWith(fkey)) : list;
  if (!list.length) { L.innerHTML = '<div class="empty">No transactions yet</div>'; return; }
  if (fkey && !rowsL.length) { L.innerHTML = '<div class="empty">No transactions here</div>'; return; }
  if (range === "1M" || fkey) {
    L.innerHTML = [...rowsL].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0) || (b.u || 0) - (a.u || 0)).map(t =>
      `<div class="rw"><div class="ra l"><button class="ed" data-redit="${esc(t.id)}" aria-label="Edit">${ICO_ED}</button></div><div class="ra r"><button class="dl" data-rdel="${esc(t.id)}" aria-label="Delete">${ICO_DEL}</button></div><button class="row" data-id="${esc(t.id)}"><div class="badge">${t.date.slice(8)}<small>${mname(t.date, { month: "short" }).toUpperCase()}</small></div><span class="n">${esc(t.note || t.cat)}${txTime(t)}</span><span class="a ${t.type}">${isN ? (t.type === "income" ? "+" : "−") : ""}${fmt(t.amount)}</span></button></div>`).join("");
  } else {
    const by = {}; list.forEach(t => { const k = t.date.slice(0, 7); by[k] = (by[k] || 0) + (isN && t.type === "expense" ? -t.amount : t.amount); });
    L.innerHTML = Object.keys(by).sort().reverse().map(k =>
      `<button class="row mr" data-m="${k}"><span class="n">${mname(k)}${range === "All" ? " " + k.slice(0, 4) : ""}</span><span class="a ${isN ? (by[k] >= 0 ? "income" : "neg") : type}">${isN ? sgn(r2(by[k])) : fmt(r2(by[k]))}</span><span class="chev">›</span></button>`).join("");
  }
}

var selIdx = -1, selKey = "", chartGeo = null, fltOn = false;
function chart(list, pr) {
  const c = $("#chart"), dpr = window.devicePixelRatio || 1;
  // The size comes from a ResizeObserver, so drawing never forces the page to re-layout. The canvas is resized only when its size changes.
  const box = c._box || (c._box = { w: 0, h: 0, ro: null, drawn: null });
  if (!box.ro && window.ResizeObserver) { box.ro = new ResizeObserver(es => { const t = es[0].target, w = t.clientWidth, h = t.clientHeight, moved = !!box.drawn && (box.drawn.w !== w || box.drawn.h !== h); box.w = w; box.h = h; if (moved) requestAnimationFrame(() => render()); }); box.ro.observe(c); }
  const W = box.w || c.clientWidth, H = box.h || c.clientHeight;
  box.drawn = { w: W, h: H };
  if (c.width !== Math.floor(W * dpr) || c.height !== Math.floor(H * dpr)) { c.width = W * dpr; c.height = H * dpr; }
  const x = c.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.globalAlpha = 1; x.textBaseline = "alphabetic";
  const keys = [], lab = [], now = new Date(), tk = today();
  if (range === "1M") {
    const y = +vm.slice(0, 4), m = +vm.slice(5, 7), n = new Date(y, m, 0).getDate();
    for (let d = 1; d <= n; d++) { keys.push(vm + "-" + pad(d)); lab.push(d); }
  } else {
    let sy = now.getFullYear(), sm = 0, cnt = 12;
    if (range === "All") {
      const f = list.map(t => t.date.slice(0, 7)).sort()[0];
      if (f) { sy = +f.slice(0, 4); sm = +f.slice(5, 7) - 1; }
      else { sm = now.getMonth(); }
      cnt = Math.max(1, (now.getFullYear() - sy) * 12 + now.getMonth() - sm + 1);
    }
    for (let i = 0; i < cnt; i++) {
      const d = new Date(sy, sm + i, 1);
      keys.push(d.getFullYear() + "-" + pad(d.getMonth() + 1));
      lab.push(d.toLocaleDateString("en", { month: "narrow" }));
    }
  }
  const isN = type === "net", kl = range === "1M" ? 10 : 7, at = new Map(keys.map((k, i) => [k, i]));
  // one pass over the list, adding each amount to its day or month, instead of one filter per day
  const aI = keys.map(() => 0), aE = keys.map(() => 0), aA = keys.map(() => 0);
  for (const t of list) { const i = at.get(t.date.slice(0, kl)); if (i === undefined) continue; aA[i] += t.amount; if (t.type === "income") aI[i] += t.amount; else if (t.type === "expense") aE[i] += t.amount; }
  const valsI = isN ? aI : [], valsE = isN ? aE : [];
  const vals = isN ? keys.map((_, i) => Math.max(valsI[i], valsE[i])) : aA;
  const L = 26, R = 26, top = 10, base = H - 30, slot = (W - L - R) / keys.length;
  chartGeo = { L, slot, n: keys.length, keys, one: range === "1M" };
  if (selIdx >= 0 && (selIdx >= keys.length || !rowsOn(keys[selIdx]).length)) selIdx = -1;
  const bw = Math.min(range === "1M" ? 8 : 24, slot * .68), max = Math.max(1, ...vals);
  x.strokeStyle = "#333"; x.lineWidth = 1.2; x.setLineDash([5, 6]);
  
  const td = +today().slice(8), isCur = range === "1M" && vm === tk.slice(0, 7);
  x.font = "13px -apple-system,sans-serif"; x.textAlign = "center";
  x.beginPath(); x.moveTo(L, base + .5); x.lineTo(W - R, base + .5); x.stroke();
  vals.forEach((v, i) => {
    const cx = L + slot * (i + .5);
    const bar = (c2, val, col, w) => { if (val > 0) { const hh = Math.max(4, (base - top) * val / max * (pr ? pr(i) : 1)); x.fillStyle = col; x.beginPath(); (x.roundRect || x.rect).call(x, c2 - w / 2, base - hh, w, hh, 4); x.fill(); } };
    const dimB = selIdx >= 0 && i !== selIdx, cE = dimB ? "#5b2020" : "#fe4f4f", cI = dimB ? "#1f5a37" : "#4ade80", cNE = dimB ? "#5b2020" : "#ff5f5f"; if (isN) { bar(cx - bw / 4 - .5, valsI[i], cI, bw / 2 - 1); bar(cx + bw / 4 + .5, valsE[i], cNE, bw / 2 - 1); } else bar(cx, v, type === "expense" ? cE : cI, bw);
    const d = lab[i];
    const show = range !== "1M" || d === 1 || (isCur && d === td) || ((d - 1) % 4 === 0 && !(isCur && Math.abs(d - td) < 3));
    if (show) { x.fillStyle = "#cfcfcf"; x.fillText(String(d), cx, base + 21); }
    if (v === 0 && range === "1M" && type === "expense" && !(isCur && d > td)) { x.fillStyle = "#4ade80"; x.beginPath(); x.arc(cx, base - 5, 2.4, 0, 7); x.fill(); }
  });
}

/* ---------- Add / edit sheet ---------- */
/* The time of the last save or edit, shown in grey under the description; generated or older entries have no time */
function txTime(t) {
  if (!t.u) return "";
  const d = new Date(t.u);
  if (!d.getHours() && !d.getMinutes() && !d.getSeconds() && !d.getMilliseconds()) return "";
  return "<small>" + TIMEF.format(d) + "</small>";
}
function openAdd(t) {
  D = t ? { id: t.id, type: t.type, amt: String(t.amount), note: t.note || "", cat: t.cat, date: t.date, panel: "keys" }
        : { type: type === "net" ? "expense" : type, amt: "", note: "", cat: defaultCat(type === "net" ? "expense" : type), date: today(), panel: "keys" };
  D.cm = D.date.slice(0, 7); D.manual = !!t; sheet.className = "sheet"; drawAdd(); showSheet();
}
function calendar() {
  const y = +D.cm.slice(0, 4), m = +D.cm.slice(5, 7), first = new Date(y, m - 1, 1), off = (first.getDay() + 6) % 7;
  const n = new Date(y, m, 0).getDate(), t = today();
  let h = `<div class="cal"><div class="ch"><button data-cm="-1">‹</button><b>${first.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</b><button data-cm="1" ${D.cm >= t.slice(0, 7) ? "disabled" : ""}>›</button></div><div class="cg">`
    + "MTWTFSS".split("").map(d => `<small>${d}</small>`).join("") + "<span></span>".repeat(off);
  for (let d = 1; d <= n; d++) {
    const ds = D.cm + "-" + pad(d), f = ds > t;
    h += `<button data-d="${ds}" class="${ds === D.date ? "sel" : ""} ${f ? "fut" : ""}" ${f ? "disabled" : ""}>${d}</button>`;
  }
  return h + "</div></div>";
}
function drawAdd() {
  const c = catInfo(D.type, D.cat), pop = D.pop ? " pop" : "";
  D.pop = false;
  let body;
  if (D.panel === "cats") {
    body = '<div class="cats' + pop + '">' + S.cats[D.type].map(k => `<div class="cwrap">${k[0] === "Other" ? "" : `<div class="cact"><button data-cedit="${esc(k[0])}">Edit</button><button data-cdel="${esc(k[0])}">Delete</button></div>`}<button class="crow" data-cat="${esc(k[0])}"><span class="ce">${k[1]}</span><span class="cn">${esc(k[0])}</span><i style="background:${k[2]}"></i><b>${k[0] === D.cat ? "✓" : ""}</b></button></div>`).join("")
      + '<button class="crow" id="addCat"><span class="ce">＋</span><span class="cn">Add category</span></button></div>';
  } else if (D.panel === "cal") body = calendar().replace('class="cal"', 'class="cal' + pop + '"');
  else body = '<div class="keys">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-k="${n}">${n}</button>`).join("") + '<button data-k="<">‹</button><button data-k="0">0</button><button class="save" id="nextBtn" data-k="save" aria-label="Save"' + (+D.amt > 0 ? "" : " disabled") + '>Save</button></div>';
  const dl = D.date === today() ? "Today" : new Date(+D.date.slice(0, 4), +D.date.slice(5, 7) - 1, +D.date.slice(8)).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  sheet.classList.remove("typing"); sheet.classList.toggle("nofit", D.panel !== "keys");
  sheet.innerHTML = `<div class="hd"></div>${D.id ? '<button class="del" id="delTx">Delete</button><button class="dup" id="dupTx">Copy</button>' : ""}
  <div class="seg mid"><button data-st="expense" class="${D.type === "expense" ? "on" : ""}">Expense</button><button data-st="income" class="${D.type === "income" ? "on" : ""}">Income</button></div>
  <div class="amt ${D.amt ? "" : "z"}" id="amt"><span>₹</span>${D.amt || 0}</div>
  <input class="note" id="note" placeholder="Description" maxlength="60" value="${esc(D.note)}">
  ${quickHTML()}
  <div class="chips"><button class="chip" id="catBtn">${esc(c[1])} ${esc(c[0])} ⌄</button><button class="chip" id="dateBtn"><svg class="ic" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>${dl}</button></div>${body}<div class="savebar"><button class="save wide" id="svBtn" data-k="save"${D.note.trim() || D.id ? "" : " disabled"}>Save</button></div>`;
}
function key(k) {
  if (k === "save") return saveTx();
  if (k === "next") { if (+D.amt > 0) $("#note").focus({ preventScroll: true }); return; }
  if (k === "<") D.amt = D.amt.slice(0, -1);
  else if (D.amt.length < 9 && !(D.amt === "" && k === "0")) D.amt += k;
  const a = $("#amt"); a.innerHTML = "<span>₹</span>" + (D.amt || 0); a.classList.toggle("z", !D.amt); const nb = $("#nextBtn"); if (nb) nb.disabled = !(+D.amt > 0);
}
function saveTx() {
  const a = +D.amt || 0;
  if (!(a > 0)) { alert("Enter an amount greater than zero."); return; }
  if (!D.id && !D.note.trim()) { nudgeNote(); return; }
  const tx = { id: D.id || crypto.randomUUID(), type: D.type, amount: a, date: D.date, note: D.note.trim(), cat: D.cat, u: Date.now() };
  const i = S.tx.findIndex(t => t.id === tx.id);
  if (i >= 0) S.tx[i] = tx; else S.tx.push(tx);
  if (D.rep && !D.id) S.rec.push({ id: crypto.randomUUID(), type: tx.type, amount: tx.amount, cat: tx.cat, note: tx.note, day: +tx.date.slice(8), last: tx.date.slice(0, 7), u: Date.now() });
  save(); hideSheet(); if (type !== "net") type = tx.type; vm = tx.date.slice(0, 7); range = "1M"; render(); catWarn(tx, !D.id);
}
sheet.oninput = e => { if (e.target.id === "note") { D.note = e.target.value; const b = $("#svBtn"); if (b) b.disabled = !(D.note.trim() || D.id); suggestCat(); } };
sheet.onkeydown = e => { if (e.key === "Enter") e.target.blur(); };
sheet.onclick = e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.st) { D.type = d.st; if (!S.cats[D.type].some(c => c[0] === D.cat)) D.cat = defaultCat(D.type); D.panel = "keys"; drawAdd(); }
  else if (d.k !== undefined) key(d.k);
  else if (d.cat !== undefined) { D.cat = d.cat; D.manual = true; D.panel = "keys"; drawAdd(); }
  else if (b.id === "catBtn") { D.panel = D.panel === "cats" ? "keys" : "cats"; D.pop = true; drawAdd(); }
  else if (b.id === "dateBtn") { D.panel = D.panel === "cal" ? "keys" : "cal"; D.cm = D.date.slice(0, 7); D.pop = true; drawAdd(); }
  else if (b.id === "addCat") {
    const n = (prompt("Category name") || "").trim().slice(0, 20), list = S.cats[D.type];
    if (n && !list.some(c => c[0].toLowerCase() === n.toLowerCase())) {
      const em = (prompt("Emoji (optional)") || "").trim() || "🏷️";
      list.splice(list.length - 1, 0, [n, em, ["#f59e0b", "#60a5fa", "#f472b6", "#34d399", "#a78bfa"][n.length % 5]]);
      S.su = Date.now(); save(); D.cat = n; D.panel = "keys"; drawAdd();
    }
  }
  else if (d.cm) { const dt = new Date(+D.cm.slice(0, 4), +D.cm.slice(5, 7) - 1 + +d.cm, 1); D.cm = dt.getFullYear() + "-" + pad(dt.getMonth() + 1); drawAdd(); }
  else if (d.d) { D.date = d.d; D.panel = "keys"; drawAdd(); }
  
  else if (b.id === "delTx") { const id = D.id; hideSheet(); delTx(id); }
  else if (b.id === "setBudget") { if (B > 0) S.budgets[vm] = B; else delete S.budgets[vm]; S.su = Date.now(); save(); hideSheet(); render(); }
};

/* ---------- Budget sheet ---------- */
function openBudget() {
  B = budgetFor(vm) || 50000;
  const pk = iso(new Date(+vm.slice(0, 4), +vm.slice(5, 7) - 2, 1)).slice(0, 7);
  const sp = sum(S.tx.filter(t => t.type === "expense" && t.date.startsWith(pk))), pb = budgetFor(pk);
  sheet.className = "sheet";
  sheet.innerHTML = `<div class="hd"></div><h3>Set your ${mname(vm)} budget</h3><p class="sub">How much do you want to spend this month?</p>
  <div class="big" id="bv">₹ ${B.toLocaleString("en-IN")}</div>
  <div class="rwrap"><div class="ruler" id="ruler"><div class="rail"><div class="ticks" style="width:${500 * TW}px"></div></div></div><i class="ind"></i></div>
  <div class="kl" id="kl">${B / 1000}K</div>
  <div class="last"><small>LAST MONTH</small><div>${fmt(sp)}${pb ? " of " + fmt(pb) + " budget" : " spent"}</div>${pb ? (sp <= pb ? '<p class="ok">You stayed within budget. Keep it up.</p>' : '<p class="bad">You went over budget by ' + fmt(r2(sp - pb)) + ".</p>") : ""}</div>
  <button class="save wide" id="setBudget">Set Budget</button>`;
  showSheet();
  const r = $("#ruler"); r.scrollLeft = B / 1000 * TW;
  requestAnimationFrame(() => { r.scrollLeft = B / 1000 * TW; });
  r.onscroll = () => { B = Math.max(0, Math.min(500, Math.round(r.scrollLeft / TW))) * 1000; $("#bv").textContent = "₹ " + B.toLocaleString("en-IN"); $("#kl").textContent = B / 1000 + "K"; };
}

/* ---------- Insights & settings pages ---------- */
let pieSel = null, pieData = null;
function pieRowHTML(n, by, tot) { // the one category shown under the pie
  const c = catInfo("expense", n), v = r2(by[n] || 0);
  return '<button class="legRow" data-cb="' + esc(n) + '"><i style="background:' + c[2] + '"></i><span>' + c[1] + " " + esc(n) + "</span><em>" + fmt(v) + " · " + Math.round(v / tot * 100) + "%</em></button>";
}
function pieSection(by, tot) { // the categories used this month as a pie, with percentages; the major one shows under it, and a tap anywhere on the pie picks the slice in that direction
  const used = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  if (!used.length || !tot) return "";
  pieData = { by, tot };
  if (!used.some(u => u[0] === pieSel)) pieSel = used[0][0];
  let a0 = 0, paths = "", labels = "";
  used.forEach(([n, v]) => {
    const c = catInfo("expense", n), f = v / tot, f1 = a0 + f, on = n === pieSel ? "on" : "";
    if (f >= 0.9999) { paths += '<circle data-cat="' + esc(n) + '" data-f0="0" data-f1="1" class="' + on + '" cx="100" cy="100" r="96" fill="' + c[2] + '"/>'; labels += '<text class="pl" x="100" y="100" text-anchor="middle" dominant-baseline="central">100%</text>'; }
    else {
      const t0 = -Math.PI / 2 + a0 * 2 * Math.PI, t1 = -Math.PI / 2 + f1 * 2 * Math.PI, big = f > 0.5 ? 1 : 0;
      const x0 = 100 + 96 * Math.cos(t0), y0 = 100 + 96 * Math.sin(t0), x1 = 100 + 96 * Math.cos(t1), y1 = 100 + 96 * Math.sin(t1);
      paths += '<path data-cat="' + esc(n) + '" data-f0="' + a0.toFixed(5) + '" data-f1="' + f1.toFixed(5) + '" class="' + on + '" d="M100 100L' + x0.toFixed(2) + " " + y0.toFixed(2) + "A96 96 0 " + big + " 1 " + x1.toFixed(2) + " " + y1.toFixed(2) + 'Z" fill="' + c[2] + '" stroke="#000" stroke-width="2"/>';
      if (f >= 0.04) { const tm = (t0 + t1) / 2; labels += '<text class="pl" x="' + (100 + 62 * Math.cos(tm)).toFixed(1) + '" y="' + (100 + 62 * Math.sin(tm)).toFixed(1) + '" text-anchor="middle" dominant-baseline="central">' + Math.round(f * 100) + "%</text>"; }
    }
    a0 = f1;
  });
  return '<div class="pieWrap"><svg class="pie" viewBox="0 0 200 200" aria-hidden="true">' + paths + labels + '</svg><div id="pieRow">' + pieRowHTML(pieSel, by, tot) + "</div></div>";
}
function pieTap(svg, e) { // a tap anywhere on the pie picks the slice in that direction
  const r = svg.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
  let f = (Math.atan2(dy, dx) + Math.PI / 2) / (2 * Math.PI); f -= Math.floor(f);
  const hit = [...svg.querySelectorAll("[data-cat]")].find(p => f >= +p.dataset.f0 && f < +p.dataset.f1);
  if (!hit || !pieData) return;
  pieSel = hit.dataset.cat;
  svg.querySelectorAll("[data-cat]").forEach(p => p.classList.toggle("on", p === hit));
  const row = document.getElementById("pieRow"); if (row) row.innerHTML = pieRowHTML(pieSel, pieData.by, pieData.tot);
}
const TAB_ORDER = ["insights", "savings", "loans"];
let slideDir = 1, lastTabShown = null;
function renderIns() { // a change of tab slides the new page in; other re-renders stay still
  if (tab === "spending") tab = "insights";
  const first = lastTabShown === null, switched = !first && lastTabShown !== tab; lastTabShown = tab;
  const sk = tab + "|" + savGid; if (sk !== lastSavKey) { chSel = {}; lastSavKey = sk; }
  renderInsInner();
  if (switched) { const el = $("#insBody"); el.style.setProperty("--dir", slideDir); el.classList.remove("tabIn"); void el.offsetWidth; el.classList.add("tabIn"); }
}
function renderInsInner() {
  if (tab !== "loans") lnId = null;
  { const pg = $("#insights"), tb = $("#insTabs").parentElement; pg.classList.toggle("svmode", tab === "savings" || (tab === "loans" && S.loans.length > 0)); tb.classList.add("svtop"); pg.style.setProperty("--tabsH", tb.offsetHeight + "px"); }
  $$("#insTabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
  const el = $("#insBody"), ex = S.tx.filter(t => t.type === "expense" && t.date.startsWith(vm)), tot = sum(ex);
  if (tab === "savings") return renderGoals(el);
  if (tab === "loans") return renderLoans(el);
  const inc = sum(S.tx.filter(t => t.type === "income" && t.date.startsWith(vm)));
  if (!ex.length && !inc) { el.innerHTML = '<div class="empty" style="text-align:center">No transactions in ' + mname(vm) + "</div>"; return; }
  const y = +vm.slice(0, 4), m = +vm.slice(5, 7), dim = new Date(y, m, 0).getDate(), cur = vm === today().slice(0, 7);
  const days = cur ? new Date().getDate() : dim, avg = tot / days, bud = budgetFor(vm);
  const pk = iso(new Date(y, m - 2, 1)).slice(0, 7), prev = sum(S.tx.filter(t => t.type === "expense" && t.date.startsWith(pk)));
  const by = {}; ex.forEach(t => by[t.cat] = (by[t.cat] || 0) + t.amount);
  const cards = [["Spent in " + mname(vm), fmt(tot)], ["Income", fmt(inc)], ["Net saved", sgn(r2(inc - tot))], ["Daily average", fmt(r2(avg))]];
  if (cur) cards.push(["Projected month-end", fmt(Math.round(avg * dim))]);
  if (bud) cards.push([tot > bud ? "Over budget by" : "Left in budget", fmt(r2(Math.abs(bud - tot)))]);
  if (prev) cards.push(["Vs last month", (tot >= prev ? "+" : "−") + Math.round(Math.abs(tot - prev) / prev * 100) + "%"]);
  Object.entries(S.cb).forEach(([n, lim]) => { const v = sum(ex.filter(t => t.cat === n)); if (lim && v >= lim * .8) cards.push([n + (v > lim ? " is over its limit" : " is near its limit"), Math.round(v / lim * 100) + "% of " + fmt(lim)]); });
  el.innerHTML = pieSection(by, tot) + cards.map(c => `<div class="icard"><small>${c[0]}</small><b>${c[1]}</b></div>`).join("") + '<button class="save wide" data-report="1">Share ' + mname(vm) + " report</button>";
}
$("#insTabs").onclick = e => { const b = e.target.closest("button"); if (!b) return; const nt = b.dataset.tab; if (nt !== tab) slideDir = TAB_ORDER.indexOf(nt) > TAB_ORDER.indexOf(tab) ? 1 : -1; tab = nt; savGid = null; if (nt === "loans") lnSel = null; renderIns(); };
const openPage = id => { if (id === "insights") { savGid = null; renderIns(); } else { renderGreet(); refreshAcct(); } if (PAGE_MOTION[id]) slidePage($("#" + id), true); else showPage($("#" + id)); };
$$("[data-close]").forEach(b => b.onclick = () => closePage(b.closest(".page")));
$("#nm").onclick = () => { const n = prompt("Your name", S.name); if (n && n.trim()) { S.name = n.trim().slice(0, 30); S.su = Date.now(); save(); $("#nm").textContent = S.name + " ✎"; renderGreet(); } };
$("#bk").onclick = async () => {
  const f = new File([JSON.stringify(S, null, 1)], "my-money-backup-" + today() + ".json", { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
};
$("#imp").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const o = JSON.parse(await f.text()); let n;
    if (Array.isArray(o.tx)) n = { ...fresh(), ...o };
    else if (Array.isArray(o.transactions)) { // backup from the old My Money app
      n = fresh();
      n.tx = o.transactions.filter(t => t && t.date && +t.amount > 0).map(t => ({ id: t.id || crypto.randomUUID(), type: t.type === "income" ? "income" : "expense", amount: +t.amount, date: String(t.date).slice(0, 10), note: t.note || "", cat: "Other", u: Date.now() }));
      if (+o.budget > 0) n.budgets[today().slice(0, 7)] = +o.budget;
    } else throw 0;
    if (!confirm("Replace current data with " + n.tx.length + " transactions from this file?")) return;
    const ids = new Set(n.tx.map(t => t.id)), del = { ...(n.del || {}), ...S.del }; S.tx.forEach(t => { if (!ids.has(t.id)) del[t.id] = Date.now(); }); n.del = del; n.su = Date.now(); n.tx.forEach(t => t.u = Date.now()); S = n; save(); render(); alert("Imported.");
  } catch (err) { alert("That file is not a valid backup."); }
};
$("#er").onclick = () => { if (confirm("Erase all data on this device? This cannot be undone.") && confirm("Really erase everything?")) { const del = { ...S.del }; S.tx.forEach(t => del[t.id] = Date.now()); S.rec.forEach(r => del[r.id] = Date.now()); S.goals.forEach(r => del[r.id] = Date.now()); S.gent.forEach(r => del[r.id] = Date.now()); S.loans.forEach(r => del[r.id] = Date.now()); S = fresh(); S.del = del; S.su = Date.now(); save(); render(); closePage($("#settings")); } };

/* ---------- Cloud sync (Supabase) ---------- */
const SB_URL = "https://qmqwzhfkvykvdkdurtdh.supabase.co";
const SB_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFtcXd6aGZrdnlrdmRrZHVydGRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0NDk4MjcsImV4cCI6MjEwOTAyNTgyN30.PHhMIjvOHIAokPdoede5ZVfglaUC0QxOGu6spw_4cXU";
const sb = window.supabase ? window.supabase.createClient(SB_URL, SB_KEY) : null;
let user = null, syncMsg = "", syncing = false, st = null;
const schedSync = () => { if (user) { clearTimeout(st); st = setTimeout(syncNow, 1500); } };
function setMsg(m) { syncMsg = m; refreshAcct(); }
function refreshAcct() {
  $("#acct").textContent = user ? user.email + (syncMsg ? " · " + syncMsg : "") : "Log in to sync";
  document.querySelector(".em").textContent = user ? user.email : "Data is stored on this device";
  $("#lo").hidden = !user;
}
// Merge two states: transactions by id (newest edit wins, deletes tracked), settings newest-wins
function mergeRaw(a, b) {
  if (!b || !Array.isArray(b.tx)) return a;
  const now = Date.now(), del = {};
  [a.del, b.del].forEach(o => Object.entries(o || {}).forEach(([k, v]) => { if (now - v < 90 * 864e5) del[k] = Math.max(del[k] || 0, v); }));
  const mix = (x = [], y = []) => {
    const m = new Map();
    [...x, ...y].forEach(t => { const c = m.get(t.id); if (!c || (t.u || 0) > (c.u || 0)) m.set(t.id, t); });
    Object.entries(del).forEach(([id, ts]) => { const t = m.get(id); if (t && ts >= (t.u || 0)) m.delete(id); });
    return [...m.values()];
  };
  const s = (b.su || 0) > (a.su || 0) ? b : a;
  return { tx: mix(a.tx, b.tx), rec: mix(a.rec, b.rec), goals: mix(a.goals, b.goals), loans: mix(a.loans, b.loans), gent: mix(a.gent, b.gent), del, cb: s.cb || {}, budgets: s.budgets || {}, iq: Object.assign({}, a.iq || {}, b.iq || {}), cats: s.cats || a.cats, name: s.name || a.name, su: Math.max(a.su || 0, b.su || 0) };
}
function merge(a, b) { const m = mergeRaw(a, b); if (m && Array.isArray(m.goals) && Array.isArray(m.gent)) fixSavings(m); if (m) purgeInvest(m); return m; }
async function syncNow() {
  if (!sb || !user || syncing || !navigator.onLine) return;
  syncing = true; setMsg("Syncing…");
  try {
    for (let i = 0; i < 3; i++) {
      const { data: row, error } = await sb.from("user_app_state").select("data,updated_at").eq("user_id", user.id).maybeSingle();
      if (error) throw error;
      S = merge(S, row && row.data && row.data.v2);
      const now = new Date().toISOString(), data = { ...(row && row.data || {}), v2: JSON.parse(JSON.stringify(S)) }; // keeps the old app's data untouched
      const r = row
        ? await sb.from("user_app_state").update({ data, updated_at: now }).eq("user_id", user.id).eq("updated_at", row.updated_at).select("user_id")
        : await sb.from("user_app_state").insert({ user_id: user.id, data, updated_at: now }).select("user_id");
      if (r.error) { if (r.error.code === "23505") continue; throw r.error; }
      if (r.data && r.data.length) { saveLocal(); render(); setMsg("Synced " + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })); return; }
    }
    setMsg("Conflict, will retry");
  } catch (e) { setMsg("Sync failed: " + (e.message || e)); }
  finally { syncing = false; }
}
function claimDevice() {
  const own = localStorage.getItem("mm3owner");
  if (own && own !== user.id) {
    if (confirm("This device holds data from a different account. Replace it with this account's data?")) { S = fresh(); saveLocal(); render(); }
    else { sb.auth.signOut(); return false; }
  }
  localStorage.setItem("mm3owner", user.id); return true;
}
/* Log in and Create ID are two separate pages. Creating an ID opens Log in with the email filled in. */
const appUrl = () => location.origin + location.pathname; // the verification and reset links return to the address the app was opened from
function openLogin(msg, em0) {
  sheet.className = "sheet";
  sheet.innerHTML = `<div class="hd"></div><h3>Log in</h3><p class="sub">Sync your data across devices</p>
  <input class="fi" id="em" type="email" autocomplete="email" placeholder="Email" value="${esc(em0 || "")}">
  <input class="fi" id="pw" type="password" autocomplete="current-password" placeholder="Password">
  <div class="msg" id="am">${esc(msg || "")}</div><button class="save wide" id="si" style="margin-top:6px">Log in</button>
  <button class="ghost" id="goCreate">Create ID</button><button class="ghost" id="fp">Forgot password?</button>`;
  showSheet();
}
function openCreate() {
  sheet.className = "sheet";
  sheet.innerHTML = `<div class="hd"></div><h3>Create ID</h3><p class="sub">We send a verification link to this email</p>
  <input class="fi" id="em" type="email" autocomplete="email" placeholder="Email">
  <input class="fi" id="pw" type="password" autocomplete="new-password" placeholder="Password (min 6 characters)">
  <input class="fi" id="pw2" type="password" autocomplete="new-password" placeholder="Confirm password">
  <div class="msg" id="am"></div><button class="save wide" id="cu" style="margin-top:6px">Create ID</button>
  <button class="ghost" id="goLogin">I already have an ID</button>`;
  showSheet();
}
sheet.addEventListener("click", async e => {
  const id = e.target.id;
  if (id === "goCreate") return openCreate();
  if (id === "goLogin") return openLogin();
  if (!["si", "cu", "fp"].includes(id)) return;
  const em = $("#em").value.trim(), pw = $("#pw").value, am = $("#am");
  if (!sb) { am.textContent = "Cloud library not loaded. Go online and reload."; return; }
  if (!em) { am.textContent = "Enter your email."; return; }
  if (id !== "fp" && pw.length < 6) { am.textContent = "Password must be at least 6 characters."; return; }
  if (id === "cu" && pw !== $("#pw2").value) { am.textContent = "The two passwords do not match."; return; }
  am.textContent = "Please wait…";
  try {
    if (id === "fp") { const { error } = await sb.auth.resetPasswordForEmail(em, { redirectTo: appUrl() }); if (error) throw error; am.textContent = "Password reset email sent."; return; }
    if (id === "si") { const r = await sb.auth.signInWithPassword({ email: em, password: pw }); if (r.error) throw r.error; hideSheet(); return; }
    const r = await sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: appUrl() } });
    if (r.error) throw r.error;
    if (r.data.session) hideSheet(); // the project signs a new ID in at once
    else openLogin("ID created. Open the verification link we sent to " + em + ", then log in here.", em);
  } catch (err) { am.textContent = err.message || "Something went wrong."; }
});
if (sb) sb.auth.onAuthStateChange((ev, s) => {
  user = s ? s.user : null; refreshAcct();
  if (ev === "PASSWORD_RECOVERY") setTimeout(() => { const p = prompt("Enter a new password (min 6 characters)"); if (p && p.length >= 6) sb.auth.updateUser({ password: p }).then(r => alert(r.error ? r.error.message : "Password updated.")); }, 0);
  if (user && (ev === "SIGNED_IN" || ev === "INITIAL_SESSION")) setTimeout(() => { if (claimDevice()) syncNow(); }, 0);
});
addEventListener("online", syncNow);
document.addEventListener("visibilitychange", () => { if (!document.hidden) { runRecurring(); syncNow(); } });
$("#acct").onclick = () => user ? syncNow() : openLogin();
$("#lo").onclick = async () => { if (confirm("Log out? Your data stays on this device.")) { await sb.auth.signOut(); setMsg(""); } };

/* ---------- Recurring ---------- */
function runRecurring() {
  const now = new Date(), cur = now.getFullYear() + "-" + pad(now.getMonth() + 1), t = today();
  let changed = false;
  S.rec.forEach(r => {
    let y = +r.last.slice(0, 4), m = +r.last.slice(5, 7);
    for (let g = 0; g < 120; g++) {
      m++; if (m > 12) { m = 1; y++; }
      const ym = y + "-" + pad(m);
      if (ym > cur) break;
      const date = ym + "-" + pad(Math.min(r.day, new Date(y, m, 0).getDate()));
      if (date > t) break;
      const id = "r_" + r.id + "_" + ym;
      const sk = (r.skip || []).indexOf(ym); if (sk >= 0) r.skip.splice(sk, 1);
      if (!r.paused && sk < 0 && !S.del[id] && !S.tx.some(x => x.id === id)) S.tx.push({ id, type: r.type, amount: r.amount, date, note: r.note, cat: r.cat, u: new Date(date + "T00:00:00").getTime() });
      r.last = ym; r.u = Date.now(); changed = true;
    }
  });
  if (changed) { save(); render(); }
}
function openRec() {
  sheet.className = "sheet";
  const L = S.rec.map(r => {
    const c = catInfo(r.type, r.cat), nd = nextDue(r), sk = (r.skip || []).includes(nd.ym);
    return `<button class="rrow${r.paused ? " off" : ""}" data-rec="${esc(r.id)}"><span class="ce">${c[1]}</span><span class="n">${esc(r.note || r.cat)}<small>${r.paused ? "Paused · day " + r.day : (sk ? "Skipping " : "Next ") + dLabel(nd.date)}</small></span><span class="a ${r.type}">${fmt(r.amount)}</span><span class="chev">›</span></button>`;
  }).join("");
  sheet.innerHTML = `<div class="hd"></div><h3>Recurring</h3><p class="sub">Added automatically every month</p>${L || '<div class="empty" style="text-align:center">None yet. Turn on 🔁 when adding a transaction.</div>'}`;
  showSheet();
}
sheet.addEventListener("click", e => {
  const b = e.target.closest("button");
  if (b && b.dataset.rdel && confirm("Stop this recurring entry? Past entries stay.")) {
    S.del[b.dataset.rdel] = Date.now(); S.rec = S.rec.filter(r => r.id !== b.dataset.rdel); save(); openRec();
  }
});

/* ---------- Savings goals & Loans ---------- */
const num = v => Math.max(0, r2(parseFloat(String(v).replace(/,/g, "")) || 0));
const pct = (a, b) => b > 0 ? Math.min(100, Math.round(a / b * 100)) : 0;
let F = null;
/* ---------- Savings: goals, monthly chart, history, money in and out (follows the reference app's Savings tab) ---------- */
var savGid = null, chSel = {}, MS = null, GF = null, jarT = 0, wT = 0, lastSavKey = null, compOpen = false;
const CAL_ICON = '<svg class="ic" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>';
const addMonths = (k, n) => { const d = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1 + n, 1); return d.getFullYear() + "-" + pad(d.getMonth() + 1); };
const gSigned = e => (e.kind === "wd" ? -e.amt : e.amt);
const gEnts = gid => S.gent.filter(e => e.gid === gid);
const numIn = s => Math.max(0, r2(parseFloat(String(s).replace(/[^\d.]/g, "")) || 0));
const fmtIn = n => (n > 0 ? "₹" + (+n).toLocaleString("en-IN") : "");
function fixSavings(o) {
  o.gent = o.gent.filter(e => o.goals.some(g => g.id === e.gid));
  o.goals.forEach(g => { g.saved = r2(o.gent.filter(e => e.gid === g.id).reduce((s, e) => s + gSigned(e), 0)); });
}
function recalcGoals() { fixSavings(S); }
function migrateSavings() {
  S.goals.forEach(g => {
    if (!g.created) g.created = today();
    if (+g.saved > 0 && !S.gent.some(e => e.gid === g.id)) S.gent.push({ id: "start-" + g.id, gid: g.id, kind: "start", amt: r2(+g.saved), note: "", date: g.created, u: 1 });
  });
  recalcGoals();
}

function savStart(gid) {
  const g = gid ? S.goals.find(x => x.id === gid) : null;
  const dates = gid ? [(g && g.created) || today(), ...gEnts(gid).map(e => e.date)] : [...S.goals.map(x => x.created || today()), ...S.gent.map(e => e.date)];
  return dates.length ? dates.reduce((a, b) => (b < a ? b : a)).slice(0, 7) : today().slice(0, 7);
}
function savKeys(gid) {
  const cur = today().slice(0, 7), sels = Object.values(chSel).filter(Boolean);
  let last = addMonths(cur, 6); sels.forEach(k => { if (k > last) last = k; });
  const keys = [];
  for (let k = savStart(gid); k <= last; k = addMonths(k, 1)) keys.push(k);
  return keys;
}
function savNet(gid) {
  const net = {};
  (gid ? gEnts(gid) : S.gent).forEach(e => { const k = e.date.slice(0, 7); net[k] = r2((net[k] || 0) + gSigned(e)); });
  return net;
}
function avgPerMonth(gid) {
  const g = S.goals.find(x => x.id === gid), cur = today().slice(0, 7), st = savStart(gid);
  const n = Math.max(1, (+cur.slice(0, 4) - +st.slice(0, 4)) * 12 + (+cur.slice(5, 7) - +st.slice(5, 7)) + 1);
  return r2((g ? g.saved : 0) / n);
}
function goalSavedAt(g, k) { // what a goal held by the end of month k (k is YYYY-MM)
  if (k >= today().slice(0, 7)) return g.saved || 0;
  return Math.max(0, r2(gEnts(g.id).filter(e => e.date.slice(0, 7) <= k).reduce((t, e) => t + gSigned(e), 0)));
}
function savAt(card, k) { // the monthly chart drives the amounts: the total, the goal rows and the goal's bar follow the chosen month
  if (!k) return;
  const cur = today().slice(0, 7), head = card.closest(".svhead");
  if (!head) return;
  const past = k < cur, lbl = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  if (card.dataset.ch === "list") {
    const total = r2(S.goals.filter(g => !g.completed).reduce((t, g) => t + goalSavedAt(g, k), 0));
    const tb = head.querySelector(".stot b"), ts = head.querySelector(".stot small");
    if (tb) tb.textContent = sfmt(total);
    if (ts) ts.textContent = past ? "saved by " + lbl : "saved so far";
    const rows = head.parentElement.querySelector(".svlist.glist");
    if (rows) rows.innerHTML = S.goals.filter(g => !g.completed).map(g => goalRowHTML(Object.assign({}, g, { saved: goalSavedAt(g, k) }), !past)).join("");
  } else {
    const g = S.goals.find(x => x.id === card.dataset.gid); if (!g) return;
    const v = goalSavedAt(g, k), p = pct(v, g.target);
    const gb = head.querySelector(".gpr b"), ge = head.querySelector(".gpr em"), gi = head.querySelector(".gbar i");
    if (gb) gb.textContent = sfmt(v);
    if (ge) ge.textContent = p + "% saved";
    if (gi) gi.style.width = p + "%";
  }
}
function chartHTML(gid, id, big, pre) {
  const keys = savKeys(gid), net = savNet(gid), cur = today().slice(0, 7);
  const max = Math.max(1, ...keys.map(k => Math.abs(net[k] || 0)));
  const sel = chSel[id] && keys.includes(chSel[id]) ? chSel[id] : cur;
  const cols = keys.map(k => {
    const v = net[k] || 0, h = Math.max(12, Math.round(Math.abs(v) / max * 72));
    const bar = v ? `<i class="b${k === cur ? " cur" : ""}${v < 0 ? " neg" : ""}" style="height:${h}px"></i>` : '<i class="d"></i>';
    return `<div class="cc${k === sel ? " sel" : ""}" data-k="${k}">${bar}</div>`;
  }).join("");
  return `<div class="chc${big ? " big" : ""}" data-ch="${id}" data-gid="${gid || ""}">${pre || ""}<div class="chv"></div><div class="chs"><div class="cht">${cols}</div></div><div class="chm"></div></div>`;
}
function chartInit(card) {
  const id = card.dataset.ch, gid = card.dataset.gid || null, keys = savKeys(gid), net = savNet(gid), cur = today().slice(0, 7);
  const scr = card.querySelector(".chs"), vEl = card.querySelector(".chv"), mEl = card.querySelector(".chm");
  const show = k => {
    const v = net[k] || 0;
    vEl.textContent = v > 0 ? "+" + sfmt(v) : v < 0 ? "−" + sfmt(-v) : "₹0";
    vEl.className = "chv" + (v < 0 ? " neg" : v === 0 ? " zero" : "");
    mEl.textContent = new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, 1).toLocaleDateString("en-US", { month: "short", year: "numeric" });
    card.querySelectorAll(".cc.sel").forEach(c => c.classList.remove("sel"));
    const c = card.querySelector(`.cc[data-k="${k}"]`); if (c) c.classList.add("sel");
    const bEl = c && (c.querySelector(".b") || c.querySelector(".d")); if (bEl) vEl.style.top = Math.round(bEl.getBoundingClientRect().top - card.getBoundingClientRect().top - 22) + "px";
    savAt(card, k);
  };
  const at = Math.max(0, keys.indexOf(chSel[id] || cur));
  scr.scrollLeft = at * 28;
  show(keys[at]);
  let raf = 0;
  scr.addEventListener("scroll", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      if (!scr.isConnected) return; // the chart was replaced by another page while it was moving
      const i = Math.max(0, Math.min(keys.length - 1, Math.round(scr.scrollLeft / 28)));
      if (chSel[id] !== keys[i]) { chSel[id] = keys[i]; show(keys[i]); }
    });
  }, { passive: true });
}
function goalRowHTML(g, showAsk = true) {
  const p = pct(g.saved, g.target);
  const ask = showAsk && ivAsk(g.id) ? `<div class="ask"><p>Did you make an investment this month?</p><div class="ab"><button class="ay" data-iv-yes="${esc(g.id)}">Yes</button><button class="an" data-iv-no="${esc(g.id)}">No</button></div></div>` : "";
  return `<div class="swrow gsw"><div class="swc gcard" data-gopen="${esc(g.id)}"><div class="gtop"><span class="gname">${esc(g.name)}</span><span class="gamt">${sfmt(g.saved)} <small>saved</small><i class="chev">›</i></span></div><div class="gbar"><i style="width:${p}%"></i></div>${ask}</div><button class="swd" data-gdel="${esc(g.id)}" aria-label="Delete goal">${ICO_DEL}</button></div>`;
}
function entryRowHTML(e, yend) {
  const day = e.date.slice(8), mon = new Date(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, 1).toLocaleDateString("en-US", { month: "short" }).toUpperCase();
  const title = e.note || (e.kind === "start" ? "Already saved" : e.kind === "wd" ? "Withdrawn" : "Added");
  return `<div class="swrow hrow${yend ? " yend" : ""}"><div class="swc" data-sedit="${esc(e.id)}"><div class="row"><div class="badge">${day}<small>${mon}</small></div><span class="n">${esc(title)}</span><span class="a ${e.kind === "wd" ? "gw" : "gp"}">${e.kind === "wd" ? "−" : "+"}${sfmt(e.amt)}</span></div></div><button class="swd" data-sdel="${esc(e.id)}" aria-label="Delete entry">${ICO_DEL}</button></div>`;
}
function avgAll() {
  if (!S.gent.length) return 0;
  const cur = today().slice(0, 7), first = S.gent.reduce((m, e) => (e.date.slice(0, 7) < m ? e.date.slice(0, 7) : m), cur);
  const span = (+cur.slice(0, 4) - +first.slice(0, 4)) * 12 + (+cur.slice(5) - +first.slice(5)) + 1;
  return r2(S.goals.reduce((t, g) => t + (g.saved || 0), 0) / Math.max(1, span));
}
function histRows(ents) {
  const multi = new Set(ents.map(e => e.date.slice(0, 4))).size > 1; let ly = null;
  return ents.map((e, i) => { const y = e.date.slice(0, 4), sep = multi && y !== ly ? `<div class="yrsep"><span>${y}</span></div>` : "", nx = ents[i + 1]; ly = y; return sep + entryRowHTML(e, !!nx && nx.date.slice(0, 4) !== y); }).join("");
}
// A completed goal, listed under "Completed" on the Savings home; its row slides to delete, like the goal rows
function compRowHTML(g) { return `<div class="swrow crow"><div class="swc" data-gopen="${esc(g.id)}"><span class="cn"><i class="ck">✓</i>${esc(g.name)}</span></div><button class="swd" data-gdel="${esc(g.id)}" aria-label="Delete goal">${ICO_DEL}</button></div>`; }
// Mark as done, or Reopen: a goal that reached its target can be marked as completed, and reopened
function setGoalDone(gid, done) { const g = S.goals.find(x => x.id === gid); if (!g) return; g.completed = done; g.u = Date.now(); save(); renderIns(); }
function renderGoals(el) {
  if (savGid && S.goals.some(g => g.id === savGid)) return renderGoalDetail(el, savGid);
  savGid = null; syncSavFab();
  if (!S.goals.length) {
    const ex = ["Emergency fund", "iPhone 17", "MacBook Air", "Royal Enfield 350"].map(n => `<div class="nrow ex"><i class="dot g"></i><span class="nn">${n}</span></div>`).join("");
    el.innerHTML = `<div class="nsec"><h2 class="hd2">Put money aside<br>for what <span class="acc g">matters.</span></h2><div class="ncard">${ex}</div><p class="hint">Save it first, then buy it.<br>No EMIs, no interest.</p><button class="acc g link" data-gnew="1">+ Add a goal</button></div>`;
    return;
  }
  const act = S.goals.filter(g => !g.completed), done = S.goals.filter(g => g.completed);
  const total = r2(act.reduce((s, g) => s + (g.saved || 0), 0));
  const avg = `<div class="mavg"><b>${sfmt(avgAll())}</b><small>average per month</small></div>`;
  el.innerHTML = `<div class="svhead"><div class="stot"><b>${sfmt(total)}</b><small>saved so far</small></div>`
    + `<div class="shd"><span>Monthly savings</span><button class="addlink" data-gnew="1">+ Add a goal</button></div>`
    + chartHTML(null, "list", true, avg)
    + (done.length ? `<div class="shd cmpHead" data-cmp="1"><span>Completed · ${done.length}</span><i class="chev${compOpen ? " up" : ""}">›</i></div>` : "")
    + `</div>`
    + `<div class="svscroll">`
    + (done.length && compOpen ? `<div class="svlist crows">${done.map(compRowHTML).join("")}</div>` : "")
    + (act.length ? `<div class="shd solo"><span>Goals · ${act.length}</span></div><div class="svlist glist">${act.map(g => goalRowHTML(g)).join("")}</div>` : "")
    + `</div>`;
  el.querySelectorAll(".chc").forEach(chartInit);
}
function renderGoalDetail(el, gid) {
  const g = S.goals.find(x => x.id === gid), p = pct(g.saved, g.target);
  const ents = gEnts(gid).slice().sort((a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0));
  const avg = `<div class="mavg"><b>${sfmt(avgPerMonth(gid))}</b><small>average per month</small></div>`;
  el.innerHTML = `<div class="svhead"><div class="gdh"><div class="gdn"><b>${esc(g.name)}</b><button class="gedit" data-gedit="${esc(gid)}" aria-label="Edit goal">${ICO_ED}</button></div><div class="gdw">${g.where ? "in " + esc(g.where) : "Where it's kept: not set"}</div></div>`
    + `<div class="gpc"><div class="gpr"><b>${sfmt(g.saved)}</b><small>of ${sfmt(g.target)}</small><em>${p}% saved</em></div><div class="gbar"><i style="width:${p}%"></i></div></div>`
    + (g.completed ? `<div class="gcomp"><span class="gok">✓ Completed</span><button class="gre" data-greopen="${esc(gid)}">Reopen</button></div>` : (g.target > 0 && g.saved >= g.target ? `<div class="greach"><span class="gok">✓ Goal reached</span><button class="gmark" data-gdone="${esc(gid)}">Mark as done</button></div>` : ""))
    + `<div class="shd"><span>Monthly savings</span></div>`
    + chartHTML(gid, "g" + gid, true, avg)
    + `<div class="shd"><span>History</span></div></div>`
    + `<div class="svscroll"><div class="hcard svlist">${ents.length ? histRows(ents) : '<div class="hempty">Nothing added yet.</div>'}</div></div>`;
  el.querySelectorAll(".chc").forEach(chartInit);
  savGid = gid; syncSavFab();
}
function syncSavFab() {
  const f = $("#savFab"); if (f) f.classList.toggle("on", $("#insights").classList.contains("open") && ((tab === "savings" && !!savGid) || (tab === "loans" && !!lnFabLoan())));
}
/* Add / edit goal form */
function openGoalForm(gid) {
  const g = gid ? S.goals.find(x => x.id === gid) : null;
  D = null; F = null; MS = null; GF = { id: g ? g.id : null };
  sheet.className = "sheet gform";
  sheet.innerHTML = `<div class="hd"></div><h3 class="gfh">${g ? "Edit saving goal" : "Add saving goal"}</h3>`
    + `<label class="grow"><span>Goal name</span><input id="gName" maxlength="30" placeholder="Not set" value="${esc(g ? g.name : "")}"></label>`
    + `<label class="grow"><span>Target amount</span><input id="gTarget" inputmode="decimal" placeholder="Set amount" value="${esc(g ? fmtIn(g.target) : "")}"></label>`
    + `<div class="gwcard"><div class="wpick" data-wpick="1"><span>Where it's kept</span><b id="gWhereV" class="${g && g.where ? "" : "nv"}">${esc(g && g.where ? g.where : "Not set")}</b></div><div class="gwh" id="gWhereList">${["Bank", "Liquid Fund", "Cash", "Chit Fund", "Other"].map(o => `<button type="button" class="wopt" data-wopt="${o}">${o}</button>`).join("")}</div></div>` + `<input id="gWhere" type="hidden" value="${esc(g ? g.where || "" : "")}">`
    + (g ? "" : `<label class="grow"><span>Already saved</span><input id="gSaved" inputmode="decimal" placeholder="Not set"></label>`)
    + `<button class="save gbtn" id="gSave">${g ? "Save changes" : "Add Goal"}</button>`;
  gformCheck(); showSheet(); requestAnimationFrame(wheelSetup);
}
function gformCheck() {
  const n = $("#gName"), t = $("#gTarget"), b = $("#gSave");
  if (!n || !t || !b) return;
  b.disabled = !(n.value.trim() && numIn(t.value) > 0);
}
function gformSave() {
  if (!GF) return;
  const name = $("#gName").value.trim(), target = numIn($("#gTarget").value), where = $("#gWhere").value.trim();
  if (!name || !(target > 0)) return;
  if (GF.id) {
    const g = S.goals.find(x => x.id === GF.id); if (!g) return;
    Object.assign(g, { name, target, where, u: Date.now() }); savGid = g.id;
  } else {
    const id = crypto.randomUUID(), now = Date.now(), saved = $("#gSaved") ? numIn($("#gSaved").value) : 0;
    S.goals.push({ id, name, target, where, created: today(), u: now, saved: 0 });
    if (saved > 0) S.gent.push({ id: crypto.randomUUID(), gid: id, kind: "start", amt: saved, note: "", date: today(), u: now });
    savGid = null;
  }
  recalcGoals(); save(); GF = null; hideSheet(); renderIns();
}
/* Add / withdraw money */
function openMoney(gid, eid) {
  if (!S.goals.some(g => g.id === gid)) return;
  D = null; F = null; GF = null;
  const ed = eid ? S.gent.find(x => x.id === eid) : null;
  MS = ed ? { gid, eid: ed.id, mode: ed.kind === "wd" ? "wd" : "add", amt: String(ed.amt), note: ed.note || "", date: ed.date, panel: "keys" } : { gid, mode: "add", amt: "", note: "", date: today(), panel: "keys" };
  sheet.className = "sheet msheet";
  drawMoney(); showSheet();
}
function drawMoney(fromMode) {
  if (MS && MS.loan) return drawLoanPay();
  if (!MS || !S.goals.some(g => g.id === MS.gid)) return;
  const dl = MS.date === today() ? "Today" : new Date(+MS.date.slice(0, 4), +MS.date.slice(5, 7) - 1, +MS.date.slice(8)).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const body = MS.panel === "wheel" ? wheelHTML()
    : `<div class="keys mkeys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-mk="${n}">${n}</button>`).join("")}<button data-mk="&lt;" aria-label="Delete">‹</button><button data-mk="0">0</button><button class="save" id="mSave" data-mk="save" aria-label="Save"${+MS.amt > 0 ? "" : " disabled"}>Save</button></div>`;
  sheet.innerHTML = `<div class="hd"></div>`
    + `<div class="seg mseg" data-m="${MS.mode}"><i class="segpill"></i><button data-ms="add" class="${MS.mode === "add" ? "on" : ""}">Add</button><button data-ms="wd" class="${MS.mode === "wd" ? "on" : ""}">Withdraw</button></div>`
    + `<div class="amt mamt${MS.amt ? "" : " z"}" id="mAmt"><span>₹</span>${MS.amt || 0}</div>`
    + `<input class="note" id="mNote" placeholder="Note (optional)" maxlength="40" value="${esc(MS.note)}">`
    + (MS.panel === "wheel" ? "" : `<div class="chips"><button class="chip" id="mDate">${CAL_ICON}${esc(dl)}</button></div>`)
    + body;
  const sg = sheet.querySelector(".mseg");
  if (sg && fromMode && fromMode !== MS.mode) { sg.dataset.m = fromMode; sg.getBoundingClientRect(); requestAnimationFrame(() => requestAnimationFrame(() => { sg.dataset.m = MS.mode; })); }
  if (MS.panel === "wheel") wheelInit();
}
function mKey(k) {
  if (k === "save") return mSave();
  if (k === "<") MS.amt = MS.amt.slice(0, -1);
  else if (MS.amt.length < 9 && !(MS.amt === "" && k === "0")) MS.amt += k;
  drawMoney();
}
function mSave() {
  if (MS && MS.loan) return lpSave();
  const g = S.goals.find(x => x.id === MS.gid), a = r2(+MS.amt);
  if (!g || !(a > 0)) return;
  const before = g.saved || 0, now = Date.now();
  if (MS.eid) {
    const e = S.gent.find(x => x.id === MS.eid); if (!e) return;
    const base = before - (e.kind === "wd" ? -e.amt : e.amt), nxt = base + (MS.mode === "wd" ? -a : a);
    if (nxt < 0) { alert("Only " + sfmt(base) + " is available in " + g.name + "."); return; }
    e.amt = a; e.kind = MS.mode === "wd" ? "wd" : (e.kind === "start" ? "start" : "add"); e.note = MS.note.trim(); e.date = MS.date; e.u = now;
    g.u = now; recalcGoals(); save();
    const after = g.saved || 0; MS = null; hideSheet(); renderIns();
    showJar({ amt: Math.abs(after - before), name: g.name, total: after, out: after < before, p0: before / g.target * 100, p1: after / g.target * 100 });
    return;
  }
  if (MS.mode === "wd" && a > before) { alert("Only " + sfmt(before) + " is saved in " + g.name + "."); return; }
  const kind = MS.mode === "wd" ? "wd" : "add";
  S.gent.push({ id: crypto.randomUUID(), gid: g.id, kind, amt: a, note: MS.note.trim(), date: MS.date, u: now });
  g.u = now; recalcGoals(); save();
  const after = g.saved || 0;
  MS = null; hideSheet(); renderIns();
  showJar({ amt: a, name: g.name, total: after, out: kind === "wd", p0: before / g.target * 100, p1: after / g.target * 100 });
}
/* Date wheel (day, month, year) */
function wheelHTML() {
  const now = new Date(), cy = now.getFullYear(), cm = now.getMonth() + 1, cd = now.getDate();
  const y = +MS.date.slice(0, 4), m = +MS.date.slice(5, 7), dd = +MS.date.slice(8);
  const yMin = MS.minY || 2010, yMax = MS.maxY || cy, years = [...Array(yMax - yMin + 1)].map((_, i) => yMin + i), names = [...Array(12)].map((_, i) => new Date(2000, i, 1).toLocaleDateString("en-IN", { month: "long" }));
  const months = (y === cy && !MS.future) ? names.slice(0, cm) : names;
  const last = (y === cy && m === cm && !MS.future) ? cd : new Date(y, m, 0).getDate();
  const days = [...Array(last)].map((_, i) => i + 1);
  const col = (key, items, sel) => `<div class="wcol" data-wc="${key}" data-sel="${sel}"><i class="wsp"></i>${items.map((t, i) => `<div class="wi${i === sel ? " on" : ""}">${t}</div>`).join("")}</div>`;
  return `<div class="wheel"><button class="wdone" id="wDone">Done</button><i class="wsel"></i><div class="wcols">`
    + col("d", days, Math.min(dd, last) - 1) + col("m", months, m - 1) + col("y", years, Math.max(0, years.indexOf(y))) + `</div></div>`;
}
function wheelInit() {
  sheet.querySelectorAll(".wcol").forEach(c => {
    c.scrollTop = (+c.dataset.sel) * 39;
    c.addEventListener("scroll", () => {
      const i = Math.round(c.scrollTop / 39);
      c.querySelectorAll(".wi").forEach((it, j) => it.classList.toggle("on", j === i));
      clearTimeout(wT); wT = setTimeout(wheelSettle, 140);
    }, { passive: true });
  });
}
function wheelSettle() {
  if (!MS) return;
  const now = new Date(), cy = now.getFullYear(), cm = now.getMonth() + 1, cd = now.getDate();
  const names = [...Array(12)].map((_, i) => new Date(2000, i, 1).toLocaleDateString("en-IN", { month: "long" }));
  const yMin = MS.minY || 2010, yMax = MS.maxY || cy, years = [...Array(yMax - yMin + 1)].map((_, i) => yMin + i);
  const idx = k => { const c = sheet.querySelector(`.wcol[data-wc="${k}"]`); return c ? Math.round(c.scrollTop / 39) : 0; };
  const y = years[Math.min(years.length - 1, Math.max(0, idx("y")))], nM = (y === cy && !MS.future) ? cm : 12;
  const m = Math.min(idx("m") + 1, nM), mc = sheet.querySelector('.wcol[data-wc="m"]');
  if (mc && mc.querySelectorAll(".wi").length !== nM) { mc.innerHTML = `<i class="wsp"></i>` + names.slice(0, nM).map((t, i) => `<div class="wi${i + 1 === m ? " on" : ""}">${t}</div>`).join(""); mc.scrollTop = (m - 1) * 39; }
  const last = (y === cy && m === cm && !MS.future) ? cd : new Date(y, m, 0).getDate();
  const d = Math.min(idx("d") + 1, last), dc = sheet.querySelector('.wcol[data-wc="d"]');
  if (dc && dc.querySelectorAll(".wi").length !== last) { dc.innerHTML = `<i class="wsp"></i>` + [...Array(last)].map((_, i) => `<div class="wi${i + 1 === d ? " on" : ""}">${i + 1}</div>`).join(""); dc.scrollTop = (d - 1) * 39; }
  let nd = `${y}-${pad(m)}-${pad(d)}`;
  if (!MS.future && nd > today()) nd = today();
  MS.date = nd;
}
function wheelDone() {
  if (!MS) return;
  if (MS.ln) { clearTimeout(wT); wheelSettle(); LN.next = MS.date; MS = null; return drawLoanForm(); }
  clearTimeout(wT); wheelSettle(); MS.panel = "keys"; drawMoney();
}
/* Jar animation after adding or withdrawing */
function showJar(info) {
  const j = $("#jarfx"), box = j.querySelector(".jbox"), out = !!info.out;
  const N = 27, cnt = p => Math.round(Math.max(0, Math.min(100, p)) / 100 * N);
  const c0 = cnt(info.p0), c1 = cnt(info.p1), lo = Math.min(c0, c1), hi = Math.max(c0, c1), removing = c1 < c0;
  const jv = box.querySelector(".jv");
  jv.textContent = (out ? "−" : "+") + sfmt(info.amt); jv.className = "jv " + (out ? "neg" : "pos");
  if (!box.querySelector(".jlvl")) { const lv = document.createElement("i"); lv.className = "jlvl"; box.appendChild(lv); }
  box.querySelectorAll(".coin").forEach(c => c.remove());
  const place = (c, i) => { c.style.left = (12 + (i % 3) * 28 - (Math.floor(i / 3) % 2) * 3) + "px"; c.style.bottom = (8 + Math.floor(i / 3) * 10) + "px"; };
  for (let i = 0; i < lo; i++) { const c = document.createElement("i"); c.className = "coin st"; place(c, i); box.appendChild(c); }
  for (let k = 0; k < hi - lo; k++) { const i = lo + k, c = document.createElement("i"); c.className = "coin " + (removing ? "pop" : "drop"); place(c, i); c.style.animationDelay = (k * 0.12).toFixed(2) + "s"; box.appendChild(c); }
  j.querySelector(".jn").textContent = info.name;
  j.querySelector(".jt").innerHTML = sfmt(info.total) + " <small>saved</small>";
  j.classList.add("on"); document.body.classList.add("jarOn");
  const reached = info.p1 >= 100 && info.p0 < 100 && !out;
  box.classList.toggle("reached", reached);
  j.querySelectorAll(".cf, .jok").forEach(e => e.remove());
  if (reached) {
    const ok = document.createElement("div"); ok.className = "jok"; ok.textContent = "✓ You saved for " + info.name; j.appendChild(ok);
    // the burst: many pieces leave the jar in every direction, in several colours, and fade out
    const cols = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff", "#ff9ff3", "#ffa94d", "#4ade80", "#7dd3fc", "#c4b5fd"];
    for (let i = 0; i < 120; i++) {
      const c = document.createElement("i"); c.className = "cf" + (i % 3 !== 0 ? " dot" : "");
      const a = Math.random() * Math.PI * 2, d = 140 + Math.random() * 300;
      c.style.background = cols[i % cols.length];
      c.style.setProperty("--x", (Math.cos(a) * d).toFixed(0) + "px"); c.style.setProperty("--y", (Math.sin(a) * d - 60).toFixed(0) + "px");
      c.style.setProperty("--r", (Math.random() * 720 - 360).toFixed(0) + "deg"); c.style.setProperty("--t", (1.6 + Math.random() * 0.9).toFixed(2) + "s");
      c.style.animationDelay = (Math.random() * 0.25).toFixed(2) + "s";
      j.appendChild(c);
    }
  }
  clearTimeout(jarT); jarT = setTimeout(() => { j.classList.remove("on"); document.body.classList.remove("jarOn"); }, reached ? 3600 : 2600);
}
/* Delete confirmations */
function askConfirm(title, msg, label, ok) {
  const d = $("#cfm");
  d.querySelector("b").textContent = title; d.querySelector("p").textContent = msg;
  const btn = d.querySelector("button"); btn.textContent = label;
  btn.onclick = () => { d.classList.remove("on"); ok(); };
  d.classList.add("on");
}
/* Monthly investment question: each goal asks once a month; Yes repeats the last deposit (amount and note) as a new deposit on that goal */
const ivKey = (gid, m) => gid + "|" + m;
function ivTemplate(gid) { // the latest deposit made before this month
  const cm = today().slice(0, 7);
  return S.gent.filter(e => e.gid === gid && e.kind === "add" && e.date.slice(0, 7) < cm).sort((a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0))[0] || null;
}
function ivDone(gid) { // a Yes this month still has its deposit
  const cm = today().slice(0, 7);
  return S.gent.some(e => e.gid === gid && e.inv && e.kind === "add" && e.date.slice(0, 7) === cm);
}
function ivAsk(gid) { // the question stays until this month is answered
  return !!ivTemplate(gid) && !ivDone(gid) && S.iq[ivKey(gid, today().slice(0, 7))] !== "no";
}
function ivConfirm(gid) { // Yes: add the deposit to the goal, then show the jar and an undo
  const g = S.goals.find(x => x.id === gid), tpl = ivTemplate(gid);
  if (!g || !tpl || !ivAsk(gid)) return renderIns();
  const id = crypto.randomUUID(), now = Date.now(), d = today(), note = tpl.note || g.name, before = g.saved || 0;
  S.gent.push({ id, gid, kind: "add", amt: tpl.amt, note, date: d, u: now, inv: 1 });
  g.u = now; recalcGoals(); save(); render(); renderIns();
  showJar({ amt: tpl.amt, name: g.name, total: g.saved || 0, out: false, p0: before / g.target * 100, p1: (g.saved || 0) / g.target * 100 });
  toast("Investment added to " + g.name, () => { dropEntry(id); render(); renderIns(); });
}
function ivSkip(gid) { // No: the question goes away for this month
  S.iq[ivKey(gid, today().slice(0, 7))] = "no"; save(); renderIns();
}
function purgeInvest(o) { // investment deposits stay on the savings goals; removes the Expense rows an earlier version created
  const old = o.tx.filter(t => String(t.id).startsWith("iv-"));
  if (!old.length) return false;
  const now = Date.now(); old.forEach(t => { o.del[t.id] = now; });
  o.tx = o.tx.filter(t => !String(t.id).startsWith("iv-")); return true;
}
function dropEntry(eid) { // deletes a savings entry
  S.del[eid] = Date.now(); S.gent = S.gent.filter(x => x.id !== eid); recalcGoals(); save();
}
function askDeleteEntry(eid) {
  const e = S.gent.find(x => x.id === eid); if (!e) return;
  const g = S.goals.find(x => x.id === e.gid), what = e.kind === "wd" ? "withdrawal" : e.kind === "start" ? "starting amount" : "deposit";
  askConfirm("Delete entry?", `This ${sfmt(e.amt)} ${what} will be removed from ${g ? g.name : "this goal"}.`, "Delete", () => {
    const g0 = S.goals.find(x => x.id === e.gid), before = g0 ? (g0.saved || 0) : 0;
    dropEntry(eid); renderIns();
    if (g0) { const after = g0.saved || 0; showJar({ amt: e.amt, name: g0.name, total: after, out: after < before, p0: before / g0.target * 100, p1: after / g0.target * 100 }); }
  });
}
function askDeleteGoal(gid) {
  const g = S.goals.find(x => x.id === gid); if (!g) return;
  askConfirm("Delete goal?", `${g.name} will be deleted. This can't be undone.`, "Delete", () => {
    const now = Date.now(); S.del[gid] = now; gEnts(gid).forEach(e => { S.del[e.id] = now; });
    S.gent = S.gent.filter(e => e.gid !== gid); S.goals = S.goals.filter(x => x.id !== gid);
    if (savGid === gid) savGid = null;
    recalcGoals(); save(); renderIns();
  });
}
/* Swipe a row to reveal its delete button */
const rowOf = c => c.querySelector(".swrow") || c;
const shutSw = t => { t.classList.remove("open"); const rw = rowOf(t); rw.style.transform = ""; rw.style.transition = ""; };
function bindSwipe(root) {
  const W = 72; let r = null, x0 = 0, y0 = 0, base = 0, dx = 0, mv = false;
  root.addEventListener("pointerdown", e => {
    const t = e.target.closest(".swc"); if (!t) return;
    root.querySelectorAll(".swc.open").forEach(o => { if (o !== t) shutSw(o); });
    r = t; x0 = e.clientX; y0 = e.clientY; base = t.classList.contains("open") ? -W : 0; dx = 0; mv = false;
  });
  root.addEventListener("pointermove", e => {
    if (!r) return; dx = e.clientX - x0;
    if (!mv && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { mv = true; rowOf(r).style.transition = "none"; }
    if (mv) rowOf(r).style.transform = "translateX(" + Math.max(-W, Math.min(0, base + dx)) + "px)";
  });
  const end = () => {
    if (!r) return; const t = r; r = null; rowOf(t).style.transition = "";
    if (mv) { if (base + dx < -W / 2) { t.classList.add("open"); rowOf(t).style.transform = "translateX(-" + W + "px)"; } else shutSw(t); }
    setTimeout(() => { mv = false; }, 150);
  };
  root.addEventListener("pointerup", end); root.addEventListener("pointercancel", end);
  root.addEventListener("click", e => {
    const t = e.target.closest(".swc"); if (!t) return;
    if (mv || t.classList.contains("open")) { e.stopPropagation(); e.preventDefault(); if (!mv) shutSw(t); }
  }, true);
}
/* Listeners for the goal form and the money sheet (they only act while their form is open) */
sheet.addEventListener("click", e => {
  if (GF && e.target.id === "gSave") return gformSave();
  if (!MS) return;
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.ms) { const prevMode = MS.mode; MS.mode = b.dataset.ms; return drawMoney(prevMode); }
  if (b.dataset.mk !== undefined) return mKey(b.dataset.mk);
  if (b.id === "mDate") { MS.panel = MS.panel === "wheel" ? "keys" : "wheel"; return drawMoney(); }
  if (b.id === "wDone") return wheelDone();
});
sheet.addEventListener("input", e => {
  if (GF && (e.target.id === "gTarget" || e.target.id === "gSaved")) { const d = e.target.value.replace(/\D/g, ""); e.target.value = d ? "₹" + (+d).toLocaleString("en-IN") : ""; }
  if (GF) gformCheck();
  if (MS && e.target.id === "mNote") MS.note = e.target.value.slice(0, 40);
});
$("#insBody").onclick = e => {
  const t = e.target, hit = s => t.closest(s);
  if (hit("[data-iv-yes]")) return ivConfirm(hit("[data-iv-yes]").dataset.ivYes);
  if (hit("[data-iv-no]")) return ivSkip(hit("[data-iv-no]").dataset.ivNo);
  if (hit("[data-lnopen]")) { lnId = hit("[data-lnopen]").dataset.lnopen; syncSavFab(); return renderIns(); }
  if (hit("[data-lncol]")) { lnCol = !lnCol; return renderIns(); }
  if (hit("[data-lnedit]")) return openLoanEdit(hit("[data-lnedit]").dataset.lnedit);
  if (hit("[data-lnpay]")) return lnPayEmi(hit("[data-lnpay]").dataset.lnpay);
  if (hit("[data-lnclose]")) return openLoanPay(hit("[data-lnclose]").dataset.lnclose, true);
  if (hit("[data-lnmark]")) return lnMark(hit("[data-lnmark]").dataset.lnmark, true);
  if (hit("[data-lnreopen]")) return lnReopen(hit("[data-lnreopen]").dataset.lnreopen);
  if (hit("[data-lpdel]")) return askLoanPayDelete(hit("[data-lpdel]").dataset.lpdel);
  if (hit("[data-lndel]")) return askDeleteLoan(hit("[data-lndel]").dataset.lndel);
  if (hit("[data-lntray]")) { const b = hit("[data-lntray]"); return ldTrayAct(b.dataset.lid, b.dataset.pid, b.dataset.lntray === "yes"); }
  if (hit("[data-sdel]")) return askDeleteEntry(hit("[data-sdel]").dataset.sdel);
  if (hit("[data-cmp]")) { compOpen = !compOpen; return renderIns(); }
  if (hit("[data-gdone]")) return setGoalDone(hit("[data-gdone]").dataset.gdone, true);
  if (hit("[data-greopen]")) return setGoalDone(hit("[data-greopen]").dataset.greopen, false);
  if (hit("[data-gdel]")) return askDeleteGoal(hit("[data-gdel]").dataset.gdel);
  if (hit("[data-gopen]")) { savGid = hit("[data-gopen]").dataset.gopen; return renderIns(); }
  if (hit("[data-gedit]")) return openGoalForm(hit("[data-gedit]").dataset.gedit);
  if (hit("[data-gnew]")) return openGoalForm(null);
  const d = (t.closest("button") || {}).dataset; if (!d) return;
  if (d.lnew) openLoanChooser();
};
bindSwipe($("#insBody"));
$("#insBack").onclick = () => { if (tab === "savings" && savGid) { savGid = null; renderIns(); } else if (tab === "loans" && lnId) { lnId = null; syncSavFab(); renderIns(); } else closePage($("#insights")); };
$("#savFab").onclick = () => { if (savGid) openMoney(savGid); else if (lnFabLoan()) openLoanPay(lnId, false); };
$("#cfm").onclick = e => { if (e.target.id === "cfm") $("#cfm").classList.remove("on"); };
$("#jarfx").onclick = () => { $("#jarfx").classList.remove("on"); document.body.classList.remove("jarOn"); };
migrateSavings();
migrateLoans();
if (purgeInvest(S)) save();

/* ---------- Loans: EMI loans with a schedule, and flexible loans with payments (follows the reference app's Loans tab) ---------- */
var lnId = null, lnCol = true, lnSel = null, LN = null, lnCelT = 0, TK = 6;
var LN_TRASH = '<svg class="ic" viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
var LN_CHEV = '<svg class="lnChev" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>';
var LN_CV = '<svg class="lnCv" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
var LN_PEN = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>';
var LN_CHECK = '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>';
var LN_CHECK_SM = '<svg class="lnCk" viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>';
var LN_CONF = ["#f472b6", "#fb923c", "#fde047", "#22d3ee", "#a78bfa", "#4ade80", "#ffffff"];
var LN_LBL = { emi: "EMI", close: "Close early", pay: "Payment" };

function ldIdx(ym) { return +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1); }
function ldYm(i) { return Math.floor(i / 12) + "-" + pad(i % 12 + 1); }
function ldAdd(iso, n) { // same day n months on; in a shorter month, its last day
  const m = +iso.slice(5, 7) - 1 + n, y = +iso.slice(0, 4) + Math.floor(m / 12), mo = ((m % 12) + 12) % 12;
  return y + "-" + pad(mo + 1) + "-" + pad(Math.min(+iso.slice(8), new Date(y, mo + 1, 0).getDate()));
}
function ldDate(iso) { return new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8)); }
function ldFmtD(iso) { return ldDate(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); }
function ldYmLbl(ym) { return new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString("en-IN", { month: "short", year: "numeric" }); }
function ldPaid(l) { return (l.pays || []).reduce((s, p) => s + p.amt, 0); }
function ldRem(l) { return l.kind === "emi" ? Math.max(0, l.n - l.done) * l.emi : Math.max(0, r2(l.amt - ldPaid(l))); }
function ldHist(l) { return l.kind === "emi" ? l.done * l.emi : r2(ldPaid(l)); }
function ldPct(l) { return l.kind === "emi" ? pct(l.done, l.n) : pct(ldPaid(l), l.amt); }
function ldShown(l, sel, cm) { // the amount a row shows: today's month reads what is left to pay, other months read the schedule
  return sel == null || sel === cm ? ldRem(l) : ldAt(l, ldYm(sel));
}
function ldPctShown(l, sel, cm) { // the bar fills with the months that have passed by the selected month
  if (sel == null || sel === cm) return ldPct(l);
  return l.kind === "emi" ? pct(Math.min(l.n, Math.max(0, sel - ldIdx(l.start.slice(0, 7)))), l.n) : pct(l.amt - ldAt(l, ldYm(sel)), l.amt);
}
function ldAt(l, ym) { // still owed at the start of a month, going by the EMI schedule or by the payments dated before it
  if (l.kind === "emi") return Math.max(0, l.n - Math.min(l.n, Math.max(0, ldIdx(ym) - ldIdx(l.start.slice(0, 7))))) * l.emi;
  return Math.max(0, r2(l.amt - (l.pays || []).filter(p => p.date.slice(0, 7) < ym).reduce((s, p) => s + p.amt, 0)));
}
function ldEmiAt(i) { // EMIs due in one month, across the active EMI loans
  return S.loans.reduce((s, l) => { if (l.kind !== "emi") return s; const k = i - ldIdx(l.start.slice(0, 7)); return s + (k >= 0 && k < l.n ? l.emi : 0); }, 0);
}
function ldPayAt(l, i) { return (l.pays || []).reduce((s, p) => s + (ldIdx(p.date.slice(0, 7)) === i ? p.amt : 0), 0); }
function ldPaidNow(l) { const k = ldIdx(today().slice(0, 7)) - ldIdx(l.start.slice(0, 7)); return k >= 0 && k < l.n && l.done > k; }
function ldNext(l) { return l.done < l.n ? ldAdd(l.start, l.done) : null; }
function ldEmiRange() {
  const ls = S.loans.filter(l => l.kind === "emi");
  if (!ls.length) return null;
  return { a: Math.min(...ls.map(l => ldIdx(l.start.slice(0, 7)))), b: Math.max(...ls.map(l => ldIdx(l.start.slice(0, 7)) + l.n - 1)) };
}
function ldHeadFor(i, cm, act) { // the header figure for a month on the chart; today's month shows what is left to pay
  if (i === cm || !ldEmiRange()) return { big: act.reduce((s, l) => s + ldRem(l), 0), sub: "left to pay" };
  const ym = ldYm(i);
  return { big: act.reduce((s, l) => s + ldAt(l, ym), 0), sub: "left in " + ldYmLbl(ym) };
}
function lnFabLoan() { const l = lnId && S.loans.find(x => x.id === lnId); return l && l.kind === "flex" && !l.cleared ? l : null; }
function lnSheetCls(extra) { sheet.className = "sheet " + extra + (sheet.classList.contains("open") ? " open" : ""); } // keeps the sheet open while it is redrawn

/* chart: a horizontal strip that snaps to one month per slot; the picked month drives the header */
function ldBindChart(id, a, n, sel, slot, onPick) {
  const sc = document.getElementById(id); if (!sc) return;
  sc.scrollLeft = (sel - a) * slot;
  let raf = 0, last = sel;
  sc.addEventListener("scroll", () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.min(n - 1, Math.max(0, Math.round(sc.scrollLeft / slot))) + a;
      if (i !== last) { last = i; onPick(i); }
    });
  }, { passive: true });
}

/* ---------- Loan list ---------- */
function renderLoans(el) {
  if (!S.loans.length) {
    lnId = null;
    const ex = ["Track every EMI you pay", "See your total EMI each month", "Know when each loan ends"].map(n => '<div class="nrow ex"><i class="dot r"></i><span class="nn">' + n + "</span></div>").join("");
    el.innerHTML = '<div class="nsec"><h2 class="hd2">All your loans,<br>in <span class="acc r">one place.</span></h2><div class="ncard">' + ex + '</div><button class="acc r link" data-lnew="1">+ Add a loan</button></div>';
    return;
  }
  const cur = lnId && S.loans.find(x => x.id === lnId);
  if (cur) renderLoanDetail(el, cur); else { lnId = null; renderLoanList(el); }
  syncSavFab();
}
function renderLoanList(el) {
  const act = S.loans.filter(l => !l.cleared), fin = S.loans.filter(l => l.cleared);
  const R = ldEmiRange(), cm = ldIdx(today().slice(0, 7));
  const firstEmi = act.filter(l => l.kind === "emi").map(l => ldIdx(l.start.slice(0, 7)));
  if (R) lnSel = Math.min(R.b, Math.max(R.a, lnSel == null ? cm : lnSel));
  const sel = R ? lnSel : cm, hd = ldHeadFor(sel, cm, act);
  let chart = "";
  if (R) {
    let bars = "";
    for (let i = R.a; i <= R.b; i++) bars += '<div class="lnBar' + (i === sel ? " on" : "") + (i === cm ? " now" : "") + '" data-i="' + i + '"><i class="' + (ldEmiAt(i) ? "" : "dt") + '"></i></div>';
    const v = ldEmiAt(sel);
    chart = '<div class="lnSecH"><span>MONTHLY EMI</span><button class="lnNew" data-lnew="1">+ Add a loan</button></div>'
      + '<div class="lnChartc"><div class="lnVal" id="lnVal">' + (v ? "−" + sfmt(v) : "") + '</div><div class="lnSc" id="lnSc"><div class="lnPad"></div>' + bars + '<div class="lnPad"></div></div><div class="lnMon" id="lnMon">' + ldYmLbl(ldYm(sel)) + "</div></div>";
  }
  el.innerHTML = '<div class="svhead lnHead"><div class="stot"><b id="lnBig">' + sfmt(hd.big) + '</b><small id="lnSub">' + hd.sub + "</small></div>" + chart + "</div>"
    + '<div class="svscroll">'
    + '<div class="lnSec"><span>LOANS · ' + act.length + "</span>" + (R ? "" : '<button class="lnNew" data-lnew="1">+ Add a loan</button>') + "</div>"
    + (act.length ? '<div class="svlist">' + act.map(l => ldRowHTML(l, sel, cm)).join("") + "</div>" : "")
    + (fin.length ? '<button class="lnCol" data-lncol="1"><span>CLEARED · ' + fin.length + "</span>" + LN_CV.replace('class="lnCv"', 'class="lnCv' + (lnCol ? " up" : "") + '"') + "</button>" + (lnCol ? '<div class="svlist">' + fin.map(ldRowHTML).join("") + "</div>" : "") : "")
    + "</div>";
  if (R) ldBindChart("lnSc", R.a, R.b - R.a + 1, sel, 28, i => {
    lnSel = i;
    el.querySelectorAll("#lnSc .lnBar").forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    const v = ldEmiAt(i), h = ldHeadFor(i, cm, act);
    document.getElementById("lnVal").textContent = v ? "−" + sfmt(v) : "";
    document.getElementById("lnMon").textContent = ldYmLbl(ldYm(i));
    document.getElementById("lnBig").textContent = sfmt(h.big);
    document.getElementById("lnSub").textContent = h.sub;
    const rowsEl = el.querySelector(".svlist"); if (rowsEl) rowsEl.innerHTML = act.map(l => ldRowHTML(l, i, cm)).join("");
  });
}
function ldRowHTML(l, sel, cm) {
  const id = esc(l.id);
  if (l.cleared) return '<div class="swrow lnRow"><div class="swc lnCard lnDone" data-lnopen="' + id + '"><div class="lnTop"><span class="lnName">' + LN_CHECK_SM + esc(l.name) + '</span></div></div><button class="swd" data-lndel="' + id + '" aria-label="Delete loan">' + ICO_DEL + "</button></div>";
  return '<div class="swrow lnRow"><div class="swc lnCard" data-lnopen="' + id + '"><div class="lnTop"><span class="lnName">' + esc(l.name) + '</span><span class="lnAmt">' + sfmt(ldShown(l, sel, cm)) + " <small>left</small>" + LN_CHEV + '</span></div><div class="lnBarP2"><i style="width:' + ldPctShown(l, sel, cm) + '%"></i></div></div><button class="swd" data-lndel="' + id + '" aria-label="Delete loan">' + ICO_DEL + "</button></div>";
}

/* ---------- Loan detail ---------- */
function ldTracker(l) { // one row per year, one circle per EMI month: filled when paid
  const s0 = ldIdx(l.start.slice(0, 7)), y0 = Math.floor(s0 / 12), y1 = Math.floor((s0 + l.n - 1) / 12);
  let out = "";
  for (let y = y0; y <= y1; y++) {
    let c = "";
    for (let m = 0; m < 12; m++) { const k = y * 12 + m - s0; c += k < 0 || k >= l.n ? '<i class="lnTd bl"></i>' : '<i class="lnTd' + (k < l.done ? " on" : "") + '"></i>'; }
    out += '<div class="lnTr"><span>' + y + '</span><div class="lnTc">' + c + "</div></div>";
  }
  return out;
}
function ldPayList(l) { // newest first; an EMI loan lists each paid EMI on its due day, and an early close as one payment
  const pays = l.pays || [];
  if (l.kind !== "emi") return pays.slice().reverse();
  const closes = pays.filter(p => p.t === "close"), c = closes[closes.length - 1];
  const cnt = c && l.emi > 0 ? Math.max(0, l.n - Math.round(c.amt / l.emi)) : l.done;
  const rows = [];
  for (let i = 0; i < cnt; i++) rows.push({ id: "e" + i, t: "emi", amt: l.emi, date: ldAdd(l.start, i), note: "" });
  return rows.concat(closes).sort((a, b) => b.date.localeCompare(a.date));
}
function ldPayRow(p) {
  const d = ldDate(p.date);
  return '<div class="lpRow"><div class="lpDay"><b>' + d.getDate() + "</b><small>" + d.toLocaleDateString("en-IN", { month: "short" }).toUpperCase() + '</small></div><span class="lpLbl">' + esc(p.note || LN_LBL[p.t] || "Payment") + '</span><span class="lpAmt">+' + sfmt(p.amt) + "</span></div>";
}
function ldTray(l) { // asks whether the latest payment should also be an expense; once answered, or superseded by a newer payment, it is not asked again
  const p = (l.pays || []).slice(-1)[0];
  if (!p || p.exp !== undefined) return "";
  const id = esc(l.id), pid = esc(p.id);
  return '<div class="lnTray' + (l.kind === "flex" && !l.cleared ? " up" : "") + '"><span>Add ' + sfmt(p.amt) + " for " + esc(l.name) + ' as expense</span><button class="lnTrayY" data-lntray="yes" data-lid="' + id + '" data-pid="' + pid + '" aria-label="Add as expense">' + LN_CHECK + '</button><button class="lnTrayN" data-lntray="no" data-lid="' + id + '" data-pid="' + pid + '" aria-label="Skip">✕</button></div>';
}
function ldPayRowSw(p, deletable) { // a payment row that slides to reveal its delete button, the same as goals and transactions
  return '<div class="swrow lpSw"><div class="swc">' + ldPayRow(p) + "</div>" + (deletable ? '<button class="swd" data-lpdel="' + esc(p.id) + '" aria-label="Delete payment">' + ICO_DEL + "</button>" : "") + "</div>";
}
function dropPayExpense(l, p) { // removes the expense that a payment added, if one was added
  if (p.exp !== "yes") return;
  const note = l.kind === "emi" ? l.name + " EMI" : l.name;
  const t = S.tx.find(x => (p.tx ? x.id === p.tx : (x.type === "expense" && x.cat === "EMI" && x.amount === p.amt && x.date === p.date && x.note === note)));
  if (t) { S.del[t.id] = Date.now(); S.tx = S.tx.filter(x => x.id !== t.id); }
}
function askLoanPayDelete(pid) { // asks first; the payment and any expense it added are removed together
  const l = S.loans.find(x => x.id === lnId); if (!l) return;
  const row = ldPayList(l).find(x => x.id === pid); if (!row) return;
  const undo = l.kind === "emi" && (row.t === "emi" || row.t === "close" || String(pid).startsWith("e"));
  askConfirm("Delete payment?", sfmt(row.amt) + (undo ? " will be undone, and the EMI schedule reopens." : " will be removed from " + l.name + "."), "Delete", () => deleteLoanPay(l.id, pid));
}
function deleteLoanPay(lid, pid) {
  const l = S.loans.find(x => x.id === lid); if (!l) return;
  const pays = l.pays || [], last = pays.slice(-1)[0];
  if (l.kind === "emi" && String(pid).startsWith("e")) { // a completed EMI with no payment record: undo the newest one
    if (last && (last.t === "emi" || last.t === "close")) return deleteLoanPay(lid, last.id);
    l.done = Math.max(0, l.done - 1); l.cleared = false; l.u = Date.now(); save(); renderIns(); render(); return;
  }
  const p = pays.find(x => x.id === pid); if (!p) return;
  dropPayExpense(l, p);
  if (p.t === "close" && last && last.id === p.id) { lnReopen(lid); return; }
  l.pays = pays.filter(x => x.id !== pid);
  if (p.t === "emi") { l.done = p.pre != null ? p.pre : Math.max(0, l.done - 1); l.cleared = false; }
  l.u = Date.now(); save(); renderIns(); render();
}
function renderLoanDetail(el, l) {
  const id = esc(l.id), isEmi = l.kind === "emi", rem = ldRem(l), p = ldPct(l), cm = ldIdx(today().slice(0, 7));
  let card = "", status = "";
  if (isEmi) card = '<div class="lnSum3"><div class="lnBig3">' + sfmt(rem) + '</div><div class="lnSub3">left to pay</div><div class="lnSep"></div><div class="lnStats"><div><small>Total loan</small><b>' + sfmt(l.amt) + "</b></div><div><small>EMI / month</small><b>" + sfmt(l.emi) + "</b></div><div><small>EMIs left</small><b>" + (l.n - l.done) + "</b></div></div></div>";
  else card = '<div class="lnSum3"><div class="lnRowTop"><div><b class="lnBig4">' + sfmt(rem) + '</b> <small>of ' + sfmt(l.amt) + '</small></div><span class="lnPct">' + p + '% paid</span></div><div class="lnBarP"><i style="width:' + p + '%"></i></div></div>';
  if (l.cleared) status = '<div class="lnPill lnPillOk"><span>✓ Cleared</span><button class="lnReo" data-lnreopen="' + id + '">Reopen</button></div>';
  else if (isEmi) {
    if (ldPaidNow(l)) status = '<div class="lnPill lnPillOk"><span>✓ EMI paid · next ' + ldFmtD(ldNext(l)) + "</span></div>";
    else if (ldNext(l) <= today()) status = '<button class="lnPill lnPillAct" data-lnpay="' + id + '">Pay ' + sfmt(l.emi) + " EMI</button>";
    else status = '<div class="lnPill"><span>Next EMI · ' + ldFmtD(ldNext(l)) + "</span></div>";
  } else if (rem <= 0) status = '<div class="lnPill lnPillOk"><span>✓ Loan cleared</span><button class="lnMark" data-lnmark="' + id + '">Mark as cleared</button></div>';
  const head = '<div class="svhead lnHead"><div class="lnTtl"><span>' + esc(l.name) + '</span><button class="lnPen" data-lnedit="' + id + '" aria-label="Edit loan">' + LN_PEN + "</button></div>" + card + status + "</div>";
  const pays = l.pays || [], rowsAll = ldPayList(l);
  let body = "", bind = null;
  if (isEmi) body = '<div class="lnSec"><span>EMI TRACKER</span></div><div class="lnTrk">' + ldTracker(l) + "</div>";
  else if (pays.length) {
    const first = Math.min(...pays.map(x => ldIdx(x.date.slice(0, 7)))), a = Math.min(first, cm), b = Math.max(cm, ...pays.map(x => ldIdx(x.date.slice(0, 7))));
    const sel = Math.min(b, Math.max(a, cm));
    let bars = "";
    for (let i = a; i <= b; i++) bars += '<div class="lnBar g' + (i === sel ? " on" : "") + '" data-i="' + i + '"><i class="' + (ldPayAt(l, i) ? "" : "dt") + '"></i></div>';
    const avg = Math.round(ldPaid(l) / Math.max(1, cm - first + 1));
    body = '<div class="lnSec"><span>MONTHLY PAYMENTS</span></div><div class="lnPayCard"><div class="lnAvgL">' + sfmt(avg) + '</div><div class="lnAvgS">average per month</div><div class="lnVal" id="lpVal">' + sfmt(ldPayAt(l, sel)) + '</div><div class="lnSc" id="lpSc"><div class="lnPad"></div>' + bars + '<div class="lnPad"></div></div><div class="lnMon" id="lpMon">' + ldYmLbl(ldYm(sel)) + "</div></div>";
    bind = { a, n: b - a + 1, sel, onPick: i => {
      el.querySelectorAll("#lpSc .lnBar").forEach(x => x.classList.toggle("on", +x.dataset.i === i));
      document.getElementById("lpVal").textContent = sfmt(ldPayAt(l, i));
      document.getElementById("lpMon").textContent = ldYmLbl(ldYm(i));
    } };
  }
  body += '<div class="lnSec"><span>PAYMENTS</span>' + (isEmi && !l.cleared ? '<button class="lnClose" data-lnclose="' + id + '">Close early</button>' : "") + "</div>"
    + '<div class="lpCard">' + (rowsAll.length ? rowsAll.map((r, i) => ldPayRowSw(r, l.kind === "flex" || i === 0)).join("") : '<p class="lnNone">No payments logged yet.</p>') + "</div>";
  el.innerHTML = head + '<div class="svscroll">' + body + "</div>" + ldTray(l);
  if (bind) ldBindChart("lpSc", bind.a, bind.n, bind.sel, 28, bind.onPick);
}

/* ---------- Actions on a loan ---------- */
// Each loan that is due within 2 days, due today or overdue has one card, until it is paid. Swiping it, or Not yet, hides it for today; it comes back the next day.
function dayNum(s) { return Math.round(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8)) / 864e5); }
function renderDue() {
  const box = $("#dueBox"); if (!box) return;
  const t = today();
  const items = S.loans.filter(l => l.kind === "emi" && !l.cleared && l.done < l.n && l.start && l.hold !== t).map(l => ({ l, d: ldNext(l) })).filter(x => dayNum(x.d) - dayNum(t) <= 2).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  box.innerHTML = items.map(({ l, d }) => {
    const left = dayNum(d) - dayNum(t), label = left > 0 ? "Due in " + left + (left === 1 ? " day" : " days") : left === 0 ? "Due today" : "Overdue";
    const ask = left <= 0 ? '<div class="ask"><p>Did you pay it?</p><div class="ab"><button class="ay" data-due-yes="' + esc(l.id) + '" data-due="' + d + '">Yes</button><button class="an" data-due-no="' + esc(l.id) + '">Not yet</button></div></div>' : "";
    return '<div class="dueCard" data-due-id="' + esc(l.id) + '"><div class="soonTop"><small>' + label + "</small><small>Swipe to hide for today</small></div>" +
      '<div class="soonRow"><div class="badge">' + d.slice(8) + "<small>" + mname(d, { month: "short" }).toUpperCase() + '</small></div><span class="soonName">' + esc(l.name) + '</span><span class="soonAmt">' + sfmt(l.emi) + "</span></div>" + ask + "</div>";
  }).join("");
}
// The due-soon box is now part of the EMI cards above, so it is kept empty
function renderSoon() { const b = $("#soonBox"); if (b) b.innerHTML = ""; }
// Swiping a card hides it for today. It comes back the next day, and every day until the EMI is paid. Undo brings it back at once.
function clearDue(card) {
  const l = S.loans.find(x => x.id === card.dataset.dueId); if (!l) { renderDue(); return; }
  const prev = l.hold; l.hold = today(); l.u = Date.now(); save(); renderDue();
  toast("Hidden for today", () => { l.hold = prev; l.u = Date.now(); save(); renderDue(); });
}
// A card is hidden for today once it is dragged a short distance to the left or the right. A shorter movement snaps back.
function attachDueSwipe() {
  const box = $("#dueBox"); let g = null;
  box.addEventListener("pointerdown", e => {
    if (e.target.closest("button")) return; // the Yes and Not yet buttons keep their taps
    const card = e.target.closest(".dueCard"); if (!card) return;
    g = { card, id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false };
    try { card.setPointerCapture(e.pointerId); } catch (_) {}
  });
  box.addEventListener("pointermove", e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.on) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; g.on = true; g.card.style.transition = "none"; }
    g.dx = dx; g.card.style.transform = "translateX(" + dx + "px)"; g.card.style.opacity = String(Math.max(0.35, 1 - Math.abs(dx) / 260));
  });
  const end = e => {
    if (!g || e.pointerId !== g.id) return;
    const card = g.card, dx = g.dx, on = g.on; g = null;
    if (!on) return;
    card.style.transition = "transform .2s ease, opacity .2s ease";
    if (Math.abs(dx) > 90) {
      const w = card.offsetWidth; card.style.transform = "translateX(" + (dx < 0 ? -w - 40 : w + 40) + "px)"; card.style.opacity = "0";
      setTimeout(() => clearDue(card), 200);
    } else { card.style.transform = ""; card.style.opacity = ""; }
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}
function payDueEmi(lid, due) { // the Yes answer: records the EMI for its due day, with the expense it adds
  const l = S.loans.find(x => x.id === lid);
  if (!l || l.kind !== "emi" || l.cleared || l.done >= l.n || ldNext(l) !== due) return; // already answered, or the schedule has moved on
  const pre = l.done, xid = crypto.randomUUID();
  l.done += 1; l.u = Date.now();
  S.tx.push({ id: xid, type: "expense", amount: l.emi, date: due, note: l.name + " EMI", cat: "EMI", u: Date.now() });
  l.pays = (l.pays || []).concat([{ id: crypto.randomUUID(), amt: l.emi, date: due, note: "", t: "emi", pre, exp: "yes", tx: xid }]);
  if (l.done >= l.n) l.cleared = true;
  save(); renderIns(); render();
}
function holdDueEmi(lid) { // "Not yet": nothing is recorded, and the question comes back tomorrow
  const l = S.loans.find(x => x.id === lid); if (!l) return;
  l.hold = today(); l.u = Date.now(); save(); renderDue();
}
function lnPayEmi(id) { // pays the EMI that is due
  const l = S.loans.find(x => x.id === id); if (!l || l.kind !== "emi" || l.done >= l.n) return;
  const pre = l.done;
  l.done += 1; l.u = Date.now();
  l.pays = (l.pays || []).concat([{ id: crypto.randomUUID(), amt: l.emi, date: today(), note: "", t: "emi", pre }]);
  const full = l.done >= l.n;
  if (full) l.cleared = true;
  save(); renderIns(); render();
  if (full) ldCelebrate(l.name, "Fully paid", sfmt(r2(l.n * l.emi)) + " repaid");
}
function lnMark(id, on) {
  const l = S.loans.find(x => x.id === id); if (!l) return;
  l.cleared = on; l.u = Date.now(); save(); renderIns(); render();
}
function lnReopen(id) { // EMI loans: undoes the last payment; flexible loans: back to the list as active
  const l = S.loans.find(x => x.id === id); if (!l) return;
  if (l.kind === "emi") { const p = (l.pays || []).pop(); if (p && p.pre != null) l.done = p.pre; }
  l.cleared = false; l.u = Date.now(); save(); renderIns(); render();
}
function ldTrayAct(lid, pid, yes) {
  const l = S.loans.find(x => x.id === lid), p = l && (l.pays || []).find(x => x.id === pid); if (!p) return;
  if (yes) { const xid = crypto.randomUUID(); S.tx.push({ id: xid, type: "expense", amount: p.amt, date: p.date, note: l.kind === "emi" ? l.name + " EMI" : l.name, cat: "EMI", u: Date.now() }); p.tx = xid; }
  p.exp = yes ? "yes" : "no"; l.u = Date.now(); save(); renderIns(); render();
}
function askDeleteLoan(id) {
  const l = S.loans.find(x => x.id === id); if (!l) return;
  askConfirm("Delete loan?", l.name + " and its " + fmt(ldHist(l)) + " history will be deleted. This can't be undone.", "Delete", () => {
    S.del[id] = Date.now(); S.loans = S.loans.filter(x => x.id !== id);
    if (lnId === id) lnId = null;
    save(); renderIns(); render();
  });
}
function ldCelebrate(name, title, sub) { // full-screen confirmation with confetti; tap to dismiss
  let c = document.getElementById("lnPaid");
  if (!c) { c = document.createElement("div"); c.id = "lnPaid"; document.body.appendChild(c); c.addEventListener("click", () => { c.classList.remove("on"); clearTimeout(lnCelT); }); }
  let dots = "";
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2 + Math.random() * 0.4, r = 120 + Math.random() * 110;
    dots += '<i style="--dx:' + Math.round(Math.cos(a) * r) + "px;--dy:" + Math.round(Math.sin(a) * r) + "px;--c:" + LN_CONF[i % LN_CONF.length] + ";animation-delay:" + (Math.random() * 0.15).toFixed(2) + 's"></i>';
  }
  c.innerHTML = '<div class="lnConf">' + dots + '</div><div class="lnPbox"><i class="lnPok">' + LN_CHECK + "</i><b>" + esc(name) + "</b><p>" + esc(title) + "</p><small>" + esc(sub) + "</small></div>";
  c.classList.add("on");
  clearTimeout(lnCelT); lnCelT = setTimeout(() => c.classList.remove("on"), 2800);
}

/* ---------- Payments: the amount sheet is the savings money sheet, with the loan's name for close early ---------- */
function openLoanPay(id, close) {
  const l = S.loans.find(x => x.id === id); if (!l) return;
  const rem = ldRem(l);
  if (close ? (l.kind !== "emi" || rem <= 0) : (l.kind !== "flex" || rem <= 0)) return;
  MS = { loan: id, close: !!close, mode: "add", amt: close ? String(rem) : "", note: "", date: today(), panel: "keys" };
  lnSheetCls("msheet lnSheet");
  drawMoney(); showSheet();
}
function drawLoanPay() {
  if (!MS || !MS.loan) return;
  const l = S.loans.find(x => x.id === MS.loan); if (!l) return;
  const dl = MS.date === today() ? "Today" : ldFmtD(MS.date);
  const keys = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<button data-mk="' + n + '">' + n + "</button>").join("")
    + '<button data-mk="&lt;" aria-label="Delete">‹</button><button data-mk="0">0</button>'
    + '<button class="save" id="mSave" data-mk="save" aria-label="Save"' + (+MS.amt > 0 ? "" : " disabled") + ">Save</button>";
  sheet.innerHTML = '<div class="hd"></div>'
    + '<div class="amt mamt' + (MS.amt ? "" : " z") + '" id="mAmt"><span>₹</span>' + (MS.amt || 0) + "</div>"
    + (MS.close ? '<div class="lnMname">' + esc(l.name) + "</div>" : '<input class="note" id="mNote" placeholder="Note (optional)" maxlength="40" value="' + esc(MS.note) + '">')
    + (MS.panel === "wheel" ? "" : '<div class="chips"><button class="chip" id="mDate">' + CAL_ICON + esc(dl) + "</button></div>")
    + (MS.panel === "wheel" ? wheelHTML() : '<div class="keys mkeys">' + keys + "</div>");
  if (MS.panel === "wheel") wheelInit();
}
function lpSave() {
  const l = S.loans.find(x => x.id === MS.loan), a = r2(+MS.amt), rem = l ? ldRem(l) : 0, now = Date.now();
  if (!l || !(a > 0)) return;
  if (MS.close) {
    if (a !== rem) return toast("Close early needs the full " + fmt(rem));
    const left = l.n - l.done;
    l.pays = (l.pays || []).concat([{ id: crypto.randomUUID(), amt: rem, date: MS.date, note: "", t: "close", pre: l.done }]);
    l.done = l.n; l.cleared = true; l.u = now;
    MS = null; hideSheet(); save(); renderIns(); render();
    ldCelebrate(l.name, "Fully paid, " + (left === 1 ? "1 month" : left + " months") + " early", l.n + " EMIs · " + fmt(r2(l.n * l.emi)) + " repaid");
    return;
  }
  if (a > rem) return toast("Only " + fmt(rem) + " is left");
  l.pays = (l.pays || []).concat([{ id: crypto.randomUUID(), amt: a, date: MS.date, note: MS.note.trim(), t: "pay" }]);
  l.u = now;
  const full = ldRem(l) <= 0;
  MS = null; hideSheet(); save(); renderIns(); render();
  if (full) ldCelebrate(l.name, "Fully paid", fmt(l.amt) + " repaid");
}

/* ---------- New loan and edit: a kind chooser, then the form ---------- */
function openLoanChooser() {
  LN = null; MS = null;
  lnSheetCls("lnSheet");
  sheet.innerHTML = '<div class="hd"></div><div class="lnNav"><h3>New loan</h3></div><p class="lnQ">What kind of loan is this?</p>'
    + '<button class="lnOpt" data-lnkind="emi"><b>EMI / Loan</b><span>Car, bike, home, personal loan</span></button>'
    + '<button class="lnOpt" data-lnkind="flex"><b>Flexible</b><span>Friend, family, informal</span></button>'
    + '<button class="lnBtn" disabled>Add Loan</button>';
  showSheet();
}
function openLoanForm(kind) {
  LN = { kind, name: "", amt: 0, n: 0, emi: 0, ap: 0, next: ldAdd(today(), 1), open: null };
  drawLoanForm(); showSheet();
}
function openLoanEdit(id) { // the same form as creating a loan, filled with the loan's own values
  const l = S.loans.find(x => x.id === id); if (!l) return;
  if (l.kind === "emi") LN = { edit: id, kind: "emi", name: l.name, amt: l.amt, n: l.n, emi: l.emi, ap: l.done, next: ldAdd(l.start, l.done), open: null, emiAuto: l.emi === Math.round(l.amt / l.n) };
  else LN = { edit: id, kind: "flex", name: l.name, amt: l.amt, n: 0, emi: 0, ap: 0, next: ldAdd(today(), 1), open: null };
  drawLoanForm(); showSheet();
}
function lnTicks(max) {
  let s = "";
  for (let v = 0; v <= max; v++) s += '<i class="lnRt' + (v % 12 === 0 ? " b" : "") + '">' + (v % 12 === 0 ? "<em>" + v + "</em>" : "") + "</i>";
  return s;
}
function lnRuleRow(k, label, max, val) { // a row that opens into a ruler; the ruler scrolls to pick the value
  const open = LN.open === k, unit = val === 1 ? "month" : "months";
  return '<div class="lnRow2 lnRul' + (open ? " open" : "") + '"><button class="lnRh" data-lnrul="' + k + '"><span>' + label + '</span><b id="rv-' + k + '">' + val + " " + unit + "</b></button>"
    + (open ? '<div class="lnRp"><div class="lnRbig"><span id="rb-' + k + '">' + val + "</span><small>" + unit + '</small></div><div class="lnRbox"><div class="lnRwin" data-k="' + k + '" data-max="' + max + '"><div class="lnRtrk">' + lnTicks(max) + '</div></div><i class="lnRcen"></i></div></div>' : "")
    + "</div>";
}
function drawLoanForm() {
  if (!LN) return;
  const E = LN.kind === "emi";
  lnSheetCls("lnSheet" + (E ? " lnFix" : ""));
  sheet.innerHTML = '<div class="hd"></div><div class="lnNav">' + (LN.edit ? "" : '<button class="lnBack" id="lnBackBtn" aria-label="Back">‹</button>') + '<h3>' + (LN.edit ? "Edit loan" : "New loan") + '</h3></div>'
    + '<div class="lnRows">'
    + '<label class="lnRow2"><span>Debt name</span><input id="lnfName" type="text" maxlength="30" placeholder="Not set" autocomplete="off" value="' + esc(LN.name) + '"></label>'
    + '<label class="lnRow2"><span>' + (E ? "Total loan amount" : "Amount owed") + '</span><input id="lnfAmt" inputmode="numeric" placeholder="Set amount" autocomplete="off" value="' + (LN.amt ? LN.amt.toLocaleString("en-IN") : "") + '"></label>'
    + (E ? lnRuleRow("n", "Total EMIs", 300, LN.n)
      + '<label class="lnRow2"><span>Monthly EMI</span><input id="lnfEmi" inputmode="numeric" placeholder="Not set" autocomplete="off" value="' + (LN.emi ? LN.emi.toLocaleString("en-IN") : "") + '"></label>'
      + lnRuleRow("ap", "EMIs already paid", LN.n, LN.ap)
      + '<button class="lnRow2 lnDate" id="lnfNext"><span>Next EMI</span><b>' + ldFmtD(LN.next) + "</b></button>" : "")
    + "</div>"
    + '<div class="lnSum" id="lnfSum" style="display:none"></div>'
    + '<button class="lnBtn" id="lnfSave" disabled>' + (LN.edit ? "Save" : "Add Loan") + '</button>';
  lnRulers(); lnRefresh();
}
function lnRulers() {
  document.querySelectorAll(".lnRwin").forEach(win => {
    const k = win.dataset.k, max = +win.dataset.max;
    const trk = win.querySelector(".lnRtrk"), half = (win.clientWidth || 313) / 2 + "px";
    if (trk) { // half-window spacers at both ends, as flex items: trailing padding is not always scrollable on phones
      trk.style.padding = "0";
      if (!trk.querySelector(".lnRsp")) { trk.insertAdjacentHTML("afterbegin", '<i class="lnRsp"></i>'); trk.insertAdjacentHTML("beforeend", '<i class="lnRsp"></i>'); }
      trk.querySelectorAll(".lnRsp").forEach(x => { x.style.flex = "0 0 " + half; });
    }
    win.scrollLeft = LN[k] * TK;
    let raf = 0;
    win.addEventListener("scroll", () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const v = Math.min(max, Math.max(0, Math.round(win.scrollLeft / TK)));
        if (v === LN[k]) return;
        LN[k] = v;
        if (k === "n" && LN.ap > v) LN.ap = v;
        if (k === "n") lnAutoEmi();
        const unit = v === 1 ? "month" : "months";
        const rv = document.getElementById("rv-" + k), rb = document.getElementById("rb-" + k);
        if (rv) rv.textContent = v + " " + unit;
        if (rb) rb.textContent = v;
        if (k === "n") { const ap = document.getElementById("rv-ap"); if (ap) ap.textContent = LN.ap + (LN.ap === 1 ? " month" : " months"); }
        lnRefresh();
      });
    }, { passive: true });
  });
}
function lnAutoEmi(force) { // the monthly EMI is the amount spread over the months, until a monthly EMI typed by the user takes over
  if (!LN || LN.kind !== "emi" || LN.emiAuto === false) return;
  LN.emi = LN.amt > 0 && LN.n > 0 ? Math.round(LN.amt / LN.n) : 0;
  const f = document.getElementById("lnfEmi");
  if (f && (force || document.activeElement !== f)) f.value = LN.emi ? LN.emi.toLocaleString("en-IN") : "";
}
function lnRefresh() { // validation and the loan summary, without redrawing the sheet
  if (!LN) return;
  const E = LN.kind === "emi", nm = LN.name.trim();
  const ok = !!nm && LN.amt > 0 && (!E || (LN.emi > 0 && LN.n > 0 && LN.ap <= LN.n));
  const b = document.getElementById("lnfSave"); if (b) b.disabled = !ok;
  const s = document.getElementById("lnfSum");
  if (s) {
    if (E && LN.amt > 0 && LN.emi > 0 && LN.n > 0) {
      const repay = r2(LN.emi * LN.n);
      s.style.display = "";
      s.innerHTML = '<small>LOAN SUMMARY</small><div><span>You borrowed</span><b>' + sfmt(LN.amt) + "</b></div><div><span>You’ll repay</span><b>" + sfmt(repay) + "</b></div><div><span>Extra you’ll pay</span><b>" + sfmt(Math.max(0, repay - LN.amt)) + "</b></div>";
    } else s.style.display = "none";
  }
}
function openNextWheel() { // the Next EMI date uses the same wheel, but can point to future months
  const cy = new Date().getFullYear();
  MS = { ln: true, date: LN.next, panel: "wheel", future: true, minY: cy - 1, maxY: cy + 40, amt: "", note: "", mode: "add" };
  lnSheetCls("msheet lnSheet");
  sheet.innerHTML = '<div class="hd"></div><h3 class="lnWh">Next EMI</h3><div class="lnWhBox">' + wheelHTML() + '</div>';
  wheelInit();
}
function lnSaveForm() {
  if (!LN) return;
  const name = LN.name.trim(), now = Date.now();
  if (LN.edit) {
    const l = S.loans.find(x => x.id === LN.edit);
    if (l && name) { l.name = name; l.u = now; if (l.kind === "emi") { l.amt = LN.amt; l.n = LN.n; l.emi = LN.emi; l.start = ldAdd(LN.next, -LN.ap); l.done = LN.ap; l.cleared = LN.ap >= LN.n; } else if (LN.amt > 0) l.amt = LN.amt; }
    LN = null; hideSheet(); save(); renderIns(); render(); return;
  }
  if (!name || !(LN.amt > 0)) return;
  let l;
  if (LN.kind === "emi") {
    if (!(LN.emi > 0 && LN.n > 0 && LN.ap <= LN.n)) return;
    l = { id: crypto.randomUUID(), kind: "emi", name, amt: LN.amt, emi: LN.emi, n: LN.n, start: ldAdd(LN.next, -LN.ap), done: LN.ap, pays: [], cleared: LN.ap >= LN.n, u: now };
  } else l = { id: crypto.randomUUID(), kind: "flex", name, amt: LN.amt, pays: [], cleared: false, u: now };
  S.loans.push(l); LN = null; lnId = null; hideSheet(); save(); renderIns(); render();
  toast(navigator.onLine ? "Loan added" : "You're offline. Saved, and it'll sync when you're back online.");
}
sheet.addEventListener("input", e => {
  if (!LN) return;
  const t = e.target;
  if (t.id === "lnfName") LN.name = t.value;
  else if (t.id === "lnfAmt") LN.amt = num(t.value);
  else if (t.id === "lnfEmi") { LN.emi = num(t.value); LN.emiAuto = t.value.trim() === ""; }
  else return;
  lnAutoEmi();
  lnRefresh();
});
sheet.addEventListener("blur", e => { if (e.target.id === "lnfEmi" && LN && LN.emiAuto !== false) lnAutoEmi(true); }, true);
sheet.addEventListener("change", e => {
  if (!LN) return;
  const t = e.target;
  if (t.id === "lnfAmt" || t.id === "lnfEmi") { const v = num(t.value); t.value = v ? v.toLocaleString("en-IN") : ""; }
});
sheet.addEventListener("click", e => {
  const t = e.target.closest("[data-lnkind],[data-lnrul],#lnBackBtn,#lnfNext,#lnfSave");
  if (!t) return;
  if (t.dataset.lnkind) return openLoanForm(t.dataset.lnkind);
  if (t.dataset.lnrul) { if (!LN) return; LN.open = LN.open === t.dataset.lnrul ? null : t.dataset.lnrul; return drawLoanForm(); }
  if (t.id === "lnBackBtn") return openLoanChooser();
  if (t.id === "lnfNext") return openNextWheel();
  if (t.id === "lnfSave") return lnSaveForm();
});
function migrateLoans() { // loans saved by the earlier version become flexible loans with the same amount and the amount paid so far
  let ch = false;
  S.loans = (S.loans || []).map(l => {
    if (l.kind) return l;
    ch = true;
    const paid = Math.min(+l.paid || 0, +l.total || 0);
    return { id: l.id, kind: "flex", name: l.name, amt: +l.total || 0, pays: paid > 0 ? [{ id: crypto.randomUUID(), amt: paid, date: iso(new Date(l.u || Date.now())), note: "", t: "pay", exp: "no" }] : [], cleared: false, u: l.u || Date.now() };
  });
  if (ch) save();
}

function finishForm() { save(); hideSheet(); F = null; renderIns(); render(); }
sheet.addEventListener("click", e => {
  const id = e.target.id;
  if (!F || !["fsave", "fdel", "psave"].includes(id)) return;
  const G = F.kind === "goal", key = { goal: "goals", loan: "loans" }[F.kind], list = S[key];
  const v = k => { const el = sheet.querySelector('[data-f="' + k + '"]'); return el ? el.value : ""; };
  if (id === "fdel") { if (confirm("Delete this " + F.kind + "?")) { S.del[F.id] = Date.now(); S[key] = list.filter(x => x.id !== F.id); finishForm(); } return; }
  if (id === "psave") {
    const a = num(v("amt")); if (!(a > 0)) { alert("Enter an amount greater than zero."); return; }
    const g = S.goals.find(x => x.id === F.id); g.saved = r2(g.saved + a); g.u = Date.now(); finishForm(); return;
  }
  const name = v("name").trim();
  const o = G ? { name, target: num(v("target")), saved: num(v("saved")) } : { name, total: num(v("total")), emi: num(v("emi")), paid: num(v("paid")) };
  if (F.kind === "loan") o.paid = Math.min(o.paid, o.total);
  const need = G ? o.target : o.total;
  if (!name || !(need > 0)) { alert("Enter a name and an amount greater than zero."); return; }
  const ex = list.find(x => x.id === F.id);
  if (ex) Object.assign(ex, o, { u: Date.now() }); else { const nid = crypto.randomUUID(); F.id = nid; list.push({ id: nid, ...o, u: Date.now() }); }
  finishForm();
});


/* ---------- Category swipe: edit / delete ---------- */
let swipeMoved = false;
(function () {
  const W = 140; let row = null, x0 = 0, base = 0, dx = 0;
  const shut = o => { o.style.transform = ""; o.classList.remove("open"); };
  sheet.addEventListener("pointerdown", e => {
    const r = e.target.closest(".cwrap .crow"); if (!r) return;
    sheet.querySelectorAll(".crow.open").forEach(o => { if (o !== r) shut(o); });
    row = r; x0 = e.clientX; base = r.classList.contains("open") ? -W : 0; dx = 0; r.style.transition = "none";
  });
  sheet.addEventListener("pointermove", e => {
    if (!row) return; dx = e.clientX - x0;
    if (Math.abs(dx) > 8) swipeMoved = true;
    if (swipeMoved) row.style.transform = "translateX(" + Math.max(-W, Math.min(0, base + dx)) + "px)";
  });
  const end = () => {
    if (!row) return; row.style.transition = "";
    const open = swipeMoved ? base + dx < -W / 2 : row.classList.contains("open");
    row.classList.toggle("open", open); row.style.transform = open ? "translateX(-" + W + "px)" : "";
    row = null; setTimeout(() => { swipeMoved = false; }, 120);
  };
  sheet.addEventListener("pointerup", end); sheet.addEventListener("pointercancel", end);
  // a swipe, or a tap on an opened row, must not select the category
  sheet.addEventListener("click", e => {
    const open = e.target.closest(".crow.open");
    if (swipeMoved || open) { e.stopPropagation(); e.preventDefault(); if (open && !swipeMoved) shut(open); }
  }, true);
})();
function recat(type, from, to) {
  const now = Date.now();
  S.tx.forEach(t => { if (t.type === type && t.cat === from) { t.cat = to; t.u = now; } });
  S.rec.forEach(r => { if (r.type === type && r.cat === from) { r.cat = to; r.u = now; } });
}
sheet.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || !D || !(b.dataset.cedit || b.dataset.cdel)) return;
  const list = S.cats[D.type];
  if (b.dataset.cedit) {
    const old = b.dataset.cedit, c = list.find(x => x[0] === old); if (!c) return;
    const n = (prompt("Category name", c[0]) || "").trim().slice(0, 20); if (!n) return;
    const em = (prompt("Emoji", c[1]) || "").trim() || c[1];
    if (n.toLowerCase() !== old.toLowerCase() && list.some(x => x[0].toLowerCase() === n.toLowerCase())) { alert("That category already exists."); return; }
    c[0] = n; c[1] = em; recat(D.type, old, n); if (D.cat === old) D.cat = n;
  } else {
    const old = b.dataset.cdel; if (!confirm("Delete \"" + old + "\"? Its transactions move to Other.")) return;
    S.cats[D.type] = list.filter(x => x[0] !== old); recat(D.type, old, "Other"); if (D.cat === old) D.cat = "Other";
  }
  S.su = Date.now(); save(); drawAdd(); render();
});

/* ---------- Reminders (calendar events) ---------- */
async function shareIcs(summary, desc, rrule, d, h, m) {
  const f2 = x => x.getFullYear() + pad(x.getMonth() + 1) + pad(x.getDate()) + "T" + pad(x.getHours()) + pad(x.getMinutes()) + "00";
  const s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m), e = new Date(+s + 15 * 6e4);
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//My Money//EN", "BEGIN:VEVENT", "UID:my-money-" + summary.replace(/\W+/g, "-").toLowerCase() + "@mymoney", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", "DTSTART:" + f2(s), "DTEND:" + f2(e), "RRULE:" + rrule, "SUMMARY:" + summary, "DESCRIPTION:" + desc, "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + summary, "TRIGGER:PT0S", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const f = new File([ics], "my-money-" + summary.split(" ")[0].toLowerCase() + ".ics", { type: "text/calendar" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (err) { if (err.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
}
// ---------- EMI reminders for the phone ----------
// Active loans: EMI loans with installments still to pay.
function emiActive() { return S.loans.filter(l => l.kind === "emi" && !l.cleared && l.done < l.n && l.start); }
const icsText = s => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
// calendar lines are folded at 75 bytes, never inside a character
const icsFold = line => { const out = []; let cur = "", n = 0; for (const ch of line) { const b = new TextEncoder().encode(ch).length; if (n + b > 75) { out.push(cur); cur = " " + ch; n = 1 + b; } else { cur += ch; n += b; } } out.push(cur); return out.join("\r\n"); };
// The next 12 EMIs of each active loan, at 9:00 am on the due day, with alarms the day before and on the day.
// Each EMI has its own fixed ID, so adding the file again updates the same reminders instead of making copies.
// Settings can tell when the reminders in the calendar are out of date: this signs the active EMI loans
function emiSig() { return emiActive().map(l => [l.id, l.name, l.emi, l.n, l.start, l.done].join("|")).join(";"); }
function markEmiSent() { localStorage.setItem("mm3emiSig", emiSig()); }
// One repeating reminder per loan. It starts on the next due day and counts the EMIs left. When an EMI is paid and the file is added
// again, the same reminder (same ID) moves on, so the paid EMI stops alerting.
function emiIcs() {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z", seq = Math.floor(Date.now() / 60000);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//My Money//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:My Money EMIs"];
  emiActive().forEach(l => {
    const day = ldNext(l).replace(/-/g, "");
    lines.push("BEGIN:VEVENT", "UID:emi-" + l.id + "@mymoney", "SEQUENCE:" + seq, "DTSTAMP:" + stamp, "DTSTART:" + day + "T090000", "DTEND:" + day + "T091500",
      "RRULE:FREQ=MONTHLY;COUNT=" + (l.n - l.done),
      "SUMMARY:" + icsText("EMI " + fmt(l.emi) + " for " + l.name), "DESCRIPTION:" + icsText("EMI " + (l.done + 1) + " of " + l.n + ". Record it in My Money on Home once it is paid."),
      "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", "DESCRIPTION:" + icsText("EMI due tomorrow: " + l.name), "END:VALARM",
      "BEGIN:VALARM", "TRIGGER:PT0S", "ACTION:DISPLAY", "DESCRIPTION:" + icsText("EMI due today: " + l.name), "END:VALARM", "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.map(icsFold).join("\r\n") + "\r\n";
}
// Shares the file the same way the daily reminder does: the share sheet when it is available, otherwise a download
async function emiReminders() {
  if (!emiActive().length) { toast("No active EMI loans to remind about"); return; }
  const f = new File([emiIcs()], "my-money-emi-reminders.ics", { type: "text/calendar" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); markEmiSent(); return; } catch (err) { if (err.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); markEmiSent();
  toast("Open the file to add or update your EMI reminders");
}
/* ---------- Typing mode, sheet swipe-down, transaction swipe ---------- */
sheet.addEventListener("focusin", e => { if (e.target.id === "note") sheet.classList.add("typing"); });
sheet.addEventListener("focusout", e => { if (e.target.id === "note") setTimeout(() => { if (document.activeElement !== e.target) sheet.classList.remove("typing"); }, 150); });
sheet.addEventListener("mousedown", e => { if (e.target.closest(".savebar")) e.preventDefault(); }); // keep the keyboard up while tapping Save
sheet.addEventListener("click", e => { if (e.target.closest("#amt")) { sheet.classList.remove("typing"); if (document.activeElement && document.activeElement.id === "note") document.activeElement.blur(); } });
// The sheet stays where it is; the on-screen keyboard opens over its lower part.
/* ---------- Add sheet: tapping the description never moves the page; Return closes the keyboard; an empty description shakes ---------- */
function nudgeNote() {
  const n = $("#note"); if (!n) return;
  n.classList.remove("nudge"); void n.offsetWidth; n.classList.add("nudge");
}
sheet.addEventListener("touchend", e => { const n = e.target.closest && e.target.closest("#note"); if (n && document.activeElement !== n) n.focus({ preventScroll: true }); }, { passive: true });
sheet.addEventListener("click", e => { const n = e.target.closest && e.target.closest("#note"); if (n && document.activeElement !== n) n.focus({ preventScroll: true }); });
sheet.addEventListener("keydown", e => { if (e.target.id === "note" && e.key === "Enter") { e.preventDefault(); e.target.blur(); } });
/* Add sheet: a tap anywhere on the page closes the open calendar or category list; taps inside them and on their own chips still work */
sheet.addEventListener("click", e => {
  if (!$("#amt") || !D || D.panel === "keys") return;
  if (e.target.closest(".cats, .cal, #catBtn, #dateBtn, #delTx, #dupTx")) return;
  D.panel = "keys"; drawAdd();
  if (e.target.closest("#note")) $("#note").focus({ preventScroll: true });
});
/* A new entry starts on the category used most for its type; with no history, the first category (Food for expenses) */
function defaultCat(t) {
  const list = S.cats[t] || [], used = new Map();
  S.tx.forEach(x => { if (x.type === t && list.some(c => c[0] === x.cat)) used.set(x.cat, (used.get(x.cat) || 0) + 1); });
  let best = (list.find(c => c[0] === "Food") || list[0] || ["Other"])[0], bestN = 0;
  list.forEach(c => { if (c[0] === "Other") return; const n = used.get(c[0]) || 0; if (n > bestN) { best = c[0]; bestN = n; } });
  return best;
}
(function () { // drag the handle down to close any sheet
  let on = false, y0 = 0, dy = 0;
  sheet.addEventListener("pointerdown", e => { if (e.pointerType === "touch" || !e.target.closest(".hd")) return; on = true; y0 = e.clientY; dy = 0; sheet.style.transition = "none"; try { sheet.setPointerCapture(e.pointerId); } catch (_) {} });
  sheet.addEventListener("pointermove", e => { if (!on) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = "translateY(" + dy + "px)"; });
  const end = () => { if (!on) return; on = false; sheet.style.transition = ""; sheet.style.transform = ""; if (dy > 100) hideSheet(); };
  sheet.addEventListener("pointerup", end); sheet.addEventListener("pointercancel", end);
})();
(function () { // swipe down anywhere on a sheet to close it (touch)
  let t0 = false, y0 = 0, x0 = 0, dy = 0, drag = false, scroller = null;
  sheet.addEventListener("touchstart", e => {
    if (e.touches.length !== 1 || e.target.closest("input,.ruler,.wheel,.lnRwin,.gwh")) { t0 = false; return; }
    scroller = e.target.closest(".cats"); // a scrolling list only starts a drag when it is at the top
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; drag = false; t0 = true;
  }, { passive: true });
  sheet.addEventListener("touchmove", e => {
    if (!t0) return;
    const t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0;
    if (!drag) {
      if (my > 8 && my > Math.abs(mx) * 1.2 && sheet.scrollTop <= 0 && (!scroller || scroller.scrollTop <= 0)) { drag = true; sheet.style.transition = "none"; y0 = t.clientY; }
      else { if (Math.abs(mx) > 8 || my < -8) t0 = false; return; }
    }
    e.preventDefault(); dy = Math.max(0, t.clientY - y0); sheet.style.transform = "translateY(" + dy + "px)";
  }, { passive: false });
  const end = () => { const was = drag; drag = false; t0 = false; if (!was) return; sheet.style.transition = ""; sheet.style.transform = ""; if (dy > 100) hideSheet(); };
  sheet.addEventListener("touchend", end); sheet.addEventListener("touchcancel", end);
})();
(function () { // swipe a transaction: right = Edit, left = Delete
  const L = $("#list"), W = 76; let r = null, x0 = 0, y0 = 0, base = 0, dx = 0, mv = false;
  const st = el => el.classList.contains("oL") ? W : el.classList.contains("oR") ? -W : 0;
  const shut = el => { el.style.transform = ""; el.classList.remove("oL", "oR"); };
  L.addEventListener("pointerdown", e => {
    const t = e.target.closest(".rw .row"); if (!t) return;
    L.querySelectorAll(".row.oL,.row.oR").forEach(o => { if (o !== t) shut(o); });
    r = t; x0 = e.clientX; y0 = e.clientY; base = st(t); dx = 0; mv = false;
  });
  L.addEventListener("pointermove", e => {
    if (!r) return; dx = e.clientX - x0;
    if (!mv && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - y0)) { mv = true; r.style.transition = "none"; }
    if (mv) r.style.transform = "translateX(" + Math.max(-W, Math.min(W, base + dx)) + "px)";
  });
  const end = () => {
    if (!r) return; r.style.transition = "";
    if (mv) { const p = base + dx; shut(r); if (p > W / 2) { r.classList.add("oL"); r.style.transform = "translateX(" + W + "px)"; } else if (p < -W / 2) { r.classList.add("oR"); r.style.transform = "translateX(-" + W + "px)"; } }
    r = null; setTimeout(() => { mv = false; }, 120);
  };
  L.addEventListener("pointerup", end); L.addEventListener("pointercancel", end);
  L.addEventListener("click", e => { // a swipe, or a tap on an opened row, must not open the editor
    const t = e.target.closest(".row"), open = t && (t.classList.contains("oL") || t.classList.contains("oR"));
    if (mv || open) { e.stopImmediatePropagation(); e.preventDefault(); if (open && !mv) shut(t); }
  }, true);
  L.addEventListener("click", e => {
    const b = e.target.closest("[data-redit],[data-rdel]"); if (!b) return;
    const id = b.dataset.redit || b.dataset.rdel, tx = S.tx.find(t => t.id === id); if (!tx) return;
    if (b.dataset.redit) openAdd(tx);
    else delTx(id);
  });
})();

/* ---------- Category pills (5 most used, one line) ---------- */
function pillHTML() {
  const list = S.cats[D.type], cnt = {};
  S.tx.forEach(t => { if (t.type === D.type) cnt[t.cat] = (cnt[t.cat] || 0) + 1; });
  const top = [...list].sort((a, b) => (cnt[b[0]] || 0) - (cnt[a[0]] || 0) || list.indexOf(a) - list.indexOf(b)).slice(0, 5);
  if (!top.some(c => c[0] === D.cat)) { const sel = list.find(c => c[0] === D.cat); if (sel) top[4] = sel; }
  return '<div class="pills">' + list.filter(c => top.includes(c)).map(c => `<button class="pill${c[0] === D.cat ? " on" : ""}" data-pill="${esc(c[0])}"><span class="e">${c[1]}</span><span class="pn">${esc(c[0])}</span></button>`).join("") + "</div>";
}
sheet.addEventListener("click", e => {
  const b = e.target.closest("[data-pill]"); if (!b || !D) return;
  D.cat = b.dataset.pill; D.manual = true; sheet.querySelectorAll(".pill").forEach(x => x.classList.toggle("on", x === b));
});

/* ---------- Month navigation, category limits, toast ---------- */
function shiftMonth(d) {
  const t = new Date(+vm.slice(0, 4), +vm.slice(5, 7) - 1 + d, 1), ym = t.getFullYear() + "-" + pad(t.getMonth() + 1);
  const now = new Date(), lo = iso(new Date(now.getFullYear(), now.getMonth() - 36, 1)).slice(0, 7);
  if (ym > today().slice(0, 7) || ym < lo) return; vm = ym; render();
}
$("#mPrev").onclick = () => shiftMonth(-1); $("#mNext").onclick = () => shiftMonth(1);
/* A column is selected only if it has spending or income: the header shows its date and total and the other columns dim. A column with no data, or a day still to come, clears the selection and the header goes back to the total */
function rowsOn(key) { return S.tx.filter(t => t.date.startsWith(key) && (type === "net" || t.type === type)); }
function pickChartBar(e) {
  const g = chartGeo; if (!g) return;
  const x = e.clientX - $("#chart").getBoundingClientRect().left;
  const i = Math.floor((x - g.L) / g.slot);
  const ok = i >= 0 && i < g.n && i !== selIdx && rowsOn(g.keys[i]).length > 0;
  selIdx = ok ? i : -1;
  render();
}
function applySelectedHeader() {
  const g = chartGeo;
  if (!g || selIdx < 0 || selIdx >= g.n) return;
  const key = g.keys[selIdx], isN = type === "net", yr = String(new Date().getFullYear());
  const mk = g.one ? key.slice(0, 7) : key;
  const rows = rowsOn(key);
  const iS = sum(rows.filter(t => t.type === "income")), eS = sum(rows.filter(t => t.type === "expense")), nv = r2(iS - eS);
  const yearTxt = mk.slice(0, 4) !== yr ? " " + mk.slice(0, 4) : "";
  $("#period").textContent = g.one ? mname(mk) + " " + +key.slice(8) + yearTxt : mname(mk) + yearTxt;
  $("#total").textContent = isN ? sgn(nv) : fmt(type === "income" ? iS : eS);
  $("#total").className = "total" + (isN ? (nv >= 0 ? " pos" : " neg") : "");
  $("#bl").textContent = isN ? "Income " + fmt(iS) + " · Spent " + fmt(eS) : "";
}
/* The filter button is enabled only while a column with data is selected; when on, the list shows just that column's transactions */
function syncFilterBtn() {
  const fb = $("#fltBtn"); if (!fb) return;
  fb.disabled = selIdx < 0;
  fb.classList.toggle("on", fltOn && selIdx >= 0);
}
$("#fltBtn").onclick = () => { if (selIdx < 0) return; fltOn = !fltOn; render(); };
(function () { // swipe the chart sideways to change month
  const c = $("#chart"); let x0 = 0, y0 = 0, on = false;
  c.addEventListener("pointerdown", e => { on = true; x0 = e.clientX; y0 = e.clientY; });
  c.addEventListener("pointerup", e => { if (!on) return; on = false; const dx = e.clientX - x0, dy = e.clientY - y0; if (range === "1M" && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) shiftMonth(dx < 0 ? 1 : -1); else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) pickChartBar(e); });
  c.addEventListener("pointercancel", () => { on = false; });
})();
function toast(m, undo) {
  let t = $("#toast"); if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
  t.textContent = m;
  if (undo) { const b = document.createElement("button"); b.className = "undo"; b.textContent = "Undo"; b.onclick = () => { undo(); t.classList.remove("on"); }; t.appendChild(b); }
  t.classList.add("on"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("on"), undo ? 6000 : 3400);
}
function catWarn(tx, isNew) {
  const lim = S.cb[tx.cat]; if (!isNew || tx.type !== "expense" || !lim) return;
  const v = sum(S.tx.filter(t => t.type === "expense" && t.cat === tx.cat && t.date.startsWith(tx.date.slice(0, 7)))), before = r2(v - tx.amount);
  if (v > lim && before <= lim) toast("Over your " + tx.cat + " limit: " + fmt(v) + " of " + fmt(lim));
  else if (v >= lim * .8 && before < lim * .8) toast(tx.cat + ": " + Math.round(v / lim * 100) + "% of " + fmt(lim) + " used");
}
function openCB(name) {
  F = { kind: "cb", name }; sheet.className = "sheet";
  sheet.innerHTML = `<div class="hd"></div><h3>${esc(name)} limit</h3><p class="sub">Monthly spending limit for this category. You get a warning at 80%.</p><input class="fi" data-f="lim" inputmode="decimal" placeholder="Amount (₹)" value="${S.cb[name] || ""}"><button class="save wide" id="cbsave">Save</button>${S.cb[name] ? '<button class="ghost" id="cbrm">Remove limit</button>' : ""}`;
  showSheet();
}
sheet.addEventListener("click", e => {
  if (!F || F.kind !== "cb") return;
  const id = e.target.id; if (id !== "cbsave" && id !== "cbrm") return;
  if (id === "cbrm") delete S.cb[F.name];
  else { const v = num(sheet.querySelector('[data-f="lim"]').value); if (!(v > 0)) { alert("Enter a limit greater than zero."); return; } S.cb[F.name] = v; }
  S.su = Date.now(); save(); hideSheet(); F = null; renderIns();
});
$("#insBody").addEventListener("click", e => { const sv = e.target.closest("svg.pie"); if (sv) return pieTap(sv, e); const b = e.target.closest("[data-cb]"); if (b) openCB(b.dataset.cb); });

/* ---------- Swipe a page sideways to go back, search & filter ---------- */
/* ---------- Page transitions, matched to the reference recording: Settings slides in from the left and Insights from the right, while the home screen moves the other way. Search keeps its fade-in. ---------- */
var lastVK = "", chartRAF = 0;
const stage = $("#stage");
const PAGE_MOTION = { settings: { dir: -1, open: 350, close: 200 }, insights: { dir: 1, open: 300, close: 200 } };
const pageEaseOut = t => 1 - Math.pow(1 - t, 3);
const pageEaseInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
let slideRun = null;
function syncStage() { stage.classList.toggle("under", !!document.querySelector("#search.open")); }
function showPage(p) { p.style.transform = ""; p.classList.add("open"); syncStage(); }
function slidePage(p, opening) {
  if (slideRun) slideRun.finish();
  const m = PAGE_MOTION[p.id], dir = m.dir, W = document.body.clientWidth || window.innerWidth;
  const ms = opening ? m.open : m.close, ease = opening ? pageEaseOut : pageEaseInOut;
  p.style.transition = "none"; stage.style.transition = "none";
  if (opening) {
    p.style.transform = "translateX(" + dir * W + "px)";
    stage.style.transform = "translateX(0px)";
    p.classList.add("open");
  }
  const run = { id: 0, finish: null };
  run.finish = () => {
    cancelAnimationFrame(run.id);
    if (opening) { p.style.transform = ""; stage.style.transform = "translateX(" + (-dir * W) + "px)"; }
    else { p.classList.remove("open"); p.style.transform = ""; stage.style.transform = ""; }
    void stage.offsetWidth;
    p.style.transition = ""; stage.style.transition = "";
    if (slideRun === run) slideRun = null;
    syncStage();
  };
  const t0 = performance.now();
  const frame = now => {
    const e = ease(Math.max(0, Math.min(1, (now - t0) / ms)));
    p.style.transform = "translateX(" + (opening ? dir * W * (1 - e) : dir * W * e) + "px)";
    stage.style.transform = "translateX(" + (opening ? -dir * W * e : -dir * W * (1 - e)) + "px)";
    if (now - t0 < ms) run.id = requestAnimationFrame(frame); else run.finish();
  };
  slideRun = run;
  run.id = requestAnimationFrame(frame);
}
function closePage(p) {
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (!p.classList.contains("open")) return;
  if (PAGE_MOTION[p.id]) { slidePage(p, false); return; }
  p.style.transition = "transform .26s cubic-bezier(.22,.7,.3,1)"; p.style.transform = "translateX(100%)";
  stage.style.transition = ""; stage.style.transform = ""; stage.classList.remove("under");
  setTimeout(() => { p.classList.remove("open"); p.style.transition = ""; p.style.transform = ""; syncStage(); }, 270);
}
function animateChart(list) {
  cancelAnimationFrame(chartRAF);
  const t0 = performance.now(), dur = 330, ease = t => 1 - Math.pow(1 - t, 3), clamp = v => Math.max(0, Math.min(1, v));
  const step = now => {
    const p = clamp((now - t0) / dur);
    chart(list, i => ease(clamp((p - 0.22 * (i / 31)) / 0.78)));
    chartRAF = p < 1 ? requestAnimationFrame(step) : 0;
  };
  step(t0);
}
const SQ = { q: "", t: "all", per: "All", cat: "" };
function renderSearch() {
  const sx = $("#sqX"); if (sx) sx.hidden = !SQ.q; // the × shows only while there is text
  const now = new Date(), d3 = iso(new Date(now.getFullYear(), now.getMonth() - 2, 1)), yr = String(now.getFullYear());
  const q = SQ.q.trim().toLowerCase(), qn = q.replace(/[₹,\s]/g, ""), isNum = /^\d+(\.\d+)?$/.test(qn);
  const inPer = t => SQ.per === "All" || (SQ.per === "vm" && t.date.startsWith(vm)) || (SQ.per === "3M" && t.date >= d3) || (SQ.per === "1Y" && t.date.startsWith(yr));
  const base = S.tx.filter(t => (SQ.t === "all" || t.type === SQ.t) && inPer(t) && (!q || (t.note || "").toLowerCase().includes(q) || t.cat.toLowerCase().includes(q) || (isNum && String(t.amount).includes(qn))));
  const cats = [...new Set(base.map(t => t.cat))].sort(); if (SQ.cat && !cats.includes(SQ.cat)) SQ.cat = "";
  const res = base.filter(t => !SQ.cat || t.cat === SQ.cat).sort((a, b) => b.date.localeCompare(a.date) || (b.u || 0) - (a.u || 0));
  $$("#sType button").forEach(x => x.classList.toggle("on", x.dataset.s === SQ.t));
  $("#sPer").innerHTML = [["All", "All time"], ["vm", mname(vm)], ["3M", "3 months"], ["1Y", "This year"]].map(([k, n]) => `<button data-sp="${k}" class="${k === SQ.per ? "on" : ""}">${esc(n)}</button>`).join("");
  const em = c => (S.cats.expense.concat(S.cats.income).find(x => x[0] === c) || ["", "🏷️"])[1];
  $("#sCat").innerHTML = cats.map(c => `<button data-sc="${esc(c)}" class="${c === SQ.cat ? "on" : ""}">${em(c)} ${esc(c)}</button>`).join("");
  const I = sum(res.filter(t => t.type === "income")), E = sum(res.filter(t => t.type === "expense")), N = r2(I - E);
  $("#sSum").innerHTML = res.length ? `<div class="icard" style="margin-top:14px"><small>${res.length} result${res.length === 1 ? "" : "s"}</small><b class="${N >= 0 ? "up" : "dn"}">${sgn(N)}</b><div class="gl">Income ${fmt(I)} · Spent ${fmt(E)}</div></div>` : "";
  $("#sList").innerHTML = res.length ? res.slice(0, 200).map(t => `<button class="row" data-sid="${esc(t.id)}" style="padding:10px 4px"><div class="badge">${t.date.slice(8)}<small>${mname(t.date, { month: "short" }).toUpperCase()}</small></div><span class="n">${esc(t.note || t.cat)}<small>${esc(t.cat)} · ${t.date.slice(0, 4)}</small></span><span class="a ${t.type}">${t.type === "income" ? "+" : "−"}${fmt(t.amount)}</span></button>`).join("") + (res.length > 200 ? '<div class="empty" style="text-align:center">Showing the latest 200</div>' : "") : '<div class="empty" style="text-align:center">No matches</div>';
}
$("#sq").addEventListener("input", e => { SQ.q = e.target.value; renderSearch(); });
$("#sq").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });
$("#sqX").onclick = () => { SQ.q = ""; $("#sq").value = ""; renderSearch(); $("#sq").focus(); };

/* Computer keyboard for the number pads (add transaction, savings deposits, loan payments): digits, Backspace and Enter press the same keys as the pad on screen */
document.addEventListener("keydown", e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return; // keys a text box already handled (Enter closes it) are not repeated
  const tg = e.target; // the element that had the key when it was pressed
  if (tg && (tg.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tg.tagName))) return; // a text box keeps the keys
  if (!sheet.classList.contains("open")) return;
  const pad = sheet.querySelector(".keys, .mkeys");
  if (!pad || pad.offsetParent === null) return; // no number pad on screen
  const money = pad.classList.contains("mkeys");
  let sel = null;
  if (/^[0-9]$/.test(e.key)) sel = money ? '[data-mk="' + e.key + '"]' : '[data-k="' + e.key + '"]';
  else if (e.key === "Backspace" || e.key === "Delete") sel = money ? '[data-mk="<"]' : '[data-k="<"]';
  else if (e.key === "Enter") sel = money ? '[data-mk="save"]' : ".save";
  if (!sel) return;
  e.preventDefault();
  const b = pad.querySelector(sel);
  if (b && !b.disabled) b.click();
});
$("#search").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.s) { SQ.t = d.s; renderSearch(); } else if (d.sp) { SQ.per = d.sp; renderSearch(); }
  else if (d.sc !== undefined) { SQ.cat = SQ.cat === d.sc ? "" : d.sc; renderSearch(); }
  else if (d.sid) { const tx = S.tx.find(t => t.id === d.sid); if (tx) openAdd(tx); }
});
$("#srchBtn").onclick = () => { SQ.q = ""; $("#sq").value = ""; renderSearch(); showPage($("#search")); $("#sq").focus(); };
const baseRender = render;
render = function () { baseRender.apply(this, arguments); if ($("#search").classList.contains("open")) renderSearch(); };

/* ---------- Undo delete, smart category, CSV export ---------- */
function delTx(id) {
  const tx = S.tx.find(t => t.id === id); if (!tx) return;
  S.del[id] = Date.now(); S.tx = S.tx.filter(t => t.id !== id); save(); render();
  toast("Transaction deleted", () => { delete S.del[id]; S.tx.push({ ...tx, u: Date.now() }); save(); render(); });
}
function suggestCat() { // pick the category you usually use for this description, unless you already chose one
  if (!D || D.manual) return;
  const n = D.note.trim().toLowerCase(); if (n.length < 2) return;
  const cnt = {};
  S.tx.forEach(t => { if (t.type === D.type && t.note && t.note.toLowerCase().startsWith(n) && S.cats[D.type].some(c => c[0] === t.cat)) cnt[t.cat] = (cnt[t.cat] || 0) + 1; });
  const best = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
  if (best && best !== D.cat) { D.cat = best; const p = sheet.querySelector(".pills"); if (p) p.outerHTML = pillHTML(); }
}
$("#csvBtn").onclick = async () => {
  if (!S.tx.length) { alert("Nothing to export yet."); return; }
  const q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }; // quotes, and no formulas in Excel
  const rows = [...S.tx].sort((a, b) => a.date.localeCompare(b.date) || (a.u || 0) - (b.u || 0)).map(t => [t.date, t.type === "income" ? "Income" : "Expense", q(t.cat), q(t.note || ""), t.amount].join(","));
  const f = new File(["\uFEFF" + ["Date,Type,Category,Description,Amount"].concat(rows).join("\r\n")], "my-money-" + today() + ".csv", { type: "text/csv" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === "AbortError") return; } }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
};

/* ---------- Frequent shortcuts & copy ---------- */
function quickHTML() { // your most repeated description + amount + category, one tap to fill
  if (D.id) return "";
  const m = new Map();
  S.tx.forEach(t => {
    if (t.type !== D.type || !(t.note || "").trim() || !S.cats[D.type].some(c => c[0] === t.cat)) return;
    const k = t.note.trim().toLowerCase() + "|" + t.amount + "|" + t.cat, e = m.get(k) || { n: 0, last: "", t };
    e.n++; if (t.date > e.last) { e.last = t.date; e.t = t; } m.set(k, e);
  });
  const top = [...m.values()].filter(e => e.n >= 2).sort((a, b) => b.n - a.n || b.last.localeCompare(a.last)).slice(0, 4);
  if (!top.length) return "";
  return '<div class="qk">' + top.map(e => `<button class="qchip" data-q="${esc(e.t.id)}"><span>⚡</span>${esc(e.t.note.trim().slice(0, 14))} · ${fmt(e.t.amount)}</button>`).join("") + "</div>";
}
sheet.addEventListener("click", e => {
  const b = e.target.closest("[data-q]"); if (!b || !D) return;
  const t = S.tx.find(x => x.id === b.dataset.q); if (!t) return;
  D.amt = String(t.amount); D.note = t.note.trim(); D.cat = t.cat; D.manual = true;
  $("#amt").innerHTML = "<span>₹</span>" + D.amt; $("#amt").classList.remove("z"); $("#note").value = D.note;
  const nb = $("#nextBtn"); if (nb) nb.disabled = false; const sv = $("#svBtn"); if (sv) sv.disabled = false;
  const p = sheet.querySelector(".pills"); if (p) p.outerHTML = pillHTML();
  sheet.classList.add("typing"); // Save is ready; tap the amount to change it first
});
sheet.addEventListener("click", e => {
  if (!D || e.target.id !== "dupTx") return;
  D.id = ""; D.date = today(); D.cm = D.date.slice(0, 7); D.manual = true; drawAdd(); toast("Copied. Change anything, then save");
});

/* ---------- Monthly report (image + text) ---------- */
let RP = null;
function reportData() {
  const ex = S.tx.filter(t => t.type === "expense" && t.date.startsWith(vm)), inc = S.tx.filter(t => t.type === "income" && t.date.startsWith(vm));
  const spent = sum(ex), income = sum(inc), net = r2(income - spent), by = {};
  ex.forEach(t => by[t.cat] = (by[t.cat] || 0) + t.amount);
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, v]) => ({ n, v: r2(v), pct: spent ? Math.round(v / spent * 100) : 0, ci: catInfo("expense", n) }));
  const y = +vm.slice(0, 4), m = +vm.slice(5, 7), dim = new Date(y, m, 0).getDate(), cur = vm === today().slice(0, 7), days = cur ? new Date().getDate() : dim;
  const pk = iso(new Date(y, m - 2, 1)).slice(0, 7), prev = sum(S.tx.filter(t => t.type === "expense" && t.date.startsWith(pk)));
  return { label: mname(vm) + " " + vm.slice(0, 4), spent, income, net, cats, budget: budgetFor(vm), avg: Math.round(spent / days), prevLabel: mname(pk), prev, big: ex.slice().sort((a, b) => b.amount - a.amount)[0], count: ex.length + inc.length, rate: income > 0 ? Math.round(net / income * 100) : null };
}
function reportText(d) {
  const L = ["My Money · " + d.label, "Net saved " + sgn(d.net) + (d.rate !== null ? " (" + d.rate + "% of income)" : ""), "Income " + fmt(d.income) + " · Spent " + fmt(d.spent)];
  if (d.budget) L.push("Budget: " + fmt(d.spent) + " of " + fmt(d.budget) + " (" + Math.round(d.spent / d.budget * 100) + "%)");
  if (d.cats.length) { L.push("", "Spending by category"); d.cats.slice(0, 8).forEach(c => L.push(c.ci[1] + " " + c.n + " " + fmt(c.v) + " (" + c.pct + "%)")); }
  L.push("", "Daily average " + fmt(d.avg) + " · " + d.count + " transaction" + (d.count === 1 ? "" : "s"));
  if (d.prev > 0) { const ch = Math.round((d.spent - d.prev) / d.prev * 100); L.push("vs " + d.prevLabel + ": spending " + (ch === 0 ? "unchanged" : Math.abs(ch) + "% " + (ch > 0 ? "higher" : "lower"))); }
  return L.join("\n");
}
function drawReport(d) {
  const W = 1080, pad = 72, FN = "-apple-system, 'SF Pro Text', Helvetica, Arial, sans-serif";
  let rows = d.cats.slice(0, 6);
  if (d.cats.length > 6) { const rest = d.cats.slice(5); rows = d.cats.slice(0, 5).concat([{ n: "Other categories", v: r2(rest.reduce((a, c) => a + c.v, 0)), pct: rest.reduce((a, c) => a + c.pct, 0), ci: ["", "🏷️", "#6b7280"] }]); }
  const y0 = 730 + (d.budget ? 130 : 0), H = y0 + 70 + rows.length * 104 + 270;
  const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  const T = (s, px, y, col, w, al, ox) => { x.font = (w || 400) + " " + px + "px " + FN; x.fillStyle = col; x.textAlign = al || "left"; x.fillText(s, al === "right" ? W - pad : al === "center" ? W / 2 : (ox === undefined ? pad : ox), y); };
  const B = (x1, y1, w, h, r, col) => { x.fillStyle = col; x.beginPath(); (x.roundRect || x.rect).call(x, x1, y1, w, h, r); x.fill(); };
  B(0, 0, W, H, 0, "#000");
  T("My Money", 34, 110, "#8a8a8a", 600); T(d.label, 64, 192, "#fff", 700);
  T("Net saved", 36, 300, "#8a8a8a"); T(sgn(d.net), 124, 420, d.net >= 0 ? "#4ade80" : "#ff5f5f", 700);
  T(d.rate === null ? "" : d.net >= 0 ? d.rate + "% of income saved" : "Spent more than earned", 34, 478, "#8a8a8a");
  const cw = (W - pad * 3) / 2;
  [["Income", d.income, "#4ade80", pad], ["Spent", d.spent, "#fff", pad * 2 + cw]].forEach(([l, v, col, cx]) => { B(cx, 530, cw, 150, 28, "#141414"); T(l, 30, 580, "#8a8a8a", 400, "left", cx + 32); T(fmt(v), 56, 646, col, 700, "left", cx + 32); });
  if (d.budget) {
    const pct = Math.round(d.spent / d.budget * 100), col = pct > 100 ? "#ff5f5f" : pct >= 80 ? "#f59e0b" : "#4ade80";
    T("Budget " + fmt(d.budget) + " · " + pct + "% used" + (pct > 100 ? " · over by " + fmt(r2(d.spent - d.budget)) : ""), 34, 748, "#bdbdbd");
    B(pad, 774, W - pad * 2, 24, 12, "#1d1d1d"); B(pad, 774, Math.max(24, (W - pad * 2) * Math.min(pct, 100) / 100), 24, 12, col);
  }
  T("Spending by category", 40, y0, "#fff", 600);
  rows.forEach((r, i) => {
    const y = y0 + 70 + i * 104;
    T(r.ci[1], 44, y + 40, "#fff"); T(r.n.slice(0, 20), 38, y + 38, "#fff", 400, "left", pad + 70); T(fmt(r.v) + "   " + r.pct + "%", 38, y + 38, "#fff", 400, "right");
    B(pad, y + 58, W - pad * 2, 14, 7, "#1d1d1d"); B(pad, y + 58, Math.max(14, (W - pad * 2) * r.pct / 100), 14, 7, r.ci[2]);
  });
  const fy = y0 + 70 + rows.length * 104 + 60;
  T("Daily average " + fmt(d.avg) + " · " + d.count + " transaction" + (d.count === 1 ? "" : "s"), 32, fy, "#8a8a8a");
  if (d.big) T("Biggest expense: " + (d.big.note || d.big.cat).slice(0, 22) + " " + fmt(d.big.amount), 32, fy + 56, "#8a8a8a");
  if (d.prev > 0) { const ch = Math.round((d.spent - d.prev) / d.prev * 100); T("vs " + d.prevLabel + ": spending " + (ch === 0 ? "unchanged" : Math.abs(ch) + "% " + (ch > 0 ? "higher" : "lower")), 32, fy + 112, "#8a8a8a"); }
  T("Made with My Money", 28, H - 40, "#4a4a4a", 400, "center");
  return c;
}
function openReport() {
  const d = reportData();
  if (!d.count) { toast("No transactions in " + mname(vm)); return; }
  const c = drawReport(d); RP = { d, c, text: reportText(d), vm };
  sheet.className = "sheet"; F = { kind: "rep" };
  sheet.innerHTML = `<div class="hd"></div><h3>${esc(d.label)} report</h3><img class="rpv" alt="Monthly report preview" src="${c.toDataURL("image/png")}"><button class="save wide" id="repShare">Share image</button><button class="ghost" id="repText">Share as text</button>`;
  showSheet();
}
sheet.addEventListener("click", async e => {
  if (!F || F.kind !== "rep" || !RP) return;
  const id = e.target.id;
  if (id === "repShare") {
    const blob = await new Promise(r => RP.c.toBlob(r, "image/png")), f = new File([blob], "my-money-" + RP.vm + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (err) { if (err.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  } else if (id === "repText") {
    if (navigator.share) { try { await navigator.share({ text: RP.text }); return; } catch (err) { if (err.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(RP.text); toast("Report copied"); } catch (err) { alert(RP.text); }
  }
});
const baseRenderIns = renderIns;
renderIns = function () {
  baseRenderIns.apply(this, arguments);
};
$("#insBody").addEventListener("click", e => { if (e.target.closest("[data-rep]")) openReport(); });

/* ---------- Monthly report (picture + text) ---------- */
let REP = null;
function reportData(m) {
  const tx = S.tx.filter(t => t.date.startsWith(m)); if (!tx.length) return null;
  const ex = tx.filter(t => t.type === "expense"), inc = sum(tx.filter(t => t.type === "income")), spent = sum(ex), by = {};
  ex.forEach(t => by[t.cat] = (by[t.cat] || 0) + t.amount);
  const cats = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([n, v]) => { const c = catInfo("expense", n); return { n, v: r2(v), e: c[1], col: c[2], lim: S.cb[n] || 0 }; });
  const y = +m.slice(0, 4), mo = +m.slice(5, 7), dim = new Date(y, mo, 0).getDate(), days = m === today().slice(0, 7) ? new Date().getDate() : dim;
  const pk = iso(new Date(y, mo - 2, 1)).slice(0, 7), prev = sum(S.tx.filter(t => t.type === "expense" && t.date.startsWith(pk)));
  return { m, label: mname(m) + " " + y, inc, spent, net: r2(inc - spent), bud: budgetFor(m), cats, avg: Math.round(spent / days), prev, big: [...ex].sort((a, b) => b.amount - a.amount)[0] };
}
function reportText(R) {
  const L = ["My Money · " + R.label, "", "Net saved: " + sgn(R.net), "Income: " + fmt(R.inc) + "  ·  Spent: " + fmt(R.spent)];
  if (R.bud) L.push("Budget: " + fmt(R.spent) + " of " + fmt(R.bud) + " (" + Math.round(R.spent / R.bud * 100) + "%)");
  if (R.cats.length) { L.push("", "Where it went:"); R.cats.slice(0, 6).forEach(c => L.push(c.e + " " + c.n + "  " + fmt(c.v) + " (" + Math.round(c.v / R.spent * 100) + "%)")); }
  L.push("", "Daily average: " + fmt(R.avg)); if (R.prev) L.push("Vs last month: " + (R.spent >= R.prev ? "+" : "−") + Math.round(Math.abs(R.spent - R.prev) / R.prev * 100) + "%");
  return L.join("\n");
}
function drawReport(R) {
  const W = 1080, P = 64, IW = W - 2 * P, FN = '-apple-system, "SF Pro Text", "Helvetica Neue", Arial, sans-serif';
  const top = R.cats.slice(0, 6), rest = R.cats.slice(6), rows = top.concat(rest.length ? [{ n: "Others", v: r2(rest.reduce((a, c) => a + c.v, 0)), e: "•••", col: "#6b7280", lim: 0 }] : []);
  const H = Math.max(1080, 620 + (R.bud ? 210 : 0) + (rows.length ? 90 + rows.length * 104 : 0) + 280);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d");
  const rr = (a, b, w, h, r) => { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); };
  const t = (s, px, py, size, col, wt = 400, al = "left") => { x.font = wt + " " + size + "px " + FN; x.fillStyle = col; x.textAlign = al; x.fillText(s, px, py); };
  const fit = (s, maxW, size) => { x.font = "400 " + size + "px " + FN; while (s.length > 1 && x.measureText(s).width > maxW) s = s.slice(0, -2) + "…"; return s; };
  const bar = (py, h, frac, col) => { x.fillStyle = "#1f1f1f"; rr(P, py, IW, h, h / 2); x.fill(); if (frac > 0) { x.fillStyle = col; rr(P, py, Math.max(h, IW * Math.min(1, frac)), h, h / 2); x.fill(); } };
  x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
  t("MY MONEY", P, 110, 30, "#8a8a8a", 600); t(R.label, P, 190, 72, "#f5f5f7", 700);
  t("Net saved", P, 290, 34, "#8a8a8a"); t(sgn(R.net), P, 410, 140, R.net >= 0 ? "#4ade80" : "#ff5f5f", 700);
  [["Income", R.inc, "#4ade80"], ["Spent", R.spent, "#ff5f5f"]].forEach(([l, v, c], i) => {
    const cx = P + i * (IW / 2 + 12); x.fillStyle = "#141414"; rr(cx, 470, IW / 2 - 12, 150, 28); x.fill();
    t(l, cx + 32, 524, 30, "#8a8a8a"); t(fmt(v), cx + 32, 584, 54, c, 700);
  });
  let y = 620;
  if (R.bud) {
    const p = R.spent / R.bud, col = p >= 1 ? "#ff5f5f" : p >= .8 ? "#fb923c" : "#4ade80"; y += 60;
    t("Budget", P, y, 34, "#8a8a8a"); t(Math.round(p * 100) + "% used", W - P, y, 34, col, 700, "right");
    bar(y + 24, 26, p, col); t(fmt(R.spent) + " of " + fmt(R.bud), P, y + 110, 34, "#f5f5f7"); y += 150;
  }
  if (rows.length) {
    y += 50; t("Where it went", P, y, 40, "#f5f5f7", 700); y += 40;
    rows.forEach(c => {
      const nm = c.e + " " + c.n, pc = Math.round(c.v / R.spent * 100) + "%";
      t(nm, P, y + 44, 38, "#f5f5f7"); x.font = "400 38px " + FN; let nx = P + x.measureText(nm).width + 18;
      t(pc, nx, y + 44, 30, "#8a8a8a"); x.font = "400 30px " + FN; nx += x.measureText(pc).width + 16;
      if (c.lim && c.v > c.lim) t("over limit", nx, y + 44, 30, "#ff5f5f", 600);
      t(fmt(c.v), W - P, y + 44, 38, "#f5f5f7", 700, "right"); bar(y + 64, 14, c.v / R.spent, c.lim && c.v > c.lim ? "#ff5f5f" : c.col); y += 104;
    });
  }
  y += 40; const bits = ["Daily average " + fmt(R.avg)];
  if (R.prev) bits.push("vs last month " + (R.spent >= R.prev ? "+" : "−") + Math.round(Math.abs(R.spent - R.prev) / R.prev * 100) + "%");
  t(bits.join("  ·  "), P, y + 30, 32, "#bdbdbd");
  if (R.big) t("Biggest: " + fit(R.big.note || R.big.cat, 560, 32) + " " + fmt(R.big.amount), P, y + 84, 32, "#bdbdbd");
  t("Made with My Money", W / 2, H - 50, 26, "#555", 400, "center");
  return cv;
}
function openReport() {
  const R = reportData(vm); if (!R) { alert("No transactions in " + mname(vm) + " yet."); return; }
  const cv = drawReport(R); REP = { R, cv }; F = { kind: "rep" };
  sheet.className = "sheet";
  sheet.innerHTML = `<div class="hd"></div><h3>${esc(mname(vm))} report</h3><p class="sub">Share it as a picture or as text.</p><img class="rimg" src="${cv.toDataURL("image/png")}" alt="Monthly report"><button class="save wide" id="repImg" style="margin-top:0">Share picture</button><button class="ghost" id="repTxt">Share as text</button>`;
  showSheet();
}
$("#insBody").addEventListener("click", e => { if (e.target.closest("[data-report]")) openReport(); });
sheet.addEventListener("click", async e => {
  if (!REP || !F || F.kind !== "rep") return;
  if (e.target.id === "repImg") {
    const blob = await new Promise(r => REP.cv.toBlob(r, "image/png")), f = new File([blob], "my-money-" + REP.R.m + ".png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: "My Money " + REP.R.label }); return; } catch (err) { if (err.name === "AbortError") return; } }
    const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  } else if (e.target.id === "repTxt") {
    const text = reportText(REP.R);
    if (navigator.share) { try { await navigator.share({ text }); return; } catch (err) { if (err.name === "AbortError") return; } }
    try { await navigator.clipboard.writeText(text); toast("Report text copied"); } catch (err) { prompt("Copy this text", text); }
  }
});

/* ---------- Edit, pause and skip recurring entries ---------- */
function nextDue(r) { // the first month after the last one created
  let y = +r.last.slice(0, 4), m = +r.last.slice(5, 7) + 1; if (m > 12) { m = 1; y++; }
  const ym = y + "-" + pad(m); return { ym, date: ym + "-" + pad(Math.min(r.day, new Date(y, m, 0).getDate())) };
}
const dLabel = d => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
function openRecEdit(id) {
  const r = S.rec.find(x => x.id === id); if (!r) return;
  const nd = nextDue(r), sk = (r.skip || []).includes(nd.ym);
  F = { kind: "recE", id }; sheet.className = "sheet";
  sheet.innerHTML = `<div class="hd"></div><button class="del" id="rdel2">Delete</button><h3>Edit recurring</h3><p class="sub">Changes apply to future entries. Past ones stay as they are.</p>
  <div class="lab">Description</div><input class="fi" id="rn" maxlength="60" value="${esc(r.note || "")}" placeholder="${esc(r.cat)}">
  <div class="lab">Amount (₹)</div><input class="fi" id="ra" inputmode="decimal" value="${r.amount}">
  <div class="lab">Day of month (1 to 31)</div><input class="fi" id="rdy" inputmode="numeric" value="${r.day}">
  <div class="lab">Category</div><select class="fi" id="rcat">${S.cats[r.type].map(c => `<option${c[0] === r.cat ? " selected" : ""}>${esc(c[0])}</option>`).join("")}</select>
  <button class="ghost" id="rskip">${sk ? "Undo skip of " : "Skip "}${dLabel(nd.date)}</button>
  <button class="ghost" id="rpause">${r.paused ? "Resume this rule" : "Pause this rule"}</button>
  <button class="save wide" id="rsave2" style="margin-top:8px">Save</button>`;
  showSheet();
}
sheet.addEventListener("click", e => {
  const row = e.target.closest("[data-rec]"); if (row) { openRecEdit(row.dataset.rec); return; }
  if (!F || F.kind !== "recE") return;
  const r = S.rec.find(x => x.id === F.id); if (!r) return; const id = e.target.id;
  if (id === "rdel2") { if (confirm("Delete this recurring entry? Past entries stay.")) { S.del[r.id] = Date.now(); S.rec = S.rec.filter(x => x.id !== r.id); save(); openRec(); } }
  else if (id === "rskip") { const nd = nextDue(r); r.skip = r.skip || []; const i = r.skip.indexOf(nd.ym); if (i >= 0) r.skip.splice(i, 1); else r.skip.push(nd.ym); r.u = Date.now(); save(); openRecEdit(r.id); }
  else if (id === "rpause") { r.paused = !r.paused; r.u = Date.now(); save(); openRec(); toast(r.paused ? "Paused. Skipped months are not added later" : "Resumed"); }
  else if (id === "rsave2") {
    const a = num($("#ra").value), dy = Math.round(+$("#rdy").value);
    if (!(a > 0) || !(dy >= 1 && dy <= 31)) { alert("Enter an amount above zero and a day from 1 to 31."); return; }
    r.amount = a; r.day = dy; r.note = $("#rn").value.trim(); r.cat = $("#rcat").value; r.u = Date.now(); save(); runRecurring(); openRec();
  }
});

/* ---------- Full-height layout on the Home Screen app ---------- */
function fitViewport() {
  /* only iPhone and iPad define navigator.standalone: their Home Screen apps keep the sizing they have always had */
  const ios = navigator.standalone !== undefined;
  const standalone = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  /* installed Android and Windows apps: their window is shorter than the screen, so the page follows the visible window */
  const h = ios && standalone ? Math.max(innerHeight, screen.height) : innerHeight;
  document.documentElement.style.setProperty("--app-h", h + "px");
  /* desktop app windows can be shorter than the screen: lift the add button onto the visible bottom edge (iPhone and touch screens are unchanged) */
  const lift = ios && matchMedia("(any-pointer: fine)").matches ? Math.max(0, h - innerHeight) : 0;
  document.documentElement.style.setProperty("--fab-lift", lift + "px");
  /* short windows (installed Android and Windows apps): the add sheet and its keypad are made a little smaller so every row fits */
  document.documentElement.classList.toggle("short", !ios && h < 700);
}

fitViewport(); addEventListener("resize", fitViewport); addEventListener("orientationchange", fitViewport);

/* ---------- Wiring ---------- */
$("#typeSeg").onclick = e => { const b = e.target.closest("button"); if (b) { type = b.dataset.t; render(); } };
$("#rangeSeg").onclick = e => { const b = e.target.closest("button"); if (b) { range = b.dataset.r; render(); } };
$("#list").onclick = e => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.id) openAdd(S.tx.find(t => t.id === b.dataset.id));
  else if (b.dataset.m) { vm = b.dataset.m; range = "1M"; render(); }
};
$("#bl").onclick = () => { if (type === "expense" && range === "1M") openBudget(); };
$("#fab").onclick = () => openAdd();
$("#menuBtn").onclick = () => openPage("insights");
$("#walletBtn").onclick = () => openPage("settings");
addEventListener("resize", render);
render();
runRecurring();
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
// A newer version was saved in the background: offer a refresh instead of changing the screen under the user
function showUpdateBar() {
  if (document.getElementById("updBar")) return;
  const bar = document.createElement("div"); bar.id = "updBar"; bar.setAttribute("role", "status");
  bar.innerHTML = '<span>New version ready</span><button type="button">Refresh</button>';
  bar.querySelector("button").onclick = () => location.reload();
  document.body.appendChild(bar); setTimeout(() => bar.remove(), 20000);
}
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", e => { if (e.data && e.data.type === "updated") showUpdateBar(); });

/* v2.3.23: tapping a savings entry opens it for editing */
document.addEventListener("click", e => { const t = e.target.closest && e.target.closest("[data-sedit]"); if (t && savGid) openMoney(savGid, t.dataset.sedit); });

/* home greeting: time of day in IST, the profile name, and net worth (savings held minus loans still to pay) */
/* ---------- Net worth over time ---------- */
// What one loan owed on day E. now = true gives today's figure, the same one the Home line shows.
// Loans count from their first EMI, or from their first payment for flexible loans, because the app does not store when a loan was taken.
function nwOwed(l, E, now) {
  if (now) return l.cleared ? 0 : ldRem(l);
  const pays = l.pays || [];
  if (l.kind === "emi") {
    if (!l.start || E < l.start) return 0;
    const cp = pays.find(p => p.t === "close");
    if (l.cleared && cp && cp.date <= E) return 0;
    let due = 0; while (due < l.n && ldAdd(l.start, due) <= E) due++;
    return Math.max(0, (l.n - Math.min(l.done, due)) * l.emi);
  }
  if (!pays.length) return 0;
  const first = pays.reduce((m, p) => (p.date < m ? p.date : m), pays[0].date), last = pays.reduce((m, p) => (p.date > m ? p.date : m), pays[0].date);
  if (E < first || (l.cleared && last <= E)) return 0;
  return Math.max(0, r2(l.amt - pays.filter(p => p.date <= E).reduce((s, p) => s + p.amt, 0)));
}
// Savings at day E: the goal entries up to that day. Today's figure is the sum of the goals' saved amounts, as on Home.
function nwSaved(E, now) {
  const goals = S.goals || [];
  if (now) return goals.reduce((t, g) => t + (g.saved || 0), 0);
  const ids = new Set(goals.map(g => g.id));
  return (S.gent || []).reduce((s, e) => (ids.has(e.gid) && e.date <= E ? s + gSigned(e) : s), 0);
}
function netAt(E, now) { return r2(nwSaved(E, now) - (S.loans || []).reduce((t, l) => t + nwOwed(l, E, now), 0)); }
// One point per month, from the first month with any data up to this month, which ends on today's figure
function netWorthSeries() {
  const t = today(), cur = t.slice(0, 7), dates = [];
  (S.gent || []).forEach(e => dates.push(e.date));
  (S.loans || []).forEach(l => { if (l.kind === "emi" && l.start) dates.push(l.start); else (l.pays || []).forEach(p => dates.push(p.date)); });
  if (!dates.length) return [{ ym: cur, v: netAt(t, true) }];
  const first = dates.reduce((m, d) => (d < m ? d : m)).slice(0, 7), out = [];
  let y = +first.slice(0, 4), m = +first.slice(5, 7);
  while (y * 100 + m <= +cur.slice(0, 4) * 100 + +cur.slice(5, 7)) {
    const ym = y + "-" + pad(m), now = ym === cur;
    out.push({ ym, v: netAt(now ? t : ym + "-" + pad(new Date(y, m, 0).getDate()), now) });
    if (++m > 12) { m = 1; y++; }
  }
  return out;
}
function netWorthSheet() {
  const series = netWorthSeries(), n = series.length, now = series[n - 1].v, vals = series.map(s => s.v);
  const mo = ym => new Date(+ym.slice(0, 4), +ym.slice(5, 7) - 1, 1).toLocaleDateString("en-IN", { month: "short" }), mon = ym => mo(ym) + " " + ym.slice(0, 4);
  const iLo = vals.indexOf(Math.min(...vals)), iHi = vals.indexOf(Math.max(...vals));
  const step = 46, mg = 22, H = 200, top = 34, bot = 34, W = Math.max(330, mg * 2 + (n - 1) * step);
  const hi = Math.max(0, ...vals), lo = Math.min(0, ...vals), span = hi - lo || 1;
  const X = i => (n === 1 ? W / 2 : mg + i * (W - 2 * mg) / (n - 1)), Y = v => top + (hi - v) / span * (H - top - bot);
  const pts = series.map((s, i) => [X(i), Y(s.v)]);
  const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
  const base = Y(0).toFixed(1), end = pts[n - 1];
  const area = line + " L" + end[0].toFixed(1) + " " + base + " L" + pts[0][0].toFixed(1) + " " + base + " Z";
  const every = Math.max(1, Math.ceil(n / 9));
  let g = '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + " " + H + '" aria-hidden="true"><defs><linearGradient id="nwFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4ade80" stop-opacity=".2"/><stop offset="1" stop-color="#4ade80" stop-opacity="0"/></linearGradient></defs>';
  g += '<line x1="' + mg + '" x2="' + (W - mg) + '" y1="' + base + '" y2="' + base + '" stroke="#3a3a3c" stroke-dasharray="4 5"/>';
  g += '<path d="' + area + '" fill="url(#nwFill)"/><path d="' + line + '" fill="none" stroke="#4ade80" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  pts.forEach((p, i) => { g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (i === n - 1 ? 5 : 3) + '" fill="' + (i === n - 1 ? "#fff" : "#4ade80") + '"/>'; });
  [n - 1].forEach(i => { const p = pts[i], up = p[1] > top + 14 ? p[1] - 10 : p[1] + 18, x = Math.min(W - 26, Math.max(26, p[0])); g += '<text x="' + x.toFixed(1) + '" y="' + up.toFixed(1) + '" text-anchor="middle" font-size="11" fill="#e5e5ea">' + sfmt(vals[i]) + "</text>"; });
  series.forEach((s, i) => { if (i % every === 0 || i === n - 1) g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="11" fill="#8e8e93">' + (i === 0 || s.ym.endsWith("-01") ? mon(s.ym) : mo(s.ym)) + "</text>"; });
  g += "</svg>";
  return '<div class="hd"></div><div class="nwHead"><small>Net worth</small><b>' + sfmt(now) + '</b><small>Savings minus loans still to pay, as of today</small></div>' +
    '<div class="nwScroll">' + g + '</div><div class="nwFoot"><span>Lowest ' + sfmt(vals[iLo]) + " in " + mon(series[iLo].ym) + "</span><span>Highest " + sfmt(vals[iHi]) + " in " + mon(series[iHi].ym) + "</span></div>";
}
function openNetWorth() { sheet.innerHTML = netWorthSheet(); showSheet(); const sc = sheet.querySelector(".nwScroll"); if (sc) sc.scrollLeft = sc.scrollWidth; }
function renderGreet() {
  const h = +new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false }).formatToParts(new Date()).find(p => p.type === "hour").value % 24;
  const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  const nm = (S.name || "").trim();
  const invested = (S.goals || []).reduce((t, g) => t + (g.saved || 0), 0);
  const owed = (S.loans || []).reduce((t, l) => t + (l.cleared ? 0 : ldRem(l)), 0);
  const nw = r2(invested - owed);
  const nmEl = document.getElementById("nm"), nwEl = document.getElementById("gNw");
  if (nmEl) nmEl.textContent = "Good " + part + (nm ? ", " + nm : "") + " ✎"; // the greeting sits in the profile section, and the name stays editable from it
  if (nwEl) nwEl.innerHTML = "Your Current Net worth is : <em>" + sfmt(nw) + '</em> <i class="chev" style="font-size:15px;font-style:normal">›</i>';
}
(function () { const r = render; render = function () { r.apply(this, arguments); renderGreet(); renderDue(); renderSoon(); }; })();
setInterval(renderGreet, 60000);
renderGreet();
setInterval(() => { renderDue(); renderSoon(); }, 60000);
renderDue();
renderSoon();
$("#dueBox").onclick = e => { // the Yes and Not yet answers
  const y = e.target.closest("[data-due-yes]"), n = e.target.closest("[data-due-no]");
  if (y) payDueEmi(y.dataset.dueYes, y.dataset.due);
  else if (n) holdDueEmi(n.dataset.dueNo);
};
$("#greet").onclick = () => openNetWorth(); // tap the net worth line to see it over time
attachDueSwipe();
/* Where it's kept: a scroll wheel inside the card; the option in the middle is the one chosen */
let wheelT = 0;
function wheelShow(w) { // highlights the option in the middle and fades the others by distance
  const mid = w.scrollTop + w.clientHeight / 2, opts = [...w.querySelectorAll(".wopt")];
  let best = null, bd = Infinity;
  opts.forEach(o => { const d = Math.abs(o.offsetTop + o.offsetHeight / 2 - mid); if (d < bd) { bd = d; best = o; } });
  opts.forEach(o => { const steps = Math.round(Math.abs(o.offsetTop + o.offsetHeight / 2 - mid) / 32); o.classList.toggle("on", o === best); o.style.opacity = steps === 0 ? "1" : steps === 1 ? ".55" : ".3"; });
  return best;
}
function wheelCentre(w, o, smooth) { w.scrollTo({ top: o.offsetTop + o.offsetHeight / 2 - w.clientHeight / 2, behavior: smooth ? "smooth" : "auto" }); }
function wheelWrite(o) { // puts the chosen option into the form and its row
  const h = $("#gWhere"), row = $("#gWhereV"), v = o.dataset.wopt;
  if (h) h.value = v;
  if (row) { row.textContent = v; row.classList.remove("nv"); }
}
function wheelSetup() { // opens centred on the saved choice; with none, the first option shows but is not chosen
  const w = $("#gWhereList"); if (!w) return;
  const cur = $("#gWhere") ? $("#gWhere").value : "", pick = [...w.querySelectorAll(".wopt")].find(o => o.dataset.wopt === cur) || w.querySelector(".wopt");
  wheelCentre(w, pick, false); wheelShow(w);
}
sheet.addEventListener("scroll", e => { // a drag settles on the middle option, which is then written
  const w = e.target; if (!w || w.id !== "gWhereList") return;
  wheelShow(w); clearTimeout(wheelT);
  wheelT = setTimeout(() => {
    if (!w.isConnected) return;
    const o = wheelShow(w);
    if (o && $("#gWhere") && $("#gWhere").value !== o.dataset.wopt) wheelWrite(o);
  }, 120);
}, true);
sheet.addEventListener("click", e => { // a tap centres that option and chooses it
  const o = e.target.closest("#gWhereList .wopt"); if (!o) return;
  wheelCentre(o.parentElement, o, true); wheelWrite(o); wheelShow(o.parentElement);
});
/* ---------- Reminder page: loan EMI dates and this month's savings questions ---------- */
function renderReminders() {
  const t = today(), body = $("#remBody");
  const loanRows = emiActive().map(l => ({ l, d: ldNext(l) })).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0)).map(({ l, d }) => {
    const left = dayNum(d) - dayNum(t);
    const when = left < 0 ? "Overdue · was due " + dLabel(d) : left === 0 ? "Due today" : "Due " + dLabel(d);
    return '<button class="remRow' + (left < 0 ? " late" : left === 0 ? " today" : "") + '" data-rem-loan="' + esc(l.id) + '"><span class="badge">' + d.slice(8) + "<small>" + mname(d, { month: "short" }).toUpperCase() + '</small></span><span class="nm"><b>' + esc(l.name) + "</b><small>" + when + '</small></span><span class="amt">' + sfmt(l.emi) + "</span></button>";
  }).join("");
  const goalItems = S.goals.filter(g => !g.completed).map(g => {
    const last = S.gent.filter(e => e.gid === g.id && e.kind === "add").sort((x, y) => y.date.localeCompare(x.date) || (y.u || 0) - (x.u || 0))[0] || null;
    return { g, last, d: last ? ldAdd(last.date, 1) : null }; // the next savings date: one month after the most recent saving
  }).sort((x, y) => ((x.d || "~") < (y.d || "~") ? -1 : (x.d || "~") > (y.d || "~") ? 1 : 0));
  const goalRows = goalItems.map(({ g, last, d }) => {
    if (!d) return '<button class="remRow" data-rem-goal="' + esc(g.id) + '"><span class="badge">—</span><span class="nm"><b>' + esc(g.name) + "</b><small>No savings yet</small></span><span class=\"amt\"></span></button>";
    const left = dayNum(d) - dayNum(t);
    const when = left < 0 ? "Overdue · was due " + dLabel(d) : left === 0 ? "Due today" : "Due " + dLabel(d);
    return '<button class="remRow' + (left < 0 ? " late" : left === 0 ? " today" : "") + '" data-rem-goal="' + esc(g.id) + '"><span class="badge">' + d.slice(8) + "<small>" + mname(d, { month: "short" }).toUpperCase() + '</small></span><span class="nm"><b>' + esc(g.name) + "</b><small>" + when + '</small></span><span class="amt">' + sfmt(last.amt) + "</span></button>";
  }).join("");
  let html = "";
  if (loanRows) html += '<div class="shd"><span>LOANS</span></div><div class="remCard">' + loanRows + "</div>";
  if (goalRows) html += '<div class="shd"><span>SAVINGS</span></div><div class="remCard">' + goalRows + "</div>";
  body.innerHTML = html || '<div class="remEmpty">Nothing due right now.</div>';
  $("#remCal").hidden = !emiActive().length;
}
function openReminders() { renderReminders(); showPage($("#reminders")); }
function remOpen(kind, id) { // the Reminder page and Settings close at once; the loan or goal then opens on Insights
  ["reminders", "settings"].forEach(pid => { const p = $("#" + pid); p.classList.remove("open"); p.style.transform = ""; p.style.transition = ""; });
  if (slideRun) slideRun.finish();
  stage.style.transform = ""; stage.style.transition = "";
  syncStage();
  tab = kind === "loan" ? "loans" : "savings";
  if (kind === "loan") lnId = id;
  openPage("insights");
  if (kind === "goal") { savGid = id; renderIns(); }
}
$("#remBody").onclick = e => {
  const l = e.target.closest("[data-rem-loan]"), g = e.target.closest("[data-rem-goal]");
  if (l) remOpen("loan", l.dataset.remLoan); else if (g) remOpen("goal", g.dataset.remGoal);
};
$("#remBtn").onclick = openReminders;
$("#remCal").onclick = () => emiReminders();

import "./mock.css";
import { supabase } from "./supabase.js";
import { el, clockOffset, mockImageUrl } from "./mock-common.js";

const app = document.getElementById("app");
const attemptId = new URLSearchParams(location.search).get("attempt");

const short = { "English Language": "English", Mathematics: "Maths" };
const tabName = (s) => short[s] || s;

let qs = [], subjects = [], answers = {}, idx = 0, offset = 0, endsAt = 0;
let finishing = false, dirty = false;
const pending = new Map();

function fail(text) {
  app.replaceChildren(el("main", { class: "mx-fail" }, el("p", { text }),
    el("a", { class: "mx-btn", href: "/mocks.html", text: "Back to Mock Challenge" })));
}

const I = {
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  calc: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M8.5 7h7M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01"/></svg>',
  clock: '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
  speak: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
};

function layout(title) {
  app.innerHTML = `
  <div class="mx">
    <header class="mx-top">
      <button class="mx-ic" id="mxBack" type="button" aria-label="Leave">${I.back}</button>
      <div class="mx-timer"><span class="mx-clock">${I.clock}</span><span id="mxTimer">--:--:--</span></div>
      <button class="mx-ic" id="mxCalcBtn" type="button" aria-label="Calculator">${I.calc}</button>
    </header>
    <p class="mx-title"></p>
    <nav class="mx-tabs" id="mxTabs"></nav>
    <article class="mx-q">
      <div class="mx-qhead">
        <div class="mx-qpill" id="mxPill"></div>
        <button class="mx-speak" id="mxSpeak" type="button" aria-label="Read the question aloud" hidden>${I.speak}</button>
      </div>
      <p class="mx-text" id="mxText"></p>
      <img class="mx-img" id="mxImg" alt="Picture for this question" hidden />
      <div class="mx-opts" id="mxOpts"></div>
    </article>
    <div class="mx-attempted" id="mxAttempted">Attempted 0/0</div>
    <section class="mx-gridcard"><div class="mx-grid" id="mxGrid"></div></section>
    <div class="mx-sync" id="mxSync" hidden>Saving… check your network</div>
    <footer class="mx-foot">
      <button class="mx-nav" id="mxPrev" type="button" aria-label="Previous question">‹</button>
      <button class="mx-submit" id="mxSubmit" type="button">Submit</button>
      <button class="mx-nav" id="mxNext" type="button" aria-label="Next question">›</button>
    </footer>
    <dialog class="mx-calc" id="mxCalc" aria-label="Calculator">
      <div class="mx-calc__out" id="mxCalcOut">0</div>
      <div class="mx-calc__pad" id="mxCalcPad"></div>
      <button class="mx-btn mx-btn--alt mx-calc__close" id="mxCalcClose" type="button">Close</button>
    </dialog>
    <div class="mx-modal" id="mxModal" hidden><div class="mx-modal__box" id="mxModalBox"></div></div>
  </div>`;
  app.querySelector(".mx-title").textContent = title || "Mock Challenge";
}

function modal(html, actions) {
  const box = document.getElementById("mxModalBox");
  box.replaceChildren(el("p", { text: html }));
  const row = el("div", { class: "mx-modal__row" });
  for (const a of actions) {
    const b = el("button", { type: "button", class: a.primary ? "mx-btn" : "mx-btn mx-btn--alt", text: a.text });
    b.addEventListener("click", () => { document.getElementById("mxModal").hidden = true; a.fn?.(); });
    row.append(b);
  }
  box.append(row);
  document.getElementById("mxModal").hidden = false;
}

function answeredCount() { return Object.keys(answers).length; }

function renderTabs() {
  const tabs = document.getElementById("mxTabs");
  tabs.replaceChildren();
  const cur = qs[idx].subject;
  for (const s of subjects) {
    const b = el("button", { type: "button", class: "mx-tab" + (s === cur ? " is-on" : ""), text: tabName(s) });
    b.addEventListener("click", () => go(qs.findIndex((q) => q.subject === s)));
    tabs.append(b);
  }
}

const canSpeak = "speechSynthesis" in window;

function renderQuestion() {
  const q = qs[idx];
  const inSubject = qs.filter((x) => x.subject === q.subject);
  const posInSubject = inSubject.indexOf(q) + 1;
  document.getElementById("mxPill").textContent = `Question ${posInSubject}/${inSubject.length}`;
  document.getElementById("mxText").textContent = q.question;
  const img = document.getElementById("mxImg");
  if (q.image_path) { img.src = mockImageUrl(q.image_path); img.hidden = false; }
  else { img.hidden = true; img.removeAttribute("src"); }
  const opts = document.getElementById("mxOpts");
  opts.replaceChildren();
  for (const k of ["A", "B", "C", "D"]) {
    const b = el("button", { type: "button", class: "mx-opt" + (answers[q.id] === k ? " is-on" : "") },
      el("b", { text: k }), el("span", { class: "mx-radio" }), el("span", { class: "mx-opt__t", text: q.options[k] }));
    b.addEventListener("click", () => choose(q, k));
    opts.append(b);
  }
  document.getElementById("mxAttempted").textContent = `Attempted ${answeredCount()}/${qs.length}`;
  document.getElementById("mxPrev").disabled = idx === 0;
  document.getElementById("mxNext").disabled = idx === qs.length - 1;
  document.getElementById("mxSpeak").hidden = !canSpeak;
  renderTabs();
  renderGrid();
}

function go(i) {
  if (i < 0 || i >= qs.length) return;
  if (canSpeak) speechSynthesis.cancel();
  idx = i;
  renderQuestion();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Numbered tiles for the subject you are on. Tap a number to jump.
function renderGrid() {
  const grid = document.getElementById("mxGrid");
  grid.replaceChildren();
  const subject = qs[idx].subject;
  let n = 0;
  qs.forEach((q, i) => {
    if (q.subject !== subject) return;
    n++;
    const b = el("button", { type: "button", class: "mx-num" + (answers[q.id] ? " is-done" : "") + (i === idx ? " is-cur" : ""), text: String(n) });
    b.addEventListener("click", () => go(i));
    grid.append(b);
  });
}

function speak() {
  if (!canSpeak) return;
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); return; }
  const q = qs[idx];
  const text = `${q.question}. ` + ["A", "B", "C", "D"].map((k) => `Option ${k}. ${q.options[k]}`).join(". ");
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "en-GB";
  speechSynthesis.speak(u);
}

function setupCalculator() {
  const dlg = document.getElementById("mxCalc");
  const out = document.getElementById("mxCalcOut");
  const pad = document.getElementById("mxCalcPad");
  let cur = "0", prev = null, op = null, fresh = true;
  const fmt = (n) => (Number.isFinite(n) ? String(parseFloat(n.toPrecision(12))) : "Error");
  const calc = (a, b, o) => ({ "+": a + b, "\u2212": a - b, "\u00d7": a * b, "\u00f7": b === 0 ? NaN : a / b })[o];
  const press = (k) => {
    if (/^\d$/.test(k)) { cur = fresh || cur === "0" ? k : cur + k; fresh = false; }
    else if (k === ".") { if (fresh) { cur = "0."; fresh = false; } else if (!cur.includes(".")) cur += "."; }
    else if (k === "C") { cur = "0"; prev = null; op = null; fresh = true; }
    else if (k === "\u232b") { cur = !fresh && cur.length > 1 && cur !== "Error" ? cur.slice(0, -1) : "0"; if (cur === "-") cur = "0"; }
    else if (k === "\u00b1") { if (cur !== "0" && cur !== "Error") cur = cur.startsWith("-") ? cur.slice(1) : "-" + cur; }
    else if (k === "\u221a") { cur = fmt(Math.sqrt(parseFloat(cur))); fresh = true; }
    else if (k === "=") { if (op !== null && prev !== null) { cur = fmt(calc(prev, parseFloat(cur), op)); prev = null; op = null; fresh = true; } }
    else {
      if (op !== null && prev !== null && !fresh) cur = fmt(calc(prev, parseFloat(cur), op));
      prev = parseFloat(cur); op = k; fresh = true;
    }
    out.textContent = cur;
  };
  const keys = ["C", "\u232b", "\u221a", "\u00f7", "7", "8", "9", "\u00d7", "4", "5", "6", "\u2212", "1", "2", "3", "+", "\u00b1", "0", ".", "="];
  for (const k of keys) {
    const b = el("button", { type: "button", class: "mx-key" + ("\u00f7\u00d7\u2212+=".includes(k) ? " op" : ""), text: k });
    b.addEventListener("click", () => press(k));
    pad.append(b);
  }
  document.getElementById("mxCalcBtn").addEventListener("click", () => dlg.showModal());
  document.getElementById("mxCalcClose").addEventListener("click", () => dlg.close());
}

function choose(q, k) {
  if (finishing) return;
  answers[q.id] = k;
  dirty = true;
  pending.set(q.id, k);
  renderQuestion();
  flush();
}

let flushing = false;
async function flush() {
  if (flushing) return;
  flushing = true;
  const sync = document.getElementById("mxSync");
  try {
    while (pending.size) {
      const [qid, k] = pending.entries().next().value;
      const { error } = await supabase.rpc("zot_mock_save_answer", {
        p_attempt: attemptId, p_question: qid, p_choice: k,
      });
      if (error) {
        if (/time is up|submitted/i.test(error.message)) { pending.clear(); break; }
        sync.hidden = false;
        await new Promise((r) => setTimeout(r, 3000));
        continue;
      }
      if (pending.get(qid) === k) pending.delete(qid);
    }
    sync.hidden = true;
  } finally {
    flushing = false;
  }
}

async function finish(auto) {
  if (finishing) return;
  finishing = true;
  dirty = false;
  modal(auto ? "Time is up. Submitting your answers…" : "Submitting your answers…", []);
  const t0 = Date.now();
  while ((pending.size || flushing) && Date.now() - t0 < 8000) {
    flush();
    await new Promise((r) => setTimeout(r, 300));
  }
  const { error } = await supabase.rpc("zot_mock_submit", { p_attempt: attemptId });
  if (error) {
    finishing = false;
    return modal(`Could not submit: ${error.message}. Check your network and try again.`,
      [{ text: "Try again", primary: true, fn: () => finish(auto) }]);
  }
  window.location.replace(`/mock-review.html?attempt=${attemptId}`);
}

function confirmSubmit() {
  const left = qs.length - answeredCount();
  const text = left > 0
    ? `You have ${left} unanswered question${left > 1 ? "s" : ""}. Submit anyway? You cannot change your answers after this.`
    : "Submit your mock now? You cannot change your answers after this.";
  modal(text, [{ text: "Keep working" }, { text: "Submit", primary: true, fn: () => finish(false) }]);
}

function startTimer() {
  const t = document.getElementById("mxTimer");
  const tick = () => {
    const left = Math.max(0, endsAt - (Date.now() + offset));
    const s = Math.floor(left / 1000);
    const p = (x) => String(x).padStart(2, "0");
    t.textContent = `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
    t.parentElement.classList.toggle("is-low", left <= 5 * 60 * 1000);
    if (left <= 0) finish(true);
  };
  tick();
  setInterval(tick, 1000);
}

document.addEventListener("keydown", (e) => {
  if (!qs.length || finishing || !document.getElementById("mxModal")?.hidden) return;
  const k = e.key.toUpperCase();
  if (["A", "B", "C", "D"].includes(k)) choose(qs[idx], k);
  else if (e.key === "ArrowRight") go(idx + 1);
  else if (e.key === "ArrowLeft") go(idx - 1);
});
window.addEventListener("beforeunload", (e) => { if (dirty && !finishing) { e.preventDefault(); e.returnValue = ""; } });

(async () => {
  if (!attemptId) return fail("No mock selected.");
  const { data, error } = await supabase.rpc("zot_mock_get_attempt", { p_attempt: attemptId });
  if (error) return fail(error.message.includes("sign in") ? "Please sign in to continue." : error.message);
  if (data.status === "submitted") return window.location.replace(`/mock-review.html?attempt=${attemptId}`);

  qs = data.questions;
  subjects = data.subjects.filter((s) => qs.some((q) => q.subject === s));
  answers = data.answers || {};
  offset = clockOffset(data.server_now);
  endsAt = Date.parse(data.ends_at);
  if (!qs.length) return fail("This mock has no questions yet.");

  layout(data.title);
  document.getElementById("mxBack").addEventListener("click", () =>
    modal("Leave the exam screen? Your timer keeps running and you can continue from the Mock Challenge page.",
      [{ text: "Stay" }, { text: "Leave", primary: true, fn: () => { dirty = false; location.href = "/mocks.html"; } }]));
  document.getElementById("mxPrev").addEventListener("click", () => go(idx - 1));
  document.getElementById("mxNext").addEventListener("click", () => go(idx + 1));
  document.getElementById("mxSubmit").addEventListener("click", confirmSubmit);
  document.getElementById("mxSpeak").addEventListener("click", speak);
  setupCalculator();
  renderQuestion();
  startTimer();
})();

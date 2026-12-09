import "./site.js";
import "./mock.css";
import { supabase } from "./supabase.js";
import { el, fmtDate, fmtDuration, mockImageUrl, explainUrl } from "./mock-common.js";

const app = document.getElementById("app");
app.innerHTML = `
  <main class="auth-card auth-card--wide">
    <span class="chip">Admin</span>
    <h1>Mock Challenge</h1>
    <p id="amMsg" class="status">Checking access…</p>
    <section id="amBody" class="stack" hidden>
      <a class="btn btn--alt mc-btn" href="/admin-dashboard.html">← Admin dashboard</a>

      <h3 class="section-title">Rounds</h3>
      <div id="amRounds" class="mc-list"></div>

      <h3 class="section-title" id="amFormTitle">Create a round</h3>
      <div class="mc-form">
        <input type="hidden" id="amId" />
        <label class="field-label">Round number</label><input class="input" id="amRound" type="number" min="1" />
        <label class="field-label">Title</label><input class="input" id="amTitle" maxlength="120" placeholder="Mock Challenge: Round 2" />
        <label class="field-label">Starts</label><input class="input" id="amStart" type="datetime-local" />
        <label class="field-label">Last time students can start</label><input class="input" id="amClose" type="datetime-local" />
        <label class="field-label">Exam length (minutes)</label><input class="input" id="amDur" type="number" min="5" max="300" value="45" />
        <label class="field-label">Results open this many minutes after submitting</label><input class="input" id="amDelay" type="number" min="0" max="1440" value="30" />
        <label class="mc-check"><input type="checkbox" id="amPub" /><span>Published (students can see it and the countdown starts)</span></label>
        <button class="btn btn--block" id="amSave" type="button">Save round</button>
        <button class="btn btn--alt btn--block" id="amReset" type="button" hidden>Cancel editing</button>
      </div>

      <h3 class="section-title">Questions</h3>
      <div class="mc-form">
        <label class="field-label">Round</label><select class="input" id="mqRound"></select>
        <p id="mqLock" class="status" hidden>Students have already started this round. You can fix wording, options, pictures and explanations, but you cannot add or delete questions or change a correct answer.</p>
        <div id="mqList"></div>
      </div>

      <h3 class="section-title" id="mqFormTitle">Add a question</h3>
      <div class="mc-form">
        <input type="hidden" id="mqId" />
        <label class="field-label" for="mqSubject">Subject</label>
        <input class="input" id="mqSubject" list="mqSubjects" maxlength="60" placeholder="e.g. Physics" autocomplete="off" />
        <datalist id="mqSubjects"></datalist>
        <label class="field-label" for="mqText">Question</label>
        <textarea class="input mq-ta" id="mqText" maxlength="3000" placeholder="Type the question here"></textarea>
        <label class="field-label" for="mqFile">Picture (optional)</label>
        <input class="input" id="mqFile" type="file" accept="image/png,image/jpeg,image/webp,image/gif" />
        <div class="mq-imgbox" id="mqImgBox" hidden>
          <img id="mqImgPrev" alt="Preview of the picture" />
          <button class="btn btn--alt" id="mqImgRemove" type="button">Remove picture</button>
        </div>
        <label class="field-label" for="mqA">Option A</label><input class="input" id="mqA" maxlength="500" />
        <label class="field-label" for="mqB">Option B</label><input class="input" id="mqB" maxlength="500" />
        <label class="field-label" for="mqC">Option C</label><input class="input" id="mqC" maxlength="500" />
        <label class="field-label" for="mqD">Option D</label><input class="input" id="mqD" maxlength="500" />
        <label class="field-label" for="mqCorrect">Correct answer</label>
        <select class="input" id="mqCorrect"><option value="A">A</option><option value="B">B</option><option value="C">C</option><option value="D">D</option></select>
        <label class="field-label" for="mqExp">Explanation (optional)</label>
        <textarea class="input mq-ta" id="mqExp" maxlength="1000" style="min-height:4rem" placeholder="Shown to students after the results are released"></textarea>
        <button class="btn btn--alt btn--block" id="mqPreview" type="button">Preview how students will see it</button>
        <button class="btn btn--block" id="mqSave" type="button">Save question</button>
        <button class="btn btn--alt btn--block" id="mqCancel" type="button" hidden>Cancel editing</button>
        <p id="mqMsg" class="status" hidden></p>
      </div>

      <h3 class="section-title">Upload questions</h3>
      <div class="mc-form">
        <label class="field-label">Round</label><select class="input" id="amQRound"></select>
        <label class="field-label">Upload a .txt, .md or .json file, or paste the questions</label>
        <input class="input" id="amFile" type="file" accept=".txt,.md,.json,text/plain" />
        <textarea class="input" id="amText" rows="10" placeholder="### 1. PHYSICS&#10;1. Question text&#10;A. one B. two C. three D. four&#10;Answer: B. two&#10;Explanation: why"></textarea>
        <label class="mc-check"><input type="checkbox" id="amReplace" /><span>Replace all existing questions in this round</span></label>
        <p class="lede">Format: a heading per subject, then numbered questions with options A to D, an Answer line and an optional Explanation line. A JSON list also works. English Language must be one of the subjects.</p>
        <button class="btn btn--alt btn--block" id="amPreview" type="button">Check questions</button>
        <div id="amPreviewOut" class="status" hidden></div>
        <button class="btn btn--block" id="amImport" type="button" hidden>Import these questions</button>
      </div>

      <h3 class="section-title">Leaderboard and results</h3>
      <div class="mc-form">
        <label class="field-label">Round</label><select class="input" id="amLRound"></select>
        <button class="btn btn--alt btn--block" id="amLoad" type="button">Show leaderboard</button>
      </div>
      <div id="amBoard"></div>
    </section>
    <dialog id="mqPrev" class="mq-prev" aria-label="Question preview">
      <div class="mq-prevhead"><h3 class="section-title" style="margin:0">Preview</h3><button class="btn btn--alt" id="mqPrevClose" type="button">Close</button></div>
      <div class="mq-prevtabs"><button type="button" class="mc-tab is-on" id="mqTabExam">During the exam</button><button type="button" class="mc-tab" id="mqTabFix">In the corrections</button></div>
      <div id="mqPrevBody"></div>
    </dialog>
  </main>`;

const $ = (id) => document.getElementById(id);
const msg = $("amMsg");
let rounds = [];
let parsed = null;

function say(t, ok) { msg.hidden = false; msg.textContent = t; msg.className = "status" + (ok ? "" : " error"); }

async function requireAdmin() {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) { location.replace("/admin.html"); return false; }
  const { data: role, error } = await supabase.from("user_roles").select("role").eq("user_id", session.user.id).maybeSingle();
  if (error || role?.role !== "main_admin") { await supabase.auth.signOut(); location.replace("/admin.html"); return false; }
  return true;
}

const toLocalInput = (iso) => {
  const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

function resetForm() {
  $("amId").value = ""; $("amFormTitle").textContent = "Create a round"; $("amReset").hidden = true;
  const next = Math.max(0, ...rounds.map((r) => r.round_no)) + 1;
  $("amRound").value = next; $("amTitle").value = `Mock Challenge: Round ${next}`;
  const last = rounds.length ? Date.parse(rounds[rounds.length - 1].starts_at) + 7 * 86400000 : Date.parse("2026-12-13T10:00:00+01:00");
  $("amStart").value = toLocalInput(new Date(last).toISOString());
  $("amClose").value = toLocalInput(new Date(last + 3 * 3600000).toISOString());
  $("amDur").value = 45; $("amDelay").value = 30; $("amPub").checked = false;
}

function editRound(r) {
  $("amId").value = r.id; $("amFormTitle").textContent = `Edit Round ${r.round_no}`; $("amReset").hidden = false;
  $("amRound").value = r.round_no; $("amTitle").value = r.title;
  $("amStart").value = toLocalInput(r.starts_at); $("amClose").value = toLocalInput(r.closes_at);
  $("amDur").value = r.duration_minutes; $("amDelay").value = r.release_delay_minutes; $("amPub").checked = r.published;
  $("amFormTitle").scrollIntoView({ behavior: "smooth" });
}

function renderRounds() {
  const list = $("amRounds"); list.replaceChildren();
  for (const sel of [$("mqRound"), $("amQRound"), $("amLRound")]) {
    sel.replaceChildren(...rounds.map((r) => el("option", { value: r.id, text: `Round ${r.round_no}: ${r.title}` })));
  }
  if (!rounds.length) { list.textContent = "No rounds yet. Create one below."; return; }
  for (const r of rounds) {
    const counts = Object.entries(r.question_counts || {}).map(([s, n]) => `${s} ${n}`).join(" · ") || "No questions yet";
    const left = el("div", {}, el("h4", { text: `Round ${r.round_no}: ${r.title}` }),
      el("p", { text: `${fmtDate(Date.parse(r.starts_at))} · ${r.duration_minutes} min` }),
      el("p", { text: counts }),
      el("p", { text: `${r.submitted} submitted of ${r.attempts} started` }));
    const right = el("div", { class: "mc-right" },
      el("span", { class: "mc-pill", "data-k": r.published ? "open" : "pending", text: r.published ? "Published" : "Draft" }));
    const b = el("button", { class: "btn btn--alt", type: "button", text: "Edit" });
    b.addEventListener("click", () => editRound(r));
    right.append(b);
    list.append(el("div", { class: "mc-row" }, left, right));
  }
}

async function load() {
  const { data, error } = await supabase.rpc("zot_admin_mock_list");
  if (error) throw error;
  rounds = data || [];
  const keepQ = $("mqRound").value;
  renderRounds();
  if (keepQ && rounds.some((r) => r.id === keepQ)) $("mqRound").value = keepQ;
  if (!$("amId").value) resetForm();
  await loadQuestions();
}

// ---- manual question editor ----
const DEFAULT_SUBJECTS = ["English Language", "Mathematics", "Physics", "Chemistry", "Biology", "Economics",
  "Government", "Literature in English", "CRS", "Commerce", "Accounting", "Agricultural Science", "Geography", "Further Mathematics"];
let mq = { image: null, file: null, removed: false };
let mqData = { locked: false, questions: [] };

function mqSay(t, ok) { const m = $("mqMsg"); m.hidden = false; m.textContent = t; m.className = "status" + (ok ? "" : " error"); }
const normSubject = (s) => NAMES[s.trim().toUpperCase()] || s.trim();

function mqShowImage() {
  const box = $("mqImgBox"); const img = $("mqImgPrev");
  if (mq.file) { img.src = URL.createObjectURL(mq.file); box.hidden = false; }
  else if (mq.image && !mq.removed) { img.src = mockImageUrl(mq.image); box.hidden = false; }
  else { img.removeAttribute("src"); box.hidden = true; }
}

function mqReset(keepSubject) {
  const subj = $("mqSubject").value;
  $("mqId").value = ""; $("mqFormTitle").textContent = "Add a question"; $("mqCancel").hidden = true;
  for (const id of ["mqText", "mqA", "mqB", "mqC", "mqD", "mqExp"]) $(id).value = "";
  $("mqCorrect").value = "A"; $("mqFile").value = ""; mq = { image: null, file: null, removed: false }; mqShowImage();
  $("mqSubject").value = keepSubject ? subj : "";
}

function mqEdit(q) {
  $("mqId").value = q.id; $("mqFormTitle").textContent = "Edit question"; $("mqCancel").hidden = false;
  $("mqSubject").value = q.subject; $("mqText").value = q.question;
  $("mqA").value = q.a; $("mqB").value = q.b; $("mqC").value = q.c; $("mqD").value = q.d;
  $("mqCorrect").value = q.correct; $("mqExp").value = q.explanation || "";
  $("mqFile").value = ""; mq = { image: q.image_path || null, file: null, removed: false }; mqShowImage();
  $("mqFormTitle").scrollIntoView({ behavior: "smooth" });
}

function renderQuestions() {
  const list = $("mqList"); list.replaceChildren();
  $("mqLock").hidden = !mqData.locked;
  const seen = new Set(DEFAULT_SUBJECTS);
  for (const r of rounds) for (const k of Object.keys(r.question_counts || {})) seen.add(k);
  $("mqSubjects").replaceChildren(...[...seen].map((v) => el("option", { value: v })));
  const qs = mqData.questions;
  if (!qs.length) { list.append(el("p", { class: "mc-note", text: "No questions in this round yet. Add the first one below." })); return; }
  const by = new Map();
  for (const q of qs) { if (!by.has(q.subject)) by.set(q.subject, []); by.get(q.subject).push(q); }
  for (const [subject, items] of by) {
    list.append(el("h4", { class: "mq-subject", text: `${subject} (${items.length})` }));
    items.forEach((q, i) => {
      const card = el("article", { class: "mq-card" }, el("h5", { text: `Question ${i + 1}` }), el("p", { text: q.question }));
      if (q.image_path) card.append(el("img", { src: mockImageUrl(q.image_path), alt: "Question picture", loading: "lazy" }));
      const ul = el("ul", { class: "mq-opts" });
      for (const k of ["a", "b", "c", "d"]) {
        const ok = q.correct === k.toUpperCase();
        ul.append(el("li", { class: ok ? "is-correct" : "", text: `${k.toUpperCase()}. ${q[k]}${ok ? "  (correct)" : ""}` }));
      }
      card.append(ul);
      if (q.explanation) card.append(el("p", { class: "mc-note", text: `Explanation: ${q.explanation}` }));
      const mk = (label, fn, cls, off) => {
        const b = el("button", { type: "button", class: cls || "", text: label });
        if (off) b.disabled = true;
        b.addEventListener("click", fn); return b;
      };
      card.append(el("div", { class: "mq-acts" },
        mk("Edit", () => mqEdit(q)),
        mk("Move up", () => mqMove(q.id, "up"), "", i === 0),
        mk("Move down", () => mqMove(q.id, "down"), "", i === items.length - 1),
        mk("Delete", () => mqDelete(q), "mq-del", mqData.locked)));
      list.append(card);
    });
  }
}

async function loadQuestions() {
  const round = $("mqRound").value;
  const list = $("mqList");
  if (!round) { list.replaceChildren(el("p", { class: "mc-note", text: "Create a round first." })); return; }
  try {
    const { data, error } = await supabase.rpc("zot_admin_mock_questions", { p_challenge: round });
    if (error) throw error;
    mqData = data || { locked: false, questions: [] };
    renderQuestions();
  } catch (e) {
    console.error(e);
    list.replaceChildren(el("p", { class: "status error", text: `Could not load questions: ${e.message}. Have you run mock-question-editor.sql in Supabase?` }));
  }
}

async function mqMove(id, dir) {
  const { error } = await supabase.rpc("zot_admin_mock_question_move", { p_id: id, p_direction: dir });
  if (error) { mqSay(error.message); return; }
  await loadQuestions();
}

async function mqDelete(q) {
  if (!window.confirm("Delete this question? This cannot be undone.")) return;
  const { data, error } = await supabase.rpc("zot_admin_mock_question_delete", { p_id: q.id });
  if (error) { mqSay(error.message); return; }
  if (data?.image_path) await supabase.storage.from("mock-images").remove([data.image_path]);
  mqSay("Question deleted.", true);
  await load();
}

async function prepareImage(file) {
  if (file.size > 12 * 1024 * 1024) throw new Error("That picture is too large. Choose one under 12 MB.");
  if (file.type === "image/gif") {
    if (file.size > 3 * 1024 * 1024) throw new Error("A GIF must be under 3 MB.");
    return { blob: file, ext: "gif", type: "image/gif" };
  }
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * scale); const h = Math.round(bmp.height * scale);
  const canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); ctx.drawImage(bmp, 0, 0, w, h);
  const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.88));
  if (!blob) throw new Error("Could not read that picture.");
  if (blob.size > 3 * 1024 * 1024) throw new Error("That picture is still too large. Try a smaller one.");
  return { blob, ext: "jpg", type: "image/jpeg" };
}

// ---- preview ----
let pvMode = "exam";
let pvSel = null;

function mqCurrent() {
  return {
    subject: normSubject($("mqSubject").value) || "Subject",
    question: $("mqText").value.trim(),
    options: { A: $("mqA").value.trim(), B: $("mqB").value.trim(), C: $("mqC").value.trim(), D: $("mqD").value.trim() },
    correct: $("mqCorrect").value,
    explanation: $("mqExp").value.trim(),
    imageUrl: mq.file ? URL.createObjectURL(mq.file) : (mq.image && !mq.removed ? mockImageUrl(mq.image) : null),
  };
}

function renderPreview() {
  const q = mqCurrent();
  const body = $("mqPrevBody"); body.replaceChildren();
  $("mqTabExam").classList.toggle("is-on", pvMode === "exam");
  $("mqTabFix").classList.toggle("is-on", pvMode === "fix");
  if (!q.question && !Object.values(q.options).some(Boolean)) {
    body.append(el("p", { class: "mc-note", text: "Type the question and the options first, then open the preview." })); return;
  }
  const id = $("mqId").value;
  const same = mqData.questions.filter((x) => x.subject === q.subject);
  const pos = id ? Math.max(1, same.findIndex((x) => x.id === id) + 1) : same.length + 1;
  const total = id ? same.length : same.length + 1;
  const label = (k) => `${k}. ${q.options[k] || "(empty)"}`;

  if (pvMode === "exam") {
    const opts = el("div", { class: "mx-opts" });
    for (const k of ["A", "B", "C", "D"]) {
      const b = el("button", { type: "button", class: "mx-opt" + (pvSel === k ? " is-on" : "") },
        el("b", { text: k }), el("span", { class: "mx-radio" }), el("span", { class: "mx-opt__t", text: q.options[k] || "(empty)" }));
      b.addEventListener("click", () => { pvSel = k; renderPreview(); });
      opts.append(b);
    }
    const art = el("article", { class: "mx-q" }, el("p", { class: "mx-text", text: q.question || "(no question text)" }));
    if (q.imageUrl) art.append(el("img", { class: "mx-img", src: q.imageUrl, alt: "Picture for this question" }));
    art.append(opts);
    body.append(el("div", { class: "mq-pv" },
      el("p", { class: "mc-note", text: `${q.subject}. This is what a student sees while taking the exam. Tap an option to try it.` }),
      el("div", { class: "mx-qbar" }, el("div", { class: "mx-qpill", text: `Question ${pos}/${total}` })), art));
  } else {
    const card = el("article", { class: "mc-q", "data-s": "wrong" },
      el("div", { class: "mc-q__chips" },
        el("span", { class: "mc-chip", text: `${q.subject} \u00b7 Question ${pos}` }),
        el("span", { class: "mc-chip mc-chip--wrong", text: "Wrong (example)" })),
      el("p", { class: "mc-q__t", text: q.question || "(no question text)" }));
    if (q.imageUrl) card.append(el("img", { class: "mc-q__img", src: q.imageUrl, alt: "Picture for this question" }));
    const rv = el("div", { class: "rv-opts" });
    for (const k of ["A", "B", "C", "D"]) {
      const isC = k === q.correct; const isW = k === (q.correct === "A" ? "B" : "A");
      rv.append(el("div", { class: "rv-opt" + (isC ? " is-correct" : "") + (isW ? " is-wrong" : "") },
        el("b", { text: k }), el("span", { class: "rv-mark", text: isC ? "\u2713" : isW ? "\u2717" : "" }),
        el("span", { class: "rv-opt__t", text: q.options[k] || "(empty)" })));
    }
    card.append(rv);
    if (q.explanation) card.append(el("div", { class: "rv-exp" }, el("h5", { text: "Explanation" }), el("p", { text: q.explanation })));
    card.append(el("div", { class: "mc-q__x" },
      el("a", { class: "mc-explain", href: explainUrl({ ...q }), target: "_blank", rel: "noopener noreferrer", text: q.explanation ? "More on Google" : "Explanation" }),
      el("small", { text: "Students tap this to ask Google to explain the question. It opens a Google search with the question, options and answer." })));
    body.append(el("p", { class: "mc-note", text: "This is what a student sees when reviewing their corrections." }), card);
  }
}

$("mqPreview").addEventListener("click", () => { pvMode = "exam"; pvSel = null; renderPreview(); $("mqPrev").showModal(); });
$("mqPrevClose").addEventListener("click", () => $("mqPrev").close());
$("mqTabExam").addEventListener("click", () => { pvMode = "exam"; renderPreview(); });
$("mqTabFix").addEventListener("click", () => { pvMode = "fix"; renderPreview(); });

$("mqRound").addEventListener("change", loadQuestions);
$("mqCancel").addEventListener("click", () => mqReset(false));
$("mqFile").addEventListener("change", (e) => {
  const f = e.target.files[0];
  mq.file = f || null; if (f) mq.removed = false; mqShowImage();
});
$("mqImgRemove").addEventListener("click", () => {
  mq.file = null; $("mqFile").value = ""; mq.removed = true; mqShowImage();
});

$("mqSave").addEventListener("click", async () => {
  const btn = $("mqSave"); const id = $("mqId").value || null; const challenge = $("mqRound").value;
  const subject = normSubject($("mqSubject").value); const question = $("mqText").value.trim();
  const opts = ["A", "B", "C", "D"].map((k) => $(`mq${k}`).value.trim());
  if (!challenge) return mqSay("Create a round first.");
  if (!subject) return mqSay("Enter the subject.");
  if (!question) return mqSay("Type the question.");
  if (opts.some((o) => !o)) return mqSay("Fill in all four options A, B, C and D.");
  if (!id && mqData.locked) return mqSay("Students have already started this round, so questions cannot be added.");
  btn.disabled = true; btn.textContent = "Saving…";
  let uploaded = null;
  try {
    let imagePath = mq.removed ? null : mq.image;
    if (mq.file) {
      const p = await prepareImage(mq.file);
      uploaded = `${challenge}/${crypto.randomUUID()}.${p.ext}`;
      const { error: uErr } = await supabase.storage.from("mock-images").upload(uploaded, p.blob, { contentType: p.type, cacheControl: "31536000" });
      if (uErr) { uploaded = null; throw uErr; }
      imagePath = uploaded;
    }
    const { data, error } = await supabase.rpc("zot_admin_mock_question_save", {
      p_id: id, p_challenge: challenge, p_subject: subject, p_question: question,
      p_a: opts[0], p_b: opts[1], p_c: opts[2], p_d: opts[3], p_correct: $("mqCorrect").value,
      p_explanation: $("mqExp").value.trim() || null, p_image_path: imagePath,
    });
    if (error) throw error;
    if (data?.old_image_path && data.old_image_path !== imagePath) {
      await supabase.storage.from("mock-images").remove([data.old_image_path]);
    }
    mqSay(id ? "Question updated." : "Question added. Type the next one below.", true);
    mqReset(true);
    await load();
    $("mqText").focus();
  } catch (e) {
    if (uploaded) await supabase.storage.from("mock-images").remove([uploaded]);
    mqSay(`Could not save: ${e.message}`);
  }
  btn.disabled = false; btn.textContent = "Save question";
});

$("amReset").addEventListener("click", resetForm);
$("amSave").addEventListener("click", async () => {
  try {
    const { error } = await supabase.rpc("zot_admin_mock_save", {
      p_id: $("amId").value || null, p_round_no: Number($("amRound").value), p_title: $("amTitle").value.trim(),
      p_starts_at: new Date($("amStart").value).toISOString(), p_closes_at: new Date($("amClose").value).toISOString(),
      p_duration: Number($("amDur").value), p_release_delay: Number($("amDelay").value), p_published: $("amPub").checked,
    });
    if (error) throw error;
    $("amId").value = ""; await load(); resetForm(); say("Round saved.", true);
  } catch (e) { say(`Could not save: ${e.message}`); }
});

// ---- question parsing ----
const NAMES = { "ENGLISH LANGUAGE": "English Language", ENGLISH: "English Language", MATHEMATICS: "Mathematics",
  "CHRISTIAN RELIGIOUS STUDIES (CRS)": "CRS", "CHRISTIAN RELIGIOUS STUDIES": "CRS" };
const titleCase = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function parseText(raw) {
  const text = raw.trim();
  if (text.startsWith("[")) {
    return JSON.parse(text).map((q) => ({
      subject: q.subject, question: q.question, a: q.a ?? q.options?.A, b: q.b ?? q.options?.B,
      c: q.c ?? q.options?.C, d: q.d ?? q.options?.D, correct: q.correct ?? q.answer, explanation: q.explanation || "",
    }));
  }
  const out = []; let subject = null; let cur = null;
  const flush = () => { if (cur) out.push(cur); cur = null; };
  const splitOpts = (line) => {
    const idx = ["A", "B", "C", "D"].map((k, i) => (i === 0 ? 0 : line.indexOf(` ${k}. `)));
    if (idx.some((x, i) => x < 0 || (i && x <= idx[i - 1]))) return null;
    return idx.map((s, i) => line.slice(s, i < 3 ? idx[i + 1] : undefined).trim().replace(/^[A-D]\.\s*/, ""));
  };
  for (let line of text.split(/\r?\n/)) {
    line = line.replace(/\\([_'.#\-])/g, "$1").trim();
    if (!line) continue;
    const head = line.replace(/^#+\s*/, "").replace(/^\d+\.\s*/, "").trim();
    if (/^#+\s/.test(line) || (/^[A-Z][A-Z ()&]+$/.test(line) && !cur?.d)) {
      flush(); subject = NAMES[head.toUpperCase()] || titleCase(head); continue;
    }
    let m;
    if ((m = line.match(/^(\d+)[.)]\s+(.*)$/)) && subject && (!cur || cur.d)) {
      flush(); cur = { subject, question: m[2], a: "", b: "", c: "", d: "", correct: "", explanation: "" }; continue;
    }
    if (!cur) continue;
    if (/^A[.)]\s/.test(line) && !cur.a) {
      const o = splitOpts(line);
      if (o) [cur.a, cur.b, cur.c, cur.d] = o; else cur.a = line.replace(/^A[.)]\s*/, "");
      continue;
    }
    if ((m = line.match(/^([B-D])[.)]\s+(.*)$/)) && cur.a && !cur[m[1].toLowerCase()]) { cur[m[1].toLowerCase()] = m[2]; continue; }
    if ((m = line.match(/^Answer:\s*([A-D])/i))) { cur.correct = m[1].toUpperCase(); continue; }
    if ((m = line.match(/^Explanation:\s*(.*)$/i))) { cur.explanation = m[1]; continue; }
    if (cur.explanation) cur.explanation += " " + line;
    else if (!cur.a) cur.question += "\n" + line;
  }
  flush();
  return out;
}

$("amFile").addEventListener("change", async (e) => {
  const f = e.target.files[0];
  if (f) $("amText").value = await f.text();
});

$("amPreview").addEventListener("click", () => {
  const out = $("amPreviewOut"); out.hidden = false; $("amImport").hidden = true; parsed = null;
  try {
    const qs = parseText($("amText").value);
    if (!qs.length) throw new Error("No questions found.");
    const bad = qs.map((q, i) => (!q.subject || !q.question || !q.a || !q.b || !q.c || !q.d || !["A", "B", "C", "D"].includes(String(q.correct).toUpperCase()) ? i + 1 : 0)).filter(Boolean);
    if (bad.length) throw new Error(`Incomplete question(s) at position ${bad.slice(0, 10).join(", ")} (each needs options A-D and an Answer).`);
    const counts = {};
    for (const q of qs) counts[q.subject] = (counts[q.subject] || 0) + 1;
    const note = counts["English Language"] ? "" : " Warning: no English Language questions found.";
    out.textContent = `${qs.length} questions ready: ` + Object.entries(counts).map(([s, n]) => `${s} ${n}`).join(", ") + "." + note;
    out.className = "status"; parsed = qs; $("amImport").hidden = false;
  } catch (e) { out.textContent = e.message; out.className = "status error"; }
});

$("amImport").addEventListener("click", async () => {
  if (!parsed) return;
  $("amImport").disabled = true;
  try {
    const { data, error } = await supabase.rpc("zot_admin_mock_import", {
      p_challenge: $("amQRound").value, p_questions: parsed, p_replace: $("amReplace").checked,
    });
    if (error) throw error;
    say(`Imported ${data} questions.`, true); $("amPreviewOut").hidden = true; $("amImport").hidden = true; parsed = null;
    await load();
  } catch (e) { say(`Import failed: ${e.message}`); }
  $("amImport").disabled = false;
});

$("amLoad").addEventListener("click", async () => {
  const box = $("amBoard"); box.textContent = "Loading…";
  const { data, error } = await supabase.rpc("zot_mock_leaderboard", { p_challenge: $("amLRound").value });
  if (error) { box.textContent = error.message; return; }
  const rows = data || [];
  if (!rows.length) { box.textContent = "Nobody has submitted this round yet."; return; }
  const table = el("table", { class: "mc-table" });
  table.append(el("thead", {}, el("tr", {}, ...["#", "Student", "Track", "Score", "Time"].map((h) => el("th", { text: h })))));
  const tb = el("tbody");
  for (const x of rows) {
    tb.append(el("tr", {}, el("td", { text: String(x.rank) }),
      el("td", {}, el("strong", { text: x.full_name }), el("small", { text: `${x.course} · ${(x.subjects || []).join(", ")}` })),
      el("td", { text: x.track }), el("td", { text: `${x.score}/400` }), el("td", { text: fmtDuration(x.time_taken_seconds) })));
  }
  table.append(tb);
  box.replaceChildren(el("p", { class: "lede", text: `${rows.length} submitted` }), el("div", { class: "mc-table-wrap" }, table));
});

(async () => {
  try {
    if (!(await requireAdmin())) return;
    await load();
    msg.hidden = true; $("amBody").hidden = false;
  } catch (e) { console.error(e); say(`Could not load: ${e.message}`); }
})();

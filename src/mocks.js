import "./site.js";
import "./mock.css";
import { supabase } from "./supabase.js";
import {
  ROUND_COUNT, scheduledStart, el, fmtDate, fmtCountdown, clockOffset, requireStudent,
} from "./mock-common.js";

const app = document.getElementById("app");
document.body.classList.add("mc-body");
app.innerHTML = `
  <main class="mcx">
    <header class="mcx-banner">
      <span class="chip">Mock Challenge</span>
      <h1>Mock Challenge</h1>
      <p class="lede">A new mock every Sunday. Everyone writes the same questions and everyone is ranked on one leaderboard.</p>
    </header>
    <section id="mcMsg" class="status">Loading…</section>
    <section id="mcBody" class="mcx-body" hidden>
      <div id="mcProfile"></div>
      <div id="mcNext"></div>
      <div id="mcForm"></div>
      <div class="mcx-cols">
        <div><h3 class="section-title">All rounds</h3><div id="mcRounds" class="mc-list"></div></div>
        <div><h3 class="section-title">My history</h3><div id="mcHistory" class="mc-list"></div></div>
      </div>
      <a class="btn btn--alt mc-btn" href="/student-dashboard.html">Back to dashboard</a>
    </section>
  </main>`;

const msg = document.getElementById("mcMsg");
const body = document.getElementById("mcBody");
let rows = [];
let offset = 0;
let reloading = false;
let profileName = "";
let uid = null;
let profile = null;        // mock profile from zot_mock_profile_get
let profileErr = "";
let subjectPool = [];
const PHOTO_BUCKET = "mock-profile-pics";
const nowMs = () => Date.now() + offset;

function stateOf(round) {
  const ch = rows.find((r) => r.round_no === round);
  if (!ch) return { kind: "pending", start: scheduledStart(round) };
  const start = Date.parse(ch.starts_at);
  const closes = Date.parse(ch.closes_at);
  const now = nowMs();
  if (ch.attempt_id) {
    if (ch.submitted_at) return { kind: "submitted", ch, start };
    if (now < Date.parse(ch.attempt_ends_at)) return { kind: "inprogress", ch, start };
    return { kind: "submitted", ch, start };
  }
  if (now < start) return { kind: "upcoming", ch, start };
  if (now <= closes) return { kind: "open", ch, start };
  return { kind: "missed", ch, start };
}

function countdownSpan(targetMs) {
  const s = el("strong", { class: "mc-cd" });
  s.dataset.cd = String(targetMs);
  s.textContent = fmtCountdown(targetMs - nowMs());
  return s;
}

function resultsText(ch) {
  const at = Date.parse(ch.results_at);
  if (nowMs() >= at) return ch.score != null ? `Score: ${ch.score}/400` : "Results ready";
  return `Results at ${new Date(at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function renderNext() {
  const box = document.getElementById("mcNext");
  box.replaceChildren();
  for (let n = 1; n <= ROUND_COUNT; n++) {
    const st = stateOf(n);
    if (st.kind === "inprogress") {
      box.append(el("div", { class: "mc-hero" },
        el("p", { class: "mc-hero__k", text: `Round ${n} is in progress` }),
        el("a", { class: "btn mc-btn", href: `/mock-exam.html?attempt=${st.ch.attempt_id}`, text: "Continue your mock" })));
      return;
    }
    if (st.kind === "open") {
      box.append(el("div", { class: "mc-hero" },
        el("p", { class: "mc-hero__k", text: `Round ${n} is open now` }),
        el("p", { class: "mc-hero__s", text: `${st.ch.duration_minutes} minutes. The timer starts as soon as you begin.` }),
        el("button", { class: "btn", type: "button", id: `start${n}`, text: "Start Mock" })));
      box.querySelector(`#start${n}`).addEventListener("click", () => openForm(st.ch));
      return;
    }
    if (st.kind === "upcoming") {
      const hero = el("div", { class: "mc-hero" },
        el("p", { class: "mc-hero__k", text: `Round ${n} starts in` }));
      const big = countdownSpan(st.start); big.className = "mc-big";
      hero.append(big, el("p", { class: "mc-hero__s", text: fmtDate(st.start) }));
      box.append(hero);
      return;
    }
    if (st.kind === "pending") {
      box.append(el("div", { class: "mc-hero" },
        el("p", { class: "mc-hero__k", text: `Next: Round ${n}` }),
        el("p", { class: "mc-hero__s", text: `${fmtDate(st.start)} · Pending. The mock is not published yet.` })));
      return;
    }
  }
}

function renderRounds() {
  const list = document.getElementById("mcRounds");
  list.replaceChildren();
  for (let n = 1; n <= ROUND_COUNT; n++) {
    const st = stateOf(n);
    const left = el("div", {}, el("h4", { text: `Round ${n}` }));
    const right = el("div", { class: "mc-right" });
    const pill = (k, t) => el("span", { class: "mc-pill", "data-k": k, text: t });
    const start = st.ch ? Date.parse(st.ch.starts_at) : st.start;
    left.append(el("p", { text: fmtDate(start) }));

    if (st.kind === "pending") right.append(pill("pending", "Pending"));
    else if (st.kind === "upcoming") {
      right.append(pill("upcoming", "Upcoming"));
      const p = el("p", { class: "mc-note" }, "Starts in ", countdownSpan(st.start));
      right.append(p);
    } else if (st.kind === "open") {
      right.append(pill("open", "Open now"));
      const b = el("button", { class: "btn", type: "button", text: "Start" });
      b.addEventListener("click", () => openForm(st.ch));
      right.append(b);
    } else if (st.kind === "inprogress") {
      right.append(pill("open", "In progress"),
        el("a", { class: "btn mc-btn", href: `/mock-exam.html?attempt=${st.ch.attempt_id}`, text: "Continue" }));
    } else if (st.kind === "submitted") {
      right.append(pill("done", "Submitted"), el("p", { class: "mc-note", text: resultsText(st.ch) }));
    } else if (st.kind === "missed") {
      right.append(pill("missed", "Closed"));
    }
    list.append(el("div", { class: "mc-row" }, left, right));
  }
}

function renderHistory() {
  const list = document.getElementById("mcHistory");
  list.replaceChildren();
  const done = rows.filter((r) => r.attempt_id && (r.submitted_at || nowMs() >= Date.parse(r.attempt_ends_at)));
  if (!done.length) {
    list.textContent = "You have not taken a mock yet. Your results and corrections will stay here.";
    return;
  }
  for (const ch of done.sort((a, b) => b.round_no - a.round_no)) {
    const released = ch.results_at && nowMs() >= Date.parse(ch.results_at);
    const left = el("div", {}, el("h4", { text: `Round ${ch.round_no}` }),
      el("p", { text: released && ch.score != null ? `Score: ${ch.score}/400` : resultsText(ch) }));
    const link = el("a", {
      class: "btn btn--alt mc-btn", href: `/mock-review.html?attempt=${ch.attempt_id}`,
      text: released ? "View results & corrections" : "Open",
    });
    list.append(el("div", { class: "mc-row" }, left, link));
  }
}

function render() {
  renderNext();
  renderRounds();
  renderHistory();
}

// Motivational "score to beat" message shown just before a student starts.
function beatMessage(top) {
  const taken = Number(top.taken) || 0;
  if (!taken) {
    return {
      title: "🚀 Nobody has taken this mock yet.",
      sub: "Be the first on the board. Set a score so high that nobody can break it.",
    };
  }
  const sc = Number(top.top_score) || 0;
  const who = top.top_first_name || "Someone";
  if (sc >= 380) {
    return { title: `👑 ${who} is on ${sc}/400. That is almost perfect.`, sub: "Hard to beat, but not impossible. Go and take the crown." };
  }
  if (sc >= 300) {
    return { title: `🔥 ${who} leads with ${sc}/400.`, sub: "Think you can beat that? Go and show them who the boss is." };
  }
  return { title: `🏆 The score to beat is ${sc}/400, set by ${who}.`, sub: "That is within your reach. Read carefully, stay calm and take the top spot." };
}

const $ = (id) => document.getElementById(id);
const photoUrl = (path) => (path ? supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl : null);
const profileComplete = (p) => !!p && (p.nickname || "").length >= 2 && (p.course || "").length >= 2 && (p.subjects || []).length === 3;

function avatar(size, path, name) {
  const box = el("div", { class: `mc-avatar mc-avatar--${size}` });
  const url = photoUrl(path);
  if (url) box.append(el("img", { src: url, alt: "" }));
  else box.textContent = (name || "?").trim().charAt(0).toUpperCase();
  return box;
}

// Crop to a centred square and shrink, so every picture is small and the same shape.
async function squarePhoto(file) {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height), N = 320;
  const c = document.createElement("canvas");
  c.width = c.height = N;
  c.getContext("2d").drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, N, N);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("photo"))), "image/jpeg", 0.85));
}

async function loadProfile() {
  const { data, error } = await supabase.rpc("zot_mock_profile_get");
  if (error) { profile = null; profileErr = error.message; } else { profile = data; profileErr = ""; }
  const last = rows.length ? rows[rows.length - 1] : null;
  if (last) {
    const { data: subs } = await supabase.rpc("zot_mock_subjects", { p_challenge: last.id });
    subjectPool = Array.isArray(subs) ? subs : [];
  }
  renderProfile();
}

function renderProfile() {
  const box = $("mcProfile");
  if (!profile) {
    box.replaceChildren(el("p", { class: "status", text: profileErr || "Your mock profile could not be loaded. Please refresh." }));
    return;
  }
  const done = profileComplete(profile);
  const chips = el("div", { class: "mc-chips" },
    el("span", { class: "mc-chip mc-chip--fixed", text: "English Language" }),
    ...(profile.subjects || []).map((x) => el("span", { class: "mc-chip", text: x })));
  const lines = [];
  if (done) {
    lines.push(el("p", { class: "mc-pf__sub", text: `${profile.full_name || ""} · ${profile.reg_no || ""}` }));
    lines.push(el("p", { class: "mc-pf__sub", text: [profile.course, profile.university].filter(Boolean).join(" · ") }));
    if (profile.target_score != null) lines.push(el("p", { class: "mc-pf__sub", text: `JAMB target: ${profile.target_score}/400` }));
  } else {
    lines.push(el("p", { class: "mc-pf__sub", text: `${profile.full_name || ""} · ${profile.reg_no || ""}` }));
    lines.push(el("p", { class: "mc-pf__warn", text: "Set up your mock profile to be ready for Round 1: picture, nickname, subjects, course and JAMB target." }));
  }
  const edit = el("button", { class: "btn btn--alt mc-btn", type: "button", text: done ? "Edit profile" : "Set up my profile" });
  edit.addEventListener("click", editProfile);
  box.replaceChildren(el("div", { class: "mc-pf" },
    avatar("lg", profile.photo_path, profile.nickname || profile.full_name),
    el("div", { class: "mc-pf__main" },
      el("h3", { text: profile.nickname || "Your mock profile" }), ...lines, done ? chips : "", edit)));
}

function editProfile(note) {
  if (!profile) return;
  const box = $("mcProfile");
  let blob = null;
  const initial = profile.nickname || profile.full_name;
  const preview = avatar("lg", profile.photo_path, initial);
  const file = el("input", { class: "input", type: "file", accept: "image/*" });
  const err = el("p", { class: "status", hidden: "" });
  if (typeof note === "string" && note) { err.textContent = note; err.hidden = false; }
  const say = (t) => { err.textContent = t; err.hidden = !t; };
  file.addEventListener("change", async () => {
    const f = file.files[0];
    if (!f) return;
    try {
      blob = await squarePhoto(f);
      preview.replaceChildren(el("img", { src: URL.createObjectURL(blob), alt: "" }));
      say("");
    } catch { blob = null; say("That picture could not be read. Please choose another one."); }
  });
  const nick = el("input", { class: "input", maxlength: "24", placeholder: "e.g. Dr Ada" });
  nick.value = profile.nickname || "";
  const regNo = el("input", { class: "input", readonly: "", value: profile.reg_no || "" });
  const course = el("input", { class: "input", maxlength: "120", placeholder: "e.g. Medicine and Surgery" });
  course.value = profile.course || "";
  const uni = el("input", { class: "input", maxlength: "120", placeholder: "e.g. University of Port Harcourt" });
  uni.value = profile.university || "";
  const target = el("input", { class: "input", type: "number", inputmode: "numeric", min: "0", max: "400", placeholder: "e.g. 300" });
  target.value = profile.target_score ?? "";
  const pool = [...new Set([...subjectPool, ...(profile.subjects || [])])].sort();
  const checks = pool.map((x) => {
    const cb = el("input", { type: "checkbox", value: x });
    cb.checked = (profile.subjects || []).includes(x);
    return { s: x, cb, label: el("label", { class: "mc-check" }, cb, el("span", { text: x })) };
  });
  const chosen = () => checks.filter((c) => c.cb.checked);
  const limit = () => { const full = chosen().length >= 3; for (const o of checks) o.cb.disabled = full && !o.cb.checked; };
  for (const c of checks) c.cb.addEventListener("change", limit);
  limit();
  const save = el("button", { class: "btn btn--block", type: "button", text: "Save profile" });
  const cancel = el("button", { class: "btn btn--alt mc-btn", type: "button", text: "Cancel" });
  cancel.addEventListener("click", renderProfile);

  save.addEventListener("click", async () => {
    say("");
    if (nick.value.trim().length < 2) return say("Enter a nickname (at least 2 characters).");
    if (chosen().length !== 3) return say("Choose exactly 3 subjects. English is already included.");
    if (course.value.trim().length < 2) return say("Enter the course you are aspiring to study.");
    const t = target.value.trim();
    if (t !== "" && !(Number(t) >= 0 && Number(t) <= 400)) return say("JAMB target must be a number from 0 to 400.");
    save.disabled = true; save.textContent = "Saving…";
    let path = profile.photo_path || null, uploaded = null;
    if (blob) {
      uploaded = `${uid}/avatar-${Date.now()}.jpg`;
      const { error: ue } = await supabase.storage.from(PHOTO_BUCKET).upload(uploaded, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (ue) { save.disabled = false; save.textContent = "Save profile"; return say("Your picture could not be uploaded. Please try again."); }
      path = uploaded;
    }
    const { data, error } = await supabase.rpc("zot_mock_profile_save", {
      p_nickname: nick.value.trim(), p_photo_path: path, p_course: course.value.trim(),
      p_university: uni.value.trim() || null, p_target: t === "" ? null : Math.round(Number(t)),
      p_subjects: chosen().map((c) => c.s),
    });
    save.disabled = false; save.textContent = "Save profile";
    if (error) {
      if (uploaded) await supabase.storage.from(PHOTO_BUCKET).remove([uploaded]);
      return say(error.message);
    }
    if (uploaded && profile.photo_path) await supabase.storage.from(PHOTO_BUCKET).remove([profile.photo_path]);
    profile = data;
    renderProfile();
  });

  box.replaceChildren(el("div", { class: "mc-form" },
    el("h3", { text: "My mock profile" }),
    el("div", { class: "mc-pf-edit" }, preview,
      el("div", {}, el("label", { class: "field-label", text: "Profile picture" }), file)),
    el("div", { class: "mc-two" },
      el("div", {}, el("label", { class: "field-label", text: "Nickname" }), nick),
      el("div", {}, el("label", { class: "field-label", text: "Registration number (fixed)" }), regNo)),
    el("div", { class: "mc-two" },
      el("div", {}, el("label", { class: "field-label", text: "Aspiring course" }), course),
      el("div", {}, el("label", { class: "field-label", text: "University" }), uni)),
    el("label", { class: "field-label", text: "JAMB target score (out of 400)" }), target,
    el("label", { class: "field-label", text: "Your 3 subjects (English is compulsory)" }),
    el("div", { class: "mc-checks" },
      el("label", { class: "mc-check" }, el("input", { type: "checkbox", checked: "", disabled: "" }),
        el("span", { text: "English Language (compulsory)" })),
      ...checks.map((c) => c.label)),
    err, save, cancel));
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

// Start Mock: profile check, then instructions, then the motivation message, then kick off.
function openForm(ch) {
  if (!profileComplete(profile)) {
    $("mcForm").replaceChildren();
    editProfile("Complete your mock profile first, then press Start Mock again.");
    return;
  }
  showInstructions(ch);
}

function candidateCard() {
  return el("aside", { class: "mc-cand" },
    avatar("xl", profile.photo_path, profile.nickname),
    el("h4", { text: profile.full_name || "" }),
    el("p", { class: "mc-cand__n", text: `“${profile.nickname}”` }),
    el("p", { class: "mc-cand__r", text: profile.reg_no || "" }),
    el("div", { class: "mc-chips" },
      el("span", { class: "mc-chip mc-chip--fixed", text: "English Language" }),
      ...profile.subjects.map((x) => el("span", { class: "mc-chip", text: x }))));
}

function showInstructions(ch) {
  const box = $("mcForm");
  const agree = el("input", { type: "checkbox" });
  const go = el("button", { class: "btn btn--block", type: "button", text: "Start", disabled: "" });
  agree.addEventListener("change", () => { go.disabled = !agree.checked; });
  go.addEventListener("click", () => showKickoff(ch));
  const back = el("button", { class: "btn btn--alt mc-btn", type: "button", text: "Cancel" });
  back.addEventListener("click", () => box.replaceChildren());
  const item = (t) => el("li", { text: t });
  box.replaceChildren(el("div", { class: "mc-form" },
    el("h3", { text: `Round ${ch.round_no}: Instructions` }),
    el("div", { class: "mc-exam" },
      candidateCard(),
      el("div", { class: "mc-ins" },
        el("p", { class: "mc-ins__h", text: "Please read carefully before you start." }),
        el("ol", {},
          item(`You will answer 4 subjects: English Language, ${profile.subjects.join(", ")}.`),
          item(`You have ${ch.duration_minutes} minutes for the whole paper. The timer starts the moment you kick off and keeps running even if you close the page.`),
          item("Each subject carries 100 marks, however many questions it has. The total is 400, just like JAMB."),
          item("Use the ‹ and › buttons to move between questions. You can change an answer any time before you submit. Answers are saved as you go."),
          item("Press Submit when you finish. When the time is up, your paper is submitted automatically. You cannot change answers after submitting."),
          item("You can only take each round once, so keep your data on and your phone charged."),
          item("Your result and corrections are released shortly after you submit. The leaderboard ranks everyone by score, then by time.")),
        el("label", { class: "mc-check mc-agree" }, agree, el("span", { text: "I have read and understood the instructions." })),
        go, back))));
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

function showKickoff(ch) {
  const box = $("mcForm");
  const beat = el("div", { class: "mc-beat", hidden: "" });
  supabase.rpc("zot_mock_challenge_top", { p_challenge: ch.id }).then(({ data: top, error: te }) => {
    if (te || !top) return;
    const m = beatMessage(top);
    beat.replaceChildren(el("p", { class: "mc-beat__t", text: m.title }), el("p", { class: "mc-beat__s", text: m.sub }));
    beat.hidden = false;
  });
  const err = el("p", { class: "status", hidden: "" });
  const showErr = (t) => { err.textContent = t; err.hidden = false; };
  const go = el("button", { class: "btn btn--block", type: "button", text: `Kick off (${ch.duration_minutes} min) 🚀` });
  const back = el("button", { class: "btn btn--alt mc-btn", type: "button", text: "Back" });
  back.addEventListener("click", () => showInstructions(ch));
  go.addEventListener("click", async () => {
    err.hidden = true; go.disabled = true;
    const { data: res, error: e } = await supabase.rpc("zot_mock_start", {
      p_challenge: ch.id, p_full_name: profile.full_name, p_course: profile.course, p_subjects: profile.subjects,
    });
    if (e) { go.disabled = false; return showErr(`${e.message} You can change your subjects in your profile.`); }
    window.location.href = `/mock-exam.html?attempt=${res.attempt_id}`;
  });
  const target = profile.target_score != null
    ? el("p", { class: "mc-ins__h", text: `Your JAMB target is ${profile.target_score}/400. Treat this mock like the real thing.` })
    : el("p", { class: "mc-ins__h", text: "Treat this mock like the real thing." });
  box.replaceChildren(el("div", { class: "mc-form mc-kick" },
    avatar("xl", profile.photo_path, profile.nickname),
    el("h3", { text: `Ready, ${profile.nickname}?` }),
    beat, target, err, go, back));
  box.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function load() {
  const { data, error } = await supabase.rpc("zot_mock_list");
  if (error) throw error;
  rows = Array.isArray(data) ? data : [];
  offset = rows.length ? clockOffset(rows[0].server_now) : 0;
  render();
}

setInterval(() => {
  let due = false;
  for (const n of document.querySelectorAll("[data-cd]")) {
    const left = Number(n.dataset.cd) - nowMs();
    n.textContent = fmtCountdown(left);
    if (left <= 0) due = true;
  }
  if (due && !reloading) {
    reloading = true;
    load().catch(console.error).finally(() => setTimeout(() => (reloading = false), 3000));
  }
}, 1000);

(async () => {
  const user = await requireStudent(msg);
  if (!user) return;
  uid = user.id;
  try {
    const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    profileName = profile?.full_name || "";
    await load();
    await loadProfile();
    msg.hidden = true;
    body.hidden = false;
  } catch (e) {
    console.error("Mock Challenge error:", e);
    msg.textContent = "We couldn't load the Mock Challenge. Please refresh, or contact the ZOT administrator.";
  }
})();

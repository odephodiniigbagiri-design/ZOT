import { supabase } from "./supabase.js";
import "./site.js";
import "./student-dashboard.css";
import { ROUND_COUNT, scheduledStart, fmtDate, clockOffset } from "./mock-common.js";

document.body.classList.add("dash");

const app = document.getElementById("app");

app.innerHTML = `
  <main class="dash-wrap">
    <section id="dashboardMessage" class="dash-status">Loading your dashboard...</section>

    <div id="studentDetails" hidden>
      <header class="dash-hero">
        <div class="dash-hero__text">
          <p class="dash-hero__kicker">Zenith Online Tutorials</p>
          <h1>Welcome back, <span id="studentName"></span></h1>
          <p class="dash-hero__sub">Your mocks, classes and attendance in one place. Keep showing up and the results will follow.</p>
          <div class="dash-actions">
            <button class="d-btn red" id="profileButton" type="button">My profile</button>
            <button class="d-btn onDark" id="logoutButton" type="button">Sign out</button>
          </div>
          <nav class="dash-jump" aria-label="Jump to a section">
            <a href="#mockCard">Mock Challenge</a>
            <a href="#attCard">Attendance</a>
            <a href="#groupsCard">Class groups</a>
          </nav>
        </div>
        <picture class="dash-hero__pic">
          <source srcset="/images/graduates-crowd.webp" type="image/webp" />
          <img src="/images/graduates-crowd.jpg" alt="Joyful graduates in caps and gowns celebrating" width="582" height="400" decoding="async" />
        </picture>
      </header>

      <div class="dash-grid">
        <div class="col">
          <section id="payCard" class="card o-pay" hidden>
            <h2>Your payment plan</h2>
            <div id="payBody"></div>
          </section>

          <section id="mockCard" class="card mock o-mock" aria-live="polite"></section>

          <section id="attCard" class="card o-att">
            <h2>Attendance</h2>
            <div id="attendanceSummary" class="attsum"></div>
            <div id="attendanceList"></div>
          </section>
        </div>

        <div class="col">
          <section class="idcard o-id" aria-label="Your student ID">
            <div class="idtop"><img src="/zot-logo.jpg" alt="" width="40" height="40" />Zenith Tutorials</div>
            <div class="idno" id="studentZotId">—</div>
            <div class="idname" id="studentCardName"></div>
            <p class="idmail" id="studentEmail">—</p>
            <button class="d-btn onDark sm" id="copyId" type="button">Copy ID</button>
          </section>

          <section id="groupsCard" class="card o-groups">
            <h2>Join your class groups</h2>
            <div class="groups">
              <div id="familySlot" hidden></div>
              <a class="gl wa" href="https://chat.whatsapp.com/JROlSfo1OO3Gfi3No38wtr?s=cl&amp;p=a&amp;iam=2" target="_blank" rel="noopener noreferrer">
                <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4Z"/></svg></i>
                <div><b>WhatsApp group</b><span>Announcements and updates</span></div><em>Join</em>
              </a>
              <a class="gl tg" href="https://t.me/addlist/wBkNa_jIcMRjZDA0" target="_blank" rel="noopener noreferrer">
                <i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21.6 3.4 2.9 10.6c-1.3.5-1.2 1.2-.2 1.5l4.8 1.5 1.8 5.6c.2.6.1.8.7.8.5 0 .7-.2 1-.5l2.3-2.2 4.8 3.5c.9.5 1.5.2 1.7-.8l3.1-14.7c.3-1.2-.5-1.8-1.3-1.5ZM9 13.2l9.4-5.9c.4-.3.8-.1.5.2l-7.8 7-.3 3.2L9 13.2Z"/></svg></i>
                <div><b>Telegram class groups</b><span>Every subject classroom in one folder</span></div><em>Join</em>
              </a>
            </div>
          </section>

          <section id="basicCard" class="card basic o-basic" aria-label="Basic student practice">
            <div class="basic__text">
              <span class="basic__tag">For Basic students</span>
              <h2>Are you a Basic student?</h2>
              <p>Click the link to practice and secure your place in the exams.</p>
              <a class="d-btn gold" href="https://basic.prepzy.space" target="_blank" rel="noopener noreferrer">Start practising</a>
              <a class="basic__url" href="https://basic.prepzy.space" target="_blank" rel="noopener noreferrer">basic.prepzy.space</a>
            </div>
            <picture class="basic__pic">
              <source srcset="/images/basic-prep.webp" type="image/webp" />
              <img src="/images/basic-prep.jpg" alt="A hand holding a phone showing the Basic Prep practice app" width="520" height="757" loading="lazy" decoding="async" />
            </picture>
          </section>

          <section class="card o-enr">
            <h2>Your enrollments</h2>
            <div id="enrollmentList" class="lst"></div>
          </section>

          <section class="card o-ref">
            <h2>Your referral codes</h2>
            <div id="referralList" class="lst"></div>
          </section>
        </div>
      </div>
    </div>
  </main>

  <dialog id="profileDialog" class="pdialog" aria-labelledby="profileTitle">
    <div class="phead">
      <h2 id="profileTitle">My profile</h2>
      <button class="d-btn line sm" id="profileClose" type="button">Close</button>
    </div>
    <form id="profileForm" novalidate>
      <label for="pfName">Full name</label>
      <input id="pfName" type="text" maxlength="120" autocomplete="name" required />
      <label for="pfPhone">WhatsApp number</label>
      <input id="pfPhone" type="tel" inputmode="tel" autocomplete="tel" placeholder="e.g. 08012345678" required />
      <label for="pfData">Data bundle number</label>
      <input id="pfData" type="tel" inputmode="tel" placeholder="The number you use for your data bundle" />
      <label for="pfTg">Telegram number</label>
      <input id="pfTg" type="tel" inputmode="tel" placeholder="Number linked to your Telegram account" />
      <label for="pfEmail">Email (your sign-in)</label>
      <input id="pfEmail" type="email" readonly />
      <p class="phint">To change your email, contact the administrator.</p>
      <label for="pfId">ZOT ID</label>
      <input id="pfId" type="text" readonly />
      <div id="pfEnroll" class="penroll"></div>
      <div id="pfMsg" class="pnote" role="status" hidden></div>
      <button class="d-btn red" id="pfSave" type="submit">Save changes</button>
    </form>
  </dialog>
`;

const message = document.getElementById("dashboardMessage");
const details = document.getElementById("studentDetails");

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

function pill(text, tone) {
  const p = el("span", "pill", text);
  p.dataset.tone = tone;
  return p;
}

function formatZotId(id) {
  return `ZOT${String(id).padStart(5, "0")}`;
}

function showMessage(text) {
  message.textContent = text;
}

function classWhen(value) {
  return value
    ? new Date(value).toLocaleString([], {
        weekday: "short", hour: "numeric", minute: "2-digit",
      })
    : "Date not set";
}

const naira = (k) =>
  "\u20A6" + (Number(k) / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 });
const niceDate = (d) =>
  new Date(d).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

async function loadInstallments(name, zotId) {
  const card = document.getElementById("payCard");
  const body = document.getElementById("payBody");
  try {
    const { data, error } = await supabase.rpc("zot_student_installments");
    if (error) throw error;
    const plans = Array.isArray(data) ? data : [];
    if (!plans.length) return;

    const blocks = plans.map((p) => {
      const box = el("div", "pay");
      const pct = Math.min(100, Math.round((p.paid_kobo / p.total_kobo) * 100));
      box.append(el("h3", "", `${p.tutorial_name}: ${p.package_name || "Package"}`));
      const bar = el("div", "paybar");
      const fill = el("i");
      fill.style.width = pct + "%";
      bar.append(fill);
      box.append(bar);

      const stats = el("div", "paystats");
      for (const [label, val] of [
        ["Paid", naira(p.paid_kobo)],
        ["Balance", naira(p.balance_kobo)],
        ["Total", naira(p.total_kobo)],
      ]) {
        const s = el("div");
        s.append(el("span", "", label), el("b", "", val));
        stats.append(s);
      }
      box.append(stats);

      if (p.complete) {
        box.append(el("p", "paydone", "Fully paid. Thank you!"));
      } else {
        const due = new Date(p.next_due_at);
        const days = Math.ceil((due - Date.now()) / 864e5);
        const late = days < 0;
        const next = el("div", "paynext" + (late ? " late" : ""));
        next.append(
          el("b", "", `Next payment: ${naira(p.next_amount_kobo)}`),
          el(
            "span",
            "",
            late
              ? `Overdue by ${-days} day${-days === 1 ? "" : "s"} (was due ${niceDate(due)})`
              : days === 0
                ? `Due today (${niceDate(due)})`
                : `Pay before ${niceDate(due)} (${days} day${days === 1 ? "" : "s"} left)`
          )
        );
        box.append(next);

        const text =
          `Hello, I am ${name} (${zotId}). I have paid ${naira(p.next_amount_kobo)} for my ` +
          `${p.package_name || "package"} balance. My receipt is attached.`;
        const wa = el("a", "d-btn red", "Send payment receipt on WhatsApp");
        wa.href = `https://wa.me/2349128462600?text=${encodeURIComponent(text)}`;
        wa.target = "_blank";
        wa.rel = "noopener noreferrer";
        box.append(wa);
      }

      const ul = el("ul", "sched");
      for (const s of p.schedule) {
        const li = el("li", s.paid ? "ok" : "");
        li.append(
          el("span", "", `Payment ${s.no} of ${p.parts}`),
          el("span", "", naira(s.amount_kobo)),
          el("span", "", s.no === 1 && s.paid ? "Paid" : s.paid ? "Paid" : `By ${niceDate(s.due_at)}`)
        );
        ul.append(li);
      }
      box.append(ul);
      return box;
    });
    body.replaceChildren(...blocks);
    card.hidden = false;
  } catch (error) {
    console.error("ZOT installments error:", error);
  }
}

const WA_SVG =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.2 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.2-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.4.6-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.4.1.6-.1l.8-1c.2-.2.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.2.1.8-.1 1.4Z"/></svg>';

async function loadFamily() {
  const slot = document.getElementById("familySlot");
  try {
    const { data, error } = await supabase.rpc("zot_student_family");
    if (error) throw error;
    if (data?.status === "ok") {
      const a = el("a", "gl wa fam");
      a.href = data.whatsapp_url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      const ic = el("i");
      ic.innerHTML = WA_SVG;
      const txt = el("div");
      txt.append(
        el("b", "", `Your family: ${data.name}`),
        el("span", "", `${data.members} students in this family. This is your study family.`)
      );
      a.append(ic, txt, el("em", "", "Join"));
      slot.replaceChildren(a);
      slot.hidden = false;
    } else if (data?.status === "waiting") {
      const d = el("div", "gl wait");
      const txt = el("div");
      txt.append(
        el("b", "", "Your family group is coming"),
        el("span", "", "Your family group is being set up. Check back soon.")
      );
      d.append(txt);
      slot.replaceChildren(d);
      slot.hidden = false;
    }
  } catch (error) {
    console.error("ZOT family error:", error);
  }
}

const profileDialog = document.getElementById("profileDialog");
const pfMsg = document.getElementById("pfMsg");

function pfSay(text, kind) {
  pfMsg.textContent = text;
  pfMsg.dataset.kind = kind || "";
  pfMsg.hidden = !text;
}

async function openProfile() {
  pfSay("");
  profileDialog.showModal();
  try {
    const { data, error } = await supabase.rpc("zot_student_profile");
    if (error) throw error;
    document.getElementById("pfName").value = data.full_name || "";
    document.getElementById("pfPhone").value = data.phone || "";
    document.getElementById("pfData").value = data.data_bundle_number || "";
    document.getElementById("pfTg").value = data.telegram_number || "";
    document.getElementById("pfEmail").value = data.email || "";
    document.getElementById("pfId").value = formatZotId(data.zot_id);
    const box = document.getElementById("pfEnroll");
    box.replaceChildren();
    for (const e of data.enrollments || []) {
      box.append(el("p", "", `${e.tutorial}${e.package ? `: ${e.package}` : ""}`));
    }
  } catch (error) {
    console.error("ZOT profile error:", error);
    pfSay("We couldn't load your profile. Please try again.", "error");
  }
}

document.getElementById("profileClose").addEventListener("click", () => profileDialog.close());
document.getElementById("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const name = document.getElementById("pfName").value.trim();
  const phone = document.getElementById("pfPhone").value.trim();
  if (name.length < 2) return pfSay("Please enter your full name.", "error");
  if (!/^\+?[0-9]{8,15}$/.test(phone.replace(/[\s-]/g, "")))
    return pfSay("Enter a valid WhatsApp number, digits only (8 to 15 digits).", "error");
  const dataNo = document.getElementById("pfData").value.trim();
  const tgNo = document.getElementById("pfTg").value.trim();
  const okNum = (v) => !v || /^\+?[0-9]{8,15}$/.test(v.replace(/[\s-]/g, ""));
  if (!okNum(dataNo)) return pfSay("Enter a valid data bundle number, digits only.", "error");
  if (!okNum(tgNo)) return pfSay("Enter a valid Telegram number, digits only.", "error");
  const btn = document.getElementById("pfSave");
  btn.disabled = true;
  btn.textContent = "Saving…";
  const { data, error } = await supabase.rpc("zot_student_update_profile", {
    p_full_name: name,
    p_phone: phone,
    p_data_number: dataNo || null,
    p_telegram_number: tgNo || null,
  });
  btn.disabled = false;
  btn.textContent = "Save changes";
  if (error) return pfSay(error.message || "Could not save. Please try again.", "error");
  document.getElementById("studentName").textContent = data.full_name;
  document.getElementById("studentCardName").textContent = data.full_name;
  document.getElementById("pfPhone").value = data.phone;
  document.getElementById("pfData").value = data.data_bundle_number || "";
  document.getElementById("pfTg").value = data.telegram_number || "";
  pfSay("Your profile has been updated.", "ok");
});
document.getElementById("profileButton").addEventListener("click", openProfile);

let mockTimer = null;

async function loadMockCard() {
  clearInterval(mockTimer);
  const box = document.getElementById("mockCard");
  let rows = [];
  let offset = 0;
  try {
    const { data, error } = await supabase.rpc("zot_mock_list");
    if (error) throw error;
    rows = Array.isArray(data) ? data : [];
    if (rows.length) offset = clockOffset(rows[0].server_now);
  } catch (error) {
    // Mock tables not set up yet: fall back to the fixed Sunday schedule.
    console.error("ZOT mock error:", error);
  }
  const now = () => Date.now() + offset;

  let title = "Mock Challenge";
  let line = "A new mock every Sunday.";
  let target = null;
  let action = null;
  let live = null;

  for (let n = 1; n <= ROUND_COUNT; n++) {
    const ch = rows.find((r) => r.round_no === n);
    if (ch?.attempt_id && !ch.submitted_at && now() < Date.parse(ch.attempt_ends_at)) {
      title = `Round ${n} in progress`;
      line = "Your timer is running. Continue your mock.";
      action = [`/mock-exam.html?attempt=${ch.attempt_id}`, "Continue"];
      live = "In progress";
      break;
    }
    if (ch && !ch.attempt_id && now() >= Date.parse(ch.starts_at) && now() <= Date.parse(ch.closes_at)) {
      title = `Round ${n} is open now`;
      line = `${ch.duration_minutes} minutes. Start when you are ready.`;
      action = ["/mocks.html", "Start Mock"];
      live = "Live now";
      break;
    }
    const start = ch ? Date.parse(ch.starts_at) : scheduledStart(n);
    if (now() < start) {
      title = `Round ${n}`;
      if (ch) {
        line = `Starts ${fmtDate(start)}`;
        target = start;
      } else {
        line = `${fmtDate(start)}. Pending until the questions are published.`;
      }
      break;
    }
  }

  const kids = [];
  if (live) {
    const tag = el("span", "live");
    tag.append(el("i"), document.createTextNode(live));
    kids.push(tag);
  }
  kids.push(el("h2", "", title), el("p", "line", line));

  if (target) {
    const grid = el("div", "count");
    const cells = {};
    for (const [k, label] of [["d", "days"], ["h", "hours"], ["m", "min"], ["s", "sec"]]) {
      const cell = el("div");
      cells[k] = el("b", "", "0");
      cell.append(cells[k], el("span", "", label));
      grid.append(cell);
    }
    const pad = (v) => String(v).padStart(2, "0");
    const tick = () => {
      const left = Math.max(0, target - now());
      const s = Math.floor(left / 1000);
      cells.d.textContent = String(Math.floor(s / 86400));
      cells.h.textContent = pad(Math.floor((s % 86400) / 3600));
      cells.m.textContent = pad(Math.floor((s % 3600) / 60));
      cells.s.textContent = pad(s % 60);
      if (left <= 0) {
        clearInterval(mockTimer);
        loadMockCard();
      }
    };
    mockTimer = setInterval(tick, 1000);
    tick();
    kids.push(grid);
  }

  const acts = el("div", "acts");
  const main = el("a", "d-btn red", action ? action[1] : "Open Mock Challenge");
  main.href = action ? action[0] : "/mocks.html";
  acts.append(main);
  if (action) {
    const all = el("a", "d-btn onDark", "History");
    all.href = "/mocks.html";
    acts.append(all);
  }
  kids.push(acts);
  box.replaceChildren(...kids);
}

// Subjects the student offers (from their mock profile). English is always included.
// Returns null when the profile is missing or incomplete, so nothing is hidden.
async function mySubjects() {
  try {
    const { data, error } = await supabase.rpc("zot_mock_profile_get");
    if (error || !data || !Array.isArray(data.subjects) || data.subjects.length !== 3) return null;
    return new Set(["English Language", ...data.subjects]);
  } catch { return null; }
}

// Which subjects does a class name mention? ("Literature in English" must not count as English.)
const SUBJECT_WORDS = [
  ["Literature in English", /literature/],
  ["English Language", /english/],
  ["Mathematics", /\bmaths?\b|mathematics/],
  ["Physics", /physics/],
  ["Chemistry", /chemistry/],
  ["Biology", /biology/],
  ["Government", /government/],
  ["Economics", /economics/],
  ["CRS", /\bc\.?r\.?s\b|christian religious/],
];
function mentionedSubjects(record) {
  let text = `${record.tutorial_name || ""} ${record.title || ""}`.toLowerCase();
  const found = new Set();
  for (const [name, re] of SUBJECT_WORDS) {
    if (re.test(text)) {
      found.add(name);
      if (name === "Literature in English") text = text.replace(/literature( in english)?/g, " ");
    }
  }
  return found;
}
// Keep a class unless it names subjects and none of them is one the student offers.
function offeredByStudent(record, subjects) {
  const named = mentionedSubjects(record);
  if (named.size === 0) return true;
  return [...named].some((x) => subjects.has(x));
}

async function loadAttendance() {
  const list = document.getElementById("attendanceList");
  const summary = document.getElementById("attendanceSummary");
  list.replaceChildren();
  summary.replaceChildren();

  try {
    const { data, error } = await supabase.rpc("zot_student_attendance");
    if (error) throw error;

    const everything = Array.isArray(data) ? data : [];
    const mine = await mySubjects();
    const records = mine ? everything.filter((r) => offeredByStudent(r, mine)) : everything;

    if (everything.length === 0) {
      list.append(el("p", "empty", "No classes recorded yet. Your attendance will show here after your first class."));
      return;
    }
    if (records.length === 0) {
      list.append(el("p", "empty", "No classes recorded yet for your subjects. They will show here after your first class."));
      return;
    }
    if (!mine) {
      list.append(el("p", "empty", "Set up your subjects in your Mock Challenge profile to see only your own classes here."));
    }

    const held = records.filter((r) => r.status === "present" || r.status === "absent");
    const presentCount = records.filter((r) => r.status === "present").length;
    if (held.length) {
      const pct = Math.round((presentCount / held.length) * 100);
      summary.innerHTML = `
        <div class="ring" data-pct="${pct}">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle class="trk" cx="50" cy="50" r="42"></circle>
            <circle class="val" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="0 100"></circle>
          </svg><b>${pct}%</b>
        </div>
        <p><strong>Present for ${presentCount} of ${held.length} classes</strong>Keep showing up to every live class.</p>`;
    }

    const labels = {
      present: ["ok", "Present"],
      absent: ["bad", "Absent"],
      open: ["warn", "Link open: use the link from your tutor"],
      upcoming: ["", "Upcoming"],
    };

    // One collapsed block per subject. Tapping a subject reveals its classes and their status.
    const groups = new Map();
    for (const record of records) {
      const named = [...mentionedSubjects(record)];
      const key = named.length ? named[0] : "Other classes";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(record);
    }
    const order = ["English Language", ...(mine ? [...mine].filter((x) => x !== "English Language").sort() : []), "Other classes"];
    const keys = [...groups.keys()].sort((x, y) => {
      const ix = order.indexOf(x), iy = order.indexOf(y);
      return (ix < 0 ? 99 : ix) - (iy < 0 ? 99 : iy) || x.localeCompare(y);
    });

    for (const key of keys) {
      const items = groups.get(key);
      const heldHere = items.filter((r) => r.status === "present" || r.status === "absent").length;
      const presentHere = items.filter((r) => r.status === "present").length;
      const box = el("details", "subj");
      const head = el("summary", "subj__head");
      head.append(
        el("span", "subj__name", key),
        el("span", "subj__count", heldHere ? `${presentHere}/${heldHere} present` : `${items.length} class${items.length === 1 ? "" : "es"}`)
      );
      box.append(head);

      const ul = el("ul", "rows");
      for (const record of items) {
        const li = el("li", "row");
        const d = record.session_date ? new Date(record.session_date) : null;
        const when = el("div", "when");
        when.append(
          el("b", "", d ? String(d.getDate()) : "-"),
          el("span", "", d ? d.toLocaleString([], { month: "short" }) : "")
        );

        const info = el("div");
        info.append(
          el("h3", "", record.title || "Class"),
          el("p", "", `${record.tutorial_name || "Tutorial"}, ${classWhen(record.session_date)}`)
        );
        if (record.status === "present" && record.marked_at) {
          info.append(el("p", "", `Marked at ${new Date(record.marked_at).toLocaleString()}`));
        }

        const [tone, text] = labels[record.status] || ["", "Status unavailable"];
        li.append(when, info, pill(text, tone));
        ul.append(li);
      }
      box.append(ul);
      list.append(box);
    }
  } catch (error) {
    console.error("ZOT attendance error:", error);
    summary.replaceChildren();
    list.append(el("p", "empty", "We couldn't load your attendance right now."));
  }
}

async function loadDashboard() {
  try {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError) throw authError;

    if (!user) {
      showMessage("Please sign in to access your student dashboard. ");
      const loginLink = document.createElement("a");
      loginLink.href = "/student-login.html";
      loginLink.textContent = "Go to student login";
      message.append(loginLink);
      return;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, zot_id, full_name")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    if (!profile) {
      showMessage("Your student profile was not found. Please contact the ZOT administrator.");
      return;
    }

    const zotId = formatZotId(profile.zot_id);
    document.getElementById("studentName").textContent = profile.full_name;
    document.getElementById("studentCardName").textContent = profile.full_name;
    document.getElementById("studentEmail").textContent = user.email || "Not available";
    document.getElementById("studentZotId").textContent = zotId;

    const copyId = document.getElementById("copyId");
    copyId.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(zotId);
        copyId.textContent = "Copied";
      } catch {
        copyId.textContent = "Copy unavailable";
      }
      setTimeout(() => (copyId.textContent = "Copy ID"), 1800);
    });

    const { data: enrollments, error: enrollmentError } = await supabase
      .from("tutorial_enrollments")
      .select(`
        status,
        tutorials ( name ),
        tutorial_packages ( name )
      `)
      .eq("student_id", user.id);

    if (enrollmentError) throw enrollmentError;

    const enrollmentList = document.getElementById("enrollmentList");
    enrollmentList.replaceChildren();

    if (!enrollments || enrollments.length === 0) {
      enrollmentList.append(el("p", "empty", "No enrollments yet. Send your payment receipt to get enrolled."));
    } else {
      const statusLabels = {
        approved: ["ok", "Confirmed"],
        awaiting_payment: ["warn", "Awaiting payment"],
        payment_pending_review: ["warn", "Payment under review"],
        rejected: ["bad", "Not approved"],
        cancelled: ["bad", "Cancelled"],
      };
      for (const enrollment of enrollments) {
        const card = el("article");
        const info = el("div");
        info.append(
          el("h3", "", enrollment.tutorials?.name || "Tutorial"),
          el("p", "", `Package: ${enrollment.tutorial_packages?.name || "Not specified"}`)
        );
        const [tone, text] = statusLabels[enrollment.status] || ["", "Status unavailable"];
        card.append(info, pill(text, tone));
        enrollmentList.append(card);
      }
    }

    const { data: referralCodes, error: referralError } = await supabase
      .from("referral_codes")
      .select(`
        id,
        code,
        tutorial_id,
        referrals ( id )
      `)
      .eq("owner_id", user.id);
    if (referralError) throw referralError;

    const referralList = document.getElementById("referralList");
    referralList.replaceChildren();

    if (!referralCodes || referralCodes.length === 0) {
      referralList.append(el("p", "empty", "No referral codes yet."));
    } else {
      for (const referral of referralCodes) {
        const item = el("article");
        const info = el("div");
        info.append(
          el("div", "code", referral.code),
          el("p", "", `People referred: ${referral.referrals?.length ?? 0}`)
        );

        const copyButton = el("button", "d-btn line sm", "Copy code");
        copyButton.type = "button";
        copyButton.addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(referral.code);
            copyButton.textContent = "Copied!";
          } catch {
            copyButton.textContent = "Copy unavailable";
          }
        });

        item.append(info, copyButton);
        referralList.append(item);
      }
    }

    await loadAttendance();
    await loadMockCard();
    await loadInstallments(profile.full_name, zotId);
    await loadFamily();

    message.hidden = true;
    details.hidden = false;

    // Fill the attendance ring after the page is visible so it animates.
    const ring = document.querySelector(".ring .val");
    if (ring) {
      const pct = document.querySelector(".ring").dataset.pct;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => ring.setAttribute("stroke-dasharray", `${pct} 100`))
      );
    }
  } catch (error) {
    console.error("ZOT dashboard error:", error);
    showMessage(
      "We couldn't load your dashboard. Please refresh the page or contact the ZOT administrator."
    );
  }
}

document.getElementById("logoutButton").addEventListener("click", async () => {
  const { error } = await supabase.auth.signOut();

  if (error) {
    showMessage("Sign out failed. Please try again.");
    message.hidden = false;
    return;
  }

  window.location.href = "/student-login.html";
});

loadDashboard();

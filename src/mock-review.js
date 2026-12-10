import "./site.js";
import "./mock.css";
import { supabase } from "./supabase.js";
import { el, fmtCountdown, fmtDuration, clockOffset, requireStudent, mockImageUrl, explainUrl } from "./mock-common.js";

const app = document.getElementById("app");
const attemptId = new URLSearchParams(location.search).get("attempt");

document.body.classList.add("mc-body");
app.innerHTML = `
  <main class="mcx">
    <section id="rvMsg" class="status">Loading…</section>
    <section id="rvBody" class="mcx-body" hidden></section>
  </main>`;
const msg = document.getElementById("rvMsg");
const body = document.getElementById("rvBody");

const back = () => el("a", { class: "btn btn--alt mc-btn", href: "/mocks.html", text: "Back to Mock Challenge" });

function waiting(r) {
  const offset = clockOffset(r.server_now);
  const at = Date.parse(r.results_at);
  const big = el("p", { class: "mc-big", text: fmtCountdown(at - (Date.now() + offset)) });
  body.replaceChildren(
    el("h1", { text: "Mock submitted ✓" }),
    el("p", { class: "lede", text: `${r.title}: your answers are in. Your score, corrections and the leaderboard open in:` }),
    el("div", { class: "mc-hero" }, big),
    el("p", { class: "lede", text: "You can close this page. Your results will be waiting in My history." }),
    back());
  body.hidden = false; msg.hidden = true;
  const id = setInterval(() => {
    const left = at - (Date.now() + offset);
    big.textContent = fmtCountdown(left);
    if (left <= 0) { clearInterval(id); load(); }
  }, 1000);
}

function reviewList(r, filter) {
  const box = el("div", { class: "mc-list mc-list--cards" });
  let n = 0;
  const bySubject = {};
  for (const q of r.questions) {
    bySubject[q.subject] = (bySubject[q.subject] || 0) + 1;
    if (filter !== "All" && q.subject !== filter) continue;
    n++;
    const status = !q.chosen ? "skipped" : q.chosen === q.correct ? "right" : "wrong";
    const label = { right: "Correct", wrong: "Wrong", skipped: "Skipped" }[status];
    const card = el("article", { class: "mc-q", "data-s": status },
      el("div", { class: "mc-q__chips" },
        el("span", { class: "mc-chip", text: `${q.subject} \u00b7 Question ${bySubject[q.subject]}` }),
        el("span", { class: `mc-chip mc-chip--${status}`, text: label })),
      el("p", { class: "mc-q__t", text: q.question }));
    if (q.image_path) card.append(el("img", { class: "mc-q__img", src: mockImageUrl(q.image_path), alt: "Picture for this question", loading: "lazy" }));
    const opts = el("div", { class: "rv-opts" });
    for (const k of ["A", "B", "C", "D"]) {
      const isC = k === q.correct;
      const isW = k === q.chosen && !isC;
      opts.append(el("div", { class: "rv-opt" + (isC ? " is-correct" : "") + (isW ? " is-wrong" : "") },
        el("b", { text: k }), el("span", { class: "rv-mark", text: isC ? "\u2713" : isW ? "\u2717" : "" }),
        el("span", { class: "rv-opt__t", text: q.options[k] })));
    }
    card.append(opts);
    if (status === "skipped") card.append(el("p", { class: "mc-q__a", "data-s": "skipped", text: "You did not answer this question." }));
    if (q.explanation) card.append(el("div", { class: "rv-exp" }, el("h5", { text: "Explanation" }), el("p", { text: q.explanation })));
    const more = el("div", { class: "mc-q__x" },
      el("a", { class: "mc-explain", href: explainUrl(q), target: "_blank", rel: "noopener noreferrer", text: q.explanation ? "More on Google" : "Explanation" }));
    if (q.image_path) more.append(el("small", { text: "This question has a picture that Google cannot see. Add a short description of it to the search if you need to." }));
    card.append(more);
    box.append(card);
  }
  if (!n) box.textContent = "No questions.";
  return box;
}

async function leaderboardView(r) {
  const holder = el("div", {}, el("p", { class: "status", text: "Loading leaderboard…" }));
  supabase.rpc("zot_mock_leaderboard", { p_challenge: r.challenge_id }).then(({ data, error }) => {
    if (error) { holder.replaceChildren(el("p", { class: "status", text: error.message })); return; }
    const rows = Array.isArray(data) ? data : [];
    const subs = (x) => (x.subjects || []).map((s) => s.replace("Mathematics", "Maths")).join(", ");
    const parts = [el("p", { class: "lede", text: `${rows.length} student${rows.length === 1 ? "" : "s"} \u00b7 ranked by score, then speed. Scores are out of 400.` })];

    if (rows.length >= 3) {
      const pod = el("div", { class: "lb-podium" });
      for (const x of [rows[1], rows[0], rows[2]]) {
        pod.append(el("div", { class: `lb-pod lb-pod--${x.rank}${x.is_me ? " is-me" : ""}` },
          el("span", { class: `lb-rank lb-rank--${x.rank <= 3 ? x.rank : "n"}`, text: String(x.rank) }),
          el("strong", { class: "lb-pod__n", text: x.full_name }),
          el("small", { text: x.course }),
          el("span", { class: "lb-pod__s", text: String(x.score) })));
      }
      parts.push(pod);
    }

    const table = el("table", { class: "mc-table lb-table" });
    table.append(el("thead", {}, el("tr", {}, ...["Rank", "Student", "Track", "Score"].map((h) => el("th", { text: h })))));
    const tb = el("tbody");
    for (const x of rows) {
      const who = el("td", {}, el("strong", { text: x.full_name }), el("small", { text: `${x.course} \u00b7 ${subs(x)}` }));
      const bar = el("div", { class: "lb-bar" }, Object.assign(el("i"), { style: `width:${Math.min(100, (x.score / 400) * 100)}%` }));
      tb.append(el("tr", { class: x.is_me ? "is-me" : "" },
        el("td", {}, el("span", { class: `lb-rank lb-rank--${x.rank <= 3 ? x.rank : "n"}`, text: String(x.rank) })),
        who, el("td", { text: x.track }),
        el("td", { class: "lb-score" }, el("strong", { text: String(x.score) }), bar)));
    }
    table.append(tb);
    parts.push(el("div", { class: "mc-table-wrap" }, table));
    holder.replaceChildren(...parts);
  });
  return holder;
}

function results(r) {
  const head = el("div", { class: "mc-score" },
    el("p", { class: "mc-score__k", text: r.title }),
    el("p", { class: "mc-score__n", text: `${r.score}/${r.out_of}` }),
    el("div", { class: "mc-stats" },
      el("span", { class: "mc-stat", text: `Rank #${r.rank} of ${r.participants}` }),
      el("span", { class: "mc-stat", text: `${r.correct_count} correct` }),
      el("span", { class: "mc-stat", text: fmtDuration(r.time_taken_seconds) })),
    el("p", { class: "mc-score__s", text: `${r.full_name} \u00b7 ${r.course} \u00b7 ${r.track}` }));

  const subj = el("div", { class: "mc-bars" });
  for (const [s, v] of Object.entries(r.subject_scores || {})) {
    subj.append(el("div", { class: "mc-bar" },
      el("span", { text: `${s} (${v.correct}/${v.total})` }),
      el("div", { class: "mc-bar__track" }, Object.assign(el("div", { class: "mc-bar__fill" }), { style: `width:${v.score}%` })),
      el("strong", { text: String(v.score) })));
  }

  const tabs = el("div", { class: "mc-tabs" });
  const view = el("div");
  const filters = ["Leaderboard", "All", ...Object.keys(r.subject_scores || {})];
  const show = async (f) => {
    for (const b of tabs.children) b.classList.toggle("is-on", b.dataset.f === f);
    view.replaceChildren(f === "Leaderboard" ? await leaderboardView(r) : reviewList(r, f));
  };
  for (const f of filters) {
    const b = el("button", { type: "button", class: "mc-tab", text: f === "All" ? "All answers" : f });
    b.dataset.f = f;
    b.addEventListener("click", () => show(f));
    tabs.append(b);
  }
  body.replaceChildren(head, subj, el("h3", { class: "section-title", text: "Leaderboard and corrections" }), tabs, view, back());
  body.hidden = false; msg.hidden = true;
  show("Leaderboard");
}

async function load() {
  const { data, error } = await supabase.rpc("zot_mock_result", { p_attempt: attemptId });
  if (error) {
    if (/in progress/i.test(error.message)) return window.location.replace(`/mock-exam.html?attempt=${attemptId}`);
    msg.textContent = error.message; return;
  }
  data.released ? results(data) : waiting(data);
}

(async () => {
  if (!attemptId) { msg.textContent = "No mock selected."; return; }
  const user = await requireStudent(msg);
  if (user) load().catch((e) => { console.error(e); msg.textContent = "We couldn't load your results. Please refresh."; });
})();

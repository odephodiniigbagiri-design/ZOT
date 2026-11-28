import "./receipt.css";
import { normalizeWhatsapp } from "./phone.js";

export { normalizeWhatsapp };

const BUCKET = "payment-receipts";
const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};
const ADMIN_WA = "2349128462600";

// ---- Affiliate referral link: remember ?ref=CODE for 30 days -------------
const REF_KEY = "zot_ref";
const REF_DAYS = 30;
function captureRef() {
  try {
    const raw = new URLSearchParams(location.search).get("ref");
    if (raw && /^[A-Za-z0-9]{4,16}$/.test(raw)) {
      localStorage.setItem(
        REF_KEY,
        JSON.stringify({ code: raw.toUpperCase(), ts: Date.now() })
      );
    }
  } catch {
    /* storage blocked */
  }
}
function savedRef() {
  try {
    const v = JSON.parse(localStorage.getItem(REF_KEY) || "null");
    if (
      v &&
      /^[A-Z0-9]{4,16}$/.test(v.code) &&
      Date.now() - v.ts < REF_DAYS * 864e5
    )
      return v.code;
  } catch {
    /* ignore */
  }
  return null;
}
captureRef();

const naira = (kobo) =>
  "₦" +
  (Number(kobo) / 100).toLocaleString("en-NG", { maximumFractionDigits: 2 });

let dialog,
  form,
  msg,
  planSelect,
  planHint,
  submitBtn,
  supabase,
  plans = new Map();
let plansLoaded = false;
let submitted = false;

function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids);
  return n;
}

function field(label, id, control) {
  return el(
    "div",
    { class: "rcpt-field" },
    el("label", { for: id, text: label }),
    control
  );
}

function build() {
  planSelect = el("select", { id: "rcptPlan", required: "" });
  planSelect.append(el("option", { value: "", text: "Loading plans…" }));

  msg = el("p", { class: "rcpt-msg", role: "status", "aria-live": "polite" });
  submitBtn = el("button", {
    class: "btn red",
    type: "submit",
    text: "Send receipt to admin",
  });

  form = el(
    "form",
    { novalidate: "" },
    field(
      "Full name",
      "rcptName",
      el("input", {
        id: "rcptName",
        type: "text",
        autocomplete: "name",
        maxlength: "120",
        required: "",
      })
    ),
    field(
      "WhatsApp number",
      "rcptWa",
      el("input", {
        id: "rcptWa",
        type: "tel",
        autocomplete: "tel",
        maxlength: "20",
        required: "",
        placeholder: "e.g. 08012345678",
      })
    ),
    field(
      "Data bundle number",
      "rcptData",
      el("input", {
        id: "rcptData",
        type: "tel",
        autocomplete: "tel",
        maxlength: "20",
        required: "",
        placeholder: "Number to receive data bundles",
      })
    ),
    field(
      "Telegram number",
      "rcptTelegram",
      el("input", {
        id: "rcptTelegram",
        type: "tel",
        autocomplete: "tel",
        maxlength: "20",
        required: "",
        placeholder: "Number linked to your Telegram account",
      })
    ),
    field(
      "Email address",
      "rcptEmail",
      el("input", {
        id: "rcptEmail",
        type: "email",
        autocomplete: "email",
        maxlength: "254",
        required: "",
        placeholder: "Used to verify your registration",
      })
    ),
    field("Plan you paid for", "rcptPlan", planSelect),
    (planHint = el("p", { class: "rcpt-hint" })),
    field(
      "Payment receipt (photo or PDF, max 5 MB)",
      "rcptFile",
      el("input", {
        id: "rcptFile",
        type: "file",
        accept: "image/jpeg,image/png,image/webp,application/pdf",
        required: "",
      })
    ),
    el(
      "div",
      { class: "rcpt-hp", "aria-hidden": "true" },
      el("label", { for: "rcptWeb", text: "Leave this empty" }),
      el("input", {
        id: "rcptWeb",
        type: "text",
        tabindex: "-1",
        autocomplete: "off",
      })
    ),
    submitBtn,
    msg
  );

  const close = el("button", {
    class: "rcpt-x",
    type: "button",
    "aria-label": "Close",
    text: "×",
  });
  close.addEventListener("click", () => dialog.close());

  dialog = el(
    "dialog",
    { class: "rcpt", "aria-labelledby": "rcptTitle" },
    el(
      "div",
      { class: "rcpt-card" },
      close,
      el("h2", { id: "rcptTitle", text: "Send receipt to admin" }),
      el("p", {
        class: "rcpt-lede",
        text: "Already paid? Fill this in and attach your receipt. Once the admin confirms the payment, your registration link is sent to your WhatsApp.",
      }),
      form
    )
  );
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => {
    if (!submitted) return;
    // After a successful send, start fresh next time the form is opened.
    dialog.remove();
    dialog = null;
    plansLoaded = false;
    submitted = false;
  });
  document.body.append(dialog);
  form.addEventListener("submit", onSubmit);
  form.addEventListener("input", () => {
    if (!submitBtn.disabled) say("");
  });
}

function say(text, kind = "") {
  msg.textContent = text;
  msg.className = "rcpt-msg" + (kind ? " " + kind : "");
}

function fallbackNote() {
  msg.append(" Or send your receipt directly on WhatsApp: ");
  const a = el("a", {
    href: `https://wa.me/${ADMIN_WA}`,
    target: "_blank",
    rel: "noopener",
    text: "chat with admin",
  });
  msg.append(a, ".");
}

async function getClient() {
  if (!supabase) ({ supabase } = await import("./supabase.js"));
  return supabase;
}

async function fetchPlans(sb) {
  // 1) Preferred: one function call that works for any visitor.
  const rpc = await sb.rpc("zot_public_plans");
  if (!rpc.error && Array.isArray(rpc.data))
    return { plans: rpc.data, via: "rpc" };
  if (rpc.error)
    console.warn("zot_public_plans failed, trying tables:", rpc.error);

  // 2) Fallback: read the tables directly.
  const [t, p] = await Promise.all([
    sb.from("tutorials").select("id, name, exam_year").eq("is_active", true),
    sb
      .from("tutorial_packages")
      .select("id, tutorial_id, name, access_months, price_kobo")
      .eq("is_active", true)
      .order("price_kobo", { ascending: true }),
  ]);
  if (t.error || p.error) {
    const e = new Error((t.error || p.error).message);
    e.code =
      (t.error || p.error).code || (rpc.error && rpc.error.code) || "load";
    throw e;
  }
  const tuts = new Map((t.data || []).map((x) => [String(x.id), x]));
  const plans = (p.data || [])
    .filter((x) => tuts.has(String(x.tutorial_id)))
    .map((x) => ({
      package_id: String(x.id),
      package_name: x.name,
      tutorial_id: String(x.tutorial_id),
      tutorial_name: tuts.get(String(x.tutorial_id)).name,
      access_months: x.access_months,
      price_kobo: x.price_kobo,
    }));
  return { plans, via: "tables" };
}

async function loadPlans() {
  if (plansLoaded) return;
  planSelect.replaceChildren(
    el("option", { value: "", text: "Loading plans…" })
  );
  try {
    const sb = await getClient();
    const { plans: list } = await fetchPlans(sb);

    if (!list.length) {
      planSelect.replaceChildren(
        el("option", { value: "", text: "No plans open yet" })
      );
      say(
        "No plans are open for enrolment yet. Please contact the admin.",
        "err"
      );
      fallbackNote();
      console.error(
        "No active plans: activate a tutorial AND at least one of its packages in the admin dashboard."
      );
      return;
    }

    planSelect.replaceChildren(
      el("option", { value: "", text: "Choose your plan" })
    );
    plans = new Map();
    for (const x of list) {
      plans.set(String(x.package_id), {
        tutorial_id: String(x.tutorial_id),
        package_id: String(x.package_id),
        parts: 1,
      });
      const months = `${x.access_months} month${ x.access_months === 1 ? "" : "s" }`;
      planSelect.append(
        el("option", {
          value: String(x.package_id),
          text: `${x.tutorial_name} · ${x.package_name} · ${naira( x.price_kobo )} (${months})`,
        })
      );
      const parts = Number(x.installment_parts || 1);
      if (parts > 1) {
        const first = Math.ceil(Number(x.price_kobo) / parts / 100) * 100;
        const days = Math.round(((Number(x.access_months) || 1) * 30) / parts);
        const key = `${x.package_id}|${parts}`;
        plans.set(key, {
          tutorial_id: String(x.tutorial_id),
          package_id: String(x.package_id),
          parts,
          hint: `Pay ${naira(first)} to the bank now and attach that receipt. The balance of ${naira(Number(x.price_kobo) - first)} is paid in ${parts - 1} more payment${parts - 1 === 1 ? "" : "s"}, about every ${days} days.`,
        });
        planSelect.append(
          el("option", {
            value: key,
            text: `${x.tutorial_name} · ${x.package_name} · pay in ${parts} parts, first payment ${naira(first)}`,
          })
        );
      }
    }
    planSelect.addEventListener("change", () => {
      const p = plans.get(planSelect.value);
      planHint.textContent = p && p.hint ? p.hint : "";
    });
    plansLoaded = true;
    say("");
  } catch (err) {
    console.error("Could not load plans:", err);
    planSelect.replaceChildren(
      el("option", { value: "", text: "Plans unavailable" })
    );
    say(
      `We couldn't load the plans right now. Please refresh and try again. (ref: ${ err.code || "network" })`,
      "err"
    );
    fallbackNote();
  }
}

async function onSubmit(e) {
  e.preventDefault();
  if (form.querySelector("#rcptWeb").value) return; // honeypot: bots fill this in

  const name = form.querySelector("#rcptName").value.trim();
  const wa = normalizeWhatsapp(form.querySelector("#rcptWa").value);
  const dataBundle = normalizeWhatsapp(form.querySelector("#rcptData").value);
  const telegram = normalizeWhatsapp(form.querySelector("#rcptTelegram").value);
  const email = form.querySelector("#rcptEmail").value.trim().toLowerCase();
  const plan = plans.get(planSelect.value);
  const file = form.querySelector("#rcptFile").files[0];

  if (name.length < 2) return say("Please enter your full name.", "err");
  if (!/^\d{10,15}$/.test(wa))
    return say("Enter a valid WhatsApp number, e.g. 08012345678.", "err");
  if (!/^\d{10,15}$/.test(dataBundle))
    return say("Enter a valid data bundle number.", "err");
  if (!/^\d{10,15}$/.test(telegram))
    return say("Enter a valid Telegram number.", "err");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))
    return say("Enter a valid email address.", "err");
  if (!plan) return say("Choose the plan you paid for.", "err");
  if (!file) return say("Attach your payment receipt.", "err");
  if (!TYPES[file.type])
    return say("The receipt must be a JPG, PNG, WebP or PDF file.", "err");
  if (file.size > MAX_BYTES)
    return say(
      "The receipt is larger than 5 MB. Please send a smaller photo.",
      "err"
    );

  submitBtn.disabled = true;
  submitBtn.textContent = "Sending…";
  say("Uploading your receipt…");

  try {
    const sb = await getClient();
    const id = crypto.randomUUID();
    const path = `${id}/receipt.${TYPES[file.type]}`;

    const up = await sb.storage
      .from(BUCKET)
      .upload(path, file, { contentType: file.type, upsert: false });
    if (up.error) throw up.error;

    const ins = await sb.from("payment_submissions").insert({
      id,
      full_name: name,
      email,
      whatsapp_number: wa,
      data_bundle_number: dataBundle,
      telegram_number: telegram,
      tutorial_id: plan.tutorial_id,
      package_id: plan.package_id,
      ...(plan.parts > 1 ? { installment_parts: plan.parts } : {}),
      receipt_path: path,
      ...(savedRef() ? { affiliate_code: savedRef() } : {}),
    });
    if (ins.error) throw ins.error;

    submitted = true;
    form.replaceChildren(
      el(
        "div",
        { class: "rcpt-done" },
        el("h3", { text: "Receipt sent ✓" }),
        el("p", {
          text: `The admin will confirm your payment and send your registration link to WhatsApp (+${wa}). Please keep an eye on WhatsApp.`,
        })
      ),
      Object.assign(
        el("button", { class: "btn", type: "button", text: "Close" }),
        {
          onclick: () => dialog.close(),
        }
      )
    );
  } catch (err) {
    console.error("Receipt submission failed:", err);
    say(
      "We couldn't send your receipt. Please check your connection and try again.",
      "err"
    );
    fallbackNote();
    submitBtn.disabled = false;
    submitBtn.textContent = "Send receipt to admin";
  }
}

function open() {
  if (!dialog) build();
  if (!dialog.open) dialog.showModal();
  loadPlans();
}

document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-open-receipt]");
  if (!trigger) return;
  e.preventDefault();
  open();
});

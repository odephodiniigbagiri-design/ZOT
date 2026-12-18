import './style.css';
import './register.css';
import { supabase, configOk } from './supabase.js';
import { normalizePhone } from './phone.js';

const WA_ADMIN = '2347017840583';
const MAX_BYTES = 5 * 1024 * 1024;
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'application/pdf': 'pdf' };
const MODE_NAME = { online: 'Online', physical: 'Online + Physical' };
// Used only if the plans cannot be loaded; ids must match the rows in 01-payments.sql
let plans = [
  { id: 'online-1m', mode: 'online', months: 1, price_kobo: 400000 },
  { id: 'online-4m', mode: 'online', months: 4, price_kobo: 1400000 },
  { id: 'physical-1m', mode: 'physical', months: 1, price_kobo: 600000 },
  { id: 'physical-4m', mode: 'physical', months: 4, price_kobo: 2100000 },
];

const uuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)));
const $ = (id) => document.getElementById(id);
const form = $('regForm'), msg = $('msg'), btn = $('submit');
const naira = (k) => '₦' + (k / 100).toLocaleString('en-NG');
const mode = () => form.mode.value;
const months = () => Number(form.months.value);
const current = () => plans.find((p) => p.mode === mode() && p.months === months());
const say = (t, k = '') => { msg.textContent = t; msg.className = 'msg ' + k; };

function paint() {
  const m1 = plans.find((p) => p.mode === mode() && p.months === 1);
  const m4 = plans.find((p) => p.mode === mode() && p.months === 4);
  if (m1) $('p1').textContent = `Monthly · ${naira(m1.price_kobo)}`;
  if (m4) {
    $('p4').textContent = `4 months · ${naira(m4.price_kobo)}`;
    const save = m1 ? m1.price_kobo * 4 - m4.price_kobo : 0;
    $('save4').textContent = save > 0 ? `Save ${naira(save)}` : 'Pay once';
    $('save4').classList.toggle('save', save > 0);
  }
  const p = current();
  $('amount').textContent = p ? naira(p.price_kobo) : '—';
}

const isNetwork = (e) => /fetch|network|load failed|timeout|abort/i.test(String(e?.message || e));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function withRetry(fn, onRetry, tries = 3) {
  let last;
  for (let i = 1; i <= tries; i++) {
    try { return await fn(); } catch (e) {
      last = e;
      if (!isNetwork(e) || i === tries) throw e;
      onRetry(i + 1, tries); await sleep(1500 * i);
    }
  }
  throw last;
}
// Phone photos are often 3-5 MB. Shrinking them makes uploads fast and reliable on weak networks.
async function shrink(file) {
  if (!file.type.startsWith('image/')) return { blob: file, type: file.type, ext: EXT[file.type] };
  try {
    const bmp = await createImageBitmap(file), k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
    if (blob && blob.size < file.size) return { blob, type: 'image/jpeg', ext: 'jpg' };
  } catch { /* keep the original file */ }
  return { blob: file, type: file.type, ext: EXT[file.type] };
}
async function loadPlans() {
  try {
    const { data, error } = await supabase.rpc('sb_public_plans');
    if (!error && Array.isArray(data) && data.length) plans = data;
    if (error && isNetwork(error)) throw error;
  } catch (e) {
    if (isNetwork(e)) say('We are having trouble reaching our server. Check your internet. You can still fill the form and we will retry when you send.', 'err');
  }
  paint();
}

const wanted = new URLSearchParams(location.search).get('plan');
if (wanted === 'physical' || wanted === 'online') form.mode.value = wanted;
form.addEventListener('change', paint);
paint();
loadPlans();

$('copy').addEventListener('click', async (e) => {
  const b = e.currentTarget;
  try { await navigator.clipboard.writeText($('acctNo').textContent); b.textContent = 'Copied'; } catch { b.textContent = 'Failed'; }
  setTimeout(() => (b.textContent = 'Copy'), 1800);
});

function invalid(el, text) {
  el.setAttribute('aria-invalid', 'true');
  el.focus();
  say(text, 'err');
  return false;
}

function check() {
  form.querySelectorAll('[aria-invalid]').forEach((i) => i.removeAttribute('aria-invalid'));
  const name = $('name').value.trim(), email = $('email').value.trim(), file = $('file').files[0];
  if (name.length < 2) return invalid($('name'), 'Please enter your full name.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return invalid($('email'), 'Please enter a valid email address.');
  if (!normalizePhone($('wa').value)) return invalid($('wa'), 'Enter a valid Nigerian WhatsApp number, e.g. 08012345678.');
  if (!normalizePhone($('tg').value)) return invalid($('tg'), 'Enter the valid Nigerian number linked to your Telegram.');
  if (!file) return invalid($('file'), 'Please attach your payment receipt.');
  if (!EXT[file.type]) return invalid($('file'), 'Receipt must be a JPG, PNG, WEBP or PDF file.');
  if (file.size > MAX_BYTES) return invalid($('file'), 'That file is over 5 MB. Please upload a smaller one.');
  return true;
}

function success(p, name) {
  const text = `Hello, I am ${name}. I just submitted my payment receipt for ${MODE_NAME[p.mode]} (${p.months === 1 ? 'monthly' : '4 months'}, ${naira(p.price_kobo)}).`;
  $('card').innerHTML = `<div class="done">
    <div class="tick">✓</div><h2>Receipt received</h2>
    <p>We will confirm your payment shortly. Once approved, your activation link will be sent to your WhatsApp number.</p>
    <a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/${WA_ADMIN}?text=${encodeURIComponent(text)}">Notify us on WhatsApp</a>
    <p class="ref">Please do not pay again while you wait.</p></div>`;
  scrollTo({ top: 0, behavior: 'smooth' });
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if ($('web').value) return; // honeypot
  say('');
  if (!check()) return;
  const p = current();
  if (!p) return say('Please choose a package.', 'err');
  if (!configOk) return say('The site is not connected to its database yet. Please WhatsApp us your receipt instead.', 'err');

  btn.disabled = true; btn.textContent = 'Preparing receipt…';
  const original = $('file').files[0];
  const retryNote = (n, t) => { btn.textContent = `Retrying (${n}/${t})…`; say('Weak connection. Trying again…'); };
  try {
    const id = uuid();
    const f = await shrink(original);
    const path = `${id}/receipt.${f.ext}`;
    btn.textContent = 'Uploading…';
    await withRetry(async () => {
      const up = await supabase.storage.from('payment-receipts').upload(path, f.blob, { contentType: f.type });
      if (up.error && !/already exists|duplicate/i.test(up.error.message)) throw up.error;
    }, retryNote);
    const row = {
      id, full_name: $('name').value.trim(), email: $('email').value.trim().toLowerCase(),
      whatsapp_number: normalizePhone($('wa').value), telegram_number: normalizePhone($('tg').value),
      plan_id: p.id, receipt_path: path,
    };
    btn.textContent = 'Saving…';
    await withRetry(async () => {
      const ins = await supabase.from('payment_submissions').insert(row);
      if (ins.error && ins.error.code !== '23505') throw ins.error;   // 23505 = already saved by a previous try
    }, retryNote);
    success(p, row.full_name);
  } catch (err) {
    console.error(err);
    const offline = isNetwork(err);
    say(offline ? 'We could not reach the server. Your connection may be weak or blocked. Tap Send receipt again, try another browser (like Chrome) or network, or send your receipt on WhatsApp.'
      : 'Something went wrong sending your receipt. Please try again, or send it to us on WhatsApp.', 'err');
    if (!$('fb')) {
      const txt = `Hello, I could not upload my receipt on the website. Name: ${$('name').value.trim()}. Package: ${MODE_NAME[p.mode]} (${p.months === 1 ? 'monthly' : '4 months'}). I am sending my receipt screenshot here.`;
      msg.insertAdjacentHTML('afterend', `<a id="fb" class="btn ghost block" style="margin-top:.8rem" target="_blank" rel="noopener" href="https://wa.me/${WA_ADMIN}?text=${encodeURIComponent(txt)}">Send my receipt on WhatsApp instead</a>`);
    }
    btn.disabled = false; btn.textContent = 'Send receipt';
  }
});

// Returning students: prefill their details so they can renew in one step
(async () => {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return;
    const { data: me } = await supabase.from('students').select('*').eq('user_id', session.user.id).maybeSingle();
    if (!me) return;
    $('name').value = me.full_name; $('email').value = me.email; $('email').readOnly = true;
    $('wa').value = '0' + me.whatsapp_number.replace(/^234/, ''); $('tg').value = '0' + me.telegram_number.replace(/^234/, '');
    document.querySelector('.reg-side h1').textContent = 'Renew your access';
    document.querySelector('.reg-side .pill').textContent = 'Renewal';
  } catch { /* not signed in: normal registration */ }
})();

/* Smart Chef UI -> SmartChef backend (/api/...) */
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const B = (window.SC_API_URL || '').replace(/\/$/, '') || (LOCAL && location.port !== '5000' ? 'http://localhost:5000' : '');
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const L = (k, d) => { try { return JSON.parse(localStorage.getItem('sc_' + k)) ?? d } catch { return d } }, W = (k, v) => localStorage.setItem('sc_' + k, JSON.stringify(v));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(e._t); e._t = setTimeout(() => e.classList.remove('on'), 2400) };
/* ---- vegetarian-only mode ---- */
const ALLOW_EGGS = false; // set to true if you want egg dishes to be allowed
const NONVEG = new RegExp('\\b(chicken|beef|mutton|lamb|goat|pork|bacon|ham|sausages?|salami|pepperoni|fish|salmon|tuna|cod|prawns?|shrimps?|crab|lobster|squid|anchov\\w*|turkey|duck|meat|meatballs?|mince|steak|oysters?|mussels?|clams?|gelatin|lard' + (ALLOW_EGGS ? '' : '|eggs?|omelet+e?') + ')\\b', 'i');
const isVeg = r => !NONVEG.test([r.name, ...(r.ingredients || []).map(i => typeof i == 'string' ? i : i.name)].join(' | '));
const veg = l => (l || []).filter(isVeg);
const VEGMSG = '🌱 No vegetarian recipes found. Smart Chef shows only vegetarian dishes, so try paneer, dal, pasta or a veg curry.';
let user = L('user', null), token = localStorage.getItem('token'), favs = [], cur = null, guide = null, gi = 0, signup = false, ings = L('ing', []);

async function api(path, { method = 'GET', body, form } = {}) {
  const h = {}; if (token) h.Authorization = 'Bearer ' + token; if (body) h['Content-Type'] = 'application/json';
  let r; try { r = await fetch(B + '/api' + path, { method, headers: h, body: form || (body && JSON.stringify(body)) }) } catch { throw new Error(B ? 'Cannot reach the server at ' + B + '. Is the backend running?' : 'Cannot reach the server.') }
  let j = {}; try { j = await r.json() } catch { if (!r.ok && !B && !LOCAL) throw new Error('Backend not connected. Set SC_API_URL in config.js.') }
  if (r.status == 401 && token) logout(true); if (!r.ok) throw new Error(j.message || 'Request failed (' + r.status + ')'); return j
}
const safe = async (f, fb = []) => { try { return await f() } catch (e) { toast(e.message); return fb } };

/* ---------- real dish photos (GET /recipes/photo) ---------- */
const mem = {};
async function photoUrl(r) {
  const k = String(r.name); if (mem[k] !== undefined) return mem[k];
  mem[k] = (async () => {
    try { const u = (await api(`/recipes/photo?name=${encodeURIComponent(r.name)}&type=${encodeURIComponent(r.meal_type || r.cuisine || '')}`)).url; if (u) return u } catch { }
    try { const j = await (await fetch('https://www.themealdb.com/api/json/v1/1/search.php?s=' + encodeURIComponent(r.name))).json(); return (j.meals || []).find(m => !['Beef', 'Chicken', 'Lamb', 'Pork', 'Seafood', 'Goat'].includes(m.strCategory) && !NONVEG.test(m.strMeal))?.strMealThumb || null } catch { return null }
  })(); return mem[k]
}
const hydrate = () => $$('[data-photo]').forEach(el => setPhoto(el, { name: el.dataset.photo, meal_type: '' }, '/large'));
async function setPhoto(el, r, size = '/medium') { const u = await photoUrl(r); if (u) el.style.backgroundImage = `url("${u}${size}")` }
const mins = r => (+r.prep_time || 0) + (+r.cook_time || 0);

/* ---------- routing ---------- */
let stack = [], homeY = 0;
const nav = h => location.hash === '#' + h ? route() : location.hash = h;
const goBack = () => stack.length > 1 ? history.back() : (location.hash = '#home');
function route() {
  const h = (location.hash || '#home').slice(1);
  const back = stack.length > 1 && stack[stack.length - 2] === h; back ? stack.pop() : stack.push(h);
  if (h == 'favs' && !token) { location.hash = '#home'; return authOpen() }
  const [k, ...rest] = h.split('/'), isRes = k == 'r', isFav = h == 'favs', wasHome = $('#home').classList.contains('on');
  if (wasHome && (isRes || isFav)) homeY = scrollY;
  $('#home').classList.toggle('on', !isRes && !isFav); $('#favs').classList.toggle('on', isFav); $('#results').classList.toggle('on', isRes);
  if (isFav) { renderFavs(); renderShop(); return scrollTo(0, 0) }
  if (isRes) { scrollTo(0, 0); return loadResults(rest[0], decodeURIComponent(rest.slice(1).join('/'))) }
  if (back && !wasHome) return scrollTo(0, homeY);
  const el = ['scan', 'scanbox', 'explore', 'how', 'feedback'].includes(h) && $('#' + h); el ? el.scrollIntoView({ behavior: 'smooth' }) : scrollTo(0, 0)
}
$$('[data-back]').forEach(b => b.onclick = goBack);
addEventListener('hashchange', route);

/* ---------- auth ---------- */
function userBox() {
  $('#userBox').innerHTML = user ? `<span class="av"><i>${esc(user.name[0].toUpperCase())}</i><button class="ghost" id="out">Sign out</button></span>` : '<button class="btn" id="inBtn">Sign in</button>';
  $('#out') && ($('#out').onclick = () => logout()); $('#inBtn') && ($('#inBtn').onclick = authOpen)
}
function logout(expired) { token = user = null; favs = []; localStorage.removeItem('token'); localStorage.removeItem('sc_user'); userBox(); location.hash = '#home'; $$('.heart').forEach(h => { h.classList.remove('on'); h.textContent = '♡' }); toast(expired ? 'Session expired – please sign in' : 'Signed out') }
const authOpen = () => $('#am').classList.add('on');
function mode(s) { signup = s; $('#an').hidden = !s; $('#an').required = s; $('#atitle').textContent = s ? 'Create your account' : 'Welcome back'; $('#asub').textContent = s ? 'Sign up' : 'Sign in'; $('#aswap').textContent = s ? 'Sign in' : 'Sign up'; $('#aerr').textContent = '' }
$('#aswap').onclick = e => { e.preventDefault(); mode(!signup) };
$('#authForm').onsubmit = async e => {
  e.preventDefault(); const email = $('#ae').value.trim(), password = $('#ap').value; $('#aerr').textContent = '';
  try {
    if (signup) await api('/auth/signup', { method: 'POST', body: { name: $('#an').value.trim(), email, password } });
    const r = await api('/auth/login', { method: 'POST', body: { email, password } }); token = r.token; user = r.user; localStorage.setItem('token', token); W('user', user);
    $('#am').classList.remove('on'); userBox(); fbPrefill(); await loadFavs(); toast('Welcome, ' + user.name + ' 👋'); route()
  } catch (er) { $('#aerr').textContent = er.message }
};
const modalOpen = () => $('#rm').classList.contains('on');
function showModal() { if (!modalOpen()) { $('#rm').classList.add('on'); document.body.style.overflow = 'hidden'; history.pushState({ m: 1 }, '') } $('#rm').firstElementChild.scrollTop = 0 }
function hideModal() { clearInterval(tmr); $('#rm').classList.remove('on'); document.body.style.overflow = '' }
function closeModal() { history.state && history.state.m ? history.back() : hideModal() }
addEventListener('popstate', () => { if (modalOpen()) hideModal() });
const shut = m => m.id == 'rm' ? closeModal() : m.classList.remove('on');
$$('[data-close]').forEach(b => b.onclick = () => shut(b.closest('.modal')));
$$('.modal').forEach(m => m.onclick = e => { if (e.target == m) shut(m) });
let inGuide = false; $('#mback').onclick = () => { if (inGuide) openRecipe(cur); else closeModal() };
const need = () => token || (authOpen(), false);

/* ---------- cards ---------- */
const isFav = id => favs.some(f => f.recipeId == String(id));
function card(r, badge) {
  const d = document.createElement('div'); d.className = 'card';
  d.innerHTML = `${badge ? `<span class="badge">${esc(badge)}</span>` : ''}<button class="heart ${isFav(r.id) ? 'on' : ''}" aria-label="Save to favourites">${isFav(r.id) ? '♥' : '♡'}</button>
 <div class="pic"><i class="vm" title="Vegetarian"></i></div><div class="ov">${esc([r.cuisine, r.difficulty].filter(Boolean).join(' · ') || 'Recipe')}<span>View recipe</span></div>
 <h4>${esc(r.name)}</h4><p>${[r.cuisine || r.meal_type, mins(r) && mins(r) + ' mins', r.servings && r.servings + ' servings'].filter(Boolean).map(esc).join(' · ')}</p>`;
  setPhoto(d.querySelector('.pic'), r); d.querySelector('.heart').onclick = e => { e.stopPropagation(); toggleFav(r, e.currentTarget) }; d.onclick = () => openRecipe(r); return d
}
function fill(el, list, badge = () => 0, empty = 'Nothing found. Try another search.') { el.innerHTML = ''; list.length ? list.forEach(r => el.append(card(r, badge(r)))) : el.innerHTML = `<div class="empty">${empty}</div>` }
const skel = el => el.innerHTML = '<div class="sk"></div>'.repeat(4);
const match = r => r.matchCount != null ? `${r.matchCount}/${ings.length} ingredients` : 0;

/* ---------- favourites ---------- */
async function loadFavs() { favs = token ? await safe(async () => (await api('/favourites')).favourites, []) : [] }
async function toggleFav(r, btn) {
  if (!need()) return; const id = String(r.id);
  try {
    if (isFav(id)) { await api('/favourites/' + id, { method: 'DELETE' }); favs = favs.filter(f => f.recipeId != id); toast('Removed from favourites') }
    else { await api('/favourites', { method: 'POST', body: { recipe: r } }); favs.push({ recipeId: id, recipe: r }); toast('Saved to My Recipes ♥') }
  } catch (e) { toast(e.message) }
  const on = isFav(id); if (btn) { btn.classList.toggle('on', on); btn.textContent = on ? '♥' : '♡' }
  if ($('#favBtn')) $('#favBtn').textContent = on ? '♥ Saved' : '♡ Save recipe'; if ($('#favs').classList.contains('on')) renderFavs()
}
async function renderFavs() {
  await loadFavs(); fill($('#favGrid'), favs.map(f => f.recipe), () => 0, 'No saved recipes yet. Tap ♡ on any dish.');
  const h = await safe(async () => (await api('/cooking-history')).history, []); fill($('#histGrid'), h.map(x => x.recipe), () => 0, 'Finish a cooking session and it will show up here.')
}

/* ---------- two separate finders ---------- */
$$('.tab').forEach(t => t.onclick = () => { $$('.tab').forEach(x => x.classList.toggle('on', x == t)); $$('.pane').forEach(p => p.classList.toggle('on', p.dataset.p == t.dataset.t)) });
const scrollTo_ = el => el.scrollIntoView({ behavior: 'smooth', block: 'start' });
const LAST = {}, fil = { quick: 0, easy: 0, veg: 0 };
const FILTERS = [['quick', 'Under 30 min'], ['easy', 'Easy'], ['veg', 'Vegetarian']];
const keep = r => (!fil.quick || (mins(r) > 0 && mins(r) <= 30)) && (!fil.easy || /easy/i.test(r.difficulty || '')) && (!fil.veg || (r.dietary_tags || []).some(t => /vegetarian|vegan/i.test(t)));
function render(p) { const L_ = LAST[p]; if (!L_) return; const l = L_.list.filter(keep); fill($(`#${p}Grid`), l, L_.badge, L_.list.length ? 'No recipes match these filters.' : (L_.msg || 'No recipes found. Try another search.')) }
function showList(p, list, badge, msg) { LAST[p] = { list, badge, msg }; render(p) }
$$('.filters').forEach(f => { FILTERS.forEach(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.dataset.f = k; b.onclick = () => { fil[k] = +!fil[k]; $$('.filters button').forEach(x => x.classList.toggle('on', !!fil[x.dataset.f])); Object.keys(LAST).forEach(render) }; f.append(b) }) });
const search = async q => veg((await api('/recipes/search?query=' + encodeURIComponent(q))).data);
const byIng = async l => veg((await api('/recipes/by-ingredients', { method: 'POST', body: { ingredients: l } })).recipes);
const runSearch = (q, kind = 'search') => nav(`r/${kind}/${encodeURIComponent(q)}`);
const TITLES = { search: q => `Results for “${q}”`, dish: q => `Recipes for “${q}”`, cuisine: q => `${q} cuisine`, category: q => `${q} recipes` };
async function loadResults(kind, q) {
  const ing = kind == 'ingredients';
  $('#resTitle').textContent = ing ? 'Recipes you can make' : (TITLES[kind] || TITLES.search)(q); $('#resSub').textContent = ing ? 'Based on: ' + ings.join(', ') : '';
  if (ing && !ings.length) { toast('Add at least one ingredient first'); return goBack() }
  if (!ing && NONVEG.test(q)) { showList('res', [], undefined, VEGMSG); return }
  skel($('#resGrid')); showList('res', await safe(() => ing ? byIng(ings.slice(0, 5)) : search(q)), ing ? match : undefined, VEGMSG)
}
$('#searchForm').onsubmit = e => { e.preventDefault(); const q = $('#q').value.trim(); q && runSearch(q) };

function renderIngs() {
  $('#ingList').innerHTML = ings.length ? ings.map((p, i) => `<span class="chip">${esc(p)}<b data-i="${i}">×</b></span>`).join('') : '<span class="sub">Nothing added yet. Type an ingredient or scan your fridge.</span>';
  $$('#ingList b').forEach(b => b.onclick = () => { ings.splice(+b.dataset.i, 1); W('ing', ings); renderIngs() })
}
const addIng = l => { const skip = []; l.flatMap(x => String(x).split(',')).map(x => x.trim().toLowerCase()).filter(x => x && !ings.includes(x)).filter(x => NONVEG.test(x) ? (skip.push(x), false) : true).forEach(x => ings.push(x)); W('ing', ings); renderIngs(); if (skip.length) toast('🌱 Skipped non-veg items: ' + skip.join(', ')) };
$('#ingForm').onsubmit = e => { e.preventDefault(); addIng([$('#pi').value]); $('#pi').value = '' };
function findByIng() { if (!ings.length) return toast('Add at least one ingredient first'); nav('r/ingredients') }
$('#findIng').onclick = findByIng;
const toBlob = f => new Promise(res => { const im = new Image(); im.onload = () => { const s = Math.min(1, 1280 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => res(b || f), 'image/jpeg', .85) }; im.onerror = () => res(f); im.src = URL.createObjectURL(f) });
$('#scanFile').onchange = async e => {
  const f = e.target.files[0]; if (!f) return; $('#drop').style.backgroundImage = `url(${URL.createObjectURL(f)})`; toast('Identifying your ingredients…');
  try {
    const fd = new FormData(); fd.append('image', await toBlob(f), 'photo.jpg'); const r = await api('/upload/ingredients', { method: 'POST', form: fd });
    const got = r.ingredients || []; if (!got.length) toast('No ingredients found. Try a clearer photo.'); else { addIng(got); toast(`Found ${got.length} ingredients 📷`); findByIng() }
  } catch (er) { toast(er.message) } e.target.value = ''
};

/* ---------- cooking timer ---------- */
let tmr = null;
const stepMinutes = t => { const m = /(\d+)(?:\s*(?:-|–|to)\s*(\d+))?\s*(?:minutes?|mins?)\b/i.exec(t || ''); return m ? Math.min(+(m[2] || m[1]), 180) : 0 };
function beep() { try { const c = new AudioContext(), o = c.createOscillator(); o.connect(c.destination); o.frequency.value = 880; o.start(); setTimeout(() => { o.stop(); c.close() }, 900) } catch { } }
function startTimer(min) { clearInterval(tmr); let s = min * 60; const el = $('#tm'); const tick = () => { if (!el.isConnected) { clearInterval(tmr); return } el.textContent = '⏱ ' + String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); if (s-- <= 0) { clearInterval(tmr); beep(); toast('⏰ Timer finished!') } }; tick(); tmr = setInterval(tick, 1000) }

/* ---------- shopping list ---------- */
let shop = L('shop', []);
function renderShop() {
  $('#shop').innerHTML = shop.length ? shop.map((s, i) => `<label class="shopi"><input type="checkbox" data-i="${i}">${esc(s)}</label>`).join('') : '<span class="sub">Empty. Open a recipe and tap “+ Shopping list”.</span>';
  $$('#shop input').forEach(c => c.onchange = () => { shop.splice(+c.dataset.i, 1); W('shop', shop); renderShop() })
}
$('#clearShop').onclick = () => { shop = []; W('shop', shop); renderShop() };
$('#surprise').onclick = async () => { const w = ['paneer', 'pasta', 'rice', 'potato', 'dal', 'cake', 'soup', 'salad']; const l = await safe(() => search(w[Math.random() * w.length | 0])); l.length && openRecipe(l[Math.random() * l.length | 0]) };

/* ---------- recipe + AI cooking guide ---------- */
function openRecipe(r) {
  cur = r; guide = null; clearInterval(tmr); let serv = +r.servings || 2; const base = serv; const ins = r.instructions || [], list = r.ingredients || [], nm = i => typeof i == 'string' ? i : i.name;
  $('#rbody').innerHTML = `<div class="rpic" id="rpic"></div><div class="rin"><h2>${esc(r.name)}</h2><p class="sub">${esc(r.description || '')}</p>
 <div class="tags">${[r.cuisine, r.meal_type, r.difficulty, mins(r) && mins(r) + ' mins', r.servings && r.servings + ' servings', r.calories_per_serving && r.calories_per_serving + ' cal', ...(r.dietary_tags || [])].filter(Boolean).map(t => `<span>${esc(t)}</span>`).join('')}</div>
 <div class="acts"><button class="btn" id="cookBtn">Cook with AI chef</button><button class="ghost" id="favBtn">${isFav(r.id) ? '♥ Saved' : '♡ Save recipe'}</button><button class="ghost" id="askRec">Ask a question</button><button class="ghost" id="shopBtn">+ Shopping list</button></div>
 <div class="cols"><div class="box"><h3>Ingredients</h3><div class="serv"><span>Servings</span><button type="button" id="sm" aria-label="Fewer servings">−</button><b id="sv">${serv}</b><button type="button" id="sp" aria-label="More servings">+</button></div><div id="ingbox"></div></div>
 <div class="box"><h3>Method</h3>${ins.map((s, k) => `<div class="st"><i>${k + 1}</i><div>${esc(s)}</div></div>`).join('')}</div></div></div>`;
  setPhoto($('#rpic'), r, '');
  const sc = q => { q = String(q ?? '').trim(); const f = serv / base; if (f == 1) return q; let m; if (/^\d+(\.\d+)?$/.test(q)) return String(+(q * f).toFixed(2)); if (m = /^(\d+)\/(\d+)$/.exec(q)) return String(+((m[1] / m[2]) * f).toFixed(2)); return q };
  const ingBox = () => { $('#ingbox').innerHTML = list.map(i => `<div class="ing ${ings.some(p => nm(i).toLowerCase().includes(p)) ? 'have' : ''}">${esc(nm(i))}<span>${esc(typeof i == 'string' ? '' : [sc(i.quantity), i.unit].filter(Boolean).join(' '))}</span></div>`).join(''); $('#sv').textContent = serv };
  $('#sm').onclick = () => { serv = Math.max(1, serv - 1); ingBox() }; $('#sp').onclick = () => { serv = Math.min(24, serv + 1); ingBox() }; ingBox(); $('#favBtn').onclick = () => toggleFav(r); $('#cookBtn').onclick = startGuide; $('#askRec').onclick = () => openChat(true); $('#shopBtn').onclick = () => { const miss = list.map(nm).filter(n => !ings.some(p => n.toLowerCase().includes(p)) && !shop.includes(n)); shop.push(...miss); W('shop', shop); toast(miss.length ? `Added ${miss.length} items to your shopping list 🛒` : 'You already have everything!') }; inGuide = false; $('#mback').textContent = '← Back'; showModal()
}
async function startGuide() {
  inGuide = true; $('#mback').textContent = '← Back to recipe'; $('#rbody').innerHTML = `<div class="gstep"><h3>Preparing your recipe…</h3><p class="sub">Our AI chef is writing a step-by-step guide for ${esc(cur.name)}.</p></div>`;
  try { guide = (await api('/cooking/start', { method: 'POST', body: { recipe: cur } })).cookingGuide; gi = 0; renderGuide() } catch (e) { toast(e.message); openRecipe(cur) }
}
function renderGuide() {
  clearInterval(tmr); const s = guide.steps, x = s[gi], last = gi == s.length - 1, mn = stepMinutes(x.instruction);
  $('#rbody').innerHTML = `<div class="gstep"><div class="prog"><i style="width:${(gi + 1) / s.length * 100}%"></i></div><p class="sub">Step ${gi + 1} of ${s.length} · ${esc(guide.recipeName || cur.name)}</p>
 <h3>${esc(x.title)}</h3><p>${esc(x.instruction)}</p>${mn ? `<div class="timer"><button class="ghost" id="tbtn" type="button">⏱ Start ${mn}-min timer</button><b id="tm"></b></div>` : ''}${x.tip ? `<div class="tip"><b>Pro tip:</b> ${esc(x.tip)}</div>` : ''}
 <div class="acts" style="justify-content:center"><button class="ghost" id="gp" ${gi ? '' : 'disabled'}>← Previous</button><button class="ghost" id="ga">Ask chef</button><button class="btn" id="gn">${last ? 'Finish cooking 🎉' : 'Next →'}</button></div></div>`;
  $('#tbtn') && ($('#tbtn').onclick = () => startTimer(mn)); $('#gp').onclick = () => { gi--; renderGuide() }; $('#ga').onclick = () => openChat(true);
  $('#gn').onclick = async () => {
    if (!last) { gi++; return renderGuide() }
    try { await api('/cooking-history', { method: 'POST', body: { recipe: cur } }); toast('🎉 Saved to your cooking history!') } catch (e) { toast(e.message) } closeModal()
  }
}

/* ---------- chat assistant ---------- */
const msgs = $('#msgs');
function say(t, w = 'b') { const d = document.createElement('div'); d.className = 'm ' + w; d.textContent = t; msgs.append(d); msgs.scrollTop = 1e9; return d }
function sug(a) { $('#sug').innerHTML = a.map(x => `<span class="chip">${x}</span>`).join(''); $$('#sug .chip').forEach(c => c.onclick = () => ask(c.textContent)) }
function openChat(ctx) { $('#chat').classList.add('on'); if (!msgs.children.length || ctx) { msgs.innerHTML = ''; say(cur && ctx ? `Cooking ${cur.name}? Ask me anything: substitutes, timing, what went wrong.` : "Hi, I'm your Smart Chef assistant. Ask me anything about cooking!"); sug(['Substitute for butter?', "How do I know it's done?", 'Make it less spicy']) } }
$('#askBtn').onclick = e => { e.preventDefault(); openChat(false) }; $('[data-closechat]').onclick = () => $('#chat').classList.remove('on');
$('#chatForm').onsubmit = e => { e.preventDefault(); const v = $('#ci').value.trim(); $('#ci').value = ''; v && ask(v) };
async function ask(q) {
  say(q, 'u'); const t = say('…');
  try { const st = guide ? `${gi + 1}. ${guide.steps[gi].instruction}` : ''; t.textContent = (await api('/cooking/ask', { method: 'POST', body: { recipe: cur, question: q, step: st } })).answer || 'Sorry, no answer.' } catch (e) { t.textContent = e.message }
}


/* ---------- explore: cuisines, categories, dishes ---------- */
const PICKS = [['Paneer', 'Palak Paneer'], ['Pasta', 'Spicy Arrabiata Penne'], ['Pizza', 'Pizza Express Margherita'], ['Dal', 'Dal fry'], ['Rajma', 'Rajma'], ['Cake', 'Chocolate Gateau'], ['Salad', 'Greek Salad'], ['Soup', 'Vegetable Soup'], ['Samosa', 'Samosa'], ['Noodles', 'Vegetable Noodles']];
const CUIS = [['Indian', 'Dal fry'], ['Italian', 'Spicy Arrabiata Penne'], ['Mexican', 'Vegetarian Casserole'], ['Chinese', 'Vegetable Noodles'], ['Thai', 'Thai Vegetable Curry'], ['Japanese', 'Vegetable Tempura'], ['French', 'Ratatouille'], ['Greek', 'Greek Salad'], ['Spanish', 'Spanish Tortilla'], ['Turkish', 'Turkish Lentil Soup'], ['American', 'Pancakes'], ['British', 'Vegetable Pie']];
const CATS = [['Breakfast', 'Pancakes'], ['Paneer', 'Palak Paneer'], ['Dal', 'Dal fry'], ['Pasta', 'Spicy Arrabiata Penne'], ['Dessert', 'Chocolate Gateau'], ['Vegan', 'Vegan Lasagna'], ['Starter', 'Vegetable Soup'], ['Side', 'Rice']];
function tiles(el, list, suffix) { el.innerHTML = ''; list.forEach(([label, ph]) => { const d = document.createElement('div'); d.className = 'tile'; d.innerHTML = `<span>${esc(label)}</span>`; setPhoto(d, { name: ph, meal_type: label }); d.onclick = () => runSearch(label, suffix); el.append(d) }) }
function picks() { $('#picks').innerHTML = ''; PICKS.forEach(([label, ph]) => { const d = document.createElement('div'); d.className = 'pick'; d.innerHTML = `<i></i>${esc(label)}`; setPhoto(d.firstChild, { name: ph, meal_type: label }); d.onclick = () => runSearch(label, 'dish'); $('#picks').append(d) }) }

/* ---------- "How it works": modular steps, editable photos ---------- */
const ART = {
  scan: '<svg viewBox="0 0 300 200"><rect width="300" height="200" fill="#e7f1ea"/><rect x="85" y="24" width="86" height="152" rx="10" fill="#fff" stroke="#0f3d2e" stroke-width="4"/><path d="M85 86h86" stroke="#0f3d2e" stroke-width="4"/><circle cx="102" cy="62" r="4" fill="#0f3d2e"/><circle cx="102" cy="122" r="4" fill="#0f3d2e"/><circle cx="130" cy="150" r="9" fill="#f4a62a"/><circle cx="152" cy="155" r="7" fill="#1b6b4f"/><rect x="185" y="92" width="84" height="60" rx="10" fill="#f4a62a"/><circle cx="227" cy="122" r="19" fill="#fff" stroke="#0f3d2e" stroke-width="4"/><rect x="205" y="83" width="30" height="12" rx="4" fill="#0f3d2e"/></svg>',
  select: '<svg viewBox="0 0 300 200"><rect width="300" height="200" fill="#fff3d6"/><g stroke="#0f3d2e" stroke-width="4" fill="#fff"><rect x="40" y="46" width="64" height="100" rx="8" transform="rotate(-8 72 96)"/><rect x="118" y="30" width="64" height="110" rx="8"/><rect x="196" y="46" width="64" height="100" rx="8" transform="rotate(8 228 96)"/></g><g fill="#f4a62a"><rect x="128" y="42" width="44" height="34" rx="5"/></g><path d="M130 100h40M130 114h28" stroke="#0f3d2e" stroke-width="4" stroke-linecap="round"/><circle cx="150" cy="160" r="16" fill="#1b6b4f"/><path d="M143 160l5 6 10-12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  savor: '<svg viewBox="0 0 300 200"><rect width="300" height="200" fill="#e7f1ea"/><ellipse cx="140" cy="140" rx="82" ry="22" fill="#0f3d2e"/><rect x="214" y="132" width="64" height="12" rx="6" fill="#0f3d2e"/><ellipse cx="140" cy="132" rx="74" ry="17" fill="#f4a62a"/><circle cx="116" cy="128" r="9" fill="#1b6b4f"/><circle cx="150" cy="134" r="8" fill="#e0452e"/><circle cx="172" cy="126" r="7" fill="#fff"/><g stroke="#0f3d2e" stroke-width="4" fill="none" stroke-linecap="round"><path d="M110 98c-10-10 10-16 0-28"/><path d="M142 98c-10-10 10-16 0-28"/><path d="M174 98c-10-10 10-16 0-28"/></g></svg>'
};
const shrink = (f, cb) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const s = Math.min(1, 900 / im.width), c = document.createElement('canvas'); c.width = im.width * s; c.height = im.height * s; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); cb(c.toDataURL('image/jpeg', .82)) }; im.src = r.result }; r.readAsDataURL(f) };
function stepsUI() {
  const S = window.SITE || { steps: [], features: [] }; $('#steps').innerHTML = '';
  S.steps.forEach((s, i) => {
    const img = s.img, d = document.createElement('div'); d.className = 'step';
    d.innerHTML = `<div class="simg" ${img ? `style="background-image:url('${esc(img)}')"` : (s.photo ? `data-photo="${esc(s.photo)}"` : '')}>${img || s.photo ? '' : ART[s.art] || ART.scan}</div><div class="stx"><b class="num">0${i + 1}</b><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>`;
    $('#steps').append(d)
  });
  $('#why').innerHTML = S.features.map(f => `<div><b>${esc(f.title)}</b><span>${esc(f.text)}</span></div>`).join(''); hydrate()
}

/* ---------- init ---------- */
(async () => {
  userBox(); renderIngs(); picks(); stepsUI(); tiles($('#cuTiles'), CUIS, 'cuisine'); tiles($('#caTiles'), CATS, 'category');
  ['Paneer', 'Pasta', 'Dal', 'Veg biryani', 'Pizza'].forEach(t => { const c = document.createElement('span'); c.className = 'chip'; c.textContent = t; c.onclick = () => { $('#q').value = t; runSearch(t) }; $('#quick').append(c) });
  if (token) await loadFavs(); hydrate(); route();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('shown'); io.unobserve(e.target) } }), { threshold: .12 }) : null;
  $$('.rv').forEach(el => io ? io.observe(el) : el.classList.add('shown'))
})();

/* ---------- mobile menu ---------- */
const burger = $('#burger'), navEl = $('#nav');
const menu = o => { navEl.classList.toggle('open', o); burger.setAttribute('aria-expanded', o) };
burger.onclick = () => menu(!navEl.classList.contains('open'));
$$('#menu a').forEach(l => l.addEventListener('click', () => menu(false)));
addEventListener('keydown', e => { if (e.key == 'Escape') { menu(false); if (modalOpen()) closeModal() } });
$('#askFoot').onclick = e => { e.preventDefault(); openChat(false) }; $('#yr').textContent = new Date().getFullYear();

/* ---------- feedback (POST /api/feedback -> MongoDB) ---------- */
let stars = 0;
$$('#stars button').forEach(b => b.onclick = () => { stars = stars == +b.dataset.v ? 0 : +b.dataset.v; $$('#stars button').forEach(x => x.classList.toggle('on', +x.dataset.v <= stars)) });
$('#fbMsg').oninput = e => $('#fbCount').textContent = e.target.value.length;
const fbPrefill = () => { if (user) { if (!$('#fbName').value) $('#fbName').value = user.name || ''; if (!$('#fbEmail').value) $('#fbEmail').value = user.email || '' } };
$('#fbForm').onsubmit = async e => {
  e.preventDefault(); const note = $('#fbNote'), btn = $('#fbBtn'), msg = $('#fbMsg').value.trim(); note.className = 'fbnote';
  if (msg.length < 5) { note.textContent = 'Please write at least a few words.'; note.classList.add('err'); return $('#fbMsg').focus() }
  btn.disabled = true; btn.textContent = 'Sending…';
  try {
    await api('/feedback', { method: 'POST', body: { name: $('#fbName').value.trim(), email: $('#fbEmail').value.trim(), category: (document.querySelector('input[name=cat]:checked') || {}).value, rating: stars || undefined, message: msg, website: $('#fbHp').value } });
    note.textContent = 'Thank you! Your feedback has been sent. 🧡'; note.classList.add('ok'); $('#fbMsg').value = ''; $('#fbCount').textContent = 0; stars = 0; $$('#stars button').forEach(x => x.classList.remove('on'))
  }
  catch (er) { note.textContent = er.message; note.classList.add('err') }
  btn.disabled = false; btn.textContent = 'Send feedback'
};
fbPrefill();
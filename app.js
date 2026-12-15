import { firebaseConfig } from "./firebase-config.js?v=3";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getDatabase, ref, get, onValue, set, remove, push, update, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const ADMIN_UID = "Ec3x4NJPz2UrstMyKoAMvKZACYy1";
const appRoot = document.querySelector("#app");
const params = new URLSearchParams(location.search);
const isAdmin = params.get("admin") === "1";
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const dateText = value => Number.isFinite(Number(value)) && Number(value) > 0 ? new Date(Number(value)).toLocaleDateString("ru-RU", {day:"numeric", month:"long", year:"numeric"}) : "только что";
let auth, db, authUser = null, authReady = Promise.resolve(), reviews = {}, votes = {}, reviewOff, votesOff, statusTimer, reviewSubmissions = {}, reviewInvites = {}, reviewSubmissionsOff, reviewInvitesOff;

try {
  const firebaseApp = initializeApp(firebaseConfig);
  auth = getAuth(firebaseApp);
  db = getDatabase(firebaseApp);
  authReady = new Promise(resolve => {
    const unsubscribe = onAuthStateChanged(auth, user => { authUser = user; unsubscribe(); resolve(user); });
  });
  onAuthStateChanged(auth, user => { authUser = user; renderReviews(); });
} catch (error) {
  console.error("Firebase initialization failed", error);
}

function header() {
  return `<header class="site-header"><a class="brand" href="./"><span class="brand-mark" style="overflow:hidden;padding:0"><img src="./assets/icon.png" alt="" width="48" height="48" style="width:100%;height:100%;object-fit:cover;display:block"></span><span>TL<span style="color:var(--lime)">.</span> REVIEWS <small>COMMUNITY VOICES</small></span></a><nav class="header-right" aria-label="Навигация"><a href="https://support.toolgool.site/" target="_blank" rel="noopener noreferrer">ЦЕНТР ПОДДЕРЖКИ ↗</a><a href="https://toolgool.site/">TOOLGOOL.SITE ↗</a>${isAdmin?'<a href="https://support.toolgool.site/?admin=1&section=reviews">ПАНЕЛЬ TL SUPPORT ↗</a>':''}</nav></header>`;
}
function footer() {
  return `<footer class="site-footer"><span>© TOOLGOOL · TL REVIEWS</span><span>ОТЗЫВЫ СООБЩЕСТВА · <a href="https://support.toolgool.site/">ПОДДЕРЖКА ↗</a></span></footer>`;
}

const heroQuotes = [
  "Лучше один раз услышать тех, кто уже попробовал",
  "Опыт говорит громче обещаний",
  "Хороший отзыв начинается с честности",
  "За каждой оценкой стоит история",
  "Качество видно в повседневных мелочах",
  "Доверие складывается из поступков",
  "Не всякая критика мешает расти",
  "Мнение важно, когда оно искреннее",
  "Польза заметнее красивых слов",
  "Лучшие идеи рождаются из обратной связи",
  "У каждого опыта свой голос",
  "Впечатления не измеряются только звёздами",
  "Честный разговор помогает двигаться дальше",
  "Сначала попробуй, потом оцени",
  "Детали меняют общее впечатление",
  "Хороший проект умеет слушать",
  "Ошибки тоже могут стать началом улучшений",
  "Доверие нельзя заменить рекламой",
  "Отзывы помогают увидеть другую сторону",
  "Важнее быть полезным, чем идеальным",
  "Одна деталь может изменить многое",
  "Слова пользователей дополняют картину",
  "Критика помогает заметить незаметное",
  "Удобство проверяется на практике",
  "Не каждый опыт похож на предыдущий",
  "Сильные стороны видны в использовании",
  "Открытость начинается с готовности слушать",
  "Каждое мнение добавляет новый ракурс",
  "Качество не нуждается в громких обещаниях",
  "Хорошие решения выдерживают вопросы",
  "Простота тоже заслуживает внимания",
  "Отзыв помогает сделать осознанный выбор",
  "Разные мнения делают картину полнее",
  "Результат важнее впечатляющей презентации",
  "Улучшения начинаются с наблюдений",
  "Не бойся говорить о недостатках",
  "Полезный отзыв объясняет причины",
  "Оценка без контекста говорит не всё",
  "Внимание к мелочам создаёт комфорт",
  "Проекты меняются вместе с опытом людей",
  "Хорошее впечатление хочется объяснить",
  "Честность ценнее безупречной оценки",
  "Не всё полезное заметно сразу",
  "У каждого пользователя свои ожидания",
  "Вопросы помогают находить решения",
  "Доверие требует времени",
  "Слушать не менее важно, чем создавать",
  "Понятный интерфейс экономит внимание",
  "Мнение может меняться вместе с проектом",
  "Опыт помогает отличать нужное от лишнего",
  "Обратная связь делает ошибки заметнее",
  "Хорошая идея проверяется делом",
  "Удобство начинается с понимания людей",
  "Не все недостатки видны разработчику",
  "Каждый отзыв может подсказать направление",
  "Лучше конкретика, чем громкая похвала",
  "Прогресс заметен в небольших изменениях",
  "Пять звёзд не заменяют объяснения",
  "Сложное можно сделать понятным",
  "Честный отзыв не обязан быть положительным",
  "Иногда важнее исправить, чем добавить",
  "Удачные решения хочется использовать снова",
  "Пользователь замечает то, что привычно автору",
  "Хороший результат складывается постепенно",
  "Смысл отзыва не только в оценке",
  "Открытый диалог помогает понять ожидания",
  "Даже короткий отзыв может быть полезным",
  "Впечатление складывается из множества деталей",
  "Понятность важнее лишних украшений",
  "Качество проявляется в обычных задачах",
  "Не стоит путать популярность с удобством",
  "Развитие требует внимания к обратной связи",
  "Любой проект можно увидеть иначе",
  "Маленькое улучшение тоже имеет значение",
  "Польза раскрывается в реальных ситуациях",
  "Слушать критику значит замечать возможности",
  "Хороший отзыв оставляет место для диалога",
  "Не все вопросы требуют сложных ответов",
  "Время показывает ценность решений",
  "Внимание к людям меняет продукт",
  "Удобство не должно требовать объяснений",
  "Отзывы помогают расставлять приоритеты",
  "Иногда один вопрос важнее десятка оценок",
  "У каждого решения есть свои ограничения",
  "Хорошие изменения заметны без анонсов",
  "Прямой разговор экономит догадки",
  "Понимание начинается с конкретных примеров",
  "Не все ожидания можно предугадать",
  "Обратная связь помогает проверить идеи",
  "Доверие укрепляется последовательностью",
  "Опыт нельзя заменить предположениями",
  "Полезность важнее количества функций",
  "Каждый взгляд открывает новые детали",
  "Хороший проект оставляет место для роста",
  "Оценивать стоит то, чем действительно пользовался",
  "Мнение не обязано совпадать с большинством",
  "Слова обретают смысл через опыт",
  "Лучшие улучшения решают реальные проблемы",
  "Честность помогает видеть проект целиком",
  "Создавать лучше помогает умение слушать"
];
let quoteTimer;
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
let reviewsLoaded = false;
let lastReviewLayout = "";
function motionBurst(button) {
  if (reducedMotion() || !button?.isConnected) return;
  const rect=button.getBoundingClientRect();
  for(let i=0;i<8;i++){
    const p=document.createElement("i");p.className="motion-particle";p.style.left=rect.left+rect.width/2+"px";p.style.top=rect.top+rect.height/2+"px";p.style.background=button.classList.contains("down")?"#e0a09b":"#b6ca9e";document.body.append(p);
    const angle=i*Math.PI/4;const distance=24+i%3*9;
    p.animate([{transform:"translate(-50%,-50%) scale(1)",opacity:1},{transform:"translate("+Math.cos(angle)*distance+"px,"+Math.sin(angle)*distance+"px) scale(.2)",opacity:0}],{duration:550,easing:"cubic-bezier(.16,1,.3,1)"}).finished.then(()=>p.remove(),()=>p.remove());
  }
}
let cardObserver;
function revealCards(grid, previous) {
  cardObserver?.disconnect();
  if(reducedMotion())return;
  if("IntersectionObserver" in window) cardObserver=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting){entry.target.classList.remove("motion-wait");entry.target.animate([{opacity:0,transform:"translateY(18px)"},{opacity:1,transform:"translateY(0)"}],{duration:520,easing:"cubic-bezier(.16,1,.3,1)"});cardObserver.unobserve(entry.target);}}},{threshold:.08});
  grid.querySelectorAll(".review-card").forEach(card=>{
    const id=card.querySelector("[data-id]")?.dataset.id;const old=previous.get(id);const now=card.getBoundingClientRect();
    if(old){const x=old.left-now.left,y=old.top-now.top;if(x||y)card.animate([{transform:"translate("+x+"px,"+y+"px)"},{transform:"translate(0,0)"}],{duration:400,easing:"cubic-bezier(.16,1,.3,1)"});}
    else if(cardObserver){card.classList.add("motion-wait");cardObserver.observe(card);}
  });
}
function startHeroQuotes() {
  clearInterval(quoteTimer);
  const el = document.querySelector(".hero-card-quote");
  if (!el) return;
  let pool = [], last = "";
  const next = () => {
    if (!pool.length) {
      pool = [...heroQuotes];
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      if (pool.at(-1) === last) [pool[0], pool[pool.length - 1]] = [pool[pool.length - 1], pool[0]];
    }
    last = pool.pop();
    el.textContent = "«" + last + "»";
  };
  // Reserve enough space for every quote at the current viewport width.
  const measure = () => {
    el.style.minHeight = "";
    const current = el.textContent;
    let height = 0;
    for (const quote of heroQuotes) { el.textContent = "«" + quote + "»"; height = Math.max(height, el.getBoundingClientRect().height); }
    el.textContent = current;
    el.style.minHeight = Math.ceil(height) + "px";
  };
  next(); measure();
  if (!reducedMotion()) el.animate([{opacity:0,transform:"translateY(8px)"},{opacity:1,transform:"translateY(0)"}],{duration:520,easing:"cubic-bezier(.16,1,.3,1)"});
  const progress = document.querySelector(".quote-progress > i");
  const restartProgress = () => { if (!progress || reducedMotion()) return; progress.getAnimations().forEach(a=>a.cancel()); progress.animate([{transform:"scaleX(0)"},{transform:"scaleX(1)"}],{duration:8000,fill:"forwards"}); };
  restartProgress();
  window.addEventListener("resize", measure);
  document.fonts?.ready.then(measure);
  quoteTimer = setInterval(async () => {
    if (!el.isConnected || document.hidden) return;
    restartProgress();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || !el.animate) { next(); return; }
    await el.animate([{opacity:1,transform:"translateY(0)",filter:"blur(0px)"},{opacity:0,transform:"translateY(-12px)",filter:"blur(5px)"}],{duration:320,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"}).finished;
    next();
    el.getAnimations().forEach(a => a.cancel());
    const words=el.textContent.split(/\s+/);el.replaceChildren();
    const line=document.createElement("span");line.className="quote-words";el.append(line);
    words.forEach((word,i)=>{if(i)line.append(" ");const span=document.createElement("span");span.textContent=word;line.append(span);span.animate([{opacity:0,transform:"translateY(12px)",filter:"blur(4px)"},{opacity:1,transform:"translateY(0)",filter:"blur(0px)"}],{duration:580,delay:i*42,fill:"backwards",easing:"cubic-bezier(.16,1,.3,1)"});});
    const card=el.closest(".hero-card");if(card){card.classList.remove("quote-change");void card.offsetWidth;card.classList.add("quote-change");card.addEventListener("animationend",()=>card.classList.remove("quote-change"),{once:true});}
  },8000);
}

function page() {
  appRoot.innerHTML = `${header()}<main><section class="hero"><div class="hero-copy"><div class="eyebrow">СООБЩЕСТВО TOOLGOOL</div><h1>Опыт людей.<br><em>Честно и по делу.</em></h1><p class="hero-subtitle">Отзывы о проектах Toolgool от тех, кто уже ими пользуется. Читай, сравнивай и оценивай то, что оказалось полезным.</p><a class="hero-link" href="#reviews">Смотреть отзывы <span aria-hidden="true">↓</span></a></div><aside class="hero-card" aria-label="О сообществе отзывов"><div class="hero-card-top"><span class="hero-card-mark">TL / R</span><span class="hero-live"><i></i> ОТКРЫТОЕ СООБЩЕСТВО</span></div><div class="hero-card-quote">«Лучше один раз услышать тех, кто уже попробовал»</div><div class="quote-progress" aria-hidden="true"><i></i></div><div class="hero-card-foot"><span>TL REVIEWS</span><span>ЛЮДИ · ПРОЕКТЫ · ОПЫТ</span></div></aside><div class="hero-index">01 <span></span> ОБЩЕСТВЕННЫЕ ОТЗЫВЫ</div></section><section class="content" id="reviews"><div class="toolbar"><div class="section-heading"><div><div class="section-label">ГОЛОСА СООБЩЕСТВА</div><h2>Отзывы<span id="review-count" class="section-count">ЗАГРУЖАЕМ…</span></h2></div></div><div class="controls"><label class="search-wrap"><span class="search-icon" aria-hidden="true">⌕</span><input id="search" class="search" type="search" placeholder="Поиск по отзывам" aria-label="Найти отзыв"></label><select class="select" id="sort" aria-label="Сортировка"><option value="new">Сначала новые</option><option value="helpful">Сначала полезные</option><option value="rating">По оценке</option></select></div></div><section id="rating-summary" class="rating-summary" aria-label="Общая оценка сообщества" hidden></section><div id="review-grid" class="review-grid"><div class="review-skeleton" aria-label="Загрузка отзывов"><i></i><i></i><i></i><i></i></div><div class="review-skeleton" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div><div class="bottom-note"><span>Отзывы помогают понять, чего ждать от проектов Toolgool.</span><a href="https://support.toolgool.site/">Есть вопрос? Открой центр поддержки <span aria-hidden="true">↗</span></a></div></section></main>${footer()}<div id="toast" class="status" role="status" aria-live="polite"></div>`;
  startHeroQuotes();
  document.querySelector("#search").addEventListener("input", renderReviews);
  document.querySelector("#sort").addEventListener("change", renderReviews);
  if (!db) showLoadError("Не удалось подключиться к Firebase.");
  else {
    reviewOff?.(); votesOff?.();
    reviewOff = onValue(ref(db, "publicReviews"), snapshot => {
      reviews = snapshot.val() || {};
      reviewsLoaded = true;
      renderReviews();
    }, error => { console.error(error); showLoadError("Не удалось загрузить отзывы. Проверь настройки Firebase."); });
    votesOff = onValue(ref(db, "reviewVotes"), snapshot => { votes = snapshot.val() || {}; renderReviews(); }, error => console.error("Votes unavailable", error));
  }
}
function showLoadError(message) {
  const grid = document.querySelector("#review-grid");
  if (grid) grid.innerHTML = `<div class="error-banner"><strong>Отзывы пока недоступны</strong>${esc(message)}</div>`;
  const count = document.querySelector("#review-count"); if (count) count.textContent = "ОШИБКА";
}
function voteCounts(id) {
  const group = votes[id] || {};
  let up = 0, down = 0;
  for (const value of Object.values(group)) { if (Number(value) === 1) up++; else if (Number(value) === -1) down++; }
  return {up, down};
}
function renderRatingSummary() {
  const el = document.querySelector("#rating-summary");
  if (!el || !reviewsLoaded) return;
  const counts = [0,0,0,0,0,0];
  for (const item of Object.values(reviews)) { const n = Number(item.rating); if (Number.isInteger(n) && n >= 1 && n <= 5) counts[n]++; }
  const total = counts.reduce((a,b)=>a+b,0);
  const avg = total ? counts.reduce((a,b,i)=>a+b*i,0)/total : 0;
  const key = counts.join(",");
  if (el.dataset.key === key) return;
  const previousCounts=(el.dataset.key||"").split(",").map(Number);
  const previousAvg=Number(el.dataset.avg||0);el.dataset.avg=String(avg);
  el.dataset.key = key;
  el.hidden = false;
  el.innerHTML = `<div class="rating-overview"><div class="section-label">ОЦЕНКА СООБЩЕСТВА</div><div class="rating-big"><span class="rating-value">${total ? avg.toFixed(1).replace(".",",") : "—"}</span><small> / 5</small></div><div class="rating-summary-stars" aria-label="Средняя оценка ${avg.toFixed(1)} из 5"><span>★★★★★</span><span aria-hidden="true" style="width:${avg/5*100}%">★★★★★</span></div><div class="rating-total">Оценок: ${total}</div></div><div class="rating-distribution">${[5,4,3,2,1].map(n=>{const pct=total?counts[n]/total*100:0;return `<div class="rating-dist-row" aria-label="${n} звёзд: ${counts[n]} оценок"><span>${n} <small>★</small></span><div class="rating-track"><i style="--rating-width:${pct}%"></i></div><span class="rating-dist-count">${counts[n]}</span></div>`;}).join("")}</div>`;
  if(previousCounts.length===6&&!reducedMotion())el.querySelectorAll(".rating-dist-row").forEach((row,index)=>{const n=5-index,node=row.querySelector(".rating-dist-count");if(previousCounts[n]!==counts[n]){node.classList.remove("count-bump");void node.offsetWidth;node.classList.add("count-bump");node.addEventListener("animationend",()=>node.classList.remove("count-bump"),{once:true});}});
  if(total && !reducedMotion()){const node=el.querySelector(".rating-value");const start=performance.now();const tick=now=>{if(!node.isConnected)return;const t=Math.min(1,(now-start)/700);node.textContent=(previousAvg+(avg-previousAvg)*(1-Math.pow(1-t,3))).toFixed(1).replace(".",",");if(t<1)requestAnimationFrame(tick);};requestAnimationFrame(tick);}
}
function renderReviews() {
  const grid = document.querySelector("#review-grid");
  if (!grid) return;
  if (!reviewsLoaded) return;
  renderRatingSummary();
  const term = (document.querySelector("#search")?.value || "").trim().toLowerCase();
  const mode = document.querySelector("#sort")?.value || "new";
  let items = Object.entries(reviews).map(([id, item]) => ({id, ...item})).filter(item => {
    const value = `${item.name||""} ${item.title||""} ${item.text||""} ${item.project||""}`.toLowerCase();
    return !term || value.includes(term);
  });
  const allCount = Object.keys(reviews).length;
  const count = document.querySelector("#review-count");
  if (count) count.textContent = `${String(allCount).padStart(2,"0")} ${allCount === 1 ? "ОТЗЫВ" : "ОТЗЫВОВ"}`;
  items.sort((a,b) => {
    if (mode === "rating") return Number(b.rating||0)-Number(a.rating||0) || Number(b.createdAt||0)-Number(a.createdAt||0);
    if (mode === "helpful") { const av=voteCounts(a.id), bv=voteCounts(b.id); return (bv.up-bv.down)-(av.up-av.down) || Number(b.createdAt||0)-Number(a.createdAt||0); }
    return Number(b.createdAt||0)-Number(a.createdAt||0);
  });
  if (!items.length) {
    grid.innerHTML = allCount ? `<div class="empty-state"><div class="empty-icon">⌕</div><h3>Ничего не нашлось</h3><p>Попробуй изменить запрос или очистить поиск.</p></div>` : `<div class="empty-state"><div class="empty-icon">✳</div><h3>Первые отзывы скоро появятся</h3><p>Страница уже готова встречать мнения сообщества.</p></div>`;
    return;
  }
  const layout = JSON.stringify(items.map(item=>item));
  const sameLayout = layout === lastReviewLayout && grid.querySelector(".review-card");
  lastReviewLayout = layout;
  if (sameLayout) {
    grid.querySelectorAll("[data-vote]").forEach(button=>{
      const id=button.dataset.id, value=Number(button.dataset.vote), counts=voteCounts(id);
      const active=Number(votes[id]?.[authUser?.uid]||0)===value;
      const old=button.lastElementChild.textContent, count=String(value===1?counts.up:counts.down);
      button.classList.toggle("active",active); button.setAttribute("aria-pressed",String(active));
      if(old!==count){const number=button.lastElementChild;number.textContent=count;number.classList.remove("count-bump");void number.offsetWidth;number.classList.add("count-bump");number.addEventListener("animationend",()=>number.classList.remove("count-bump"),{once:true});if(!reducedMotion())number.animate([{transform:"translateY(5px)",opacity:.4},{transform:"translateY(0)",opacity:1}],{duration:280});}
    });
    return;
  }
  const previous=new Map([...grid.querySelectorAll(".review-card")].map(card=>[card.querySelector("[data-id]")?.dataset.id,card.getBoundingClientRect()]));
  grid.innerHTML = items.map((item,index) => {
    const count = voteCounts(item.id);
    const myVote = authUser?.uid ? Number(votes[item.id]?.[authUser.uid] || 0) : 0;
    const rating = Math.max(0, Math.min(5, Number(item.rating || 0)));
    const contactUrl = safeUrl(item.contactUrl);
    return `<article class="review-card" style="--card-delay:${Math.min(index,8)*45}ms"><div class="review-top"><span class="project-pill"><span class="project-dot" aria-hidden="true"></span>${esc(item.project || "Toolgool")}</span><time class="review-date">${dateText(item.createdAt)}</time></div><div class="review-rating"><span class="stars" aria-label="Оценка ${rating} из 5">${"★".repeat(rating)}<span class="empty-stars">${"★".repeat(5-rating)}</span></span><span class="rating-number">${rating}.0</span></div><h3 class="review-title">${esc(item.title || "Отзыв")}</h3><p class="review-text">${esc(item.text || "")}</p><div class="review-bottom"><div class="review-author"><span class="avatar">${esc((item.name||"?").trim().slice(0,1).toUpperCase())}</span><div class="author-copy"><div class="author-name">${esc(item.name || "Автор отзыва")}</div>${contactUrl ? `<a class="author-link" href="${esc(contactUrl)}" target="_blank" rel="noopener noreferrer">Связаться <span aria-hidden="true">↗</span></a>` : '<div class="author-label">АВТОР ОТЗЫВА</div>'}</div></div><div class="vote-row" aria-label="Оценить отзыв"><button class="vote ${myVote===1?"active":""}" data-vote="1" data-id="${esc(item.id)}" aria-label="Полезный отзыв" aria-pressed="${myVote===1}"><span aria-hidden="true">↑</span><span>${count.up}</span></button><button class="vote down ${myVote===-1?"active":""}" data-vote="-1" data-id="${esc(item.id)}" aria-label="Не полезный отзыв" aria-pressed="${myVote===-1}"><span aria-hidden="true">↓</span><span>${count.down}</span></button></div></div></article>`;
  }).join("");
  revealCards(grid,previous);
  grid.querySelectorAll("[data-vote]").forEach(button => button.addEventListener("click", () => castVote(button.dataset.id, Number(button.dataset.vote), button)));
}
function safeUrl(value) {
  try { const url = new URL(String(value || "")); return ["https:","http:"].includes(url.protocol) ? url.href : ""; } catch { return ""; }
}
async function castVote(id, value, button) {
  const siblings = [...button.closest(".vote-row").querySelectorAll("button")];
  siblings.forEach(b=>b.disabled=true);
  if (!reducedMotion()) button.animate([{transform:"scale(1)"},{transform:"scale(.88)",offset:.25},{transform:"scale(1.12)",offset:.65},{transform:"scale(1)"}],{duration:420,easing:"ease-out"});
  try {
    await authReady;
    if (!auth.currentUser) await signInAnonymously(auth);
    const uid = auth.currentUser.uid;
    const voteRef = ref(db, `reviewVotes/${id}/${uid}`);
    const oldValue = Number(votes[id]?.[uid] || 0);
    if (oldValue === value) await remove(voteRef);
    else await set(voteRef, value);
    const current = [...document.querySelectorAll("[data-vote]")].find(b=>b.dataset.id===id && Number(b.dataset.vote)===value);
    if (current && !reducedMotion()) { current.classList.remove("vote-pulse"); void current.offsetWidth; current.classList.add("vote-pulse"); }
    if(oldValue !== value) motionBurst(current);
    notify(oldValue === value ? "Оценка убрана" : "Спасибо за оценку");
  } catch (error) {
    console.error("Vote failed", error);
    const code = String(error?.code || error?.message || "");
    const normalizedCode = code.toLowerCase();
    const message = code === "auth/operation-not-allowed"
      ? "В TL Reviews отключён анонимный вход Firebase."
      : code === "auth/unauthorized-domain"
        ? "Домен reviews.toolgool.site не разрешён в Firebase Authentication."
        : normalizedCode.includes("permission_denied") || normalizedCode.includes("permission-denied")
          ? "Firebase запретил запись голоса. Проверь правила reviewVotes."
          : normalizedCode.includes("api-key-not-valid") || normalizedCode.includes("invalid-api-key")
            ? "Firebase отклонил API-ключ TL Reviews."
            : code === "auth/network-request-failed"
              ? "Firebase недоступен по сети. Повтори попытку."
              : code
                ? "Ошибка Firebase: " + code
                : "Не удалось связаться с Firebase. Проверь интернет и настройки проекта."; 
    notify(message);
  } finally { siblings.forEach(b=>b.disabled=false); }
}
function notify(message) {
  const toast = document.querySelector("#toast"); if (!toast) return;
  toast.textContent = message; toast.classList.remove("motion-toast"); void toast.offsetWidth; toast.classList.add("show","motion-toast"); clearTimeout(statusTimer); statusTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}


let reviewWorkflowSubscriptionsStarted = false;
function startReviewWorkflow() {
  if (reviewWorkflowSubscriptionsStarted) return;
  reviewWorkflowSubscriptionsStarted = true;
  reviewSubmissionsOff = onValue(ref(db, "reviewSubmissions"), snapshot => {
    reviewSubmissions = snapshot.val() || {};
    renderReviewWorkflow();
  }, error => {
    console.error("Review submissions unavailable", error);
    const host = document.querySelector("#review-queue-list");
    if (host) host.innerHTML = '<div class="error-banner">Не удалось загрузить очередь отзывов. Проверь правила базы TL Reviews.</div>';
  });
  reviewInvitesOff = onValue(ref(db, "reviewInvites"), snapshot => {
    reviewInvites = snapshot.val() || {};
    renderReviewWorkflow();
  }, error => {
    console.error("Review invitations unavailable", error);
    const host = document.querySelector("#review-invite-list");
    if (host) host.innerHTML = '<div class="error-banner">Не удалось загрузить ссылки. Проверь правила базы TL Reviews.</div>';
  });
}
function renderReviewWorkflow() {
  const queueHost = document.querySelector("#review-queue-list");
  const count = document.querySelector("#review-queue-count");
  const pending = Object.entries(reviewSubmissions)
    .map(([id, item]) => ({id, ...item}))
    .filter(item => (item.status || "pending") === "pending")
    .sort((a, b) => Number(b.submittedAt || 0) - Number(a.submittedAt || 0));
  if (count) count.textContent = String(pending.length).padStart(2, "0");
  if (queueHost) {
    queueHost.innerHTML = pending.length ? pending.map(item => {
      const contact = safeUrl(item.contactUrl);
      const date = dateText(item.submittedAt);
      return '<article class="review-moderation-card"><div class="review-moderation-meta"><span>' + esc(item.project || "Проект") + '</span><time>' + esc(date) + '</time></div><div class="review-moderation-copy"><h3>' + esc(item.title || "Отзыв") + '</h3><p>' + esc(item.text || "") + '</p></div><div class="review-moderation-author"><span class="review-moderation-avatar">' + esc((item.publicName || "А").slice(0, 1).toUpperCase()) + '</span><div><strong>' + esc(item.publicName || "Анонимно") + '</strong><small>' + (item.anonymous && item.name ? "Ник скрыт: " + esc(item.name) : contact ? "Есть ссылка для связи" : "Без ссылки для связи") + '</small></div>' + (contact ? '<a href="' + esc(contact) + '" target="_blank" rel="noopener noreferrer">Связь ↗</a>' : "") + '</div><div class="review-moderation-actions"><button class="moderate-approve" data-approve-review="' + esc(item.id) + '">Одобрить и опубликовать</button><button class="moderate-reject" data-reject-review="' + esc(item.id) + '">Отклонить</button></div></article>';
    }).join("") : '<div class="review-invite-empty">Новых отзывов пока нет. Ответы из одноразовых форм появятся здесь.</div>';
    queueHost.querySelectorAll("[data-approve-review]").forEach(button => button.addEventListener("click", () => approveReviewSubmission(button.dataset.approveReview)));
    queueHost.querySelectorAll("[data-reject-review]").forEach(button => button.addEventListener("click", () => rejectReviewSubmission(button.dataset.rejectReview)));
  }
  const inviteHost = document.querySelector("#review-invite-list");
  if (inviteHost) {
    const active = Object.entries(reviewInvites)
      .map(([id, item]) => ({id, ...item}))
      .filter(item => item.active === true)
      .sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0))
      .slice(0, 8);
    inviteHost.innerHTML = active.length ? active.map(item => {
      const link = location.origin + location.pathname + "?invite=" + encodeURIComponent(item.id);
      return '<article class="review-invite-row"><div class="review-invite-copy"><strong>' + esc(item.label || "Одноразовое приглашение") + '</strong><span>Можно отправить</span></div><button class="copy-invite-button" data-copy-invite="' + esc(link) + '" type="button">Копировать</button></article>';
    }).join("") : '<div class="review-invite-empty">Активных ссылок нет. Создай приглашение для автора.</div>';
    inviteHost.querySelectorAll("[data-copy-invite]").forEach(button => button.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(button.dataset.copyInvite); button.textContent = "Скопировано"; }
      catch { button.textContent = button.dataset.copyInvite; }
    }));
  }
}
async function createReviewInvite(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const status = document.querySelector("#review-invite-result");
  button.disabled = true;
  try {
    const inviteRef = push(ref(db, "reviewInvites"));
    const label = String(new FormData(form).get("label") || "").trim();
    await set(inviteRef, {active: true, createdAt: Date.now(), label});
    const link = location.origin + location.pathname + "?invite=" + encodeURIComponent(inviteRef.key);
    status.innerHTML = '<span class="invite-created-label">ССЫЛКА СОЗДАНА</span><div class="invite-created-link"><input readonly value="' + esc(link) + '" aria-label="Одноразовая ссылка"><button type="button" id="copy-created-invite">Копировать</button></div><small>Ссылка закроется после отправки одного отзыва.</small>';
    status.hidden = false;
    document.querySelector("#copy-created-invite").addEventListener("click", async event => {
      try { await navigator.clipboard.writeText(link); event.currentTarget.textContent = "Скопировано"; }
      catch { event.currentTarget.textContent = "Скопируй ссылку вручную"; }
    });
    form.reset();
    notify("Одноразовая ссылка создана");
  } catch (error) {
    console.error("Review invite creation failed", error);
    status.textContent = "Не удалось создать ссылку. Проверь правила Firebase проекта TL Reviews.";
    status.hidden = false;
  } finally { button.disabled = false; }
}
async function cleanupClosedReviewInvites() {
  const closed = Object.entries(reviewInvites).filter(([, item]) => item.active !== true).map(([id]) => id);
  if (!closed.length) { notify("Закрытых ссылок нет"); return; }
  if (!confirm("Удалить " + closed.length + " закрытых приглашений? Отзывы останутся в очереди и на сайте.")) return;
  const changes = {};
  closed.forEach(id => { changes["reviewInvites/" + id] = null; });
  try { await update(ref(db), changes); notify("Закрытые ссылки удалены"); }
  catch (error) { console.error("Invite cleanup failed", error); notify("Не удалось удалить закрытые ссылки"); }
}
async function approveReviewSubmission(id) {
  const item = reviewSubmissions[id];
  if (!item) return;
  const reviewRef = push(ref(db, "publicReviews"));
  const now = Date.now();
  const published = {name: String(item.publicName || "Анонимно"), project: String(item.project || "Другой проект"), title: String(item.title || "Отзыв"), text: String(item.text || ""), rating: Number(item.rating || 5), contactUrl: String(item.contactUrl || ""), createdAt: now, updatedAt: now};
  try {
    await update(ref(db), {
      ["publicReviews/" + reviewRef.key]: published,
      ["reviewSubmissions/" + id]: null,
      ["reviewInvites/" + id]: null
    });
    notify("Отзыв опубликован");
  } catch (error) {
    console.error("Review approval failed", error);
    notify("Не удалось опубликовать отзыв. Проверь правила TL Reviews.");
  }
}
async function rejectReviewSubmission(id) {
  if (!confirm("Отклонить отзыв? Он не появится на сайте, а одноразовая ссылка будет удалена.")) return;
  try {
    await update(ref(db), {
      ["reviewSubmissions/" + id + "/status"]: "rejected",
      ["reviewInvites/" + id]: null
    });
    notify("Отзыв отклонён");
  } catch (error) {
    console.error("Review rejection failed", error);
    notify("Не удалось отклонить отзыв. Проверь правила TL Reviews.");
  }
}

function adminPage() {
  const isAuthenticated = auth.currentUser && !auth.currentUser.isAnonymous && auth.currentUser.uid === ADMIN_UID;
  if (!isAuthenticated) {
    appRoot.innerHTML = `${header()}<main class="admin-login"><div class="section-label">TL REVIEWS / ADMIN</div><h1>Вход владельца</h1><p>Войдите в Firebase-аккаунт администратора проекта TL Reviews.</p><form id="login-form"><label>Email<input name="email" type="email" autocomplete="username" required></label><label>Пароль<input name="password" type="password" autocomplete="current-password" required></label><div id="login-error" class="form-error"></div><button class="primary-button">Войти в панель</button></form></main>${footer()}`;
    document.querySelector("#login-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      try {
        const { signInWithEmailAndPassword } = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js");
        const credential = await signInWithEmailAndPassword(auth, form.elements.email.value.trim(), form.elements.password.value);
        if (credential.user.uid !== ADMIN_UID) { await (await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js")).signOut(auth); throw new Error("Этот аккаунт не имеет доступа к панели."); }
        adminPage();
      } catch (error) { document.querySelector("#login-error").textContent = error.message || "Не удалось войти."; }
    });
    return;
  }
  renderAdminPanel();
  startReviewWorkflow();
}
function renderAdminPanel(editId = "") {
  const item = reviews[editId] || {};
  const isEdit = Boolean(editId);
  const list = Object.entries(reviews).map(([id, value]) => ({id,...value})).sort((a,b)=>Number(b.createdAt||0)-Number(a.createdAt||0));
  appRoot.innerHTML = `${header()}<main class="admin-panel"><div class="section-label">ЗАКРЫТАЯ ЗОНА / TL REVIEWS</div><h1 class="admin-page-title">Управление отзывами</h1><p class="admin-page-intro">Опубликованный отзыв сразу появится на TL Reviews. Добавь ссылку, если читатели должны связаться с автором.</p><div class="admin-tabs"><a href="?admin=1" class="active">Отзывы</a><a href="https://support.toolgool.site/?admin=1">Входящие обращения ↗</a><a href="https://reviews.toolgool.site/">Открыть сайт ↗</a></div><div class="review-workflow-grid"><section class="review-invite-manager"><div class="review-section-heading"><div><div class="section-label">ШАГ 01 / ПРИГЛАШЕНИЕ</div><h2>Создать ссылку</h2></div><span class="review-heading-mark">01</span></div><p>Каждая ссылка принимает один отзыв. После отправки он появится в очереди на проверку.</p><form id="review-invite-form" class="review-invite-form"><label class="field"><span>Метка для тебя <small>необязательно</small></span><input name="label" maxlength="50" placeholder="Например, кому отправишь"><small class="field-hint">Пометка видна только тебе. Автор укажет ник в своей форме.</small></label><button class="primary-button" type="submit"><span>Создать одноразовую ссылку</span><span aria-hidden="true">↗</span></button></form><div id="review-invite-result" class="review-invite-result" hidden></div><div class="review-subsection-title"><span>АКТИВНЫЕ ССЫЛКИ</span><button id="cleanup-closed-invites" class="cleanup-invites-button" type="button">Очистить закрытые</button></div><div id="review-invite-list" class="review-invite-list"><div class="empty-state">Загружаю ссылки…</div></div></section><section class="review-queue-section" id="review-submissions"><div class="review-section-heading"><div><div class="section-label">ШАГ 02 / ПРОВЕРКА</div><h2>На одобрение</h2></div><span id="review-queue-count" class="review-heading-mark">…</span></div><p>Проверь текст и контакт автора. Только после одобрения отзыв появится публично.</p><div id="review-queue-list" class="review-queue-list"><div class="empty-state">Загружаю отзывы…</div></div></section></div><div class="admin-editor-heading"><div><div class="section-label">${isEdit ? "РЕДАКТИРОВАНИЕ" : "НОВАЯ ПУБЛИКАЦИЯ"}</div><h2>${isEdit ? "Изменить отзыв" : "Добавить отзыв"}</h2></div><span class="editor-step">01 <i></i> 02</span></div><form id="review-form" class="admin-form"><label class="field"><span>Автор</span><input name="name" maxlength="50" required value="${esc(item.name||"")}" placeholder="Имя или ник"></label><label class="field"><span>Проект</span><input name="project" maxlength="40" required value="${esc(item.project||"")}" placeholder="Например, TL Plugins"></label><label class="field wide"><span>Заголовок отзыва</span><input name="title" maxlength="80" required value="${esc(item.title||"")}" placeholder="Коротко о впечатлении"></label><label class="field wide"><span>Текст отзыва</span><textarea name="text" maxlength="1200" minlength="8" required placeholder="Что человек думает о проекте?">${esc(item.text||"")}</textarea><small class="field-hint">До 1200 символов</small></label><label class="field"><span>Оценка</span><select name="rating">${[5,4,3,2,1].map(n=>`<option value="${n}" ${Number(item.rating||5)===n?"selected":""}>${n} из 5</option>`).join("")}</select></label><label class="field"><span>Связь с автором <small>необязательно</small></span><input name="contactUrl" type="url" maxlength="500" value="${esc(item.contactUrl||"")}" placeholder="https://t.me/username"><small class="field-hint">Ссылка будет открываться в новой вкладке.</small></label><div id="save-error" class="form-error wide"></div><div class="admin-actions"><button class="primary-button" type="submit"><span>${isEdit?"Сохранить изменения":"Опубликовать отзыв"}</span><span aria-hidden="true">↗</span></button>${isEdit?'<button id="cancel-edit" class="secondary-button" type="button">Отмена</button>':''}</div></form><div class="admin-list-heading"><h2>Опубликованные отзывы</h2><span class="section-count">${String(list.length).padStart(2,"0")}</span></div><div class="admin-list">${list.length?list.map(row=>`<article class="admin-review-row"><div class="admin-review-main"><strong>${esc(row.title||"Отзыв")}</strong><span>${esc(row.name||"Автор")} · ${esc(row.project||"Toolgool")}${row.contactUrl?` · ${esc(row.contactUrl)}`:" · без ссылки"}</span></div><div class="admin-row-actions"><button class="secondary-button" data-edit="${esc(row.id)}">Изменить</button><button class="danger-button" data-delete="${esc(row.id)}">Удалить</button></div></article>`).join(""):'<div class="empty-state"><h3>Пока отзывов нет</h3><p>Добавь первый отзыв в форме выше.</p></div>'}</div></main>${footer()}<div id="toast" class="status" role="status" aria-live="polite"></div>`;
  document.querySelector("#review-form").addEventListener("submit", saveReview);
  document.querySelector("#review-invite-form").addEventListener("submit", createReviewInvite);
  document.querySelector("#cleanup-closed-invites").addEventListener("click", cleanupClosedReviewInvites);
  renderReviewWorkflow();
  document.querySelector("#cancel-edit")?.addEventListener("click", () => { params.delete("edit"); history.replaceState({},"",`${location.pathname}?admin=1`); renderAdminPanel(); });
  document.querySelectorAll("[data-edit]").forEach(button=>button.addEventListener("click",()=>{params.set("edit",button.dataset.edit);history.replaceState({},"",`${location.pathname}?admin=1&edit=${encodeURIComponent(button.dataset.edit)}`);renderAdminPanel(button.dataset.edit);}));
  document.querySelectorAll("[data-delete]").forEach(button=>button.addEventListener("click",()=>deleteReview(button.dataset.delete)));
}
async function saveReview(event) {
  event.preventDefault();
  const form=event.currentTarget, data=new FormData(form), error=document.querySelector("#save-error");
  const url=String(data.get("contactUrl")||"").trim();
  if(url && !safeUrl(url)){error.textContent="Ссылка должна начинаться с http:// или https://";return;}
  const editId=params.get("edit");
  const payload={name:String(data.get("name")||"").trim(),project:String(data.get("project")||"").trim(),title:String(data.get("title")||"").trim(),text:String(data.get("text")||"").trim(),rating:Number(data.get("rating")||5),contactUrl:url,updatedAt:serverTimestamp()};
  try {
    if(editId){await update(ref(db,`publicReviews/${editId}`),payload);notify("Изменения сохранены");params.delete("edit");history.replaceState({},"",`${location.pathname}?admin=1`);renderAdminPanel();}
    else {const reviewRef=push(ref(db,"publicReviews"));await set(reviewRef,{...payload,createdAt:serverTimestamp()});notify("Отзыв опубликован");}
  } catch (e) { console.error(e); error.textContent="Не удалось сохранить. Проверь, что обновлённые правила Firebase опубликованы."; }
}
async function deleteReview(id) {
  if (!confirm("Удалить этот отзыв? Это действие нельзя отменить.")) return;
  try { await remove(ref(db,`publicReviews/${id}`)); await remove(ref(db,`reviewVotes/${id}`)); notify("Отзыв удалён"); }
  catch (error) { console.error(error); notify("Не удалось удалить отзыв. Проверь правила Firebase."); }
}
async function start() {
  const inviteId = params.get("invite");
  if (inviteId) { await renderReviewSubmission(inviteId); return; }
  if (!db) { page(); showLoadError("Проверь настройки подключения Firebase."); return; }
  if (isAdmin) {
    await authReady;
    adminPage();
    reviewOff = onValue(ref(db,"publicReviews"),snapshot=>{reviews=snapshot.val()||{};if(document.querySelector(".admin-panel"))renderAdminPanel(params.get("edit")||"");});
  } else page();
}
async function renderReviewSubmission(inviteId) {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(inviteId)) {
    appRoot.innerHTML = `${header()}<main class="review-submit-shell"><div class="section-label">TL REVIEWS / ПРИГЛАШЕНИЕ</div><h1>Ссылка не распознана</h1><p>Попроси владельца сайта прислать новую ссылку.</p></main>${footer()}`;
    return;
  }
  appRoot.innerHTML = `${header()}<main class="review-submit-shell"><div class="section-label">TL REVIEWS / ТВОЙ ОПЫТ</div><h1>Оставь свой отзыв<span>.</span></h1><p class="review-submit-intro">Расскажи, как тебе проект. Отзыв появится на сайте после проверки владельцем.</p><div id="submit-state" class="review-submit-state"><span class="spinner"></span><span>Проверяем приглашение…</span></div><form id="guest-review-form" class="review-submit-form" hidden><label class="field"><span>Проект</span><input name="project" maxlength="50" required placeholder="Например, TL Plugins"></label><label class="field"><span>Заголовок</span><input name="title" maxlength="80" required placeholder="Коротко о впечатлении"></label><label class="field wide"><span>Текст отзыва</span><textarea name="text" maxlength="1200" minlength="8" required placeholder="Что тебе понравилось или что можно улучшить?"></textarea><small class="field-hint"><span id="review-char-count">0</span> / 1200</small></label><label class="field"><span>Оценка</span><select name="rating"><option value="5">5 из 5</option><option value="4">4 из 5</option><option value="3">3 из 5</option><option value="2">2 из 5</option><option value="1">1 из 5</option></select></label><label class="field"><span>Ник <small>необязательно</small></span><input name="name" maxlength="50" placeholder="Оставь пустым, если не нужен"></label><label class="anonymous-choice wide"><input type="checkbox" name="anonymous" checked><span><strong>Опубликовать анонимно</strong><small>Твой ник не будет виден в карточке отзыва.</small></span></label><label class="field wide"><span>Ссылка для связи <small>необязательно</small></span><input name="contactUrl" type="url" maxlength="500" placeholder="https://t.me/username"><small class="field-hint">Если добавишь ссылку, она будет видна вместе с отзывом.</small></label><div id="guest-review-error" class="form-error wide" role="status" hidden></div><button class="primary-button review-submit-button" type="submit"><span>Отправить на проверку</span><span aria-hidden="true">↗</span></button><p class="review-submit-privacy wide">Отправка не публикует отзыв сразу. Сначала его проверит владелец сайта.</p></form></main>${footer()}`;
  const state = document.querySelector("#submit-state");
  const form = document.querySelector("#guest-review-form");
  try {
    if (!db || !auth) throw new Error("Firebase не подключён");
    await authReady;
    if (!auth.currentUser) await signInAnonymously(auth);
    const active = await get(ref(db, `reviewInvites/${inviteId}/active`));
    if (!active.exists() || active.val() !== true) throw new Error("Эта ссылка уже использована или закрыта. Попроси владельца создать новую.");
    state.hidden = true;
    form.hidden = false;
    form.elements.text.addEventListener("input", () => { document.querySelector("#review-char-count").textContent = String(form.elements.text.value.length); });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const error = document.querySelector("#guest-review-error");
      const data = new FormData(form);
      const nickname = String(data.get("name") || "").trim();
      const anonymous = form.elements.anonymous.checked;
      const contactUrl = String(data.get("contactUrl") || "").trim();
      if (contactUrl && !safeUrl(contactUrl)) { error.textContent = "Ссылка должна начинаться с http:// или https://"; error.hidden = false; return; }
      const button = form.querySelector("button[type=submit]"); button.disabled = true;
      const timestamp = Date.now();
      const submission = {
        name: nickname,
        publicName: anonymous || !nickname ? "Анонимно" : nickname,
        anonymous,
        project: String(data.get("project") || "").trim(),
        title: String(data.get("title") || "").trim(),
        text: String(data.get("text") || "").trim(),
        rating: Number(data.get("rating") || 5),
        contactUrl,
        status: "pending",
        submitterUid: auth.currentUser.uid,
        submittedAt: timestamp
      };
      try {
        const activeCheck = await get(ref(db, `reviewInvites/${inviteId}/active`));
        if (!activeCheck.exists() || activeCheck.val() !== true) throw new Error("Ссылка уже закрыта.");
        await set(ref(db, `reviewSubmissions/${inviteId}`), submission);
        try { await set(ref(db, `reviewInvites/${inviteId}/active`), false); } catch (closeError) { console.warn("Submission saved but invite could not be closed", closeError); }
        form.hidden = true;
        state.hidden = false;
        state.classList.add("success");
        state.innerHTML = `<span class="submit-success-mark">✓</span><strong>Отзыв отправлен</strong><span>Спасибо! Он появится на сайте, когда владелец его одобрит.</span>`;
      } catch (submitError) {
        console.error("Review submission failed", submitError);
        error.textContent = "Не удалось отправить. Возможно, эту одноразовую ссылку уже использовали.";
        error.hidden = false;
        button.disabled = false;
      }
    });
  } catch (error) {
    state.innerHTML = `<strong>Приглашение недоступно</strong><span>${esc(error.message || "Не удалось проверить ссылку.")}</span>`;
  }
}
start();

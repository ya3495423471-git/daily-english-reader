const STORE = {
  feed: "morning-reader-feed-v1",
  settings: "morning-reader-settings-v1",
  progress: "morning-reader-progress-v1",
  words: "morning-reader-words-v1"
};
const DEFAULT_FEED = new URL("./data/feed.json", location.href).href;
const state = {
  feed: { schemaVersion: 1, updatedAt: null, articles: [] },
  currentArticle: null,
  currentPage: "library",
  readerTab: "body",
  search: "",
  day: "latest",
  level: "all",
  category: "all",
  unreadOnly: false,
  reviewIndex: 0,
  reviewRevealed: false,
  installPrompt: null,
  settings: readStore(STORE.settings, { feedUrl: DEFAULT_FEED, fontSize: 19, dark: false }),
  progress: readStore(STORE.progress, { read: [], bookmarks: [] }),
  words: readStore(STORE.words, [])
};

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
function readStore(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeStore(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
function todayText() {
  return new Intl.DateTimeFormat("zh-CN", { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(new Date());
}
function setSyncLabel(text, status = "") {
  const el = $("#sync-state");
  el.textContent = text;
  el.className = `sync-state ${status}`;
}
function toast(message) {
  const el = $("#toast");
  el.textContent = message;
  el.classList.add("visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("visible"), 2400);
}
function normalizeArticle(article) {
  const body = Array.isArray(article.body) ? article.body : String(article.body ?? article.bodyText ?? "").split(/\n\s*\n/).filter(Boolean);
  return {
    id: String(article.id ?? `${article.date ?? ""}-${article.title ?? ""}`),
    date: String(article.date ?? ""),
    title: String(article.title ?? "Untitled"),
    titleZh: String(article.titleZh ?? ""),
    author: String(article.author ?? ""),
    publisher: String(article.publisher ?? ""),
    license: String(article.license ?? ""),
    rightsNote: String(article.rightsNote ?? ""),
    publishedAt: String(article.publishedAt ?? ""),
    level: article.level === "advanced" ? "advanced" : "standard",
    category: String(article.category ?? "其他"),
    summaryZh: String(article.summaryZh ?? ""),
    body: body.map(part => String(typeof part === "string" ? part : part?.text ?? "")).filter(Boolean),
    vocabulary: Array.isArray(article.vocabulary) ? article.vocabulary : [],
    sentences: Array.isArray(article.sentences) ? article.sentences : [],
    expressions: Array.isArray(article.expressions) ? article.expressions : [],
    questions: Array.isArray(article.questions) ? article.questions : []
  };
}
function validateFeed(payload) {
  if (!payload || !Array.isArray(payload.articles)) throw new Error("JSON 里需要有 articles 数组");
  const articles = payload.articles.map(normalizeArticle);
  if (articles.some(article => !article.id || !article.title || !article.license || article.body.length === 0)) {
    throw new Error("每篇文章都需要 id、title、许可信息和完整英文正文 body");
  }
  return { schemaVersion: 1, updatedAt: String(payload.updatedAt ?? new Date().toISOString()), articles };
}
function relativeUpdateTime(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return `更新于 ${new Intl.DateTimeFormat("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(date)}`;
}
async function syncFeed({ quiet = false } = {}) {
  const url = state.settings.feedUrl || DEFAULT_FEED;
  setSyncLabel("正在同步…");
  try {
    const response = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`内容源返回 ${response.status}`);
    const next = validateFeed(await response.json());
    state.feed = next;
    writeStore(STORE.feed, next);
    setSyncLabel(relativeUpdateTime(next.updatedAt) || "已同步", "good");
    renderCurrentPage();
    if (!quiet) toast(`同步完成：${next.articles.length} 篇文章`);
    return true;
  } catch (error) {
    const cached = readStore(STORE.feed, null);
    if (cached?.articles?.length) {
      state.feed = validateFeed(cached);
      setSyncLabel("离线阅读 · 使用已保存内容", "good");
      renderCurrentPage();
    } else {
      setSyncLabel("内容源尚未连接", "error");
      renderCurrentPage();
    }
    if (!quiet) toast(error instanceof TypeError ? "暂时无法连接内容源，稍后会重试。" : `同步失败：${error.message}`);
    return false;
  }
}
function currentArticles() {
  const query = state.search.trim().toLowerCase();
  const dates = [...new Set(state.feed.articles.map(article => article.date).filter(Boolean))].sort().reverse();
  const latestDate = dates[0] ?? "";
  return state.feed.articles.filter(article => {
    if (state.day === "latest" && latestDate && article.date !== latestDate) return false;
    if (state.day !== "latest" && state.day !== "all" && article.date !== state.day) return false;
    if (state.level !== "all" && article.level !== state.level) return false;
    if (state.category !== "all" && article.category !== state.category) return false;
    if (state.unreadOnly && state.progress.read.includes(article.id)) return false;
    if (!query) return true;
    const searchable = [article.title, article.titleZh, article.author, article.publisher, article.category, article.summaryZh, ...article.vocabulary.map(word => word.term)].join(" ").toLowerCase();
    return searchable.includes(query);
  });
}
function difficultyLabel(level) { return level === "advanced" ? "高阶" : "雅思 / 托福"; }
function renderLibrary() {
  $("#today-label").textContent = todayText();
  const articles = currentArticles();
  const all = state.feed.articles;
  const readCount = all.filter(article => state.progress.read.includes(article.id)).length;
  $("#read-count").textContent = `${readCount} / ${all.length}`;
  $("#progress-fill").style.width = all.length ? `${Math.round(readCount / all.length * 100)}%` : "0%";
  $("#vocab-count").textContent = state.words.length;
  const categories = [...new Set(all.map(article => article.category).filter(Boolean))].sort();
  const dates = [...new Set(all.map(article => article.date).filter(Boolean))].sort().reverse();
  const dateSelect = $("#date-filter");
  const selectedDay = state.day;
  dateSelect.innerHTML = `<option value="latest">最新一期</option><option value="all">全部日期</option>${dates.map(date => `<option value="${escapeHtml(date)}">${escapeHtml(date)}</option>`).join("")}`;
  dateSelect.value = selectedDay === "latest" || selectedDay === "all" || dates.includes(selectedDay) ? selectedDay : "latest";
  state.day = dateSelect.value;
  const categorySelect = $("#category-filter");
  const oldCategory = state.category;
  categorySelect.innerHTML = `<option value="all">全部主题</option>${categories.map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join("")}`;
  categorySelect.value = categories.includes(oldCategory) ? oldCategory : "all";
  state.category = categorySelect.value;
  $("#article-list").innerHTML = articles.map((article, index) => {
    const isRead = state.progress.read.includes(article.id);
    return `<button class="article-card" type="button" data-open="${escapeHtml(article.id)}">
      <span class="article-number">${String(index + 1).padStart(2, "0")}</span>
      <span><h2>${escapeHtml(article.titleZh || article.title)}</h2><p class="article-en-title">${escapeHtml(article.title)}</p>
      <span class="article-meta"><span>${escapeHtml(article.publisher || "每日阅读")}</span>${article.author ? `<span>${escapeHtml(article.author)}</span>` : ""}<span>${escapeHtml(article.category)}</span>${isRead ? "<span>已读</span>" : ""}</span></span>
      <span class="card-arrow">›</span>
      <span class="tag level-${article.level}">${difficultyLabel(article.level)}</span>
    </button>`;
  }).join("");
  $("#empty-state").hidden = articles.length > 0;
  $("#library-note").hidden = all.length === 0;
  if (state.currentArticle && !all.some(article => article.id === state.currentArticle.id)) state.currentArticle = null;
}
function renderBody(article) {
  const paragraphs = article.body.map(text => `<p>${escapeHtml(text)}</p>`).join("");
  return `<div class="reader-body">${paragraphs}</div>`;
}
function isWordSaved(articleId, term) { return state.words.some(word => word.articleId === articleId && word.term.toLowerCase() === term.toLowerCase()); }
function renderLearning(article) {
  const vocab = article.vocabulary.length ? `<h2 class="section-title">高阶词汇与表达</h2><div class="word-list">${article.vocabulary.map(item => `<div class="word-row"><div><strong>${escapeHtml(item.term ?? "")}</strong><p>${escapeHtml(item.meaning ?? "")}</p>${item.context ? `<small>${escapeHtml(item.context)}</small>` : ""}</div><button class="word-save ${isWordSaved(article.id, item.term ?? "") ? "selected" : ""}" type="button" data-save-word="${escapeHtml(item.term ?? "")}" aria-label="收藏词汇">${isWordSaved(article.id, item.term ?? "") ? "✓" : "+"}</button></div>`).join("")}</div>` : "";
  const sentences = article.sentences.length ? `<h2 class="section-title">长难句拆解</h2>${article.sentences.map(item => `<div class="sentence-card"><div class="english">${escapeHtml(item.text ?? "")}</div>${item.structure ? `<p><strong>结构：</strong>${escapeHtml(item.structure)}</p>` : ""}${item.translation ? `<p><strong>翻译：</strong>${escapeHtml(item.translation)}</p>` : ""}</div>`).join("")}` : "";
  const expressions = article.expressions.length ? `<h2 class="section-title">值得积累的表达</h2>${article.expressions.map(item => `<div class="expression-card"><strong>${escapeHtml(item.phrase ?? "")}</strong><p>${escapeHtml(item.meaning ?? "")}</p></div>`).join("")}` : "";
  const questions = article.questions.length ? `<h2 class="section-title">阅读理解</h2>${article.questions.map((item, index) => `<details class="question-card"><summary>${index + 1}. ${escapeHtml(item.question ?? "")}</summary><p><strong>参考答案：</strong>${escapeHtml(item.answer ?? "")}</p>${item.explanation ? `<p><strong>解析：</strong>${escapeHtml(item.explanation)}</p>` : ""}</details>`).join("")}` : "";
  return `<div class="reader-body">${article.summaryZh ? `<h2 class="section-title">内容概要</h2><div class="summary-box">${escapeHtml(article.summaryZh)}</div>` : ""}${vocab}${sentences}${expressions}${questions || (!vocab && !sentences && !expressions ? `<p class="muted">这篇文章暂时没有附学习资料。</p>` : "")}</div>`;
}
function renderReader() {
  const article = state.currentArticle;
  if (!article) return;
  const bookmarked = state.progress.bookmarks.includes(article.id);
  $("#reader-content").innerHTML = `<header class="reader-head">
    <span class="tag level-${article.level}">${difficultyLabel(article.level)}</span> <span class="tag">${escapeHtml(article.category)}</span>
    <h1>${escapeHtml(article.titleZh || article.title)}</h1><p class="reader-en-title">${escapeHtml(article.title)}</p>
    <div class="reader-metadata"><span>${escapeHtml(article.author || "作者信息未提供")}</span><span>${escapeHtml(article.publisher || "")}</span><span>${escapeHtml(article.publishedAt || article.date || "")}</span></div>
  </header>
  <div class="reader-toolbar"><div class="toolbar-group"><button class="small-button ${bookmarked ? "selected" : ""}" type="button" data-bookmark="${escapeHtml(article.id)}">${bookmarked ? "★ 已收藏" : "☆ 收藏文章"}</button><button id="mark-read-button" class="small-button" type="button">${state.progress.read.includes(article.id) ? "✓ 已读" : "标记已读"}</button></div><div class="toolbar-group"><button id="font-minus" class="small-button" type="button" aria-label="缩小字号">A−</button><button id="font-plus" class="small-button" type="button" aria-label="放大字号">A＋</button><button id="speak-button" class="small-button" type="button">🔊 朗读</button></div></div>
  <div class="reader-tabs"><button class="reader-tab ${state.readerTab === "body" ? "active" : ""}" type="button" data-reader-tab="body">英文正文</button><button class="reader-tab ${state.readerTab === "learning" ? "active" : ""}" type="button" data-reader-tab="learning">学习资料</button></div>
  ${state.readerTab === "body" ? renderBody(article) : renderLearning(article)}
  <aside class="rights-note"><strong>全文许可</strong><span>${escapeHtml(article.license)}</span>${article.rightsNote ? `<p>${escapeHtml(article.rightsNote)}</p>` : ""}</aside>`;
  document.documentElement.style.setProperty("--reader-size", `${state.settings.fontSize || 19}px`);
}
function renderVocab() {
  $("#vocab-count").textContent = state.words.length;
  $("#vocab-empty").hidden = state.words.length > 0;
  $("#vocab-list").innerHTML = state.words.map((word, index) => `<div class="vocab-card"><div><strong>${escapeHtml(word.term)}</strong><p>${escapeHtml(word.meaning || "")}</p>${word.context ? `<small>${escapeHtml(word.context)}</small>` : ""}<small>${escapeHtml(word.articleTitle || "")}</small></div><button class="remove-word" type="button" data-remove-word="${index}">移除</button></div>`).join("");
}
function renderStats() {
  const readCount = state.feed.articles.filter(article => state.progress.read.includes(article.id)).length;
  const bookmarks = state.progress.bookmarks.length;
  $("#stats-grid").innerHTML = `<div class="stat-card"><strong>${readCount}</strong><span>已读文章</span></div><div class="stat-card"><strong>${bookmarks}</strong><span>收藏文章</span></div><div class="stat-card"><strong>${state.words.length}</strong><span>收藏词汇</span></div>`;
  const card = $("#flashcard");
  const reveal = $("#reveal-word-button");
  const next = $("#next-word-button");
  if (!state.words.length) {
    card.hidden = true; reveal.hidden = true; next.hidden = true;
    $("#review-progress").textContent = "收藏词汇后即可开始复习。";
  } else {
    state.reviewIndex %= state.words.length;
    const item = state.words[state.reviewIndex];
    card.hidden = false; reveal.hidden = false; next.hidden = false;
    card.innerHTML = `<strong>${escapeHtml(item.term)}</strong>${state.reviewRevealed ? `<p>${escapeHtml(item.meaning || "")}</p>${item.context ? `<p>${escapeHtml(item.context)}</p>` : ""}` : "<p>先回想一下释义，再点“显示释义”。</p>"}`;
    $("#review-progress").textContent = `第 ${state.reviewIndex + 1} / ${state.words.length} 个词`;
  }
}
function renderCurrentPage() {
  renderLibrary();
  renderVocab();
  renderStats();
  if (state.currentPage === "reader" && state.currentArticle) renderReader();
}
function showPage(page) {
  state.currentPage = page;
  for (const name of ["library", "reader", "vocab", "stats"]) $(`#${name}-page`).hidden = name !== page;
  $$(".nav-button").forEach(button => button.classList.toggle("active", button.dataset.page === page || (page === "reader" && button.dataset.page === "library")));
  if (page === "reader") renderReader();
  if (page === "vocab") renderVocab();
  if (page === "stats") renderStats();
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function openArticle(id) {
  const article = state.feed.articles.find(item => item.id === id);
  if (!article) return;
  state.currentArticle = article;
  state.readerTab = "body";
  showPage("reader");
}
function saveProgress() { writeStore(STORE.progress, state.progress); renderCurrentPage(); }
function toggleBookmark(id) {
  const list = state.progress.bookmarks;
  state.progress.bookmarks = list.includes(id) ? list.filter(item => item !== id) : [...list, id];
  saveProgress();
  toast(list.includes(id) ? "已取消收藏" : "已收藏文章");
}
function saveWord(article, term) {
  const saved = isWordSaved(article.id, term);
  if (saved) state.words = state.words.filter(word => !(word.articleId === article.id && word.term.toLowerCase() === term.toLowerCase()));
  else {
    const item = article.vocabulary.find(word => String(word.term).toLowerCase() === term.toLowerCase());
    state.words.unshift({ term, meaning: item?.meaning ?? "", context: item?.context ?? "", articleId: article.id, articleTitle: article.title });
  }
  writeStore(STORE.words, state.words);
  renderReader(); renderVocab(); renderStats();
  toast(saved ? "已从单词本移除" : "已加入单词本");
}
function updateTheme() {
  document.body.classList.toggle("dark", Boolean(state.settings.dark));
  document.documentElement.style.setProperty("--reader-size", `${state.settings.fontSize || 19}px`);
}
function startSpeech() {
  const article = state.currentArticle;
  if (!article || !("speechSynthesis" in window)) { toast("此浏览器暂不支持语音朗读"); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(article.body.join("\n\n"));
  utterance.lang = "en-US"; utterance.rate = 0.92;
  window.speechSynthesis.speak(utterance);
}
function openSettings() {
  $("#feed-url").value = state.settings.feedUrl || DEFAULT_FEED;
  $("#font-size").value = state.settings.fontSize || 19;
  $("#font-size-label").textContent = `${state.settings.fontSize || 19} px`;
  $("#dark-mode").checked = Boolean(state.settings.dark);
  $("#settings-dialog").showModal();
}
function parseSettingsFeedUrl(value) {
  const url = value.trim();
  if (!url) return DEFAULT_FEED;
  const parsed = new URL(url, location.href);
  if (!/^https?:$/.test(parsed.protocol)) throw new Error("内容源地址需要使用 http 或 https");
  if (location.protocol === "https:" && parsed.protocol !== "https:") throw new Error("HTTPS 阅读器需要使用 HTTPS 内容源");
  return parsed.href;
}

$("#today-label").textContent = todayText();
updateTheme();
$("#sync-button").addEventListener("click", () => syncFeed());
$("#settings-button").addEventListener("click", openSettings);
$("#empty-settings-button").addEventListener("click", openSettings);
$("#search-input").addEventListener("input", event => { state.search = event.target.value; renderLibrary(); });
$("#date-filter").addEventListener("change", event => { state.day = event.target.value; renderLibrary(); });
$("#level-filter").addEventListener("change", event => { state.level = event.target.value; renderLibrary(); });
$("#category-filter").addEventListener("change", event => { state.category = event.target.value; renderLibrary(); });
$("#unread-filter").addEventListener("click", event => { state.unreadOnly = !state.unreadOnly; event.currentTarget.setAttribute("aria-pressed", String(state.unreadOnly)); renderLibrary(); });
$("#article-list").addEventListener("click", event => { const button = event.target.closest("[data-open]"); if (button) openArticle(button.dataset.open); });
$("#back-button").addEventListener("click", () => showPage("library"));
$(".main-nav").addEventListener("click", event => { const button = event.target.closest("[data-page]"); if (button) showPage(button.dataset.page); });
$("#reader-content").addEventListener("click", event => {
  const tab = event.target.closest("[data-reader-tab]");
  if (tab) { state.readerTab = tab.dataset.readerTab; renderReader(); return; }
  const bookmark = event.target.closest("[data-bookmark]");
  if (bookmark) { toggleBookmark(bookmark.dataset.bookmark); return; }
  const word = event.target.closest("[data-save-word]");
  if (word && state.currentArticle) { saveWord(state.currentArticle, word.dataset.saveWord); return; }
  if (event.target.closest("#mark-read-button") && state.currentArticle) {
    const id = state.currentArticle.id;
    state.progress.read = state.progress.read.includes(id) ? state.progress.read.filter(item => item !== id) : [...state.progress.read, id];
    saveProgress(); toast(state.progress.read.includes(id) ? "已标记为已读" : "已取消已读");
  }
  if (event.target.closest("#speak-button")) startSpeech();
  if (event.target.closest("#font-minus")) { state.settings.fontSize = Math.max(16, (state.settings.fontSize || 19) - 1); writeStore(STORE.settings, state.settings); updateTheme(); }
  if (event.target.closest("#font-plus")) { state.settings.fontSize = Math.min(26, (state.settings.fontSize || 19) + 1); writeStore(STORE.settings, state.settings); updateTheme(); }
});
$("#vocab-list").addEventListener("click", event => {
  const button = event.target.closest("[data-remove-word]");
  if (!button) return;
  state.words.splice(Number(button.dataset.removeWord), 1); writeStore(STORE.words, state.words); renderVocab(); renderStats();
});
$("#reveal-word-button").addEventListener("click", () => { state.reviewRevealed = true; renderStats(); });
$("#next-word-button").addEventListener("click", () => { state.reviewIndex += 1; state.reviewRevealed = false; renderStats(); });
$("#font-size").addEventListener("input", event => { state.settings.fontSize = Number(event.target.value); $("#font-size-label").textContent = `${event.target.value} px`; updateTheme(); });
$("#dark-mode").addEventListener("change", event => { state.settings.dark = event.target.checked; writeStore(STORE.settings, state.settings); updateTheme(); });
$("#stop-speech-button").addEventListener("click", () => { window.speechSynthesis?.cancel(); toast("已停止朗读"); });
$("#settings-dialog").addEventListener("click", event => { if (event.target === $("#settings-dialog")) $("#settings-dialog").close(); });
$("#save-settings-button").addEventListener("click", async () => {
  try {
    state.settings.feedUrl = parseSettingsFeedUrl($("#feed-url").value);
    state.settings.fontSize = Number($("#font-size").value);
    state.settings.dark = $("#dark-mode").checked;
    writeStore(STORE.settings, state.settings);
    navigator.serviceWorker?.controller?.postMessage({ type: "configure-feed", url: state.settings.feedUrl });
    updateTheme();
    $("#settings-dialog").close();
    await syncFeed();
  } catch (error) { toast(error.message); }
});
$("#install-button").addEventListener("click", async () => {
  if (!state.installPrompt) return;
  state.installPrompt.prompt();
  await state.installPrompt.userChoice;
  state.installPrompt = null; $("#install-button").hidden = true;
});
window.addEventListener("beforeinstallprompt", event => { event.preventDefault(); state.installPrompt = event; $("#install-button").hidden = false; });
window.addEventListener("appinstalled", () => { $("#install-button").hidden = true; toast("阅读器已安装"); });
window.addEventListener("online", () => syncFeed({ quiet: true }));

const cachedFeed = readStore(STORE.feed, null);
if (cachedFeed?.articles?.length) {
  try { state.feed = validateFeed(cachedFeed); setSyncLabel("正在检查更新…"); renderCurrentPage(); }
  catch { localStorage.removeItem(STORE.feed); }
}
renderCurrentPage();
syncFeed({ quiet: true });
setInterval(() => { if (document.visibilityState === "visible") syncFeed({ quiet: true }); }, 15 * 60 * 1000);

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker.register("./sw.js").then(async registration => {
    const readyRegistration = await navigator.serviceWorker.ready;
    const worker = readyRegistration.active || registration.active;
    worker?.postMessage({ type: "configure-feed", url: state.settings.feedUrl || DEFAULT_FEED });
    if (worker) {
      const channel = new MessageChannel();
      channel.port1.onmessage = event => {
        try {
          const cached = validateFeed(event.data);
          const cachedTime = new Date(cached.updatedAt).getTime();
          const currentTime = new Date(state.feed.updatedAt || 0).getTime();
          if (cached.articles.length && cachedTime > currentTime) {
            state.feed = cached;
            writeStore(STORE.feed, cached);
            renderCurrentPage();
          }
        } catch { /* Ignore an absent or invalid service-worker cache. */ }
      };
      worker.postMessage({ type: "get-cached-feed" }, [channel.port2]);
    }
    if ("periodicSync" in registration) {
      try { await registration.periodicSync.register("daily-reader-sync", { minInterval: 24 * 60 * 60 * 1000 }); }
      catch { /* The browser may decline background scheduling; foreground sync remains enabled. */ }
    }
  }).catch(() => setSyncLabel("可阅读 · 离线缓存未启用"));
}


let DATA = null;
let STREAMS_DATA = null;
let BUILD_INFO = null;
let TRANSLATIONS_CACHE = {};
let I18N = {};
let activeCategory = "all";

const SUPPORTED_LANGS = ["tr", "az", "de", "en", "ru"];
let currentLang = localStorage.getItem("lang") || "tr";

function t(key, fallback = "") {
  return I18N[key] || fallback;
}

function getCategoryLabel(cat) {
  if (!cat) return "";
  const map = I18N.categoryLabels || {};
  if (cat.id && map[cat.id]) return map[cat.id];
  return getLocalizedTitle(cat.label || cat.id || "");
}

function getLocalizedTitle(originalTitle) {
  if (!originalTitle) return "";
  const entry = TRANSLATIONS_CACHE[originalTitle];
  if (entry && entry[currentLang]) return entry[currentLang];
  return originalTitle;
}

function safeThumb(url) {
  if (!url || url.includes("no_thumbnail")) return "";
  return url;
}

function extractYouTubeId(embedUrl, explicitId = "") {
  if (explicitId) return explicitId;
  if (!embedUrl) return "";
  const match = embedUrl.match(/\/embed\/([A-Za-z0-9_-]{6,})/);
  return match ? match[1] : "";
}

function buildYouTubeWatchUrl(embedUrl, explicitId = "") {
  const vid = extractYouTubeId(embedUrl, explicitId);
  return vid ? `https://www.youtube.com/watch?v=${vid}` : "";
}

function scrollToElementWithOffset(el, extraOffset = 20) {
  if (!el) return;
  const topbar = document.querySelector(".topbar");
  const topbarHeight = topbar ? topbar.getBoundingClientRect().height : 64;
  const offset = topbarHeight + extraOffset;

  const mainEl = document.querySelector("main");
  const mainScrollable =
    mainEl && mainEl.scrollHeight > mainEl.clientHeight + 4 && getComputedStyle(mainEl).overflowY !== "visible";

  if (mainScrollable) {
    const mainRect = mainEl.getBoundingClientRect();
    const elRect = el.getBoundingClientRect();
    const targetTop = mainEl.scrollTop + (elRect.top - mainRect.top) - offset;
    mainEl.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  } else {
    const targetTop = window.scrollY + el.getBoundingClientRect().top - offset;
    window.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
  }
}

function navigateTo(target) {
  document.querySelectorAll(".sidebar .nav-btn[data-target], .bottom-nav .nav-btn[data-target]").forEach((btn) => {
    btn.classList.toggle("active", btn.getAttribute("data-target") === target);
  });

  if (!target || target === "top") {
    const mainEl = document.querySelector("main");
    if (mainEl && mainEl.scrollHeight > mainEl.clientHeight + 4 && getComputedStyle(mainEl).overflowY !== "visible") {
      mainEl.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    return;
  }

  const el = document.getElementById(target);
  scrollToElementWithOffset(el, 22);
}

async function loadLocale(lang) {
  const safeLang = SUPPORTED_LANGS.includes(lang) ? lang : "tr";
  currentLang = safeLang;
  localStorage.setItem("lang", safeLang);

  try {
    const res = await fetch(`./locales/${safeLang}.json`, { cache: "no-store" });
    if (res.ok) I18N = await res.json();
  } catch (_) {
    I18N = {};
  }

  document.documentElement.lang = safeLang;
  if (I18N.appTitle) document.title = I18N.appTitle;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.getAttribute("data-i18n");
    if (I18N[key]) el.textContent = I18N[key];
  });

  const searchInput = document.getElementById("search-input");
  if (searchInput && I18N.searchPlaceholder) searchInput.placeholder = I18N.searchPlaceholder;

  const select = document.getElementById("lang-select");
  if (select) select.value = safeLang;

  if (DATA) renderAll();
}

async function loadJsonSafe(url) {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  }
}

async function boot() {
  const select = document.getElementById("lang-select");
  if (select) select.addEventListener("change", (e) => loadLocale(e.target.value));

  document.querySelectorAll("[data-target]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(btn.getAttribute("data-target"));
    });
  });

  try {
    const res = await fetch("./data/site_data.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`site_data.json HTTP ${res.status}`);
    DATA = await res.json();
  } catch (err) {
    DATA = { channel: {}, hero: { title: `Fehler: ${err.message}` }, categories: [], roadmaps: [], playlists: [] };
  }

  const [streamsData, cacheData, buildInfo] = await Promise.all([
    loadJsonSafe("./data/streams.json"),
    loadJsonSafe("./data/translations_cache.json"),
    loadJsonSafe("./data/build_info.json"),
  ]);

  STREAMS_DATA = streamsData || { streams: [] };
  TRANSLATIONS_CACHE = cacheData || {};
  BUILD_INFO = buildInfo || null;

  await loadLocale(currentLang);
}

function renderAll() {
  const ch = DATA.channel || {};
  document.getElementById("sb-name").textContent = ch.displayName || "Haluk Tatar";
  document.getElementById("sb-tagline").textContent = ch.tagline || "";
  document.getElementById("summary-name").textContent = ch.displayName || "Haluk Tatar";
  document.getElementById("summary-tagline").textContent = ch.tagline || "";
  document.getElementById("summary-bio").textContent = ch.bio || "";
  document.getElementById("stat-subs").textContent = ch.stats?.subscribers || "-";
  document.getElementById("stat-videos").textContent = ch.stats?.videos || "-";
  document.getElementById("stat-views").textContent = ch.stats?.views || "-";

  const hero = DATA.hero || {};
  const heroTitle = getLocalizedTitle(hero.title || "Öne Çıkan Video");
  document.getElementById("hero-badge").textContent = hero.badge || "Popüler";
  document.getElementById("hero-title").textContent = heroTitle;
  document.getElementById("hero-desc").textContent = getLocalizedTitle(hero.description || "");
  const heroThumb = document.getElementById("hero-thumb");
  const thumbSrc = safeThumb(hero.thumbnail);
  if (thumbSrc) {
    heroThumb.src = thumbSrc;
    heroThumb.style.display = "";
  } else {
    heroThumb.removeAttribute("src");
    heroThumb.style.display = "none";
  }
  document.getElementById("hero-play").onclick = () => openPlayer(hero.embedUrl, heroTitle, hero.videoId || "");

  const buildEl = document.getElementById("build-info-text");
  if (buildEl) {
    if (BUILD_INFO) {
      const shaPart = BUILD_INFO.sha ? ` (${BUILD_INFO.sha})` : "";
      buildEl.textContent = `v${BUILD_INFO.version || "0.4.1"} · #${BUILD_INFO.buildNumber || "-"}${shaPart}`;
    } else {
      buildEl.textContent = "v0.4.1-dev";
    }
  }

  renderCategories();
  renderRoadmaps();
  renderSocials(ch.socials || []);
  renderStreams();
  renderPlaylists();
  renderSearchResults(false);
}

function renderCategories() {
  const catGrid = document.getElementById("cat-grid");
  catGrid.innerHTML = "";
  (DATA.categories || []).forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "cat-tile";
    btn.style.background = cat.color || "#334155";
    const label = getCategoryLabel(cat);
    btn.innerHTML = `<div>${label}</div><small style="opacity:.85">${cat.playlistCount || 0} ${t("navPlaylists", "Liste")}</small>`;
    btn.onclick = () => {
      activeCategory = cat.id;
      renderPlaylists();
      navigateTo("playlists-section");
    };
    catGrid.appendChild(btn);
  });
}

function renderRoadmaps() {
  const rmGrid = document.getElementById("roadmap-grid");
  rmGrid.innerHTML = "";
  (DATA.roadmaps || []).forEach((rm) => {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `
      <span class="badge">${rm.badge || "Seri"}</span>
      <h4>${getLocalizedTitle(rm.title)}</h4>
      <p style="color:var(--muted)">${rm.videoCount || 0} ${t("videos", "Video")}</p>
    `;
    rmGrid.appendChild(div);
  });
}

function createSocialLink(s) {
  const a = document.createElement("a");
  a.className = "social-link";
  a.href = s.url;
  a.target = "_blank";
  a.rel = "noopener";
  a.style.background = s.color || "#334155";
  a.innerHTML = `<span>${s.label}<br><small style="opacity:.85">${s.handle || ""}</small></span><span>›</span>`;
  return a;
}

function renderSocials(list) {
  const ytBox = document.getElementById("youtube-highlight");
  const socials = document.getElementById("socials-list");
  if (ytBox) ytBox.innerHTML = "";
  if (socials) socials.innerHTML = "";

  const yt = list.find((s) => s.id === "youtube");
  if (yt && ytBox) {
    ytBox.appendChild(createSocialLink(yt));
  }

  const rest = list.filter((s) => s.id !== "youtube");
  rest.forEach((s) => {
    if (socials) socials.appendChild(createSocialLink(s));
  });
}

function renderStreams() {
  const grid = document.getElementById("streams-grid");
  if (!grid) return;
  const q = (document.getElementById("search-input")?.value || "").toLowerCase().trim();
  const streams = (STREAMS_DATA?.streams || []).filter((s) => {
    if (!q) return true;
    const orig = (s.title || "").toLowerCase();
    const loc = getLocalizedTitle(s.title || "").toLowerCase();
    return orig.includes(q) || loc.includes(q);
  });

  grid.innerHTML = "";
  if (!streams.length) {
    grid.innerHTML = `<p style="color:var(--muted);margin:0">${t("noStreamsNotice", "Aktuell sind noch keine Streams erfasst.")}</p>`;
    return;
  }

  streams.slice(0, 30).forEach((s) => {
    const div = document.createElement("div");
    div.className = "card";
    const title = getLocalizedTitle(s.title || "Stream");
    const embedUrl = s.embedUrl || (s.videoId ? `https://www.youtube-nocookie.com/embed/${s.videoId}` : "");
    const thumb = safeThumb(s.thumbnail);
    div.innerHTML = `
      ${thumb ? `<img src="${thumb}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin-bottom:10px">` : ""}
      <span class="badge">${s.eventType || "stream"}</span>
      <div><strong>${title}</strong></div>
      <button class="btn-primary" style="margin-top:10px">${t("watch", "İzle")}</button>
    `;
    div.querySelector("button").onclick = () => openPlayer(embedUrl, title, s.videoId || "");
    grid.appendChild(div);
  });
}

function openPlaylistModal(pl) {
  const modal = document.getElementById("playlist-modal");
  const titleEl = document.getElementById("playlist-modal-title");
  const listEl = document.getElementById("playlist-video-list");
  if (!modal || !titleEl || !listEl) return;

  const plTitle = getLocalizedTitle(pl.title || "Playlist");
  titleEl.textContent = `${plTitle} (${(pl.videos || []).length})`;
  listEl.innerHTML = "";

  const videos = pl.videos || [];
  if (!videos.length) {
    listEl.innerHTML = `<p style="color:var(--muted);margin:0">-</p>`;
  } else {
    videos.forEach((v, idx) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "nav-btn";
      row.style.justifyContent = "space-between";
      const vidTitle = getLocalizedTitle(v.title || `Video ${idx + 1}`);
      row.innerHTML = `<span><strong>${idx + 1}.</strong> ${vidTitle}</span><span style="opacity:.7">▶</span>`;
      row.onclick = () => {
        closePlaylistModal();
        openPlayer(v.embedUrl, vidTitle, v.videoId || "");
      };
      listEl.appendChild(row);
    });
  }

  modal.classList.add("open");
}

function closePlaylistModal() {
  document.getElementById("playlist-modal")?.classList.remove("open");
}

function renderPlaylists() {
  const q = (document.getElementById("search-input")?.value || "").toLowerCase().trim();
  const grid = document.getElementById("pl-grid");
  grid.innerHTML = "";

  const list = (DATA.playlists || []).filter((pl) => {
    const catOk = activeCategory === "all" || pl.categoryId === activeCategory;
    const plTitle = (pl.title || "").toLowerCase();
    const plLoc = getLocalizedTitle(pl.title || "").toLowerCase();
    const vidMatch = (pl.videos || []).some((v) => {
      const vt = (v.title || "").toLowerCase();
      const vl = getLocalizedTitle(v.title || "").toLowerCase();
      return vt.includes(q) || vl.includes(q);
    });
    const textOk = !q || plTitle.includes(q) || plLoc.includes(q) || vidMatch;
    return catOk && textOk;
  });

  list.slice(0, 60).forEach((pl) => {
    const div = document.createElement("div");
    div.className = "card";
    const first = pl.videos?.[0];
    const title = getLocalizedTitle(pl.title || "");
    const thumb = safeThumb(pl.thumbnail);
    const hasVideos = (pl.videos || []).length > 0;
    div.innerHTML = `
      ${thumb ? `<img src="${thumb}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin-bottom:10px">` : ""}
      <strong>${title}</strong>
      <p style="color:var(--muted);margin:6px 0 10px">${pl.videoCount || 0} ${t("videos", "Video")}</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button class="btn-primary" data-action="first" ${first ? "" : "disabled"}>${t("watch", "İzle")}</button>
        <button class="nav-btn" style="width:auto" data-action="list" ${hasVideos ? "" : "disabled"}>Liste (${(pl.videos || []).length})</button>
      </div>
    `;
    if (first) {
      const vidTitle = getLocalizedTitle(first.title || title);
      div.querySelector('[data-action="first"]').onclick = () => openPlayer(first.embedUrl, vidTitle, first.videoId || "");
    }
    if (hasVideos) {
      div.querySelector('[data-action="list"]').onclick = () => openPlaylistModal(pl);
    }
    grid.appendChild(div);
  });
}

function renderSearchResults(shouldScroll = false) {
  const section = document.getElementById("search-results-section");
  const grid = document.getElementById("search-results-grid");
  const titleEl = document.getElementById("search-results-title");
  if (!section || !grid || !titleEl || !DATA) return;

  const rawQ = (document.getElementById("search-input")?.value || "").trim();
  const q = rawQ.toLowerCase();
  if (!q) {
    section.classList.add("is-hidden");
    grid.innerHTML = "";
    return;
  }

  const hits = [];

  (DATA.playlists || []).forEach((pl) => {
    const plTitle = getLocalizedTitle(pl.title || "");
    if ((pl.title || "").toLowerCase().includes(q) || plTitle.toLowerCase().includes(q)) {
      hits.push({
        type: "Playlist",
        title: plTitle,
        meta: `${pl.videoCount || 0} ${t("videos", "Video")}`,
        thumb: safeThumb(pl.thumbnail),
        onOpen: () => openPlaylistModal(pl),
      });
    }
    (pl.videos || []).forEach((v) => {
      const vidTitle = getLocalizedTitle(v.title || "");
      if ((v.title || "").toLowerCase().includes(q) || vidTitle.toLowerCase().includes(q)) {
        hits.push({
          type: "Video",
          title: vidTitle,
          meta: plTitle,
          thumb: safeThumb(v.thumbnail || pl.thumbnail),
          onOpen: () => openPlayer(v.embedUrl, vidTitle, v.videoId || ""),
        });
      }
    });
  });

  (STREAMS_DATA?.streams || []).forEach((s) => {
    const stTitle = getLocalizedTitle(s.title || "Stream");
    if ((s.title || "").toLowerCase().includes(q) || stTitle.toLowerCase().includes(q)) {
      const embedUrl = s.embedUrl || (s.videoId ? `https://www.youtube-nocookie.com/embed/${s.videoId}` : "");
      hits.push({
        type: "Stream",
        title: stTitle,
        meta: s.eventType || "stream",
        thumb: safeThumb(s.thumbnail),
        onOpen: () => openPlayer(embedUrl, stTitle, s.videoId || ""),
      });
    }
  });

  section.classList.remove("is-hidden");
  titleEl.textContent = `"${rawQ}" (${hits.length})`;
  grid.innerHTML = "";

  if (!hits.length) {
    grid.innerHTML = `<p style="color:var(--muted);margin:0">-</p>`;
  } else {
    hits.slice(0, 24).forEach((h) => {
      const div = document.createElement("div");
      div.className = "card";
      div.innerHTML = `
        ${h.thumb ? `<img src="${h.thumb}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin-bottom:10px">` : ""}
        <span class="badge">${h.type}</span>
        <div><strong>${h.title}</strong></div>
        <p style="color:var(--muted);margin:6px 0 10px;font-size:13px">${h.meta}</p>
        <button class="btn-primary">${t("watch", "İzle")}</button>
      `;
      div.querySelector("button").onclick = h.onOpen;
      grid.appendChild(div);
    });
  }

  if (shouldScroll) {
    scrollToElementWithOffset(section, 22);
  }
}

function openPlayer(embedUrl, title, videoId = "") {
  if (!embedUrl && !videoId) return;
  const resolvedEmbed = embedUrl || `https://www.youtube-nocookie.com/embed/${videoId}`;
  const watchUrl = buildYouTubeWatchUrl(resolvedEmbed, videoId);

  document.getElementById("modal-title").textContent = title || "Video";
  document.getElementById("modal-frame").src = resolvedEmbed;

  const watchLink = document.getElementById("modal-watch-yt");
  if (watchLink) {
    if (watchUrl) {
      watchLink.href = watchUrl;
      watchLink.style.display = "inline-flex";
    } else {
      watchLink.removeAttribute("href");
      watchLink.style.display = "none";
    }
  }

  document.getElementById("player-modal").classList.add("open");
}

function closePlayer() {
  document.getElementById("player-modal").classList.remove("open");
  document.getElementById("modal-frame").src = "";
  const watchLink = document.getElementById("modal-watch-yt");
  if (watchLink) {
    watchLink.removeAttribute("href");
    watchLink.style.display = "none";
  }
}

document.getElementById("search-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  renderPlaylists();
  renderStreams();
  renderSearchResults(true);
});

document.getElementById("search-input")?.addEventListener("input", () => {
  renderPlaylists();
  renderStreams();
  renderSearchResults(false);
});

document.getElementById("search-clear-btn")?.addEventListener("click", () => {
  const input = document.getElementById("search-input");
  if (input) input.value = "";
  renderPlaylists();
  renderStreams();
  renderSearchResults(false);
});

document.getElementById("theme-toggle")?.addEventListener("click", () => {
  document.body.classList.toggle("light");
});

document.getElementById("random-btn")?.addEventListener("click", () => {
  const vids = (DATA?.playlists || []).flatMap((p) => p.videos || []);
  if (!vids.length) return;
  const pick = vids[Math.floor(Math.random() * vids.length)];
  openPlayer(pick.embedUrl, getLocalizedTitle(pick.title), pick.videoId || "");
});

document.getElementById("playlist-modal-close")?.addEventListener("click", closePlaylistModal);
document.getElementById("playlist-modal")?.addEventListener("click", (e) => {
  if (e.target.id === "playlist-modal") closePlaylistModal();
});

document.getElementById("modal-close")?.addEventListener("click", closePlayer);
document.getElementById("player-modal")?.addEventListener("click", (e) => {
  if (e.target.id === "player-modal") closePlayer();
});

boot();

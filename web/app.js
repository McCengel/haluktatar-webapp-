let DATA = null;
let activeCategory = "all";

async function loadData() {
  const res = await fetch("./data/site_data.json", { cache: "no-store" });
  DATA = await res.json();
  renderAll();
}

function renderAll() {
  const ch = DATA.channel || {};
  document.getElementById("sb-name").textContent = ch.displayName || "Haluk Tatar";
  document.getElementById("sb-tagline").textContent = ch.tagline || "";
  document.getElementById("about-name").textContent = ch.displayName || "Haluk Tatar";
  document.getElementById("about-tagline").textContent = ch.tagline || "";
  document.getElementById("about-bio").textContent = ch.bio || "";
  document.getElementById("stat-subs").textContent = ch.stats?.subscribers || "-";
  document.getElementById("stat-videos").textContent = ch.stats?.videos || "-";
  document.getElementById("stat-views").textContent = ch.stats?.views || "-";

  const hero = DATA.hero || {};
  document.getElementById("hero-badge").textContent = hero.badge || "Popüler";
  document.getElementById("hero-title").textContent = hero.title || "";
  document.getElementById("hero-desc").textContent = hero.description || "";
  document.getElementById("hero-thumb").src = hero.thumbnail || "";
  document.getElementById("hero-play").onclick = () => openPlayer(hero.embedUrl, hero.title);

  const catGrid = document.getElementById("cat-grid");
  catGrid.innerHTML = "";
  (DATA.categories || []).forEach((cat) => {
    const btn = document.createElement("button");
    btn.className = "cat-tile";
    btn.style.background = cat.color || "#334155";
    btn.innerHTML = `<div>${cat.label}</div><small style="opacity:.85">${cat.playlistCount} Liste</small>`;
    btn.onclick = () => {
      activeCategory = cat.id;
      renderPlaylists();
      document.getElementById("playlists-section").scrollIntoView({ behavior: "smooth" });
    };
    catGrid.appendChild(btn);
  });

  const rmGrid = document.getElementById("roadmap-grid");
  rmGrid.innerHTML = "";
  (DATA.roadmaps || []).forEach((rm) => {
    const div = document.createElement("div");
    div.className = "card";
    div.innerHTML = `<span class="badge">${rm.badge || "Seri"}</span><h4>${rm.title}</h4><p style="color:var(--muted)">${rm.videoCount} Video · Yol Haritası</p>`;
    rmGrid.appendChild(div);
  });

  const socials = document.getElementById("socials-list");
  socials.innerHTML = "";
  (ch.socials || []).forEach((s) => {
    const a = document.createElement("a");
    a.className = "social-link";
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noopener";
    a.style.background = s.color || "#334155";
    a.innerHTML = `<span>${s.label}<br><small style="opacity:.85">${s.handle || ""}</small></span><span>›</span>`;
    socials.appendChild(a);
  });

  renderPlaylists();
}

function renderPlaylists() {
  const q = (document.getElementById("search-input").value || "").toLowerCase().trim();
  const grid = document.getElementById("pl-grid");
  grid.innerHTML = "";
  const list = (DATA.playlists || []).filter((pl) => {
    const catOk = activeCategory === "all" || pl.categoryId === activeCategory;
    const textOk = !q || pl.title.toLowerCase().includes(q) || pl.videos.some((v) => v.title.toLowerCase().includes(q));
    return catOk && textOk;
  });

  list.slice(0, 60).forEach((pl) => {
    const div = document.createElement("div");
    div.className = "card";
    const first = pl.videos?.[0];
    div.innerHTML = `
      <img src="${pl.thumbnail || ""}" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:10px;margin-bottom:10px">
      <strong>${pl.title}</strong>
      <p style="color:var(--muted);margin:6px 0 10px">${pl.videoCount} Video</p>
      <button class="btn-primary" ${first ? "" : "disabled"}>İzle</button>
    `;
    if (first) {
      div.querySelector("button").onclick = () => openPlayer(first.embedUrl, first.title);
    }
    grid.appendChild(div);
  });
}

function openPlayer(embedUrl, title) {
  if (!embedUrl) return;
  document.getElementById("modal-title").textContent = title || "Video";
  document.getElementById("modal-frame").src = embedUrl;
  document.getElementById("player-modal").classList.add("open");
}

function closePlayer() {
  document.getElementById("player-modal").classList.remove("open");
  document.getElementById("modal-frame").src = "";
}

document.getElementById("search-input").addEventListener("input", renderPlaylists);
document.getElementById("theme-toggle").addEventListener("click", () => document.body.classList.toggle("light"));
document.getElementById("random-btn").addEventListener("click", () => {
  const vids = (DATA?.playlists || []).flatMap((p) => p.videos || []);
  if (!vids.length) return;
  const pick = vids[Math.floor(Math.random() * vids.length)];
  openPlayer(pick.embedUrl, pick.title);
});
document.getElementById("modal-close").addEventListener("click", closePlayer);
document.getElementById("player-modal").addEventListener("click", (e) => {
  if (e.target.id === "player-modal") closePlayer();
});

loadData();

const state = {
  audience: "part",
  theme: "Tous",
  kind: "Tous",
  query: ""
};

let ITEMS = [];
const $ = (id) => document.getElementById(id);
const THEMES = [
  "Tous", "Famille", "Travail", "Logement", "Immobilier",
  "Consommation", "ImpÃ´ts", "NumÃ©rique", "SantÃ©", "PÃ©nal",
  "Entreprises", "Europe", "Autres"
];

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function formatDate(value, options = {}) {
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR", options);
}

function filteredItems() {
  const query = state.query.trim().toLocaleLowerCase("fr");
  return ITEMS.filter((item) => {
    if (state.theme !== "Tous" && item.th !== state.theme) return false;
    if (state.kind !== "Tous" && item.kind !== state.kind) return false;
    if (query) {
      const searchable = [item.t, item.simple, item.pro, item.s, item.th, item.kind]
        .join(" ").toLocaleLowerCase("fr");
      if (!searchable.includes(query)) return false;
    }
    return true;
  }).sort((a, b) => String(b.d).localeCompare(String(a.d)));
}

function renderChips(containerId, values, stateKey) {
  const host = $(containerId);
  host.innerHTML = "";
  values.forEach((value) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = value;
    button.setAttribute("aria-pressed", String(state[stateKey] === value));
    button.addEventListener("click", () => {
      state[stateKey] = value;
      render();
    });
    host.appendChild(button);
  });
}

function renderFeatured() {
  const host = $("featured-content");
  const latest = [...ITEMS].sort((a, b) => String(b.d).localeCompare(String(a.d)))[0];

  if (!latest) {
    host.innerHTML = '<p class="muted">Aucune actualitÃ© nâ€™est encore disponible. La rubrique sera alimentÃ©e lors de la premiÃ¨re collecte.</p>';
    return;
  }

  const summary = state.audience === "pro" ? latest.pro : latest.simple;
  const safeUrl = /^https?:\/\//i.test(latest.url || "") ? latest.url : "";
  host.innerHTML = `
    <h3 class="featured-title">${escapeHTML(latest.t)}</h3>
    <p class="featured-summary">${escapeHTML(summary || "Consultez la source dâ€™origine pour prendre connaissance de cette publication.")}</p>
    <div class="featured-meta">${escapeHTML(latest.s)} Â· ${escapeHTML(formatDate(latest.d))} Â· ${escapeHTML(latest.th)}</div>
    ${safeUrl ? `<a href="${escapeHTML(safeUrl)}" target="_blank" rel="noopener noreferrer">Consulter la source officielle</a>` : ""}
  `;
}

function renderArticles() {
  const host = $("list");
  const rows = filteredItems();
  $("count").textContent = `${rows.length} ${rows.length > 1 ? "actualitÃ©s" : "actualitÃ©"}`;

  if (!rows.length) {
    host.innerHTML = '<p class="empty">Aucune actualitÃ© ne correspond Ã  ces critÃ¨res. Modifiez votre recherche ou retirez un filtre.</p>';
    return;
  }

  let previousDay = "";
  let output = "";

  rows.forEach((item) => {
    if (item.d !== previousDay) {
      output += `<h3 class="day-heading">${escapeHTML(formatDate(item.d, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</h3>`;
      previousDay = item.d;
    }

    const summary = state.audience === "pro" ? item.pro : item.simple;
    const safeUrl = /^https?:\/\//i.test(item.url || "") ? item.url : "";

    output += `
      <article class="article">
        <div class="article-meta">
          <span class="article-tag">${escapeHTML(item.kind)}</span>
          <span>${escapeHTML(item.th)}</span>
          <span>${escapeHTML(item.s)}</span>
        </div>
        <h3>${escapeHTML(item.t)}</h3>
        <p>${escapeHTML(summary || "RÃ©sumÃ© indisponible. Consultez la publication dâ€™origine.")}</p>
        <a class="source-link" href="${safeUrl ? escapeHTML(safeUrl) : "#"}" ${safeUrl ? 'target="_blank" rel="noopener noreferrer"' : ""}>Consulter la source dâ€™origine</a>
      </article>
    `;
  });

  host.innerHTML = output;
}

function render() {
  renderChips("themes", THEMES, "theme");
  const kinds = ["Tous", ...new Set(ITEMS.map((item) => item.kind).filter(Boolean).sort())];
  renderChips("kinds", kinds, "kind");
  renderFeatured();
  renderArticles();
}

document.querySelectorAll("[data-audience]").forEach((button) => {
  button.addEventListener("click", () => {
    state.audience = button.dataset.audience;
    document.querySelectorAll("[data-audience]").forEach((tab) => {
      const active = tab.dataset.audience === state.audience;
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-pressed", String(active));
    });
    render();
  });
});

$("search-toggle").addEventListener("click", () => {
  const panel = $("search-panel");
  const willOpen = panel.hidden;
  panel.hidden = !willOpen;
  $("search-toggle").setAttribute("aria-expanded", String(willOpen));
  if (willOpen) $("search-input").focus();
});

$("search-input").addEventListener("input", (event) => {
  state.query = event.target.value;
  renderArticles();
});

fetch("items.json")
  .then((response) => {
    if (!response.ok) throw new Error(`Erreur HTTP ${response.status}`);
    return response.json();
  })
  .then((data) => {
    if (!Array.isArray(data)) throw new Error("Le fichier items.json doit contenir une liste.");
    ITEMS = data;
    render();
  })
  .catch((error) => {
    console.error("Chargement des actualitÃ©s impossible :", error);
    $("featured-content").innerHTML = '<p class="muted">Les actualitÃ©s ne sont pas disponibles pour le moment.</p>';
    $("list").innerHTML = '<p class="empty">Impossible de charger les actualitÃ©s. VÃ©rifiez le fichier items.json puis rÃ©essayez.</p>';
    $("count").textContent = "";
  });

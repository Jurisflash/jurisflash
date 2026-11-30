const state = {
  audience: "part",
  theme: "Tous",
  kind: "Tous",
  query: ""
};

let ITEMS = [];

const THEMES = [
  "Tous", "Logement", "Travail", "Famille", "Consommation",
  "Impôts", "Numérique", "Santé", "Pénal", "Entreprises",
  "Europe", "Autres"
];

const $ = id => document.getElementById(id);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDate(value, options = {
  day: "numeric",
  month: "long",
  year: "numeric"
}) {
  if (!value) return "";
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("fr-FR", options);
}

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "";
  } catch {
    return "";
  }
}

function sortedItems() {
  return [...ITEMS].sort((a, b) =>
    String(b.d || "").localeCompare(String(a.d || ""))
  );
}

function summary(item) {
  return state.audience === "pro"
    ? (item.pro || item.simple)
    : (item.simple || item.pro);
}

function filteredItems() {
  const query = state.query.trim().toLowerCase();

  return sortedItems().filter(item => {
    if (state.theme !== "Tous" && item.th !== state.theme) return false;
    if (state.kind !== "Tous" && item.kind !== state.kind) return false;

    if (query) {
      const content = [
        item.t, item.simple, item.pro, item.s, item.th, item.kind
      ].join(" ").toLowerCase();

      if (!content.includes(query)) return false;
    }

    return true;
  });
}

function renderFeatured() {
  const host = $("featured-content");
  const item = sortedItems()[0];

  if (!item) {
    host.innerHTML = '<p class="empty">Aucune publication disponible.</p>';
    return;
  }

  const url = safeUrl(item.url);

  host.innerHTML = `
    <h2>${escapeHTML(item.t)}</h2>
    <p>${escapeHTML(summary(item))}</p>
    <div class="meta">
      ${escapeHTML(formatDate(item.d))}
      · ${escapeHTML(item.s)}
      · ${escapeHTML(item.th)}
    </div>
    ${url ? `
      <a class="source-link" href="${escapeHTML(url)}"
         target="_blank" rel="noopener noreferrer">
        Consulter la publication d'origine ↗
      </a>
    ` : ""}
  `;
}

function renderLatest() {
  const host = $("latest-list");
  const items = sortedItems().slice(1, 5);

  if (!items.length) {
    host.innerHTML = '<p class="empty">Aucune autre publication.</p>';
    return;
  }

  host.innerHTML = items.map(item => {
    const url = safeUrl(item.url);

    return `
      <div class="latest-item">
        <small>${escapeHTML(formatDate(item.d, {
          day: "numeric", month: "short"
        }))} · ${escapeHTML(item.th)}</small>
        <a href="${escapeHTML(url || "#actualites")}"
           ${url ? 'target="_blank" rel="noopener noreferrer"' : ""}>
          ${escapeHTML(item.t)}
        </a>
      </div>
    `;
  }).join("");
}

function renderFilters(id, values, key) {
  const host = $(id);
  host.innerHTML = "";

  values.forEach(value => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = value;
    button.classList.toggle("active", state[key] === value);
    button.setAttribute("aria-pressed", String(state[key] === value));

    button.addEventListener("click", () => {
      state[key] = value;
      render();
    });

    host.appendChild(button);
  });
}

function renderArticles() {
  const host = $("list");
  const items = filteredItems();

  $("count").textContent =
    `${items.length} publication${items.length > 1 ? "s" : ""}`;

  if (!items.length) {
    host.innerHTML = '<p class="empty">Aucune publication ne correspond à votre recherche.</p>';
    return;
  }

  let previousDate = "";
  let html = "";

  items.forEach(item => {
    if (item.d !== previousDate) {
      html += `
        <h3 class="day-heading">
          ${escapeHTML(formatDate(item.d, {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
          }))}
        </h3>
      `;
      previousDate = item.d;
    }

    const url = safeUrl(item.url);

    const proBlock = state.audience === "pro" && item.pro ? `
      <div class="pro-reading">
        <strong>Lecture professionnelle</strong>
        <p>${escapeHTML(item.pro)}</p>
      </div>
    ` : "";

    html += `
      <article class="article">
        <div class="article-side">
          <strong>${escapeHTML(item.kind || "Publication")}</strong>
          <span>${escapeHTML(item.th || "Autres")}</span>
          <span>${escapeHTML(item.s || "")}</span>
        </div>

        <div>
          <h3>${escapeHTML(item.t)}</h3>
          <p>${escapeHTML(summary(item) || "Résumé indisponible.")}</p>
          ${proBlock}
          ${url ? `
            <a class="source-link"
               href="${escapeHTML(url)}"
               target="_blank"
               rel="noopener noreferrer">
              Consulter la source d'origine ↗
            </a>
          ` : ""}
        </div>
      </article>
    `;
  });

  host.innerHTML = html;
}

function render() {
  renderFeatured();
  renderLatest();

  renderFilters("themes", THEMES, "theme");

  const kinds = [
    "Tous",
    ...new Set(ITEMS.map(item => item.kind).filter(Boolean).sort())
  ];

  renderFilters("kinds", kinds, "kind");
  renderArticles();
}

document.querySelectorAll("[data-audience]").forEach(button => {
  button.addEventListener("click", () => {
    state.audience = button.dataset.audience;

    document.querySelectorAll("[data-audience]").forEach(tab => {
      tab.classList.toggle("active", tab === button);
      tab.setAttribute("aria-pressed", String(tab === button));
    });

    render();
  });
});

$("search-toggle").addEventListener("click", () => {
  const panel = $("search-panel");
  panel.hidden = !panel.hidden;

  if (!panel.hidden) {
    $("search-input").focus();
  }
});

$("search-input").addEventListener("input", event => {
  state.query = event.target.value;
  renderArticles();
});

$("clear-search").addEventListener("click", () => {
  $("search-input").value = "";
  state.query = "";
  renderArticles();
});

$("year").textContent = new Date().getFullYear();

fetch("items.json")
  .then(response => {
    if (!response.ok) throw new Error("Impossible de charger items.json");
    return response.json();
  })
  .then(data => {
    if (!Array.isArray(data)) {
      throw new Error("Le fichier items.json doit contenir une liste.");
    }

    ITEMS = data;
    render();
  })
  .catch(error => {
    console.error(error);
    $("featured-content").textContent =
      "Les publications ne sont pas disponibles actuellement.";
    $("latest-list").textContent = "";
    $("list").textContent =
      "Impossible de charger les actualités. Vérifiez items.json.";
  });

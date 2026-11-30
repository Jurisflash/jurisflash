
const content = document.getElementById("essentials-content");
const breadcrumb = document.getElementById("essentials-breadcrumb");

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

function safeURL(value) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

function paragraphs(items = []) {
  return items.map(item =>
    `<p>${escapeHTML(item)}</p>`
  ).join("");
}

function list(items = []) {
  return `
    <ul>
      ${items.map(item => `<li>${escapeHTML(item)}</li>`).join("")}
    </ul>
  `;
}

function showBreadcrumb(parts = []) {
  breadcrumb.innerHTML = parts.map((part, index) => {
    if (index === parts.length - 1) {
      return `<span>${escapeHTML(part.label)}</span>`;
    }

    return `<a href="${escapeHTML(part.url)}">${escapeHTML(part.label)}</a>`;
  }).join(" / ");
}

function showThemes(data) {
  showBreadcrumb([
    { label: "Accueil", url: "index.html" },
    { label: "Les essentiels du droit", url: "essentiels.html" }
  ]);

  content.innerHTML = `
    <div class="essentials-section-heading">
      <h2>Explorer par matière</h2>
      <p>Sélectionnez une matière pour consulter les fiches disponibles.</p>
    </div>

    <div class="essentials-grid">
      ${data.themes.map(theme => {
        const count = data.fiches.filter(
          fiche => fiche.theme === theme.id
        ).length;

        return `
          <a class="essential-theme"
             href="essentiels.html?theme=${encodeURIComponent(theme.id)}">

            <span class="essential-theme-number">
              ${String(data.themes.indexOf(theme) + 1).padStart(2, "0")}
            </span>

            <h3>${escapeHTML(theme.nom)}</h3>
            <p>${escapeHTML(theme.description)}</p>

            <span class="essential-theme-bottom">
              ${count} fiche${count > 1 ? "s" : ""}
              <span aria-hidden="true">→</span>
            </span>
          </a>
        `;
      }).join("")}
    </div>
  `;
}

function showTheme(data, themeId) {
  const theme = data.themes.find(item => item.id === themeId);

  if (!theme) {
    showNotFound();
    return;
  }

  const fiches = data.fiches.filter(
    fiche => fiche.theme === themeId
  );

  showBreadcrumb([
    { label: "Les essentiels du droit", url: "essentiels.html" },
    { label: theme.nom, url: `essentiels.html?theme=${encodeURIComponent(theme.id)}` }
  ]);

  content.innerHTML = `
    <section class="essential-category-header">
      <a href="essentiels.html" class="essential-back">
        ← Toutes les matières
      </a>

      <p class="eyebrow">LES ESSENTIELS DU DROIT</p>
      <h1>${escapeHTML(theme.nom)}</h1>
      <p>${escapeHTML(theme.description)}</p>
    </section>

    <div class="essentials-section-heading">
      <h2>Les fiches de la matière</h2>
      <p>${fiches.length} fiche${fiches.length > 1 ? "s" : ""} disponible${fiches.length > 1 ? "s" : ""}</p>
    </div>

    ${
      fiches.length
        ? `<div class="essential-articles">
            ${fiches.map(fiche => `
              <a class="essential-article"
                 href="essentiels.html?fiche=${encodeURIComponent(fiche.id)}">

                <span class="essential-article-date">
                  ${escapeHTML(fiche.date || "")}
                </span>

                <h3>${escapeHTML(fiche.titre)}</h3>
                <p>${escapeHTML(fiche.sous_titre || "")}</p>

                <span class="essential-read">Lire la fiche →</span>
              </a>
            `).join("")}
          </div>`
        : `<p class="essential-empty">
             Aucune fiche n'est encore disponible dans cette matière.
             De nouvelles fiches seront ajoutées progressivement.
           </p>`
    }
  `;
}

function showArticle(data, ficheId) {
  const fiche = data.fiches.find(item => item.id === ficheId);

  if (!fiche) {
    showNotFound();
    return;
  }

  const theme = data.themes.find(
    item => item.id === fiche.theme
  );

  if (!theme) {
    showNotFound();
    return;
  }

  showBreadcrumb([
    { label: "Les essentiels du droit", url: "essentiels.html" },
    { label: theme.nom, url: `essentiels.html?theme=${encodeURIComponent(theme.id)}` },
    { label: fiche.titre, url: `essentiels.html?fiche=${encodeURIComponent(fiche.id)}` }
  ]);

  content.innerHTML = `
    <article class="essential-detail">

      <a class="essential-back"
         href="essentiels.html?theme=${encodeURIComponent(theme.id)}">
        ← Retour à ${escapeHTML(theme.nom)}
      </a>

      <p class="eyebrow">LES ESSENTIELS DU DROIT · ${escapeHTML(theme.nom)}</p>

      <h1>${escapeHTML(fiche.titre)}</h1>

      <p class="essential-subtitle">
        ${escapeHTML(fiche.sous_titre || "")}
      </p>

      <p class="essential-date">
        Publié le ${escapeHTML(fiche.date || "")}
      </p>

      <section class="essential-reading">
        <h2>Comprendre</h2>
        ${paragraphs(fiche.particulier)}
      </section>

      <section class="essential-reading">
        <h2>Le point juridique</h2>
        ${paragraphs(fiche.professionnel)}
      </section>

      ${
        fiche.points?.length
          ? `<section class="essential-reading">
               <h2>Les points essentiels à retenir</h2>
               ${list(fiche.points)}
             </section>`
          : ""
      }

      ${
        fiche.references?.length
          ? `<section class="essential-reading">
               <h2>Références juridiques</h2>
               ${list(fiche.references)}
             </section>`
          : ""
      }

      ${
        fiche.sources?.length
          ? `<section class="essential-reading">
               <h2>Sources officielles</h2>
               <ul>
                 ${fiche.sources.map(source => `
                   <li>
                     <a href="${escapeHTML(safeURL(source.url))}"
                        target="_blank"
                        rel="noopener noreferrer">
                       ${escapeHTML(source.nom)} ↗
                     </a>
                   </li>
                 `).join("")}
               </ul>
             </section>`
          : ""
      }

      <p class="essential-disclaimer">
        Cette fiche est proposée à titre informatif et ne constitue pas
        un conseil juridique personnalisé. Vérifiez les textes applicables
        et leur version en vigueur.
      </p>

    </article>
  `;
}

function showNotFound() {
  showBreadcrumb([
    { label: "Les essentiels du droit", url: "essentiels.html" }
  ]);

  content.innerHTML = `
    <div class="essential-empty">
      <h2>Page introuvable</h2>
      <p>La rubrique ou la fiche demandée n'existe pas.</p>
      <a href="essentiels.html">Retour aux essentiels du droit</a>
    </div>
  `;
}

async function initEssentials() {
  try {
    const response = await fetch("essentiels.json");

    if (!response.ok) {
      throw new Error("Impossible de charger les fiches.");
    }

    const data = await response.json();

    const params = new URLSearchParams(window.location.search);
    const themeId = params.get("theme");
    const ficheId = params.get("fiche");

    if (ficheId) {
      showArticle(data, ficheId);
    } else if (themeId) {
      showTheme(data, themeId);
    } else {
      showThemes(data);
    }

  } catch (error) {
    content.innerHTML = `
      <p class="essential-empty">
        Impossible de charger les rubriques pour le moment.
        Veuillez réessayer ultérieurement.
      </p>
    `;
    console.error(error);
  }
}

initEssentials();

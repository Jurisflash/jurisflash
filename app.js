"""Collecte les flux RSS juridiques, crée des synthèses et met à jour items.json."""

import datetime as dt
import html
import json
import os
import re
import time

import feedparser
from anthropic import Anthropic

# SOURCES : les URL sont reprises de la configuration communiquée.
# Vérifiez individuellement que chaque adresse renvoie toujours un flux RSS valide.
# N'ajoutez que des sources officielles ou institutionnelles et vérifiez leurs conditions de réutilisation.
FEEDS = [
    ("Justice Gouv", "Actualités", "https://www.justice.gouv.fr/rss/actualites-evenements"),
    ("Conseil d'État – Jurisprudence", "Jurisprudence", "https://www.conseil-etat.fr/rss/analyses-de-jurisprudence-rss"),
    ("Conseil d'État – Actualités", "Actualités", "https://www.conseil-etat.fr/rss/actualites-rss"),
    ("Conseil d'État – Avis", "Avis", "https://www.conseil-etat.fr/rss/avis-rss"),
    ("Conseil constitutionnel", "Droit constitutionnel", "https://www.conseil-constitutionnel.fr/flux/rss.xml"),
    ("Assemblée nationale – Commission des lois", "Actualités", "https://www2.assemblee-nationale.fr/feeds/detail/ID_59051/(type)/instance"),
    ("Sénat – Textes", "Textes officiels", "https://www.senat.fr/rss/textes.rss"),
    ("Sénat – Rapports", "Actualités", "https://www.senat.fr/rss/rapports.rss"),
    ("Défenseur des droits", "Actualités", "https://www.defenseurdesdroits.fr/rss.xml"),
    ("Sénat – Logement et urbanisme", "Actualités", "https://www.senat.fr/themes/rss/therss16.rss"),
    ("BOFiP", "Droit fiscal", "https://bofip.impots.gouv.fr/bofip/ext/rss.xml?actualites=1&publications=1&maxR=10&maxJ=14"),
]

ALLOWED_KINDS = {
    "Textes officiels",
    "Jurisprudence",
    "Actualités",
    "Avis",
    "Droit constitutionnel",
    "Droit fiscal",
    "Autorités",
}

THEMES = [
    "Logement", "Immobilier", "Travail", "Famille", "Consommation",
    "Impôts", "Numérique", "Santé", "Pénal", "Entreprises", "Europe", "Autres"
]

# Vous pouvez remplacer le modèle via la variable ANTHROPIC_MODEL dans GitHub Actions.
MODEL = os.getenv("ANTHROPIC_MODEL") or "claude-haiku-5-5"
DAYS = 21
MAX_NEW = 40
MAX_KEEP = 400
OUT = "items.json"

client = Anthropic()  # utilise ANTHROPIC_API_KEY fourni par l'environnement


def clean(value):
    """Retire les balises HTML et normalise les espaces."""
    value = re.sub(r"<[^>]+>", " ", value or "")
    return re.sub(r"\s+", " ", html.unescape(value)).strip()


def parse_json_response(raw):
    """Extrait et valide l'objet JSON renvoyé par le modèle."""
    match = re.search(r"\{.*\}", raw, re.S)
    if not match:
        raise ValueError("La réponse du modèle ne contient pas d'objet JSON.")
    data = json.loads(match.group(0))
    if not isinstance(data, dict):
        raise ValueError("La réponse du modèle n'est pas un objet JSON.")
    if data.get("theme") not in THEMES:
        data["theme"] = "Autres"
    data["simple"] = clean(data.get("simple", ""))
    data["pro"] = clean(data.get("pro", ""))
    return data


def enrich(title, snippet, source):
    prompt = f"""Tu rédiges des synthèses pour Jurisflash, une plateforme française de veille juridique.

Source : {source}
Titre : {title}
Extrait : {snippet[:1200]}

Réponds uniquement par un objet JSON valide contenant :
- "theme" : un seul choix parmi {THEMES}
- "simple" : une synthèse accessible à un particulier, en une ou deux phrases
- "pro" : une synthèse destinée à un professionnel du droit, en une ou deux phrases, précisant si possible l'enjeu juridique ou la portée de la publication

Règles impératives :
- Emploie un vocabulaire juridique précis, mais compréhensible.
- Reformule avec tes propres mots.
- N'invente aucun fait absent du titre ou de l'extrait.
- Ne présente pas une hypothèse comme une règle établie.
- Ne donne pas de conseil juridique personnalisé.
- Si l'extrait est insuffisant, indique que la source doit être consultée pour connaître le contenu exact.
- Ne cite pas de données personnelles inutiles.
"""
    response = client.messages.create(
        model=MODEL,
        max_tokens=600,
        messages=[{"role": "user", "content": prompt}],
    )
    text_parts = [
        block.text for block in response.content
        if getattr(block, "type", None) == "text"
    ]
    if not text_parts:
        raise ValueError("Aucun texte reçu du modèle.")
    return parse_json_response("\n".join(text_parts))


def load_items():
    try:
        with open(OUT, encoding="utf-8") as file:
            data = json.load(file)
        return data if isinstance(data, list) else []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def entry_date(entry):
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")
    if parsed:
        return dt.date(*parsed[:3])
    return dt.date.today()


def main():
    items = load_items()
    known = {item.get("url") for item in items if item.get("url")}
    cutoff = dt.date.today() - dt.timedelta(days=DAYS)
    new_count = 0

    for name, kind, url in FEEDS:
        if not url or url.startswith("COLLEZ") or kind not in ALLOWED_KINDS:
            continue

        feed = feedparser.parse(url)
        if getattr(feed, "bozo", False):
            print(f"Flux potentiellement incorrect : {name} — {getattr(feed, 'bozo_exception', '')}")

        for entry in feed.entries:
            if new_count >= MAX_NEW:
                break

            link = entry.get("link", "")
            if not link or link in known:
                continue

            day = entry_date(entry)
            if day < cutoff:
                continue

            title = clean(entry.get("title", ""))
            snippet = clean(entry.get("summary", "") or entry.get("description", ""))
            if not title:
                continue

            try:
                info = enrich(title, snippet, name)
            except Exception as error:
                print("Résumé impossible :", title[:80], error)
                continue

            items.append({
                "d": day.isoformat(),
                "s": name,
                "kind": kind,
                "t": title,
                "th": info["theme"],
                "simple": info["simple"],
                "pro": info["pro"],
                "url": link,
            })
            known.add(link)
            new_count += 1
            time.sleep(0.3)

        if new_count >= MAX_NEW:
            break

    items.sort(key=lambda item: item.get("d", ""), reverse=True)
    items = items[:MAX_KEEP]

    with open(OUT, "w", encoding="utf-8") as file:
        json.dump(items, file, ensure_ascii=False, indent=2)

    print(f"{new_count} nouvel(aux) article(s), {len(items)} au total.")


if __name__ == "__main__":
    main()

import datetime as dt
import html
import json
import os
import re
import time

import feedparser
from anthropic import Anthropic

# SOURCES RSS
FEEDS = [
    ("Justice Gouv", "Actualités", "https://www.justice.gouv.fr/rss/actualites-evenements"),
    ("Conseil d'État", "Jurisprudence", "https://www.conseil-etat.fr/rss/analyses-de-jurisprudence-rss"),
    ("Conseil d'État", "Actualités", "https://www.conseil-etat.fr/rss/actualites-rss"),
    ("Conseil d'État", "Avis", "https://www.conseil-etat.fr/rss/avis-rss"),
    ("Conseil constitutionnel", "Actualités", "https://www.conseil-constitutionnel.fr/flux/rss.xml"),
    ("Assemblée nationale", "Actualités", "https://www2.assemblee-nationale.fr/feeds/detail/ID_59051/(type)/instance"),
    ("Sénat", "Textes officiels", "https://www.senat.fr/rss/textes.rss"),
    ("Sénat", "Rapports", "https://www.senat.fr/rss/rapports.rss"),
    ("Défenseur des droits", "Actualités", "https://www.defenseurdesdroits.fr/rss.xml"),
    ("BOFiP", "Actualités", "https://bofip.impots.gouv.fr/bofip/ext/rss.xml?actualites=1&publications=1&maxR=10&maxJ=14"),
]

THEMES = [
    "Logement", "Travail", "Famille", "Consommation",
    "Impôts", "Numérique", "Santé", "Pénal",
    "Entreprises", "Europe", "Autres"
]

MODEL = os.getenv("ANTHROPIC_MODEL", "claude-haiku-5-5")
DAYS = 21
MAX_NEW = 40
MAX_KEEP = 400
OUT = "items.json"

client = Anthropic()


def clean(value):
    value = re.sub(r"<[^>]+>", " ", value or "")
    return re.sub(r"\s+", " ", html.unescape(value)).strip()


def parse_response(raw):
    match = re.search(r"\{.*\}", raw, re.S)

    if not match:
        raise ValueError("Réponse JSON introuvable.")

    data = json.loads(match.group(0))

    if not isinstance(data, dict):
        raise ValueError("Format JSON invalide.")

    if data.get("theme") not in THEMES:
        data["theme"] = "Autres"

    return {
        "theme": data["theme"],
        "simple": clean(data.get("simple", "")),
        "pro": clean(data.get("pro", ""))
    }


def enrich(title, snippet, source):
    prompt = f"""
Tu rédiges des synthèses juridiques pour Jurisflash.

Source : {source}
Titre : {title}
Extrait : {snippet[:1200]}

Réponds uniquement en JSON valide avec trois propriétés :
- theme : une matière parmi {THEMES}
- simple : résumé accessible à un particulier en une ou deux phrases
- pro : résumé juridique technique pour un professionnel en une ou deux phrases

N'invente aucun fait, article, décision ou règle.
Ne présente jamais une hypothèse comme une règle certaine.
Si les informations sont insuffisantes, indique qu'il faut consulter la source originale.
"""

    response = client.messages.create(
        model=MODEL,
        max_tokens=600,
        messages=[{"role": "user", "content": prompt}]
    )

    text = "\n".join(
        block.text for block in response.content
        if getattr(block, "type", None) == "text"
    )

    return parse_response(text)


def load_items():
    try:
        with open(OUT, encoding="utf-8") as file:
            data = json.load(file)
        return data if isinstance(data, list) else []
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def get_date(entry):
    parsed = entry.get("published_parsed") or entry.get("updated_parsed")

    if parsed:
        return dt.date(*parsed[:3])

    return dt.date.today()


def main():
    items = load_items()
    known = {item.get("url") for item in items if item.get("url")}
    cutoff = dt.date.today() - dt.timedelta(days=DAYS)
    new_count = 0

    for source, kind, url in FEEDS:
        print(f"Lecture : {source} — {url}")

        feed = feedparser.parse(url)

        if getattr(feed, "bozo", False):
            print("Avertissement flux :", source, feed.bozo_exception)

        for entry in feed.entries:
            if new_count >= MAX_NEW:
                break

            link = entry.get("link", "")

            if not link or link in known:
                continue

            day = get_date(entry)

            if day < cutoff:
                continue

            title = clean(entry.get("title", ""))
            snippet = clean(
                entry.get("summary", "")
                or entry.get("description", "")
            )

            if not title:
                continue

            try:
                result = enrich(title, snippet, source)
            except Exception as error:
                print("Erreur résumé :", title, error)
                continue

            items.append({
                "d": day.isoformat(),
                "s": source,
                "kind": kind,
                "t": title,
                "th": result["theme"],
                "simple": result["simple"],
                "pro": result["pro"],
                "url": link
            })

            known.add(link)
            new_count += 1
            time.sleep(0.3)

        if new_count >= MAX_NEW:
            break

    items.sort(
        key=lambda item: item.get("d", ""),
        reverse=True
    )

    items = items[:MAX_KEEP]

    with open(OUT, "w", encoding="utf-8") as file:
        json.dump(items, file, ensure_ascii=False, indent=2)

    print(f"{new_count} nouvelles publications. Total : {len(items)}.")


if __name__ == "__main__":
    main()

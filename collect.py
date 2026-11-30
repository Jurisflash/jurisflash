"""Collecte les flux RSS juridiques, résume avec Claude, écrit items.json."""
import datetime as dt
import html
import json
import os
import re
import time

import feedparser
from anthropic import Anthropic

# 1) Vos sources : UNIQUEMENT des sources officielles ou institutionnelles.
#    Format : (nom affiché, type de source, URL du flux RSS)
#    Types autorisés : voir ALLOWED_KINDS. Aucun média de presse.
#    Les lignes dont l'URL commence par COLLEZ sont ignorées.
#    Avant d'ajouter une source, lisez ses conditions de réutilisation
#    (page "mentions légales" ou "réutilisation des données").
FEEDS = [
    ("Justice Gouv", "Actualités", "https://www.justice.gouv.fr/rss/actualites-evenements"),
    ("Conseil d'État", "Jurisprudence", "https://www.conseil-etat.fr/rss/analyses-de-jurisprudence-rss"),
    ("Conseil d'État – Actualités ", "Actualité", "https://www.conseil-etat.fr/rss/actualites-rss"),
    ("Conseil d'État – avis", "Actualités", "https://www.conseil-etat.fr/rss/avis-rss"),
    ("Conseil constitutionnel", "Droit constitutionnel", "https://www.conseil-constitutionnel.fr/flux/rss.xml"),
    ("Assemblée nationale – commission des lois", "Actualités", "https://www2.assemblee-nationale.fr/feeds/detail/ID_59051/(type)/instance"),
    ("Sénat", "Actualités", "https://www.senat.fr/rss/textes.rss"),
    ("Sénat", "Actualités", "https://www.senat.fr/rss/rapports.rss"),
    ("Défenseur des droits", "Actualités", "https://www.defenseurdesdroits.fr/rss.xml"),
    ("Sénat – Logement et urbanisme", "Actualités", "https://www.senat.fr/themes/rss/therss16.rss"),
    ("BOFiP", "Droit fiscal", "https://bofip.impots.gouv.fr/bofip/ext/rss.xml?actualites=1&publications=1&maxR=10&maxJ=14"),
]
ALLOWED_KINDS = {"Textes officiels", "Jurisprudence","Actualités", "Avis", "Droit constitutionnel", "Autorités"}

THEMES = ["Logement", "Immobilier", "Travail", "Famille", "Consommation", "Impôts",
          "Numérique", "Santé", "Pénal", "Entreprises", "Europe", "Autres"]
MODEL = "claude-haiku-5-5"
DAYS = 21          # ignorer les articles plus vieux
MAX_NEW = 40       # limite de nouveaux articles résumés par exécution
MAX_KEEP = 400     # taille maximale de l'historique
OUT = "items.json"

client = Anthropic()  # lit la variable ANTHROPIC_API_KEY


def clean(text):
    text = re.sub(r"<[^>]+>", " ", text or "")
    return re.sub(r"\s+", " ", html.unescape(text)).strip()


def enrich(title, snippet, source):
    prompt = f"""Tu aides un site de veille juridique française.
Source : {source}
Titre : {title}
Extrait : {snippet[:900]}

Réponds uniquement par un objet JSON avec ces clés :
- "theme" : un seul choix parmi {THEMES}
- "simple" : 1 à 2 phrases en français courant pour un particulier
- "pro" : 1 à 2 phrases pour un professionnel du droit (points d'attention, portée)

Règles : reformule avec tes propres mots, ne recopie pas l'extrait, n'invente
aucun fait absent du titre ou de l'extrait, ne donne pas de conseil juridique.
N'écris le nom d'aucun magistrat ni d'aucune personne privée, n'évalue ni ne
compare aucun juge. Fais 1 phrase courte par résumé (20 mots maximum)."""
    r = client.messages.create(model=MODEL, max_tokens=500,
                               messages=[{"role": "user", "content": prompt}])
    data = json.loads(re.search(r"\{.*\}", r.content[0].text, re.S).group(0))
    if data.get("theme") not in THEMES:
        data["theme"] = "Autres"
    return data


def main():
    try:
        items = json.load(open(OUT, encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        items = []
    known = {i["url"] for i in items}
    limit = dt.date.today() - dt.timedelta(days=DAYS)
    new = 0

    for name, kind, url in FEEDS:
        if url.startswith("COLLEZ") or kind not in ALLOWED_KINDS:
            continue
        feed = feedparser.parse(url)
        for e in feed.entries:
            link = e.get("link", "")
            if not link or link in known or new >= MAX_NEW:
                continue
            t = e.get("published_parsed") or e.get("updated_parsed")
            day = dt.date(*t[:3]) if t else dt.date.today()
            if day < limit:
                continue
            title = clean(e.get("title"))
            snippet = clean(e.get("summary", ""))
            try:
                info = enrich(title, snippet, name)
            except Exception as err:  # on saute l'article et on continue
                print("Résumé impossible :", title[:60], err)
                continue
            items.append({"d": day.isoformat(), "s": name, "kind": kind,
                          "t": title, "th": info["theme"],
                          "simple": clean(info.get("simple")),
                          "pro": clean(info.get("pro")), "url": link})
            known.add(link)
            new += 1
            time.sleep(0.3)

    items.sort(key=lambda i: i["d"], reverse=True)
    items = items[:MAX_KEEP]
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print(f"{new} nouveaux articles, {len(items)} au total")


if __name__ == "__main__":
    main()

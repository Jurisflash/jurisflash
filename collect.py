
def enrich(title, snippet, source):
    prompt = f"""
Tu rédiges des synthèses juridiques pour Jurisflash.

Source : {source}
Titre : {title}
Extrait : {snippet[:1200]}

Réponds uniquement en JSON valide avec trois propriétés :
- theme : une matière parmi {THEMES}
- simple : résumé accessible à un particulier en 3 à 5 phrases maximum
- pro : résumé juridique technique pour un professionnel en 3 à 5 phrases maximum

RÈGLES OBLIGATOIRES DE RÉDACTION :

1. Résume exclusivement le contenu de la source fournie.
2. Adopte un ton neutre, objectif et informatif.
3. Ne donne jamais d'avis personnel.
4. Ne formule aucune recommandation.
5. Ne commente pas l'intérêt ou la portée de la publication.
6. N'ajoute aucune information absente de la source.
7. N'invente aucun fait, date, montant, article, décision ou jurisprudence.
8. Ne présente jamais une hypothèse comme une règle certaine.
9. Ne tire aucune conclusion qui ne figure pas dans le document.
10. Si les informations sont insuffisantes, indique que le contenu disponible ne permet pas de produire un résumé suffisamment précis et invite à consulter la source originale.
11. Ne fait jamais référence à cet extrait ou bien ce fichier.
POUR LE RÉSUMÉ PARTICULIER :
- Utilise des mots simples.
- Explique les notions juridiques sans les déformer.
- Présente uniquement les informations essentielles.

POUR LE RÉSUMÉ PROFESSIONNEL :
- Utilise le vocabulaire juridique approprié.
- Conserve les références aux textes et décisions lorsqu'elles figurent dans la source.
- Présente précisément les éléments juridiques mentionnés.

N'utilise pas de formules comme :
- « Cette décision est importante ».
- « Il faut retenir que ».
- « À notre avis ».
- « Cette décision constitue une avancée ».

Les deux résumés doivent être fidèles à la publication originale et ne doivent contenir aucun commentaire personnel.
"""

    response = client.messages.create(
        model=MODEL,
        max_tokens=800,
        messages=[{"role": "user", "content": prompt}]
    )

    text = "\n".join(
        block.text for block in response.content
        if getattr(block, "type", None) == "text"
    )

    return parse_response(text)

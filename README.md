# Jurisflash

Site de veille juridique statique, publiable avec GitHub Pages. L'interface est volontairement éditoriale et sobre : navigation simple, rubriques, publications classées par date et renvoi vers les sources d'origine.

## Contenu du dépôt

- `index.html` : structure de la page d'accueil.
- `style.css` : présentation du site. Les couleurs principales se règlent dans `:root`.
- `app.js` : affichage, filtres, recherche et choix du niveau de lecture.
- `items.json` : publications affichées sur le site.
- `collect.py` : collecte des flux RSS et rédaction de deux synthèses.
- `requirements.txt` : dépendances Python.
- `.github/workflows/update.yml` : lancement automatique quotidien de la collecte.
- `mentions-legales.html`, `cgu.html`, `confidentialite.html` : pages d'information légale.

## Publication sur GitHub Pages

1. Crée un dépôt GitHub (par exemple `jurisflash`).
2. Dépose tous les fichiers en conservant exactement l'arborescence, notamment le dossier `.github/workflows`.
3. Ouvre `Settings` → `Pages`, puis sélectionne `Deploy from a branch`, la branche `main` et le dossier `/ (root)`.
4. Enregistre. GitHub indiquera l'adresse publique du site.

## Activer la collecte automatique

1. Dans le dépôt, ouvre `Settings` → `Secrets and variables` → `Actions`.
2. Dans `Secrets`, ajoute `ANTHROPIC_API_KEY` avec ta clé API Anthropic. Ne place jamais cette clé dans `index.html`, `app.js`, `collect.py` ou un autre fichier public.
3. Dans `Actions`, ouvre le workflow « Mise à jour de la veille juridique » et lance `Run workflow` pour un premier essai.
4. Le workflow s'exécute ensuite chaque jour à 6 h UTC. GitHub peut décaler l'exécution selon sa charge.

Le modèle est réglé par défaut sur `claude-haiku-5-5` dans le workflow et `collect.py`. Vérifie que cet identifiant est disponible pour ton compte Anthropic. Tu peux définir une variable de dépôt `ANTHROPIC_MODEL` pour choisir un autre modèle pris en charge.

## Sources et vérifications nécessaires

Les URL RSS de `collect.py` proviennent de la configuration de travail et ne sont pas garanties comme toujours actives. Teste chaque flux avant mise en production. Vérifie également les conditions de réutilisation des contenus et des métadonnées des producteurs. Jurisflash doit conserver le lien vers chaque publication d'origine.

## Avant la mise en ligne

- Vérifie et complète les mentions légales selon ton statut et les informations transmises à l'hébergeur.
- Vérifie la politique de confidentialité au regard des traitements réellement effectués par GitHub et par les éventuels prestataires.
- Vérifie les flux RSS et le modèle Anthropic.
- Remplace l'entrée de démonstration dans `items.json` en lançant le workflow, ou laisse le fichier vide (`[]`) avant la première collecte.
- Conserve hors du dépôt public tout document interne, notamment le registre des traitements.

## Fonctionnement sans collecte

Le site peut être publié sans clé API : il affichera simplement le contenu de `items.json`. La clé API n'est nécessaire que pour exécuter `collect.py` et produire les synthèses.

# Jeu « Entreprise apprenante » sur ton serveur (Coolify)

Les équipes scannent un QR code et jouent sur leur téléphone. **Aucun compte n'est nécessaire.**

- Téléphones des équipes : `https://ton-adresse/`
- Écran projeté : `https://ton-adresse/ecran?cle=TA_CLE`

Les élèves jouent en binômes : chaque binôme scanne le QR code et tape le nom de son équipe.

La clé empêche un élève d'ouvrir l'écran et de piloter le jeu à ta place.

---

## 1. Mettre les fichiers sur GitHub (5 min, sans ligne de commande)

1. Sur github.com : **New repository**. Nom : `jeu-entreprise-apprenante`, en **Public** (le dépôt ne contient aucun secret), puis **Create repository**.
2. Clique sur **uploading an existing file**.
3. Fais glisser **tout le contenu** du dossier dézippé : `Dockerfile`, `server.js`, `package.json`, `.dockerignore` et le dossier `public` avec tout ce qu'il contient.
4. **Commit changes**.

> Vérifie que le dossier `public/a/` (les voix en .mp3) est bien arrivé sur GitHub.

## 2. Créer l'application dans Coolify

1. Coolify → ton projet → **+ New** → **Public Repository**.
2. Colle l'URL du dépôt GitHub, branche `main`.
3. **Build Pack : Dockerfile**.
4. **Ports Exposes : `3000`**.
5. Onglet **Environment Variables** : ajoute `HOST_KEY` avec un mot de ton choix (par exemple `noemie2026`). C'est ta clé pour l'écran.
6. **Domains** : deux possibilités.
   - Rapide : garde l'adresse générée par Coolify (en `…sslip.io`).
   - Plus propre : `https://jeu.tondomaine.fr`. Dans ce cas, chez IONOS, ajoute un enregistrement DNS de type **A** : nom `jeu`, valeur = l'adresse IP de ton VPS. Coolify crée ensuite le certificat HTTPS tout seul.
7. **Deploy**.

**Test :** ouvre `https://ton-adresse/sante`. La page doit afficher `ok`.

## 3. Le jour de l'exposé

1. Sur l'ordinateur de la salle : ouvre `https://ton-adresse/ecran?cle=TA_CLE` et passe en plein écran (touche **F**).
2. Les équipes scannent le QR code et choisissent leur équipe. Une pastille verte s'affiche à côté de chaque équipe connectée.
3. **Lancer la partie**. Avec la touche **Espace**, tu enchaînes scène → question → chrono → réponse → classement.

Clique une fois dans la page au début pour activer le son.

**Si un téléphone plante :** sur l'écran de réponse, clique sur le nom de l'équipe pour lui donner ses points à la main.

**Si la page de l'écran se recharge :** le bouton « Reprendre » apparaît sur l'accueil.

## Fais une répétition avant

Ouvre l'écran sur ton ordinateur, puis rejoins la partie avec ton téléphone **en 4G** (pas en Wi-Fi), et joue une manche. Le Wi-Fi des écoles bloque parfois certains sites. En 4G, les équipes n'ont pas ce problème.

## Si les téléphones ne se mettent pas à jour

Le jeu utilise une connexion qui reste ouverte en continu. Si la page des téléphones ne bouge pas alors que l'écran avance, vérifie dans Coolify que l'option de **compression (gzip)** n'est pas activée sur cette application, puis redéploie.

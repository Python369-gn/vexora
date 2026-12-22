# VEXORA

Démo de marketplace automobile en français. Les annonces, favoris, messages et réservations sont stockés dans le navigateur. Les prix en euros et les villes françaises sont des exemples. Aucun service de paiement, compte distant ou envoi de message réel.

## Live Server

Dans VS Code, faire un clic droit sur le fichier `index.html` de ce dossier et choisir **Open with Live Server**. Aucune installation npm ni compilation nécessaire.

## Développement

Avec Node.js 24, lancer `npm ci` puis `npm run dev`. La commande `npm run build` produit le site statique dans `dist/` avec des URL relatives. Pour le consulter, lancer `npm run preview`.

## Publication sur GitHub Pages

Utiliser le contenu de ce dossier comme racine du dépôt GitHub, avec `.github/workflows/pages.yml` à la racine. Dans **Settings → Pages → Build and deployment → Source**, choisir **GitHub Actions**. Pousser la branche `main` ou lancer le workflow **GitHub Pages** depuis **Actions**. Le lien public apparaît à la fin du déploiement.

Seul `dist/` est déployé. Les captures de référence restent locales et sont exclues par `.gitignore`. Les illustrations, la police et les icônes sont dans `vendor/`. Pour régénérer les icônes après une modification de `scripts/icons.js`, lancer `npx rolldown scripts/icons.js --format esm --minify --file vendor/icons.js`.

## Guide des 55 écrans

La navigation utilise le fragment de l’URL. Par exemple, ouvrir `index.html#home` pour accéder directement au catalogue. Utiliser des informations fictives. Le code de vérification est `123456`.

| Phase | Accès |
| --- | --- |
| 1 à 7 · Authentification | Au premier lancement, suivre le démarrage animé, les trois vues de présentation et l’accueil de bienvenue. Choisir Connexion ou Inscription, saisir le code de test puis compléter le profil. La présentation se relance dans Paramètres. |
| 8 à 14 · Découverte | Depuis Accueil ou Explorer, utiliser Recherche, Catégories et Marques. Une recherche ouvre les résultats. Le bouton de réglages ouvre les filtres avancés. |
| 15 à 20 · Sélection | La carte filtre par ville. Depuis une fiche, ouvrir Photos et vidéos, ajouter au comparateur ou enregistrer un favori. Promotions se trouve dans Explorer. |
| 21 à 26 · Publication | Le bouton + lance l’annonce. Choisir la proposition et le type, remplir les caractéristiques, ajouter les médias, fixer les prix et vérifier l’aperçu. |
| 27 à 30 · Vente | Depuis la fiche d’une annonce personnelle, simuler une offre reçue. La gérer dans Mon profil → Tableau de bord vendeur. Ce tableau regroupe aussi les annonces et l’historique des ventes. |
| 31 à 38 · Réservation | Dans Louer, choisir un véhicule, les dates, le retrait et le chauffeur, puis vérifier le récapitulatif. Le paiement fictif ouvre la confirmation. Consulter Mes réservations pour annuler. |
| 39 à 40 · Gestion locative | Créer une annonce de location. Depuis le tableau de bord propriétaire, ajouter ou retirer des périodes bloquées. L’historique contient les locations passées et annulées. |
| 41 à 46 · Communication | Une fiche donne accès au vendeur, aux avis et à la conversation. Messages regroupe les conversations. La cloche affiche les notifications. Assistance se trouve dans le profil. |
| 47 à 55 · Espace personnel | Les initiales ouvrent le profil, le garage, les deux tableaux de bord, la simulation d’identité, les transactions et les paramètres. Les paramètres donnent accès à Sécurité et Apparence (clair, sombre ou système). |

Les annonces et les photos utilisent le stockage local du navigateur, les vidéos utilisent IndexedDB. Les différentes sessions de démonstration partagent les mêmes données sur une même origine. Il n’y a ni authentification réelle, ni synchronisation entre visiteurs, ni vérification de pièces, ni transaction financière. Les diaporamas vidéo du catalogue sont produits à partir des images d’illustration. Les annonces personnelles acceptent une vidéo MP4 ou WebM de 30 Mo maximum.

La carte est locale et affiche les marqueurs de neuf villes françaises. Les autres annonces restent accessibles dans la liste. Les contours proviennent d’IGN ADMIN EXPRESS via [France GeoJSON de Grégoire David](https://github.com/gregoiredavid/france-geojson), sous licence ouverte.

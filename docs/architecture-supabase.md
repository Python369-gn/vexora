# VEXORA · Proposition d’architecture Supabase

**Statut** — Document de conception. Aucune migration appliquée. Le site actuel reste une démo autonome.

## Décision proposée

Conserver le site JavaScript et GitHub Pages. Utiliser un projet Supabase par environnement et une seule base PostgreSQL pour les comptes applicatifs, les annonces et les transactions métier. Le premier livrable doit permettre à une personne de publier une voiture et à deux autres de la contacter séparément depuis leurs propres appareils.

Ouvrir ensuite les offres et la réservation sans encaissement. Activer le paiement et la vérification d’identité après choix du marché, des prestataires et des règles d’annulation. Les euros, les villes françaises et le supplément chauffeur de la démo sont des exemples.

## Diagnostic du dépôt

| Parcours du guide | Fonctionnement observé | Changement à prévoir |
| --- | --- | --- |
| 1–7 · Accès | `main.js` route par fragment. `account.js` compare le code à 123456 et change un booléen. | Garder le catalogue public. Restaurer la session avant les écrans privés. Protéger les données même en accès direct par URL. |
| 8–20 · Découverte | `market.js` filtre en mémoire. `data.js` fournit six voitures, déduit la marque du premier mot et applique 5 % aux identifiants 0 et 4. La carte connaît neuf villes. | Champs marque et modèle explicites, prix effectif commun au tri et à la fiche, villes référencées, favoris par compte. Garder le comparateur de trois véhicules en local. |
| 21–26 · Publication | `sales.js` utilise Date.now() et `data.js` attribue au visiteur les annonces d’identifiant supérieur à 5. `media.js` produit des photos en base64 et stocke la vidéo dans IndexedDB. | UUID, propriétaire issu de la session, brouillon distant, médias contrôlés avant publication. |
| 27–30 · Vente | Une seule offre en attente par voiture, acheteur simulé, acceptation valant vente. | Plusieurs acheteurs, une offre ouverte par acheteur et annonce, vendeur seul habilité à décider. |
| 31–40 · Location | `rental.js` calcule les jours et le total dans le navigateur. Les réservations et blocages sont deux listes locales. | Calendrier commun, devis serveur, prix conservé à la confirmation, vues distinctes loueur et locataire. |
| 41–46 · Communication | `account.js` classe les messages par voiture et les avis par nom de vendeur. `note()` alerte le navigateur courant. | Conversations par paire et annonce, avis liés aux transactions, notifications au destinataire. FAQ statique à actualiser. |
| 47–55 · Compte | Garage, statistiques, identité et transactions proviennent du même état local. Déconnexion sans séparation des données. | Agrégats par utilisateur, préférences privées, historique métier, identité désactivée tant qu’aucun contrôle réel n’existe. |

Le contrôle décrit dans `design-qa.md` porte sur les parcours locaux. Le workflow Pages ne déploie que `dist/`. Les migrations devront avoir leur propre procédure de livraison.

## Répartition des responsabilités

```mermaid
flowchart LR
  UI["Vite / Live Server"] --> A["Adaptateur de données"]
  A --> D["Démo locale isolée"]
  A --> Auth["Supabase Auth"]
  A --> API["Data API + fonctions SQL"]
  A --> S["Storage privé"]
  API --> DB[("PostgreSQL + RLS")]
  DB --> R["Realtime"]
  R --> A
  A --> F["Edge Functions"]
  F --> S
  F --> DB
  F -.-> P["Prestataires futurs"]
```

- **Auth** conserve téléphone et session. Pour reprendre l’écran actuel, normaliser le numéro avec son indicatif, configurer un [fournisseur SMS](https://supabase.com/docs/guides/auth/phone-login), limiter les tentatives et activer un CAPTCHA. Empêcher la création automatique lors d’une simple connexion. Prévoir le code par e-mail si le SMS ne convient pas au marché.
- **Data API** pour les lectures et les écritures simples comme les favoris. Utiliser les fonctions SQL appelées par RPC pour les opérations à plusieurs écritures atomiques. Les règles restent partagées entre le site et une éventuelle application mobile.
- **Storage** pour les octets. **Edge Functions** pour la validation des fichiers nécessitant des droits serveur, les secrets et les futurs échanges avec les prestataires.
- **Realtime** pour rafraîchir les messages et notifications après leur enregistrement. Recharger depuis la base à la reconnexion, dédupliquer par UUID et retirer les abonnements à la déconnexion. Voir [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes).

## Modèle relationnel cible

Convention proposée — UUID générés en base, clés étrangères explicites, horodatage `timestamptz`, prix entiers en unités mineures et devise ISO. Une seule devise par marché au lancement. Aucune addition entre devises différentes.

| Tables | Données et invariants |
| --- | --- |
| `profiles`, `preferences` | Une ligne de chaque par auth.users.id. Pseudonyme et avatar publics. Ville personnelle, intérêt, thème et alertes privés. |
| `cities`, `brands` | Pays, ville, centre géographique et fuseau IANA pour le retrait. Marque indépendante du modèle. |
| `vehicles` | owner_id immuable, brand_id, modèle, année, km, catégorie, énergie, boîte, 1 à 12 places. Un véhicule physique garde son identifiant à la republication. |
| `listings` | vehicle_id, city_id, description, sale_price, daily_rate, currency, sale_discount_bps, status, version. Au moins un prix positif à la publication, NULL pour une option absente. Une seule annonce non terminale par véhicule via index unique partiel. |
| `listing_media` | listing_id, object_path unique, type, position, état de validation. Positions photo 1 à 5 et une vidéo facultative. |
| `favorites` | Clé primaire (user_id, listing_id). |
| `conversations`, `messages` | Unicité (listing_id, buyer_id), vendeur déduit du véhicule. Messages avec conversation_id, sender_id, texte de 1 à 500 caractères, created_at et client_id unique par expéditeur. |
| `offers`, `sales` | Offre avec acheteur, annonce, montant, devise, message, état et version. Vente unique par annonce avec offre retenue facultative, vendeur, acheteur éventuel, prix et libellé figés. |
| `calendar_entries` | vehicle_id, start_date, end_date, kind (booking ou block), released_at. Source unique des périodes occupées. |
| `bookings` | calendar_entry_id unique, listing_id, renter_id, owner_id, retrait, heure locale, fuseau, chauffeur, tarifs figés, total, devise, statut. Lier la période au même véhicule que l’annonce. |
| `reviews` | author_id, seller_id, note 1–5, texte, statut de modération. Exactement une référence à une vente ou location, un avis par transaction et auteur. |
| `notifications`, `reports` | Destinataire, type, référence métier, read_at. Signalements séparés avec auteur, cible, motif et suivi interne. |
| `private.command_log`, `private.audit_events` | Clé de requête, acteur, opération, empreinte des paramètres et résultat. Tracer changements d’état et actions de modération sans contenu privé superflu. |

Le garage liste les véhicules du propriétaire. Les tableaux de bord agrègent ses annonces, offres, ventes et locations. Distinguer montant réservé, location terminée et argent encaissé. L’historique initial regroupe ventes déclarées et réservations, sans afficher de reçu de paiement.

## Contrats entre écrans et backend

| Appel proposé | Règles côté serveur |
| --- | --- |
| `search_listings(filters, cursor)` | Retourner 24 résultats publiés, couverture et prix effectif. Filtrer vente/location, ville, marque, catégorie, carburant, boîte, année, km, texte sans accents, budget et dates. Trier par prix ou date avec UUID comme second critère. |
| `save_draft(payload, version)`, `publish_listing(id, version)` | Dériver le propriétaire de la session, valider caractéristiques, devise, prix et médias. Refuser une version périmée. |
| `set_listing_status(id, action)` | Brouillon → publiée ↔ suspendue → archivée. Autoriser aussi l’archivage depuis publiée si aucun engagement. Suspension sans annulation des contrats. Vente et modération suivent des commandes distinctes. |
| `start_conversation(listing_id)`, `send_message(thread_id, text, client_id)` | Refuser l’auto-contact. Créer ou retrouver le fil, vérifier les participants, limiter le débit, enregistrer le message et l’alerte dans la même transaction. |
| `submit_offer(listing_id, amount, message)`, `decide_offer(id, version, decision)` | Offre positive en devise de l’annonce. Modification limitée à son auteur tant qu’elle est ouverte. Vérifier la version à l’acceptation. Refus, retrait et clôture sont terminaux. |
| `quote_rental(listing_id, dates, driver)` | Prix = nombre de jours × (tarif journalier + supplément éventuel). Renvoyer détail, devise et version tarifaire. Un devis ne bloque aucune date. |
| `reserve(listing_id, dates, pickup, driver, quote_version, request_id)` | Recalculer sous verrou. Refuser si le tarif a changé. Enregistrer période, réservation et notifications ensemble. Renvoyer référence et total. |
| `block_dates(vehicle_id, dates)`, `release_block(id)`, `cancel_booking(id)` | Le propriétaire gère uniquement ses blocages. Le locataire peut annuler avant le début selon la règle proposée. Libérer la période dans la même transaction. |
| `submit_review(transaction_id, rating, text)` | Vérifier achat associé ou location terminée et déduire le vendeur. Interdire auto-évaluation et doublons. |

Indexer les annonces publiées par ville et prix, les messages par (conversation_id, created_at, id), les offres par annonce et état et les alertes par destinataire et date. Pour la carte, compter par ville sur tout le résultat filtré. Ajouter la recherche par rayon si le produit en a besoin.

## Point critique · vendre et louer la même voiture

Conserver la convention existante de fin exclusive. Du 10 au 13 représente trois jours. Une autre réservation peut commencer le 13. Comparer les dates au jour local du véhicule. L’heure de retrait reste informative dans ce modèle journalier.

Extrait de conception PostgreSQL à intégrer à une future migration, fondé sur les [contraintes d’exclusion sur intervalles](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT).

```sql
create extension if not exists btree_gist;

alter table private.calendar_entries
  alter column vehicle_id set not null,
  alter column start_date set not null,
  alter column end_date set not null,
  add constraint valid_period check (start_date < end_date),
  add constraint no_overlap exclude using gist (
    vehicle_id with =,
    daterange(start_date, end_date, '[)') with &&
  ) where (released_at is null);
```

1. Toutes les commandes affectant la vente, les dates ou la publication verrouillent d’abord la même ligne véhicule avec `SELECT ... FOR UPDATE`, puis relisent l’annonce et les engagements. Un contrôle préalable dans la recherche peut devenir périmé.
2. Pour réserver, vérifier que l’acteur diffère du propriétaire, que la location est ouverte et que les dates sont valides. Traduire le conflit d’exclusion en `DATES_UNAVAILABLE`. Les blocages du loueur suivent la même contrainte.
3. Pour vendre, refuser toute réservation confirmée en cours ou future. Comme dans la démo, l’acceptation enregistre une vente déclarée, clôt les offres concurrentes et retire les deux modes du catalogue. Une vente hors plateforme peut être déclarée sans acheteur associé. Aucun débit.
4. En cas de requête répétée après une coupure, restituer le résultat enregistré pour le même acteur, opération et request_id. Refuser la réutilisation avec d’autres paramètres. Écrire le résultat dans la transaction métier.

Exemple de test — si la réservation gagne le verrou, la vente échoue avec `ACTIVE_BOOKING`. Si la vente gagne, la réservation échoue avec `LISTING_UNAVAILABLE`. Une contrainte de calendrier seule ne traite pas cette concurrence.

## Accès et confidentialité

Limiter le navigateur à l’URL du projet et à la clé publiable. Définir explicitement les privilèges SQL et les politiques de sécurité par ligne (RLS) sur chaque table exposée. Garder calendrier brut, journal et modération dans un schéma non exposé. Aucune clé secrète ou service_role dans Vite, GitHub Pages ou les fichiers distribués. Voir [sécurisation des données Supabase](https://supabase.com/docs/guides/database/secure-data).

| Ressource | Lecture | Écriture |
| --- | --- | --- |
| Catalogue et profils publics | Visiteurs compris, champs publics seulement. Annonces non publiées accessibles au propriétaire dans son espace. | Propriétaire via commandes contrôlées. Aucune modification de owner_id ou de la modération par le client. |
| Préférences et favoris | Titulaire | Titulaire avec contrôle de la ligne existante et de la nouvelle ligne. |
| Offres, ventes, réservations | Parties concernées uniquement | Commandes métier autorisées selon l’acteur et l’état. |
| Disponibilité | Public pour une annonce publiée, résultat libre ou occupé uniquement | Fonctions de réservation et de blocage. |
| Conversations et messages | Participants uniquement, y compris via Realtime | Envoi par un participant identifié. « Effacer » masque le fil pour soi. |
| Notifications | Destinataire | Création serveur, marquage lu par le destinataire. |
| Avis et signalements | Avis approuvés publics. Signalements réservés à la modération. | Publication contrôlée et signalement par utilisateur connecté. Rôle de modérateur attribué côté serveur. |

Pour les RPC, retirer l’exécution par défaut à PUBLIC et accorder chaque signature aux seuls rôles prévus. Privilégier `security invoker`. Quand une opération nécessite des droits supplémentaires, utiliser une fonction interne à privilèges limités, `search_path = ''`, relations qualifiées et contrôle explicite de l’acteur via `auth.uid()`. Interdire les écritures directes contournant les transitions. Voir [fonctions PostgreSQL dans Supabase](https://supabase.com/docs/guides/database/functions).

**Médias** — Bucket privé, chemins générés par le serveur sous propriétaire/annonce/UUID, sans écrasement. Vérifier la propriété et les quotas avant dépôt. Valider le contenu réel, retirer les métadonnées de localisation et contrôler les limites existantes de cinq photos et une vidéo MP4 ou WebM de 30 000 000 octets. Servir les fichiers validés par URL signée courte après contrôle de visibilité. Une URL déjà signée reste valable jusqu’à expiration. Nettoyer les dépôts abandonnés. Voir [accès aux buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals).

**Évolution financière** — Lorsque le paiement sera retenu, ajouter une période temporaire avec échéance, libérée par un traitement planifié. Bloquer également la vente pendant cette période. Créer la demande chez le prestataire côté serveur, vérifier la signature de chaque webhook, dédupliquer son identifiant et rapprocher montant, devise et référence. Confirmer uniquement si le créneau est toujours détenu. Traiter un paiement tardif par rapprochement et remboursement. Ne jamais conserver de numéro de carte. Pour l’identité, privilégier une référence de prestataire et un statut vérifié côté serveur.

## Migration proposée et critères de livraison

| Lot | Travail dans le dépôt | Vérification de sortie |
| --- | --- | --- |
| 1 · Comptes et catalogue | Ajouter `supabase/migrations/`, jeux fictifs en développement et tests SQL. Extraire de `data.js` des adaptateurs local et Supabase. Adapter `main.js`, `account.js` et `market.js` aux sessions, UUID et lectures asynchrones. | Deux navigateurs voient le catalogue. Chacun retrouve ses favoris. Un lien direct vers un brouillon tiers ne révèle rien. |
| 2 · Publication et contact | Relier `sales.js`, `media.js` et les conversations de `account.js`. Ajouter signalement, suspension et notifications. | Un vendeur publie, deux clients écrivent. Chaque client ne voit que son fil. Un tiers ne peut obtenir une URL de média privé. |
| 3 · Vente | Offres, déclarations de vente, historiques et avis d’acheteurs. | Deux acceptations simultanées donnent une seule vente. Une offre modifiée exige une nouvelle validation. |
| 4 · Location | Relier `rental.js`, calendriers, annulations, tableaux de bord et avis de locataires. Remplacer le paiement fictif par « Confirmer sans paiement ». | Tester deux réservations concurrentes, blocage concurrent, dates adjacentes, annulation, vente simultanée, double clic et changement de prix. |
| 5 · Services externes | Paiement, remboursements et identité après validation produit. | Tester événements dupliqués, retardés et désordonnés en environnement de test avant ouverture. |

**Compatibilité** — Garder le mode démo autonome par défaut sous Live Server. Charger l’adaptateur Supabase uniquement dans la version connectée configurée sous Vite. Remplacer les conversions numériques des identifiants et les accès synchrones à `fleet()`. Prévoir attente, erreur, résultat vide et rejet des réponses obsolètes après navigation. Dans `ui.js` et les gabarits, échapper les données distantes et limiter les sources de médias aux chemins autorisés.

**Bascule** — Ne jamais attribuer automatiquement le contenu partagé de `vexora1` ou d’IndexedDB au premier compte connecté. Garder les six véhicules fictifs en développement. À la déconnexion, vider les données privées en mémoire et les abonnements. Une panne réseau doit afficher une erreur explicite, sans retour silencieux à la démo.

**Exploitation** — Rejouer les migrations sur une base vierge en CI, tester les politiques avec visiteur, propriétaire, acheteurs A et B, puis déployer les changements compatibles avant le frontend. Tester la restauration des données et des fichiers séparément. Suivre erreurs RPC, refus de réservation, coûts SMS, stockage et trafic vidéo. Ne pas journaliser codes, jetons ou messages.

## Décisions à prendre avant ouverture

- Quel marché initial, quelle devise et quel canal de connexion ? Ces choix déterminent les villes, le format monétaire et le fournisseur SMS.
- Une offre acceptée vaut-elle vente déclarée ou début de négociation finale ? Dans le second cas ajouter un état intermédiaire et une échéance.
- La réservation est-elle instantanée ou soumise au loueur ? Le modèle proposé suppose une confirmation immédiate, une annulation avant le premier jour et un chauffeur disponible si l’option est proposée. Un chauffeur partagé nécessitera son propre calendrier.

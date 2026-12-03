# Plan de test manuel — PICKUPLY sur téléphone

Durée : environ 45 minutes. Il faut un PC Windows (ce dépôt) et un ou deux téléphones Android ou
iPhone connectés **au même Wi-Fi** que le PC. Une tablette peut servir pour l’app équipe.

Cochez chaque case quand le résultat obtenu correspond au résultat attendu. Si ce n’est pas le
cas, notez l’étape, une capture d’écran et l’heure.

## 0. Préparation (une seule fois)

| #   | Action                                                                                                                                             | Résultat attendu                                                                | OK  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --- |
| 0.1 | Sur chaque téléphone, installer **Expo Go** depuis le Play Store / l’App Store.                                                                    | Expo Go s’ouvre.                                                                | [ ] |
| 0.2 | Sur le PC, dans PowerShell à la racine du dépôt : `powershell -ExecutionPolicy Bypass -File .\infrastructure\scripts\start-dev.ps1`                | Le script affiche l’adresse du PC (ex. `192.168.1.163`) et des lignes `[OK]`.   | [ ] |
| 0.3 | Remettre les données de démo à zéro : `pnpm --filter @pickuply/api db:seed`                                                                        | « Seed complete » suivi de la liste des comptes ; aucune erreur.                | [ ] |
| 0.4 | Fenêtre 1 : `pnpm --filter @pickuply/api dev`. Si Windows demande l’accès réseau pour Node.js, cocher **Réseaux privés** et autoriser.             | `PICKUPLY API listening on http://0.0.0.0:3000`.                                | [ ] |
| 0.5 | Sur le téléphone, ouvrir dans le navigateur `http://<adresse-du-PC>:3000/health`.                                                                  | `{"status":"ok", ...}`. Sinon : pare-feu Windows ou Wi-Fi différent (voir § 9). | [ ] |
| 0.6 | Fenêtre 2 : `pnpm --filter @pickuply/admin-web dev`, puis ouvrir http://localhost:5173 sur le PC.                                                  | Page de connexion du tableau de bord.                                           | [ ] |
| 0.7 | Fenêtre 3 : `pnpm --filter @pickuply/customer-mobile start:lan`. Scanner le QR code avec Expo Go (Android) ou l’appareil photo (iPhone).           | L’app client s’ouvre sur l’écran d’accueil animé (premier chargement ≈ 1 min).  | [ ] |
| 0.8 | Fenêtre 4 : `pnpm --filter @pickuply/staff-mobile start:lan`, scanner le QR code sur le 2ᵉ appareil (ou le même, en changeant d’app dans Expo Go). | L’app équipe s’ouvre sur l’écran de connexion (thème sombre).                   | [ ] |

Comptes de démo (mot de passe `Pickuply2026`) : client `customer@pickuply.dev`, équipe
`staff@pickuply.dev` (Dar El Lablabi — Lafayette), propriétaire `owner@pickuply.dev`.

## 1. Commande complète : client → cuisine → retrait

| #    | Action                                                                                                                      | Résultat attendu                                                                                       | OK  |
| ---- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | --- |
| 1.1  | App équipe : se connecter avec `staff@pickuply.dev`, choisir **Lafayette**.                                                 | Le tableau cuisine s’affiche avec les colonnes Nouvelles / Acceptées / En préparation / Prêtes.        | [ ] |
| 1.2  | App client : passer l’accueil, se connecter avec `customer@pickuply.dev`.                                                   | Accueil « Bonjour Amel », restaurants et plats affichés avec prix en DT.                               | [ ] |
| 1.3  | Ouvrir **Dar El Lablabi**, choisir l’adresse **Lafayette**, ajouter « Lablabi » au panier (choisir une taille si demandée). | Le bouton « Voir le panier · 1 » apparaît ; le prix suit les options choisies.                         | [ ] |
| 1.4  | Ouvrir le panier, vérifier le total, passer à la commande, choisir « Paiement au comptoir », confirmer.                     | Écran de suivi : commande « Nouvelle », numéro `#…`, QR code visible, estimation « Prêt dans ~X min ». | [ ] |
| 1.5  | Regarder l’app équipe (sans rien toucher).                                                                                  | En moins de 3 s : son + vibration + bandeau « Nouvelle commande », carte dans « Nouvelles ».           | [ ] |
| 1.6  | App équipe : appuyer sur **Accepter**.                                                                                      | La carte passe dans « Acceptées » ; côté client le statut devient « Acceptée » sans recharger.         | [ ] |
| 1.7  | App équipe : **Commencer la préparation**.                                                                                  | Carte dans « En préparation », minuteur qui tourne ; client : « En préparation », barre qui avance.    | [ ] |
| 1.8  | App équipe : **Prête**.                                                                                                     | Carte dans « Prêtes » ; client : « Prête », message de retrait, notification dans l’app.               | [ ] |
| 1.9  | App équipe : onglet **Scanner**, autoriser la caméra, scanner le QR code affiché sur le téléphone client.                   | Écran vert « Commande #… remise » ; la carte disparaît du tableau.                                     | [ ] |
| 1.10 | Scanner une seconde fois le même QR code.                                                                                   | Message « Déjà récupérée » ; rien n’est modifié (retrait idempotent).                                  | [ ] |
| 1.11 | App client : regarder l’écran de suivi.                                                                                     | Statut « Récupérée », commande terminée ; points de fidélité visibles dans le Profil.                  | [ ] |
| 1.12 | Tableau de bord (PC) avec `owner@pickuply.dev` → Commandes.                                                                 | La commande apparaît avec le statut « Récupérée » et son historique.                                   | [ ] |

## 2. Annulation

| #   | Action                                                                                          | Résultat attendu                                                                   | OK  |
| --- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | --- |
| 2.1 | App client : passer une nouvelle commande chez Dar El Lablabi Lafayette.                        | Statut « Nouvelle ».                                                               | [ ] |
| 2.2 | Avant que l’équipe ne l’accepte : **Annuler la commande**, confirmer.                           | Statut « Annulée » ; la carte disparaît du tableau cuisine en quelques secondes.   | [ ] |
| 2.3 | Passer une autre commande, l’accepter côté équipe, puis chercher le bouton d’annulation client. | Le client ne peut plus annuler (bouton absent ou message traduit, jamais anglais). | [ ] |
| 2.4 | App équipe : sur une nouvelle commande, **Refuser** et choisir « Rupture de stock ».            | Client : « Annulée » avec le motif ; aucune erreur technique affichée.             | [ ] |

## 3. Code promo

| #   | Action                                                              | Résultat attendu                                                                    | OK  |
| --- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | --- |
| 3.1 | Panier Dar El Lablabi de moins de 10 DT, saisir le code `LABLABI2`. | Message traduit « Votre commande est trop petite pour ce code. »                    | [ ] |
| 3.2 | Ajouter des articles pour dépasser 10 DT, réappliquer `LABLABI2`.   | Ligne « Réduction −2,000 DT », total recalculé par le serveur.                      | [ ] |
| 3.3 | Saisir un code inexistant, par ex. `FAUX123`.                       | « Ce code n’est pas valide. »                                                       | [ ] |
| 3.4 | Commander avec `LABLABI2` et terminer la commande.                  | Le total payé tient compte de la réduction (visible aussi dans le tableau de bord). | [ ] |

## 4. Recommander et donner un avis

| #   | Action                                                                        | Résultat attendu                                                          | OK  |
| --- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --- |
| 4.1 | App client → onglet **Commandes** → ouvrir la commande récupérée (§ 1).       | Détail avec articles, total et statut « Récupérée ».                      | [ ] |
| 4.2 | **Commander à nouveau**.                                                      | Le panier est rempli avec les mêmes articles et options, prix actualisés. | [ ] |
| 4.3 | Revenir à la commande récupérée, donner 5 étoiles et un commentaire, envoyer. | « Merci pour votre avis ! » ; l’avis ne peut pas être envoyé deux fois.   | [ ] |
| 4.4 | Essayer de noter une commande non récupérée.                                  | Option absente ou message traduit (« après le retrait »).                 | [ ] |

## 5. Arabe et mise en page de droite à gauche (RTL)

| #   | Action                                                                                              | Résultat attendu                                                                                     | OK  |
| --- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | --- |
| 5.1 | App client → Profil → Langue → **العربية**. Accepter le redémarrage proposé (fermer/rouvrir l’app). | Tout le texte est en arabe ; menus, flèches et onglets sont inversés (de droite à gauche).           | [ ] |
| 5.2 | Parcourir accueil, restaurant, panier et suivi de commande.                                         | Aucun texte français/anglais restant (hors noms de plats) ; prix au format « 12,500 د.ت ».           | [ ] |
| 5.3 | Panier : saisir un code faux.                                                                       | Message d’erreur en arabe.                                                                           | [ ] |
| 5.4 | App équipe → Réglages → **العربية**, redémarrer.                                                    | Tableau cuisine en arabe, colonnes de droite à gauche, minuteurs lisibles.                           | [ ] |
| 5.5 | Tableau de bord (PC) → menu utilisateur → **العربية**.                                              | Barre latérale à droite, tableaux et graphiques alignés à droite ; le choix reste après reconnexion. | [ ] |
| 5.6 | Remettre le français partout.                                                                       | Retour à l’affichage gauche → droite.                                                                | [ ] |

## 6. Mode sombre

| #   | Action                                                            | Résultat attendu                                                 | OK  |
| --- | ----------------------------------------------------------------- | ---------------------------------------------------------------- | --- |
| 6.1 | App client → Profil → Thème → **Sombre**.                         | Fond sombre, textes lisibles, images et QR code bien contrastés. | [ ] |
| 6.2 | Thème **Système**, puis passer le téléphone en mode sombre/clair. | L’app suit le téléphone sans redémarrage.                        | [ ] |
| 6.3 | Tableau de bord → menu utilisateur → Thème → Sombre.              | Graphiques, tableaux et fenêtres restent lisibles.               | [ ] |

## 7. App équipe : coupure réseau et reconnexion

| #   | Action                                                                                           | Résultat attendu                                                                          | OK  |
| --- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- | --- |
| 7.1 | Tableau cuisine ouvert, activer le **mode avion** sur l’appareil équipe.                         | Bandeau « Connexion perdue — reconnexion… » ; les cartes déjà affichées restent visibles. | [ ] |
| 7.2 | Pendant la coupure, passer une commande depuis l’app client (autre téléphone).                   | Rien n’arrive sur l’appareil équipe (normal).                                             | [ ] |
| 7.3 | Désactiver le mode avion.                                                                        | En moins de 10 s le bandeau disparaît et la nouvelle commande apparaît (avec le son).     | [ ] |
| 7.4 | Couper le Wi-Fi pendant un appui sur « Accepter ».                                               | Message traduit « Pas de connexion… » ; après reconnexion, l’action peut être refaite.    | [ ] |
| 7.5 | Ouvrir la même commande sur deux appareils équipe, l’accepter sur le premier puis sur le second. | Le second affiche « Commande modifiée sur un autre appareil. Tableau actualisé. »         | [ ] |
| 7.6 | Laisser l’app équipe ouverte 5 minutes sans y toucher.                                           | L’écran reste allumé (mode cuisine).                                                      | [ ] |

## 8. Lien de suivi public (sans app)

| #   | Action                                                                                               | Résultat attendu                                                          | OK  |
| --- | ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | --- |
| 8.1 | Pendant une commande en cours, scanner le QR code client avec l’appareil photo d’un autre téléphone. | Page web « Commande #… » avec le statut, sans nom ni téléphone du client. | [ ] |
| 8.2 | Faire avancer la commande depuis l’app équipe.                                                       | La page se met à jour toute seule (≈ 10 s).                               | [ ] |

## 9. En cas de problème

| Symptôme                                | Solution                                                                                                                                                                                              |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Le téléphone n’ouvre pas `/health`      | Même Wi-Fi ? Pare-feu Windows : autoriser « Node.js JavaScript Runtime » sur les réseaux privés. Le Wi-Fi doit être « Privé ».                                                                        |
| Expo Go affiche « Could not connect »   | Relancer avec `start:lan` ; sur certains Wi-Fi publics, utiliser `pnpm --filter @pickuply/customer-mobile exec expo start --go --tunnel`.                                                             |
| « Pas de connexion » partout dans l’app | L’adresse du PC a changé : relancer `start-dev.ps1`, puis redémarrer l’API et Expo (touche `r` dans la fenêtre Expo).                                                                                 |
| Pas de notification push                | Normal dans Expo Go (Android, SDK 53+) : les notifications dans l’app et le suivi en direct fonctionnent. Push réel = build de développement (`eas build --profile development`, compte Expo requis). |
| Photos des plats absentes               | Normal : les données de démo n’ont pas de photos sous licence (à fournir).                                                                                                                            |

# Scénario de démonstration — 4 à 6 minutes

## Préparation
1. Ouvrir les terminaux Hardhat et Vite, vérifier les tests.
2. Déployer le smart contract, relever l'adresse.
3. Ouvrir `http://127.0.0.1:5173` et sélectionner le réseau Hardhat 31337 dans MetaMask.
4. Préparer les deux comptes de test : #0 municipal, #1 citoyen.

## Script oral proposé

**Introduction (30 s)** : « Notre mini-projet UrbanChain répond à un problème réel : le manque de transparence dans le suivi des incidents urbains. Un citoyen peut déclarer un incident et chacun peut consulter son avancement et son historique immuable. »

**Contrat et rôles (45 s)** : « Nous avons développé un smart contract Solidity `UrbanIssueRegistry`. Les signalements sont identifiés par un ID unique. Tout citoyen peut créer un incident, tandis que seuls les agents municipaux peuvent affecter une équipe, faire évoluer le statut et enregistrer des interventions. »

**Création (45 s)** : « Je connecte le wallet citoyen, je signale un lampadaire en panne, je remplis la localisation et la priorité, puis je valide dans MetaMask. La création est enregistrée sur la blockchain. »

**Gestion (60 s)** : « Je change de wallet pour le compte municipal, j'affecte UrbanTeam01, puis je passe successivement de Assigned à InProgress, Resolved et Closed, avec un commentaire à chaque étape. Le smart contract interdit de sauter des étapes. »

**Traçabilité (45 s)** : « L'historique de l'incident contient la date, la transition, l'équipe, le commentaire et l'adresse de l'intervenant. Ces informations proviennent directement du contrat. »

**Import Excel (60 s)** : « Je sélectionne un fichier Excel, la plateforme affiche un aperçu, vérifie les colonnes et les données, puis je sélectionne les lignes valides à enregistrer. Chaque écriture nécessite une confirmation MetaMask. »

**Conclusion (20 s)** : « Notre solution couvre la déclaration, le suivi municipal, la consultation publique, l'import en masse et la traçabilité blockchain. Ce prototype fonctionne sur un réseau Hardhat local avec des données fictives. »

## Questions probables du professeur

**Pourquoi utiliser la blockchain ?** Pour conserver des traces d'actions consultables et difficiles à modifier discrètement, avec l'adresse du wallet de chaque acteur.

**À quoi sert MetaMask ?** À connecter le wallet et signer les transactions d'écriture.

**Pourquoi Hardhat ?** Pour exécuter une blockchain de test locale, déployer le contrat et lancer des tests automatisés.

**Quelle différence entre Reported et Assigned ?** `Reported` signifie incident déclaré ; `Assigned` signifie qu'une équipe a été réellement affectée par la municipalité.

**Pourquoi vérifier les données Excel avant l'import ?** Pour ne pas envoyer de transactions payantes / irréversibles avec des champs vides ou invalides.

**Peut-on manipuler le statut depuis le frontend ?** Non : les restrictions sont contrôlées par le smart contract, pas seulement par les boutons React.

**Comment prouver qu'une intervention est authentique ?** En montrant son historique on-chain, l'horodatage, l'adresse de l'acteur, les événements Solidity et la transaction validée.

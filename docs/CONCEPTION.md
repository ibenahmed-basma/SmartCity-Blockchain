# Conception du mini-projet Smart City & Blockchain

## Problématique
Comment permettre aux citoyens de signaler des incidents urbains tout en garantissant un suivi transparent, non modifiable et accessible des interventions municipales ?

## Architecture

```text
[Citoyen / Municipalité]
         |
  [Navigateur React + Vite]
         |          \
  [SheetJS Excel]   [MetaMask — signature]
                      |
                 [ethers.js]
                      |
         [Nœud Hardhat local :8545]
                      |
         [UrbanIssueRegistry.sol]
               /      |       \
        [Issues]  [Historique] [Events Solidity]
```

- Lecture publique possible directement avec ethers.js et le RPC Hardhat.
- Écritures via MetaMask avec validation de la transaction par le wallet.
- Import Excel/CSV dans le navigateur ; aucune donnée envoyée à un serveur backend.
- Smart contract : source unique des signalements, permissions et historiques.

## Smart contract

- `createIssue(...)` : tout wallet peut signaler ; démarrage à `Reported`.
- `getIssue(issueId)` / `getIssueCount()` / `getIssues(offset,limit)` : lecture publique.
- `assignIssue(issueId,team,comment)` : affectation/réaffectation par la municipalité ; si `Reported`, passe à `Assigned`.
- `updateStatus(issueId,nextStatus,comment)` : progression strictement séquentielle, commentaire obligatoire.
- `addInterventionComment(issueId,comment)` : commentaire municipal sans changer le statut.
- `getHistory(issueId)` : tableau ordonné des actions enregistrées on-chain.
- `setMunicipalAgent(address,authorized)` : propriétaire uniquement ; gestion des droits municipaux.

### Statuts

```text
Reported -> [assignIssue] -> Assigned -> InProgress -> Resolved -> Closed
```

Il est interdit de sauter un état, de modifier un incident `Closed`, ou d'affecter une équipe après la résolution. Une réaffectation reste possible tant que le signalement est `Assigned` ou `InProgress`.

### Historique

Chaque événement significatif ajoute une action :
`actionType`, `fromStatus`, `toStatus`, `team`, `comment`, `actor`, `timestamp`.

Événements Solidity : `IssueCreated`, `TeamAssigned`, `StatusChanged`, `InterventionCommentAdded`, `MunicipalAgentUpdated`.

## Contrôle d'accès

| Action | Tout wallet | Agent municipal | Propriétaire |
|---|:---:|:---:|:---:|
| Créer / lire signalement | Oui | Oui | Oui |
| Lire historique | Oui | Oui | Oui |
| Affecter / avancer / commenter | Non | Oui | Oui |
| Autoriser un agent | Non | Non | Oui |

Le compte qui déploie est automatiquement propriétaire et agent municipal.

## Import Excel

1. SheetJS lit la première feuille du classeur.
2. Le frontend vérifie la présence des 9 en-têtes requis.
3. Il contrôle les caractères, longueurs, dates, priorités, statuts, doublons et autorisations.
4. L'utilisateur choisit les lignes à importer.
5. Chaque ligne produit `createIssue`, puis éventuellement `assignIssue`, puis `updateStatus` jusqu'à l'état final demandé.
6. L'interface présente le succès ou l'échec de chaque ligne, y compris les créations partiellement réalisées.

Pour une ligne avec `status=Reported` et `assignedTo` renseigné, l'affectation crée un état final `Assigned` ; cette normalisation est annoncée dans l'interface.

## Limites pédagogiques

- Données fictives uniquement ; aucune donnée personnelle on-chain.
- L'import est séquentiel : en cas d'annulation par MetaMask, des lignes précédentes peuvent déjà être confirmées.
- Le réseau local est temporaire et ne constitue pas une blockchain publique persistante.
- `reportDate` est déclaré par le citoyen / fichier ; `createdAt` est l'horodatage blockchain vérifiable.
- Solidity vérifie la longueur des dates ; le navigateur vérifie la validité ISO exacte. Des appels directs au contrat pourraient fournir une date de dix caractères mal formée ; pour une production, ajouter une validation contractuelle ou une représentation numérique de la date.
- L'application ne contient pas d'authentification civique hors wallet, de géocodage ni de pièce jointe, non demandés par le sujet.

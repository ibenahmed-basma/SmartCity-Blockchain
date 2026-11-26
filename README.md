# UrbanChain — Mini-projet Smart City & Blockchain

**Plateforme décentralisée de gestion des signalements urbains**  
Projet pédagogique en Solidity, Hardhat, React, Vite, ethers.js, SheetJS et MetaMask.  
Inspiré du document d'énoncé « Mini-Projet : Smart City & Blockchain ».

## 1. Fonctionnalités incluses

- Création d'un signalement par un citoyen (wallet MetaMask).
- Identifiant de signalement unique et vérifié par le smart contract.
- Consultation publique et recherche de signalements.
- Affectation/réaffectation d'une équipe par un agent municipal autorisé.
- Changement contrôlé des statuts **Reported → Assigned → InProgress → Resolved → Closed**.
- Commentaires d'intervention, événements Solidity et historique on-chain horodaté (adresse acteur comprise).
- Import **Excel (.xlsx/.xls) / CSV** côté navigateur, aperçu, contrôle, choix des lignes, puis enregistrement sur blockchain.
- Administration des agents municipaux par le compte propriétaire.
- Messages d'erreur et de confirmation des transactions.
- Tests automatisés du smart contract.

> **Sécurité importante** : ce mini-projet est une démonstration sur un réseau local Hardhat avec des **données fictives uniquement**. Les données on-chain sont publiquement visibles. N'entrez aucune donnée personnelle, ni clé privée réelle.

## 2. Organisation des fichiers

```text
SmartCity-Blockchain/
├── README.md                         Instructions complètes
├── .gitignore
├── blockchain/
│   ├── contracts/UrbanIssueRegistry.sol  Smart contract
│   ├── test/UrbanIssueRegistry.test.js    Tests automatisés
│   ├── scripts/deploy.js                 Déploiement et création de l'ABI frontend
│   ├── hardhat.config.js
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── public/favicon.svg
│   └── src/
│       ├── App.jsx                      Interface complète
│       ├── main.jsx
│       ├── styles.css
│       ├── utils.js
│       ├── components/ImportPanel.jsx   Import Excel/CSV
│       └── contract/deployment.json     Adresse/ABI (générées au déploiement)
├── donnees/
│   ├── urban_issues.xlsx                Fichier Excel de test
│   └── urban_issues.csv                 Version CSV de test
└── docs/
    ├── CONCEPTION.md
    ├── GUIDE_DEMONSTRATION.md
    └── CAPTURES_ET_LIVRABLES.md
```

Les dossiers `node_modules/`, `artifacts/` et `cache/` sont créés automatiquement par npm/Hardhat, ils ne sont pas inclus dans le ZIP.

## 3. Prérequis

- **Windows 11** et **VS Code** (ou autre éditeur).
- **Node.js 20.19+ ou 22.12+** ; version 22 recommandée ; `npm` inclus.
- **MetaMask** dans Chrome ou Edge.
- Un terminal **PowerShell** dans VS Code.

Vérifiez les versions :

```powershell
node -v
npm -v
```

Si `node` n'est pas reconnu, installez une version LTS de Node.js depuis https://nodejs.org puis redémarrez VS Code.

## 4. Installation pas à pas — quatre terminaux

**Étape 0 :** extrayez l'archive ZIP sur votre Bureau et ouvrez le dossier `SmartCity-Blockchain` dans VS Code (`Fichier > Ouvrir un dossier`). Les commandes ci-dessous partent du dossier ouvert dans VS Code. Utilisez `Terminal > Nouveau terminal` pour chaque terminal et **ne fermez pas les terminaux 2 et 4** tant que la démonstration est en cours.

### Terminal 1 — Installer, compiler, tester

```powershell
cd blockchain
npm install
npm run compile
npm test
```

**Résultat attendu** : compilation du smart contract et tests réussis. Si `npm install` échoue, vérifiez Internet. Hardhat télécharge le compilateur Solidity lors de la première compilation.

### Terminal 2 — Démarrer la blockchain locale

Créez un **deuxième terminal**, dans le dossier principal :

```powershell
cd blockchain
npm run node
```

Gardez ce terminal **ouvert**. Hardhat affiche des comptes d'essai ainsi que leurs clés privées **fictives**. La blockchain est disponible sur `http://127.0.0.1:8545` (Chain ID `31337`).

### Terminal 3 — Déployer le smart contract

Créez un **troisième terminal** :

```powershell
cd blockchain
npm run deploy:local
```

**Résultat attendu** : le terminal affiche `UrbanIssueRegistry deploye !` et `Adresse du contrat : 0x...`.

Le script met automatiquement à jour :

- `blockchain/deployment.local.json` : **adresse réelle du déploiement local** et adresse du déployeur.
- `frontend/src/contract/deployment.json` : **ABI et adresse** nécessaires au frontend.

**Vous n'avez pas à copier l'ABI manuellement !**

### Terminal 4 — Lancer le site React/Vite

Créez un **quatrième terminal** :

```powershell
cd frontend
npm install
npm run dev
```

Ouvrez **http://127.0.0.1:5173/** dans votre navigateur. Le terminal doit rester ouvert : si le serveur Vite s'arrête, le site est inaccessible.

> Les commandes sont présentées pour **quatre nouveaux terminaux démarrant à la racine du projet**. Si vous êtes déjà dans `blockchain`, revenez à la racine avec `cd ..` avant de faire `cd frontend`.

## 5. Configurer MetaMask avec Hardhat

1. Dans MetaMask, **ajoutez un réseau personnalisé** :
   - Nom : `Hardhat Local`
   - URL RPC : `http://127.0.0.1:8545`
   - Chain ID : `31337`
   - Symbole : `ETH`.
2. Dans le terminal 2 (`npm run node`), repérez les comptes de test affichés au démarrage.
3. **Importez uniquement la clé privée fictive du compte #0** dans MetaMask (fonction « Importer un compte »). C'est le compte qui a déployé le contrat et il possède le rôle **municipal**.
4. Cliquez sur **Connecter MetaMask** dans UrbanChain et validez l'autorisation.
5. Pour simuler un citoyen, importez également **le compte de test #1** fourni par le terminal Hardhat. Changez de compte dans MetaMask et actualisez si besoin.
6. Les comptes importés depuis Hardhat contiennent des **ETH fictifs** ; n'envoyez pas de fonds réels vers ces comptes.

**Rôles** :
- **Citoyen** : crée et consulte des signalements et leur historique.
- **Municipalité** : compte déployeur ; peut affecter, changer les statuts, commenter et importer des statuts avancés.
- **Propriétaire** : le compte municipal déployeur peut autoriser un autre wallet via `Gestion municipale > Administration des agents municipaux`.

## 6. Démonstration rapide

1. Connectez MetaMask (compte citoyen #1).
2. Cliquez **Nouveau signalement**, complétez les champs fictifs, confirmez la transaction MetaMask.
3. Revenez au **Tableau de bord**, cliquez sur la flèche du signalement : l'historique montre sa création.
4. Passez au **compte municipal #0** dans MetaMask ; ouvrez **Gestion municipale**.
5. Affectez `UrbanTeam01` : statut `Assigned`.
6. Saisissez un commentaire ; cliquez **Ajouter un commentaire**.
7. Avancez successivement : `InProgress`, puis `Resolved`, puis `Closed`. Un commentaire est obligatoire pour chaque transition.
8. Ouvrez **Traçabilité** pour montrer l'acteur (adresse Ethereum), le moment, le commentaire et la transition.
9. Dans **Import Excel / CSV**, chargez `donnees/urban_issues.xlsx`, inspectez l'aperçu et sélectionnez **une ou deux** lignes pour limiter le nombre de confirmations MetaMask. Importez.
10. Actualisez le tableau de bord et contrôlez les nouveaux signalements.

### Précision sur le fichier Excel d'exemple

Le sujet donne un exemple avec `status=Reported` **et** `assignedTo=UrbanTeam01` sur la même ligne. Ce cas correspond à une affectation demandée mais pas encore enregistrée. Pour conserver un cycle cohérent, l'application **crée d'abord le signalement comme Reported puis exécute une affectation**, ce qui rend son **statut final `Assigned`**. Un avertissement apparaît dans l'aperçu. Les lignes `InProgress`, `Resolved` et `Closed` nécessitent plusieurs transactions municipales successives.

## 7. Modèle Excel / CSV

Les en-têtes doivent être exactement :

```text
issueId,issueType,location,description,reportDate,priority,reportedBy,assignedTo,status
```

- `priority` : **Low**, **Medium**, **High**, **Critical**.
- `status` : **Reported**, **Assigned**, **InProgress**, **Resolved**, **Closed**.
- `reportDate` : **AAAA-MM-JJ**, par exemple `2026-11-19`.
- `issueId` : valeur unique, par exemple `CITY-2026-001`.
- Pour une ligne au statut `Reported`, `assignedTo` peut être vide.
- Pour une ligne au statut `Assigned` ou supérieur, `assignedTo` est obligatoire.
- Une ligne invalide ou déjà présente sur blockchain **ne peut pas être sélectionnée**.

**Limitations de la démonstration** : fichier de 2 Mo maximum, 200 lignes au plus, import séquentiel pour laisser à l'utilisateur la validation de chaque transaction. Les enregistrements déjà confirmés restent sur la blockchain même si l'utilisateur annule une transaction ultérieure.

## 8. Compilation / vérifications utiles

Depuis `blockchain` :

```powershell
npm run compile
npm test
```

Depuis `frontend` :

```powershell
npm run build
```

La commande `npm run build` génère le site optimisé dans `frontend/dist`.

## 9. Erreurs fréquentes

| Problème | Solution |
|---|---|
| `Ce site est inaccessible` sur `localhost:5173` | Exécutez `npm run dev` dans `frontend` et laissez ce terminal ouvert. Ouvrez **l'URL affichée par Vite**. |
| `Contract not deployed` | Dans un autre terminal, lancez `npm run node`, puis `npm run deploy:local` dans `blockchain`. |
| `ECONNREFUSED 127.0.0.1:8545` | Le terminal Hardhat `npm run node` n'est pas ouvert. |
| `MetaMask: wrong network` | Ajoutez / sélectionnez le réseau **Hardhat 31337**, pas Sepolia ou Ethereum mainnet. |
| `Municipality only` | Basculez dans MetaMask vers le **compte Hardhat #0** ou faites autoriser le compte par le propriétaire. |
| `Insufficient funds` | Utilisez un **compte Hardhat de test** correctement importé depuis le nœud local. |
| Des données ont disparu après redémarrage de Hardhat | C'est normal : le réseau local est éphémère. Redéployez le contrat avec `npm run deploy:local`. |
| Transactions bloquées après redémarrage du réseau | Vérifiez le bon compte et réseau MetaMask ; si nécessaire, réinitialisez l'historique des transactions du compte de test dans les paramètres MetaMask. |
| Excel refuse une ligne | Vérifiez les 9 colonnes, les dates, statuts, priorités, identifiants uniques et les droits du wallet. |

## 10. Livrables pour le professeur

- [x] Smart contract : `blockchain/contracts/UrbanIssueRegistry.sol`.
- [x] Tests Hardhat : `blockchain/test/UrbanIssueRegistry.test.js`.
- [x] Frontend : `frontend/src/`.
- [x] Fichier Excel : `donnees/urban_issues.xlsx`.
- [x] README : ce fichier.
- [x] Adresse du smart contract déployé sur Hardhat Local (Chain ID 31337) : `0x5FbDB2315678afecb367f032d93F642f64180aa3`.
- [x] Captures d'écran réelles réalisées pendant les tests et la démonstration.
- [x] Vidéo démonstrative : https://github.com/ibenahmed-basma/SmartCity-Blockchain/releases/tag/v1.0.0

Consultez `docs/CAPTURES_ET_LIVRABLES.md` pour la liste des preuves à rendre et `docs/GUIDE_DEMONSTRATION.md` pour le scénario oral.

## 11. Notes techniques et sûreté

Le prototype conserve la localisation et la description **en clair sur blockchain** pour répondre à la demande de traçabilité : il ne faut donc jamais l'utiliser tel quel avec des données personnelles, des coordonnées de personnes ni des identifiants sensibles. Les droits de modification des interventions sont restreints aux wallets municipaux. Les événements et l'historique sont enregistrés par le smart contract lui-même. Le frontend n'embarque aucune clé privée.

La démo vise un **réseau Hardhat local**, explicitement accepté par l'énoncé. Un déploiement sur Sepolia est possible plus tard, mais nécessiterait une configuration réseau spécifique non incluse dans ce ZIP pour éviter de manipuler des clés privées.

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ethers } from "ethers";
import {
  Activity, AlertCircle, ArrowRight, ArrowUpRight, CheckCircle2, ClipboardList,
  ClipboardPlus, Clock3, FileSpreadsheet, History, Landmark, LayoutDashboard,
  LoaderCircle, LockKeyhole, MapPin, Menu, RefreshCw, Search, ShieldCheck,
  Users, Wallet, Wrench, X, Zap
} from "lucide-react";
import deployment from "./contract/deployment.json";
import ImportPanel from "./components/ImportPanel.jsx";
import { ACTION_LABELS, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUSES, formatDateTime, makeIssueId, normalizeIssue, readableError, shortAddress, validateIssue } from "./utils.js";

const RPC_URL = "http://127.0.0.1:8545";
const CHAIN_ID = Number(deployment.chainId || 31337);
const EMPTY = { issueId: makeIssueId(), issueType: "StreetLight", location: "", description: "", reportDate: new Date().toISOString().slice(0, 10), priority: "High", reportedBy: "" };
const NAV = [
  { key: "overview", label: "Tableau de bord", icon: LayoutDashboard },
  { key: "report", label: "Nouveau signalement", icon: ClipboardPlus },
  { key: "import", label: "Import Excel / CSV", icon: FileSpreadsheet },
  { key: "manage", label: "Gestion municipale", icon: Wrench },
  { key: "history", label: "Traçabilité", icon: History },
];

function StatusBadge({ status }) { return <span className={`status status-${status}`}><i />{STATUS_LABELS[status] || "Inconnu"}</span>; }
function PriorityBadge({ priority }) { return <span className={`priority priority-${String(priority).toLowerCase()}`}>{PRIORITY_LABELS[priority] || priority}</span>; }
function StatCard({ icon: Icon, label, value, styleName }) { return <div className="stat-card"><div className={`stat-icon ${styleName}`}><Icon size={22}/></div><div className="stat-text"><span>{label}</span><strong>{value}</strong></div></div>; }
function EmptyState({ text }) { return <div className="empty-state"><ClipboardList size={34}/><p>{text}</p></div>; }

export default function App() {
  const [tab, setTab] = useState("overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [wallet, setWallet] = useState("");
  const [isMunicipal, setIsMunicipal] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [form, setForm] = useState(EMPTY);
  const [selectedId, setSelectedId] = useState("");
  const [history, setHistory] = useState([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [manageId, setManageId] = useState("");
  const [team, setTeam] = useState("");
  const [comment, setComment] = useState("");
  const [agentAddress, setAgentAddress] = useState("");
  const [allowAgent, setAllowAgent] = useState(true);

  const deployed = Boolean(deployment.address && deployment.abi?.length);
  const activeIssue = issues.find((i) => i.issueId === selectedId);
  const managed = issues.find((i) => i.issueId === manageId);
  const currentTab = NAV.find((x) => x.key === tab);

  function readContract() {
    if (!deployed) throw new Error("Contrat non déployé. Exécute la commande npm run deploy:local dans blockchain.");
    return new ethers.Contract(deployment.address, deployment.abi, new ethers.JsonRpcProvider(RPC_URL));
  }

  const reload = useCallback(async (quiet = false) => {
    if (!deployed) return;
    if (!quiet) setLoading(true);
    try {
      const contract = new ethers.Contract(deployment.address, deployment.abi, new ethers.JsonRpcProvider(RPC_URL));
      const total = Number(await contract.getIssueCount());
      const all = [];
      for (let start = 0; start < total; start += 30) {
        const page = await contract.getIssues(start, Math.min(30, total - start));
        all.push(...page.map(normalizeIssue));
      }
      setIssues(all.reverse());
      if (!quiet) setNotice(null);
    } catch (error) {
      if (!quiet) setNotice({ kind: "error", text: `Lecture blockchain : ${readableError(error)}` });
    } finally { setLoading(false); }
  }, [deployed]);

  useEffect(() => { reload(); }, [reload]);

  const refreshRole = useCallback(async (address) => {
    if (!address || !deployed) { setIsMunicipal(false); setIsOwner(false); return; }
    try {
      const c = new ethers.Contract(deployment.address, deployment.abi, new ethers.JsonRpcProvider(RPC_URL));
      const [authorized, owner] = await Promise.all([c.municipalAgents(address), c.owner()]);
      setIsMunicipal(Boolean(authorized));
      setIsOwner(owner.toLowerCase() === address.toLowerCase());
    } catch { setIsMunicipal(false); setIsOwner(false); }
  }, [deployed]);

  useEffect(() => {
    const eth = window.ethereum;
    if (!eth) return;
    const onAccounts = (arr) => { const a = arr?.[0] || ""; setWallet(a); refreshRole(a); };
    const onChain = () => { reload(true); refreshRole(wallet); };
    eth.request({ method: "eth_accounts" }).then(onAccounts).catch(() => {});
    eth.on?.("accountsChanged", onAccounts);
    eth.on?.("chainChanged", onChain);
    return () => { eth.removeListener?.("accountsChanged", onAccounts); eth.removeListener?.("chainChanged", onChain); };
  }, [refreshRole, reload, wallet]);

  async function switchLocalChain() {
    const eth = window.ethereum;
    if (!eth) throw new Error("MetaMask n'est pas installé dans ce navigateur.");
    const wanted = `0x${CHAIN_ID.toString(16)}`;
    const active = await eth.request({ method: "eth_chainId" });
    if (Number(BigInt(active)) === CHAIN_ID) return;
    try { await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: wanted }] }); }
    catch (error) {
      if (error.code !== 4902 && error?.data?.originalError?.code !== 4902) throw error;
      await eth.request({ method: "wallet_addEthereumChain", params: [{ chainId: wanted, chainName: "Hardhat Local (31337)", rpcUrls: [RPC_URL], nativeCurrency: { name: "Local Ether", symbol: "ETH", decimals: 18 } }] });
    }
  }

  async function connect() {
    try {
      if (!deployed) throw new Error("Déploie d'abord le contrat depuis le dossier blockchain.");
      if (!window.ethereum) throw new Error("Installe l'extension MetaMask dans ton navigateur.");
      await switchLocalChain();
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      const addr = accounts?.[0] || "";
      setWallet(addr);
      await refreshRole(addr);
      setNotice({ kind: "success", text: `MetaMask connecté : ${shortAddress(addr)}` });
    } catch (error) { setNotice({ kind: "error", text: readableError(error) }); }
  }

  async function getWriteContract() {
    if (!deployed) throw new Error("Contrat non déployé.");
    if (!window.ethereum) throw new Error("MetaMask n'est pas disponible.");
    if (!wallet) throw new Error("Connecte MetaMask avant d'envoyer une transaction.");
    await switchLocalChain();
    const provider = new ethers.BrowserProvider(window.ethereum);
    const signer = await provider.getSigner();
    const signerAddr = await signer.getAddress();
    if (signerAddr.toLowerCase() !== wallet.toLowerCase()) throw new Error("Compte MetaMask modifié. Reconnecte le wallet.");
    return new ethers.Contract(deployment.address, deployment.abi, signer);
  }

  async function execute(callback, success) {
    if (busy) return;
    setBusy(true); setNotice(null);
    try {
      const c = await getWriteContract();
      const tx = await callback(c);
      setNotice({ kind: "info", text: "Transaction envoyée. Confirmation en cours sur Hardhat..." });
      await tx.wait();
      await reload(true);
      setNotice({ kind: "success", text: success });
      await refreshRole(wallet);
      return true;
    } catch (error) {
      setNotice({ kind: "error", text: readableError(error) });
      return false;
    } finally { setBusy(false); }
  }

  async function submitIssue(event) {
    event.preventDefault();
    const data = { ...form, assignedTo: "", status: "Reported" };
    const errors = validateIssue(data);
    if (errors.length) { setNotice({ kind: "error", text: errors.join(" ; ") }); return; }
    const ok = await execute((c) => c.createIssue(form.issueId.trim(), form.issueType.trim(), form.location.trim(), form.description.trim(), form.reportDate, form.priority, form.reportedBy.trim()), "Signalement créé avec succès sur la blockchain.");
    if (ok) { setForm({ ...EMPTY, issueId: makeIssueId(), location: "", description: "", reportedBy: "" }); setTab("overview"); }
  }

  async function showHistory(id) {
    setSelectedId(id); setTab("history"); setHistoryBusy(true); setHistory([]);
    try {
      const actions = await readContract().getHistory(id);
      setHistory(actions.map((a) => ({ actionType: Number(a.actionType), fromStatus: Number(a.fromStatus), toStatus: Number(a.toStatus), team: a.team, comment: a.comment, actor: a.actor, timestamp: Number(a.timestamp) })));
    } catch (error) { setNotice({ kind: "error", text: readableError(error) }); }
    finally { setHistoryBusy(false); }
  }

  async function assign() {
    if (!managed || !team.trim()) { setNotice({ kind: "error", text: "Choisis un signalement et saisis le nom de l'équipe." }); return; }
    const ok = await execute((c) => c.assignIssue(manageId, team.trim(), comment.trim()), "Équipe affectée. Historique mis à jour.");
    if (ok) setComment("");
  }
  async function advance() {
    if (!managed || !comment.trim()) { setNotice({ kind: "error", text: "Un commentaire d'intervention est obligatoire." }); return; }
    const next = managed.status + 1;
    if (next > 4 || next === 1) { setNotice({ kind: "error", text: "Pour passer à Assigned, utilise l'affectation d'équipe." }); return; }
    const ok = await execute((c) => c.updateStatus(manageId, next, comment.trim()), `Statut mis à jour : ${STATUS_LABELS[next]}.`);
    if (ok) setComment("");
  }
  async function addComment() {
    if (!managed || !comment.trim()) { setNotice({ kind: "error", text: "Saisis un commentaire." }); return; }
    const ok = await execute((c) => c.addInterventionComment(manageId, comment.trim()), "Commentaire d'intervention enregistré dans l'historique.");
    if (ok) setComment("");
  }
  async function updateAgent(event) {
    event.preventDefault();
    if (!ethers.isAddress(agentAddress)) { setNotice({ kind: "error", text: "Adresse Ethereum invalide." }); return; }
    await execute((c) => c.setMunicipalAgent(agentAddress, allowAgent), allowAgent ? "Agent municipal autorisé." : "Autorisation municipale révoquée.");
  }

  const filtered = useMemo(() => issues.filter((issue) => {
    const q = query.toLowerCase().trim();
    const match = !q || `${issue.issueId} ${issue.issueType} ${issue.location} ${issue.description}`.toLowerCase().includes(q);
    return match && (statusFilter === "all" || String(issue.status) === statusFilter);
  }), [issues, query, statusFilter]);
  const openCount = issues.filter((i) => i.status < 3).length;
  const resolvedCount = issues.filter((i) => i.status >= 3).length;
  const criticalCount = issues.filter((i) => i.priority === "High" || i.priority === "Critical").length;
  const counts = STATUSES.map((_, s) => issues.filter((i) => i.status === s).length);

  const go = (key) => { setTab(key); setMobileOpen(false); };
  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand" onClick={() => go("overview")} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") go("overview"); }}><span className="brand-mark"><Landmark size={25}/></span><div><strong>Urban<span>Chain</span></strong><small>SMART CITY PLATFORM</small></div></div>
      <div className="menu-label">ESPACE DE TRAVAIL</div>
      <nav className="sidebar-nav">{NAV.map(({ key, label, icon: Icon }) => <button type="button" key={key} className={`nav-link ${tab === key ? "active" : ""}`} onClick={() => go(key)}><Icon size={19}/>{label}{tab === key && <span className="nav-active-dot"/>}</button>)}</nav>
      <div className="side-bottom"><div className="chain-card"><span className="live-dot"/><div><strong>Hardhat local</strong><small>Chain ID : {CHAIN_ID}</small></div></div><div className="educational"><ShieldCheck size={17}/><span>Démo pédagogique — données fictives uniquement</span></div></div>
    </aside>
    <div className="main-layout">
      <header className="topbar"><div className="top-left"><button className="mobile-menu icon-button" onClick={() => setMobileOpen(!mobileOpen)} aria-label="Menu"><Menu size={23}/></button><span className="breadcrumb">Plateforme / <b>{currentTab?.label}</b></span></div><div className="top-right"><div className="network-pill"><span className="live-dot"/>LOCALHOST : 8545</div><button onClick={connect} className={`button wallet-button ${wallet ? "connected" : ""}`}><Wallet size={17}/>{wallet ? shortAddress(wallet) : "Connecter MetaMask"}</button></div></header>
      <main className="content">
        {!deployed && <div className="message error"><AlertCircle size={20}/><span><strong>Contrat non déployé.</strong> Dans le terminal du dossier <code>blockchain</code>, démarre le nœud Hardhat puis lance <code>npm run deploy:local</code>. Consulte le README.</span></div>}
        {notice && <div className={`message ${notice.kind}`} role="status"><span>{notice.kind === "success" ? <CheckCircle2 size={19}/> : notice.kind === "error" ? <AlertCircle size={19}/> : <Clock3 size={19}/>}</span><span>{notice.text}</span><button type="button" onClick={() => setNotice(null)} aria-label="Fermer"><X size={16}/></button></div>}
        {tab === "overview" && <section className="section-stack">
          <div className="welcome-hero"><div className="hero-copy"><div className="eyebrow hero-eyebrow"><span className="dot-light"/> PLATEFORME BLOCKCHAIN DÉCENTRALISÉE</div><h1>Une ville plus intelligente,<br/><em>un signalement à la fois.</em></h1><p>Suivez les incidents urbains avec transparence, sécurité et traçabilité grâce à la blockchain.</p><button className="button hero-cta" onClick={() => go("report")}>Nouveau signalement <ArrowRight size={17}/></button></div><div className="hero-graphic"><div className="rings r1"/><div className="rings r2"/><span className="hero-icon"><Landmark size={54}/></span><span className="floating-pin p1"><Zap size={18}/></span><span className="floating-pin p2"><MapPin size={17}/></span><span className="floating-pin p3"><ShieldCheck size={18}/></span></div></div>
          <div className="stats-grid"><StatCard icon={ClipboardList} label="Total signalements" value={issues.length} styleName="soft-blue"/><StatCard icon={Activity} label="En cours de traitement" value={openCount} styleName="soft-orange"/><StatCard icon={CheckCircle2} label="Résolus / clôturés" value={resolvedCount} styleName="soft-green"/><StatCard icon={AlertCircle} label="Priorité haute / critique" value={criticalCount} styleName="soft-red"/></div>
          <div className="section-title-row"><div><h2>Signalements urbains</h2><p className="muted">Vue publique des incidents enregistrés on-chain</p></div><button className="button subtle" onClick={() => reload()} disabled={loading}><RefreshCw size={16} className={loading ? "spin" : ""}/> Actualiser</button></div>
          <div className="panel table-panel"><div className="table-toolbar"><label className="search-box"><Search size={19}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un incident, un lieu..." /></label><select className="select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">Tous les statuts</option>{STATUSES.map((s, i) => <option value={String(i)} key={s}>{STATUS_LABELS[i]}</option>)}</select></div>
          {filtered.length ? <div className="table-scroll"><table><thead><tr><th>Identifiant</th><th>Signalement</th><th>Localisation</th><th>Priorité</th><th>Statut</th><th>Date</th><th></th></tr></thead><tbody>{filtered.map((issue) => <tr key={issue.issueId}><td className="mono id-cell">{issue.issueId}</td><td><strong>{issue.issueType}</strong><span className="cell-sub">{issue.description.slice(0, 55)}{issue.description.length > 55 ? "…" : ""}</span></td><td><span className="location-inline"><MapPin size={14}/>{issue.location}</span></td><td><PriorityBadge priority={issue.priority}/></td><td><StatusBadge status={issue.status}/></td><td className="muted">{issue.reportDate}</td><td><button className="detail-button" onClick={() => showHistory(issue.issueId)} title="Voir l'historique"><ArrowUpRight size={19}/></button></td></tr>)}</tbody></table></div> : <EmptyState text="Aucun signalement trouvé. Crée le premier incident pour commencer."/>}</div>
          <div className="overview-bottom"><div className="panel compact-panel"><h3>Répartition par statut</h3><p className="muted">État actuel des interventions municipales</p>{STATUSES.map((s, i) => <div className="breakdown-row" key={s}><span>{STATUS_LABELS[i]}</span><div className="meter"><span style={{ width: `${issues.length ? Math.max((counts[i] / issues.length) * 100, counts[i] ? 3 : 0) : 0}%`, background: ["#f3ae66", "#3b82f6", "#8072eb", "#27a375", "#6e8495"][i] }}/></div><b>{counts[i]}</b></div>)}</div><div className="panel compact-panel how-card"><div className="small-heading"><ShieldCheck size={22}/><h3>Traçabilité vérifiable</h3></div><p>Chaque création, affectation, intervention et modification de statut conserve l'adresse de l'acteur et un horodatage immuable.</p><button className="text-link" onClick={() => go("history")}>Consulter l'historique <ArrowRight size={16}/></button></div></div>
        </section>}
        {tab === "report" && <section className="section-stack"><div className="heading-row"><div><div className="eyebrow">DÉCLARATION CITOYENNE</div><h1>Nouveau signalement</h1><p className="muted">Déclarez un problème urbain. L'enregistrement sera signé avec votre wallet.</p></div><span className="section-symbol"><ClipboardPlus size={30}/></span></div>
          <form className="panel form-panel" onSubmit={submitIssue}><div className="form-heading"><div className="form-step">01</div><div><h3>Informations sur l'incident</h3><p>Les champs marqués * sont obligatoires.</p></div></div><div className="form-grid"><label>Identifiant unique *<input value={form.issueId} maxLength={60} onChange={(e) => setForm({ ...form, issueId: e.target.value })} required/><small>ID unique généré automatiquement (modifiable)</small></label><label>Type d'incident *<select value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })}><option>StreetLight</option><option>RoadDamage</option><option>WaterLeak</option><option>Waste</option><option>TrafficLight</option><option>Other</option></select></label><label className="span-2">Localisation *<input placeholder="Ex. Avenue Mohammed V, Tanger" maxLength={160} value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} required/></label><label className="span-2">Description *<textarea placeholder="Décrivez le problème rencontré..." rows={4} maxLength={500} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required/></label><label>Date de signalement *<input type="date" value={form.reportDate} onChange={(e) => setForm({ ...form, reportDate: e.target.value })} required/></label><label>Priorité *<select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>{PRIORITIES.map((p) => <option value={p} key={p}>{PRIORITY_LABELS[p]} ({p})</option>)}</select></label><label className="span-2">Identifiant fictif du citoyen *<input placeholder="Ex. Citizen01 (pas de vrai nom)" maxLength={80} value={form.reportedBy} onChange={(e) => setForm({ ...form, reportedBy: e.target.value })} required/></label></div><div className="form-footer"><div className="footer-note"><LockKeyhole size={17}/> Statut initial : <strong>Reported</strong></div><button className="button primary" type="submit" disabled={busy || !wallet || !deployed}>{busy ? <LoaderCircle size={16} className="spin"/> : <ClipboardPlus size={16}/>} Enregistrer sur blockchain</button></div>{!wallet && <p className="hint">Connecte MetaMask en haut à droite pour créer un signalement.</p>}</form>
        </section>}
        {tab === "import" && <ImportPanel existingIds={issues.map((i) => i.issueId)} isMunicipal={isMunicipal} wallet={wallet} getWriteContract={getWriteContract} onComplete={() => reload(true)}/>}
        {tab === "manage" && <section className="section-stack"><div className="heading-row"><div><div className="eyebrow">ESPACE RÉSERVÉ</div><h1>Gestion municipale</h1><p className="muted">Affectez les équipes, suivez les interventions et clôturez les incidents.</p></div><div className="section-symbol"><Wrench size={30}/></div></div>
          {!wallet ? <div className="message info"><Wallet size={19}/>Connecte ton compte MetaMask municipal pour gérer les interventions.</div> : !isMunicipal ? <div className="message error"><LockKeyhole size={19}/>Ce wallet n'est pas un agent municipal autorisé. Utilise le compte qui a déployé le contrat ou fais-toi autoriser par ce compte.</div> : <div className="message success"><ShieldCheck size={19}/>Compte municipal autorisé : {shortAddress(wallet)}</div>}
          <div className="panel form-panel"><div className="form-heading"><div className="form-step">02</div><div><h3>Suivre un signalement</h3><p>Sélectionnez un incident existant pour consulter ou modifier son état.</p></div></div><label className="full-label">Signalement à traiter<select value={manageId} onChange={(e) => { const id = e.target.value; setManageId(id); setTeam(issues.find((i) => i.issueId === id)?.assignedTo || ""); setComment(""); }}><option value="">— Sélectionner un signalement —</option>{issues.map((i) => <option value={i.issueId} key={i.issueId}>{i.issueId} — {i.location} ({STATUS_LABELS[i.status]})</option>)}</select></label>
            {managed && <div className="selected-issue"><div><span>Incident sélectionné</span><strong>{managed.issueId}</strong><small>{managed.description}</small></div><StatusBadge status={managed.status}/></div>}
            <div className="form-grid"><label className="span-2">Équipe technique à affecter<input placeholder="Ex. UrbanTeam01" maxLength={80} value={team} onChange={(e) => setTeam(e.target.value)} disabled={!isMunicipal || !managed || managed.status >= 3}/></label><label className="span-2">Commentaire d'intervention<textarea rows={3} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Ex. Intervention prévue demain à 09h00" disabled={!isMunicipal || !managed || managed.status === 4}/></label></div>
            <div className="actions-wrap"><button className="button secondary" disabled={!isMunicipal || !managed || busy || managed.status >= 3} onClick={assign}><Users size={16}/> {managed?.status === 0 ? "Affecter l'équipe" : "Affecter / réaffecter"}</button><button className="button secondary" disabled={!isMunicipal || !managed || busy || managed.status === 4} onClick={addComment}><ClipboardList size={16}/> Ajouter un commentaire</button><button className="button primary" disabled={!isMunicipal || !managed || busy || managed.status === 0 || managed.status === 4} onClick={advance}>{busy ? <LoaderCircle size={16} className="spin"/> : <ArrowRight size={16}/>} {managed && managed.status > 0 && managed.status < 4 ? `Passer à ${STATUS_LABELS[managed.status + 1]}` : "Avancer le statut"}</button></div>
            {managed && <button className="text-link view-history" onClick={() => showHistory(managed.issueId)}>Voir l'historique complet <ArrowUpRight size={16}/></button>}
          </div>
          {isOwner && <form className="panel compact-panel admin-panel" onSubmit={updateAgent}><div className="small-heading"><ShieldCheck size={21}/><h3>Administration des agents municipaux</h3></div><p className="muted">Seul le propriétaire du contrat peut donner ou retirer le droit de gérer les signalements.</p><label>Adresse Ethereum de l'agent<input value={agentAddress} placeholder="0x..." onChange={(e) => setAgentAddress(e.target.value)} required /></label><div className="actions-wrap"><select value={allowAgent ? "true" : "false"} onChange={(e) => setAllowAgent(e.target.value === "true")}><option value="true">Autoriser</option><option value="false">Révoquer</option></select><button type="submit" disabled={busy} className="button primary">Mettre à jour les permissions</button></div></form>}
        </section>}
        {tab === "history" && <section className="section-stack"><div className="heading-row"><div><div className="eyebrow">AUDIT & BLOCKCHAIN</div><h1>Historique des interventions</h1><p className="muted">Consultez la preuve des opérations et les adresses des intervenants.</p></div><span className="section-symbol"><History size={30}/></span></div><div className="panel form-panel"><label className="full-label">Choisir un signalement<select value={selectedId} onChange={(e) => { if (e.target.value) showHistory(e.target.value); else { setSelectedId(""); setHistory([]); } }}><option value="">— Sélectionner un identifiant —</option>{issues.map((i) => <option value={i.issueId} key={i.issueId}>{i.issueId} — {i.issueType}</option>)}</select></label>{activeIssue && <div className="selected-issue"><div><span>Rapporté par {activeIssue.reportedBy}</span><strong>{activeIssue.issueType} — {activeIssue.location}</strong><small>Créé le {formatDateTime(activeIssue.createdAt)} par {shortAddress(activeIssue.creator)}</small></div><StatusBadge status={activeIssue.status}/></div>}</div>
          {historyBusy ? <div className="empty-state"><LoaderCircle size={28} className="spin"/><p>Lecture de l'historique on-chain...</p></div> : selectedId ? <div className="panel timeline-panel"><div className="panel-heading"><h3>Chronologie vérifiable</h3><span className="pill">{history.length} action(s)</span></div>{history.length ? <div className="timeline">{history.map((action, index) => <div className="timeline-item" key={`${action.timestamp}-${index}`}><div className="timeline-bullet">{index === 0 ? <ClipboardPlus size={17}/> : action.actionType === 1 ? <Users size={17}/> : action.actionType === 2 ? <Activity size={17}/> : <ClipboardList size={17}/>}</div><div className="timeline-body"><div className="timeline-top"><h4>{ACTION_LABELS[action.actionType]}</h4><time>{formatDateTime(action.timestamp)}</time></div>{action.actionType !== 0 && <div className="timeline-meta"><span>{STATUS_LABELS[action.fromStatus]} → {STATUS_LABELS[action.toStatus]}</span>{action.team && <span>Équipe : {action.team}</span>}</div>}{action.comment && <p>{action.comment}</p>}<small>Acteur blockchain : <span className="mono">{action.actor}</span></small></div></div>)}</div> : <EmptyState text="Aucune intervention trouvée pour cet identifiant."/>}</div> : <EmptyState text="Sélectionne un signalement pour voir les actions enregistrées dans le smart contract."/>}
        </section>}
        <footer className="app-footer"><span>© 2026 UrbanChain · Mini-projet Smart City & Blockchain</span><span><span className="live-dot"/> Réseau de test local uniquement</span></footer>
      </main>
    </div>
  </div>;
}

import React, { useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { CheckCircle2, FileSpreadsheet, Upload, AlertTriangle, LoaderCircle, Info } from "lucide-react";
import { REQUIRED_COLUMNS, STATUSES, validateIssue, readableError } from "../utils";

export default function ImportPanel({ existingIds, isMunicipal, wallet, getWriteContract, onComplete }) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState([]);
  const [fileError, setFileError] = useState("");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState("");
  const [results, setResults] = useState([]);

  const annotated = useMemo(() => {
    const seen = new Set();
    return rows.map((row, idx) => {
      const errors = validateIssue(row);
      const key = row.issueId;
      if (seen.has(key)) errors.push("Identifiant dupliqué dans le fichier");
      else seen.add(key);
      if (existingIds.includes(key)) errors.push("Déjà enregistré sur blockchain");
      const assigned = !!row.assignedTo;
      if ((assigned || row.status !== "Reported") && !isMunicipal) errors.push("Import avec affectation/statut réservé à la municipalité");
      const warning = row.status === "Reported" && assigned ? "L'affectation fera passer le statut à Assigned" : "";
      return { ...row, index: idx, errors, warning };
    });
  }, [rows, existingIds, isMunicipal]);
  const valid = annotated.filter((r) => !r.errors.length);
  const chosen = annotated.filter((r) => selected.includes(r.index) && !r.errors.length);

  async function readFile(event) {
    const file = event.target.files?.[0];
    setRows([]); setSelected([]); setFileError(""); setProgress(""); setResults([]);
    if (!file) return;
    setFileName(file.name);
    if (!/\.(xlsx|xls|csv)$/i.test(file.name)) { setFileError("Choisis un fichier .xlsx, .xls ou .csv"); return; }
    if (file.size > 2_000_000) { setFileError("Fichier trop volumineux (maximum 2 Mo)."); return; }
    try {
      const array = await file.arrayBuffer();
      const book = XLSX.read(array, { type: "array", cellDates: false });
      const sheet = book.Sheets[book.SheetNames[0]];
      if (!sheet) throw new Error("Feuille Excel vide.");
      const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });
      const headers = (grid[0] || []).map((h) => String(h).trim());
      const missing = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
      if (missing.length) throw new Error(`Colonnes manquantes : ${missing.join(", ")}`);
      const rawRows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });
      if (!rawRows.length) throw new Error("Aucun signalement trouvé dans ce fichier.");
      if (rawRows.length > 200) throw new Error("Maximum 200 lignes par fichier pour cette démonstration.");
      const prepared = rawRows.map((r) => Object.fromEntries(REQUIRED_COLUMNS.map((col) => [col, String(r[col] ?? "").trim()])));
      setRows(prepared);
      const seen = new Set();
      const initial = prepared.flatMap((r, idx) => {
        const errors = validateIssue(r);
        if (seen.has(r.issueId)) errors.push("Doublon");
        seen.add(r.issueId);
        if (existingIds.includes(r.issueId)) errors.push("Déjà présent");
        if ((r.assignedTo || r.status !== "Reported") && !isMunicipal) errors.push("Municipalité requise");
        return errors.length ? [] : [idx];
      });
      setSelected(initial);
    } catch (error) {
      setFileError(readableError(error));
    }
  }

  async function importSelected() {
    if (!chosen.length || running) return;
    setResults([]); setRunning(true);
    const outcomes = [];
    try {
      const contract = await getWriteContract();
      for (const [i, row] of chosen.entries()) {
        const prefix = `${i + 1}/${chosen.length} : ${row.issueId}`;
        let created = false;
        try {
          setProgress(`${prefix} — création en attente de confirmation MetaMask`);
          let tx = await contract.createIssue(row.issueId, row.issueType, row.location, row.description, row.reportDate, row.priority, row.reportedBy);
          await tx.wait(); created = true;
          if (row.assignedTo) {
            setProgress(`${prefix} — affectation de ${row.assignedTo}`);
            tx = await contract.assignIssue(row.issueId, row.assignedTo, "Affectation lors de l'import Excel/CSV");
            await tx.wait();
          }
          const target = STATUSES.indexOf(row.status);
          for (let status = 2; status <= target; status++) {
            setProgress(`${prefix} — passage à ${STATUSES[status]}`);
            tx = await contract.updateStatus(row.issueId, status, `Mise à jour lors de l'import Excel/CSV : ${STATUSES[status]}`);
            await tx.wait();
          }
          outcomes.push({ id: row.issueId, ok: true, info: "Toutes les transactions confirmées" });
        } catch (error) {
          outcomes.push({ id: row.issueId, ok: false, info: `${created ? "Création confirmée, suite incomplète" : "Non créé"} : ${readableError(error)}` });
        }
      }
    } catch (error) { outcomes.push({ id: "Connexion", ok: false, info: readableError(error) }); }
    setResults(outcomes);
    setProgress(""); setRunning(false);
    await onComplete();
    setSelected([]);
  }

  return <section className="section-stack">
    <div className="heading-row"><div><div className="eyebrow">IMPORTATION DE DONNÉES</div><h1>Importer des signalements</h1><p className="muted">Lisez votre Excel/CSV, vérifiez les lignes et choisissez ce que vous souhaitez publier.</p></div><div className="section-symbol"><FileSpreadsheet size={30} /></div></div>
    <div className="panel upload-panel">
      <div className="upload-icon"><Upload size={27} /></div>
      <h3>Choisir un fichier Excel ou CSV</h3>
      <p>Colonnes : {REQUIRED_COLUMNS.join(", ")}</p>
      <label className="button primary upload-label">Parcourir les fichiers<input type="file" accept=".xlsx,.xls,.csv" onChange={readFile} disabled={running} /></label>
      {fileName && <div className="file-pill"><FileSpreadsheet size={16}/>{fileName}</div>}
      {fileError && <div className="message error"><AlertTriangle size={17} />{fileError}</div>}
    </div>
    <div className="message info"><Info size={17}/><span>Chaque ligne sélectionnée génère au moins une transaction MetaMask. Une affectation ou un changement de statut exige un compte municipal et peut nécessiter plusieurs confirmations. Ne jamais importer de données personnelles.</span></div>
    {rows.length > 0 && <div className="panel table-panel">
      <div className="panel-heading"><h3>Aperçu des données ({rows.length} ligne(s))</h3><span className="pill">{valid.length} valide(s)</span></div>
      <div className="table-scroll"><table><thead><tr><th>Choisir</th><th>Identifiant</th><th>Type</th><th>Lieu</th><th>Priorité</th><th>Statut demandé</th><th>Validation</th></tr></thead><tbody>
        {annotated.map((r) => <tr key={r.index}><td><input type="checkbox" aria-label={`Sélectionner ${r.issueId}`} checked={selected.includes(r.index) && !r.errors.length} disabled={running || !!r.errors.length} onChange={(e) => setSelected((s) => e.target.checked ? [...s, r.index] : s.filter((v) => v !== r.index))} /></td><td className="mono">{r.issueId}</td><td>{r.issueType}</td><td>{r.location}</td><td><span className={`priority priority-${r.priority.toLowerCase()}`}>{r.priority}</span></td><td>{r.status}</td><td>{r.errors.length ? <span className="validation-error" title={r.errors.join(" ; ")}>{r.errors.join(" ; ")}</span> : r.warning ? <span className="validation-warning" title={r.warning}>{r.warning}</span> : <span className="validation-ok"><CheckCircle2 size={15} /> Valide</span>}</td></tr>)}
      </tbody></table></div>
      <div className="table-footer"><span>{chosen.length} sélectionné(s)</span><button className="button primary" onClick={importSelected} disabled={!chosen.length || running || !wallet}>{running ? <LoaderCircle size={16} className="spin"/> : <Upload size={16}/>} {running ? "Transactions en cours..." : "Enregistrer sur blockchain"}</button></div>
      {!wallet && <p className="hint">Connecte d'abord MetaMask pour importer.</p>}
      {progress && <p className="progress-text">{progress}</p>}
    </div>}
    {results.length > 0 && <div className="panel results-panel"><h3>Résultat de l'import</h3>{results.map((r) => <div className="result-row" key={r.id}><span className={r.ok ? "result-ok" : "result-fail"}>{r.ok ? "✓" : "!"}</span><span><strong>{r.id}</strong> — {r.info}</span></div>)}</div>}
  </section>;
}

export const STATUSES = ["Reported", "Assigned", "InProgress", "Resolved", "Closed"];
export const STATUS_LABELS = ["Signalé", "Affecté", "En cours", "Résolu", "Clôturé"];
export const PRIORITIES = ["Low", "Medium", "High", "Critical"];
export const PRIORITY_LABELS = { Low: "Faible", Medium: "Moyenne", High: "Haute", Critical: "Critique" };
export const ACTION_LABELS = ["Création du signalement", "Affectation d'équipe", "Changement de statut", "Commentaire d'intervention"];
export const REQUIRED_COLUMNS = ["issueId", "issueType", "location", "description", "reportDate", "priority", "reportedBy", "assignedTo", "status"];

export function shortAddress(address) {
  return address ? `${address.slice(0, 6)}...${address.slice(-4)}` : "—";
}
export function readableError(error) {
  const raw = error?.shortMessage || error?.reason || error?.info?.error?.message || error?.message || String(error);
  if (/user rejected|user denied|ACTION_REJECTED|rejected the request/i.test(raw)) return "Transaction annulée dans MetaMask.";
  if (/municipality only/i.test(raw)) return "Action réservée au compte municipal autorisé.";
  if (/duplicate id/i.test(raw)) return "Cet identifiant de signalement existe déjà.";
  if (/could not coalesce|missing revert data/i.test(raw)) return "Transaction refusée ou réseau incorrect. Vérifie MetaMask et le contrat.";
  if (/network|chain/i.test(raw) && !/invalid status/i.test(raw)) return "Réseau indisponible ou incompatible. Vérifie le nœud Hardhat et MetaMask.";
  return String(raw).slice(0, 240);
}
export function formatDateTime(seconds) {
  return new Date(Number(seconds) * 1000).toLocaleString("fr-FR", {dateStyle:"medium", timeStyle:"short"});
}
export function normalizeIssue(issue) {
  return {
    issueId: issue.issueId, issueType: issue.issueType, location: issue.location,
    description: issue.description, reportDate: issue.reportDate,
    priority: issue.priority, reportedBy: issue.reportedBy, assignedTo: issue.assignedTo,
    status: Number(issue.status), creator: issue.creator,
    createdAt: Number(issue.createdAt), updatedAt: Number(issue.updatedAt)
  };
}
export function makeIssueId() {
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  return `CITY-${new Date().getFullYear()}-${String(random[0] % 1000000).padStart(6, "0")}`;
}
export function validateIssue(row) {
  const errors = [];
  const val = (k) => String(row[k] ?? "").trim();
  const lengths = {issueId: 60, issueType: 80, location: 160, description: 500, reportDate: 10, priority: 10, reportedBy: 80, assignedTo: 80};
  for (const field of ["issueId", "issueType", "location", "description", "reportDate", "priority", "reportedBy", "status"]) {
    if (!val(field)) errors.push(`${field} obligatoire`);
  }
  for (const [key, max] of Object.entries(lengths)) if (val(key).length > max) errors.push(`${key} > ${max} caractères`);
  if (val("priority") && !PRIORITIES.includes(val("priority"))) errors.push("priority : Low, Medium, High ou Critical");
  if (val("status") && !STATUSES.includes(val("status"))) errors.push("status non reconnu");
  const date = val("reportDate");
  if (date) {
    const parts = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const d = parts ? new Date(`${date}T00:00:00.000Z`) : null;
    if (!parts || !d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== date)
      errors.push("reportDate doit être AAAA-MM-JJ");
  }
  const s = STATUSES.indexOf(val("status"));
  if (s > 0 && !val("assignedTo")) errors.push("assignedTo requis pour ce statut");
  return errors;
}

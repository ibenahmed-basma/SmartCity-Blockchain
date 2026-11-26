const { expect } = require("chai");
const { ethers } = require("hardhat");
const { anyValue } = require("@nomicfoundation/hardhat-chai-matchers/withArgs");

describe("UrbanIssueRegistry", function () {
  let registry, mayor, citizen, agent, outsider;
  const id = "CITY-2026-001";
  const fields = [id, "StreetLight", "Avenue Mohammed V", "Lampadaire en panne", "2026-11-19", "High", "Citizen01"];

  beforeEach(async function () {
    [mayor, citizen, agent, outsider] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("UrbanIssueRegistry");
    registry = await Factory.connect(mayor).deploy();
    await registry.waitForDeployment();
  });

  async function create() { return registry.connect(citizen).createIssue(...fields); }

  it("autorise un citoyen a creer et consulter un signalement", async function () {
    await expect(create()).to.emit(registry, "IssueCreated").withArgs(id, citizen.address, anyValue);
    const issue = await registry.getIssue(id);
    expect(issue.issueId).to.equal(id);
    expect(issue.location).to.equal("Avenue Mohammed V");
    expect(issue.status).to.equal(0n); // Reported
    expect(issue.creator).to.equal(citizen.address);
    expect(await registry.getIssueCount()).to.equal(1n);
  });


  it("refuse les identifiants en double et les champs invalides", async function () {
    await create();
    await expect(create()).to.be.revertedWith("Duplicate ID");
    await expect(registry.createIssue("", ...fields.slice(1))).to.be.revertedWith("Invalid ID");
    await expect(registry.createIssue("CITY-NEW", "StreetLight", "Rue 1", "Description", "2026-11-19", "Urgent", "Citizen"))
      .to.be.revertedWith("Invalid priority");
  });

  it("protege l'affectation et autorise une equipe municipale", async function () {
    await create();
    await expect(registry.connect(citizen).assignIssue(id, "Team01", "Test")).to.be.revertedWith("Municipality only");
    await expect(registry.connect(mayor).assignIssue(id, "Team01", "Intervention affectee"))
      .to.emit(registry, "TeamAssigned");
    expect((await registry.getIssue(id)).status).to.equal(1n);
    expect((await registry.getIssue(id)).assignedTo).to.equal("Team01");
    await expect(registry.connect(mayor).setMunicipalAgent(agent.address, true)).to.emit(registry, "MunicipalAgentUpdated");
    await expect(registry.connect(agent).addInterventionComment(id, "Equipe notifiee"))
      .to.emit(registry, "InterventionCommentAdded");
    await expect(registry.connect(outsider).setMunicipalAgent(outsider.address, true)).to.be.revertedWith("Owner only");
  });

  it("suit toutes les etapes et bloque les transitions invalides", async function () {
    await create();
    await expect(registry.updateStatus(id, 2, "Trop tot")).to.be.revertedWith("Invalid status transition");
    await registry.assignIssue(id, "UrbanTeam01", "Affectation");
    await expect(registry.updateStatus(id, 4, "Trop tot")).to.be.revertedWith("Invalid status transition");
    await expect(registry.updateStatus(id, 2, "Travaux commences")).to.emit(registry, "StatusChanged");
    await registry.updateStatus(id, 3, "Eclairage repare");
    await registry.updateStatus(id, 4, "Probleme cloture");
    expect((await registry.getIssue(id)).status).to.equal(4n);
    await expect(registry.updateStatus(id, 4, "Encore")).to.be.revertedWith("Already closed");
    await expect(registry.addInterventionComment(id, "Encore")).to.be.revertedWith("Already closed");
  });

  it("conserve un historique horodate et une lecture publique", async function () {
    await create();
    await registry.assignIssue(id, "UrbanTeam01", "Affectation");
    await registry.addInterventionComment(id, "Visite du quartier");
    await registry.updateStatus(id, 2, "Technicien sur place");
    const hist = await registry.connect(outsider).getHistory(id);
    expect(hist.length).to.equal(4);
    expect(hist[0].actionType).to.equal(0n);
    expect(hist[1].team).to.equal("UrbanTeam01");
    expect(hist[2].comment).to.equal("Visite du quartier");
    expect(hist[3].actor).to.equal(mayor.address);
    expect(hist[3].timestamp).to.be.greaterThan(0n);
    const page = await registry.connect(outsider).getIssues(0, 10);
    expect(page.length).to.equal(1);
    expect((await registry.getIssues(100, 10)).length).to.equal(0);
  });

  it("n'autorise pas l'affectation apres resolution", async function () {
    await create();
    await registry.assignIssue(id, "Team01", "Affectation");
    await registry.updateStatus(id, 2, "Demarrage");
    await registry.updateStatus(id, 3, "Repare");
    await expect(registry.assignIssue(id, "Team02", "Reaffecter")).to.be.revertedWith("Cannot assign in this status");
  });
});

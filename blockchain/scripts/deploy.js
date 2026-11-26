const hre = require("hardhat");
const fs = require("node:fs");
const path = require("node:path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const factory = await hre.ethers.getContractFactory("UrbanIssueRegistry");
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const address = await contract.getAddress();
  const artifact = await hre.artifacts.readArtifact("UrbanIssueRegistry");
  const network = await hre.ethers.provider.getNetwork();
  const config = { address, chainId: Number(network.chainId), abi: artifact.abi };

  const frontendConfig = path.join(__dirname, "..", "..", "frontend", "src", "contract", "deployment.json");
  fs.mkdirSync(path.dirname(frontendConfig), { recursive: true });
  fs.writeFileSync(frontendConfig, JSON.stringify(config, null, 2) + "\n");
  fs.writeFileSync(path.join(__dirname, "..", "deployment.local.json"), JSON.stringify({ address, chainId: config.chainId, deployer: deployer.address }, null, 2) + "\n");

  console.log("----------------------------------------------");
  console.log("UrbanIssueRegistry deploye !");
  console.log("Adresse du contrat :", address);
  console.log("Deploiement par :", deployer.address);
  console.log("Chain ID :", config.chainId);
  console.log("Configuration frontend creee :", frontendConfig);
  console.log("----------------------------------------------");
}

main().catch((error) => { console.error(error); process.exitCode = 1; });

import fs from "fs";

const secretManagerProbes = [
  {
    id: "secretmanager_list",
    name: "Secret Manager - List Secrets",
    category: "Identity & Security",
    url: "https://secretmanager.googleapis.com/v1/projects/0/secrets",
    method: "GET",
    icon: "KeyRound"
  },
  {
    id: "secretmanager_get",
    name: "Secret Manager - Get Secret",
    category: "Identity & Security",
    url: "https://secretmanager.googleapis.com/v1/projects/0/secrets/test-secret",
    method: "GET",
    icon: "KeyRound"
  },
  {
    id: "secretmanager_list_versions",
    name: "Secret Manager - List Secret Versions",
    category: "Identity & Security",
    url: "https://secretmanager.googleapis.com/v1/projects/0/secrets/test-secret/versions",
    method: "GET",
    icon: "KeyRound"
  },
  {
    id: "secretmanager_access_version",
    name: "Secret Manager - Access Secret Version",
    category: "Identity & Security",
    url: "https://secretmanager.googleapis.com/v1/projects/0/secrets/test-secret/versions/latest:access",
    method: "GET",
    icon: "KeyRound"
  },
  {
    id: "secretmanager_get_iam_policy",
    name: "Secret Manager - Get IAM Policy",
    category: "Identity & Security",
    url: "https://secretmanager.googleapis.com/v1/projects/0/secrets/test-secret:getIamPolicy",
    method: "GET",
    icon: "KeyRound"
  }
];

function main() {
  const fileContent = fs.readFileSync("./src/probes.json", "utf8");
  const probes = JSON.parse(fileContent);
  
  // Also delete the generic generated one
  const filteredProbes = probes.filter((p: any) => p.id !== "secret_manager_api_v1");
  
  // Add new specific probes
  const finalProbes = [...filteredProbes, ...secretManagerProbes];
  
  fs.writeFileSync("./src/probes.json", JSON.stringify(finalProbes, null, 2));
}

main();

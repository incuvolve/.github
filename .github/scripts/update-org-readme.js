
import fs from "node:fs/promises";

const org = process.env.ORG_NAME;
const token = process.env.GITHUB_TOKEN;

if (!org || !token) {
  throw new Error("ORG_NAME and GITHUB_TOKEN are required");
}

const headers = {
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${token}`,
  "X-GitHub-Api-Version": "2022-11-28",
};

async function getRepositories() {
  const repositories = [];
  let page = 1;

  while (true) {
    const url = new URL(
      `https://api.github.com/orgs/${org}/repos`
    );

    url.searchParams.set("type", "public");
    url.searchParams.set("per_page", "100");
    url.searchParams.set("page", String(page));

    const response = await fetch(url, { headers });

    if (!response.ok) {
      throw new Error(
        `GitHub API error: ${response.status} ${await response.text()}`
      );
    }

    const batch = await response.json();
    repositories.push(...batch);

    if (batch.length < 100) break;
    page++;
  }

  return repositories;
}

function badge(label, value, color = "blue") {
  const url = new URL("https://img.shields.io/badge/");
  url.pathname +=
    `${encodeURIComponent(label)}-${encodeURIComponent(value)}-${color}`;

  return `![${label}](<${url.toString()}>)`;
}

const allRepos = await getRepositories();
const repos = allRepos.filter(
  (repo) =>
    !repo.fork &&
    !repo.archived &&
    repo.name !== ".github"
);


const totalStars = repos.reduce(
  (sum, repo) => sum + repo.stargazers_count, 0
);

const totalForks = repos.reduce(
  (sum, repo) => sum + repo.forks_count, 0
);

const topRepos = [...repos]
  .sort((a, b) => b.stargazers_count - a.stargazers_count)
  .slice(0, 5);

const stats = [
  badge("Repositories", repos.length, "blue"),
  badge("Stars", totalStars, "yellow"),
  badge("Forks", totalForks, "green"),
];

const projects = topRepos.map(repo =>
  `- [${repo.name}](${repo.html_url}) — ⭐ ${repo.stargazers_count} | Forks: ${repo.forks_count}`
);

const readmePath = "profile/README.md";
let readme = await fs.readFile(readmePath, "utf8");

function replaceSection(content, start, end, replacement) {
  const startIndex = content.indexOf(start);
  const endIndex = content.indexOf(end);

  if (startIndex === -1 || endIndex === -1 || endIndex < startIndex) {
    throw new Error(`Missing or invalid README markers: ${start}`);
  }

  return (
    content.slice(0, startIndex + start.length) +
    "\n\n" + replacement + "\n\n" +
    content.slice(endIndex)
  );
}

readme = replaceSection(
  readme,
  "<!-- org-badges-start -->",
  "<!-- org-badges-end -->",
  stats.join(" ")
);

readme = replaceSection(
  readme,
  "<!-- org-projects-start -->",
  "<!-- org-projects-end -->",
  projects.length ? projects.join("\n") : "No active public projects."
);

await fs.writeFile(readmePath, readme);

console.log(`Updated organization: ${org}`);
console.log(`Repositories: ${repos.length}`);
console.log(`Stars: ${totalStars}`);
console.log(`Forks: ${totalForks}`);

// Builds a single static site that lets you open and run every buildathon
// submission. Plain-HTML submissions are copied as-is; submissions with a
// `build` script (e.g. Vite/React) are built and their output is published.
// A landing page (index.html) links to every submission, grouped by track.
//
// Run locally with:  node scripts/build-site.mjs
// Output goes to:     _site/

import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "_site");

// Each track: [folder under modules/, human-readable label]
const TRACKS = [
  ["buildathon-most-inconvenient-feature", "Most Inconvenient"],
  ["buildathon-most-useless-feature", " Most Useless"],
];

// Submissions the teams host elsewhere. When a submission is listed here the
// landing page links straight to its live site (opened in a new tab) instead
// of the locally built copy. Add a line here as more teams deploy.
const DEPLOYED = {
  "ad-welcomer": "https://adgpt-one.vercel.app/",
  "randopresent": "https://randopresent.onrender.com/",
  "click-if-you-can": "https://click-if-you-can.netlify.app/",
  "cursor-ko-haaq-do": "https://haider-javed.github.io/BuildathonAuctual/",
  "sockmatch": "https://tinder-for-socks.vercel.app/",
};

// Reset output dir.
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const sections = [];

for (const [trackDir, trackLabel] of TRACKS) {
  const submissionsDir = path.join(ROOT, "modules", trackDir, "submissions");
  if (!fs.existsSync(submissionsDir)) continue;

  const entries = [];
  for (const name of fs.readdirSync(submissionsDir).sort()) {
    const src = path.join(submissionsDir, name);
    if (!fs.statSync(src).isDirectory()) continue;

    const dest = path.join(OUT, trackDir, name);
    const built = tryBuild(src, dest, name);
    if (!built) copyDir(src, dest);

    const entry = findEntryHtml(dest);
    entries.push({
      name,
      link: entry ? path.posix.join(trackDir, name, entry) : null,
      external: DEPLOYED[name] || null,
    });
  }

  sections.push({ trackLabel, entries });
}

fs.writeFileSync(path.join(OUT, "index.html"), renderIndex(sections));
// GitHub Pages: don't run the output through Jekyll.
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log(`\nSite written to ${OUT}`);

// ---------------------------------------------------------------------------

// Returns true if the submission was built and its output copied to `dest`.
function tryBuild(src, dest, name) {
  const pkgPath = path.join(src, "package.json");
  if (!fs.existsSync(pkgPath)) return false;

  let pkg;
  try {
    pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
  } catch {
    return false;
  }
  if (!pkg.scripts || !pkg.scripts.build) return false;

  console.log(`\n--- Building ${name} ---`);
  try {
    const install = fs.existsSync(path.join(src, "package-lock.json"))
      ? "npm ci"
      : "npm install";
    execSync(install, { cwd: src, stdio: "inherit" });
    // `--base=./` keeps asset paths relative so the app works from a subpath
    // (Vite honors it; other tools ignore the extra arg).
    execSync("npm run build -- --base=./", { cwd: src, stdio: "inherit" });

    const distDir = ["dist", "build", "out"]
      .map((d) => path.join(src, d))
      .find((d) => fs.existsSync(d));
    if (!distDir) {
      console.warn(`  No dist/build/out dir for ${name}; copying source instead.`);
      return false;
    }
    copyDir(distDir, dest);
    return true;
  } catch (err) {
    console.warn(`  Build failed for ${name} (${err.message}); copying source instead.`);
    return false;
  }
}

function copyDir(src, dest) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.cpSync(src, dest, {
    recursive: true,
    filter: (p) => !/[/\\](node_modules|\.git)([/\\]|$)/.test(p),
  });
}

// Prefer index.html, otherwise the first .html found (shallowest wins).
function findEntryHtml(dir) {
  if (!fs.existsSync(dir)) return null;
  if (fs.existsSync(path.join(dir, "index.html"))) return "index.html";

  const queue = [""];
  const found = [];
  while (queue.length) {
    const rel = queue.shift();
    const abs = path.join(dir, rel);
    for (const name of fs.readdirSync(abs)) {
      const childRel = path.posix.join(rel, name);
      const childAbs = path.join(abs, name);
      if (fs.statSync(childAbs).isDirectory()) {
        if (name === "node_modules" || name === ".git") continue;
        queue.push(childRel);
      } else if (name.endsWith(".html")) {
        found.push(childRel);
      }
    }
  }
  found.sort((a, b) => a.split("/").length - b.split("/").length || a.localeCompare(b));
  return found[0] || null;
}

function renderIndex(sections) {
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const cards = sections
    .map(
      ({ trackLabel, entries }) => `
    <section>
      <h2>${esc(trackLabel)}</h2>
      <ul>
        ${entries
          .map(({ name, link, external }) => {
            if (external)
              return `<li><a href="${esc(external)}" target="_blank" rel="noopener">${esc(name)}</a> <small class="tag">live &#8599;</small></li>`;
            if (link) return `<li><a href="${esc(link)}">${esc(name)}</a></li>`;
            return `<li><span class="nolink">${esc(name)}</span> <small>(no runnable HTML found)</small></li>`;
          })
          .join("\n        ")}
      </ul>
    </section>`
    )
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Buildathon Submissions</title>
  <style>
    :root { color-scheme: light dark; }
    body { font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
           max-width: 720px; margin: 3rem auto; padding: 0 1.25rem; line-height: 1.6; }
    h1 { margin-bottom: .25rem; }
    .sub { color: #6b7280; margin-top: 0; }
    section { margin-top: 2rem; }
    ul { padding-left: 1.1rem; }
    li { margin: .35rem 0; }
    a { color: #2563eb; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .nolink { color: #9ca3af; }
    small { color: #9ca3af; }
    .tag { color: #16a34a; font-weight: 600; }
  </style>
</head>
<body>
  <h1>Buildathon Submissions</h1>
  <p class="sub">Most Useless &amp; Most Inconvenient Buildathon 2026 · GDGoC NUST</p>
  ${cards}
</body>
</html>
`;
}

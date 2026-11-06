import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const ui = path.join(root, "demo", "structure-ui");
const index = path.join(ui, "index.html");
const jsFile = path.join(ui, "discover-flow.js");
const cssFile = path.join(ui, "discover-flow.css");

if (!fs.existsSync(index)) {
  throw new Error("Run this from C:\\Users\\Vikas\\scraper");
}

const js = String.raw`(() => {
  "use strict";

  let step = "enter";
  let waitingForDiscovery = false;

  const isDiscover = () =>
    String(location.hash || "")
      .replace(/^#\/?/u, "")
      .trim()
      .toLowerCase() === "discover";

  function setStep(next) {
    step = next;
    document.body.dataset.discoverStep = next;
    renderHeader();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function renderHeader() {
    const host = document.getElementById("discoverFlowHeader");
    if (!host) return;

    if (!isDiscover()) {
      host.hidden = true;
      return;
    }

    host.hidden = false;

    const cfg = {
      enter: {
        small: "DISCOVER",
        title: "Enter Website",
        copy: "Enter a website URL to start discovery.",
        back: ""
      },
      structure: {
        small: "DISCOVER · STEP 2",
        title: "Discovered Structure & Preview",
        copy: "Select a discovered page from the tree and preview it.",
        back: "Change Website"
      },
      fields: {
        small: "DISCOVER · STEP 3",
        title: "Scrapable Data Fields",
        copy: "Review the selected page fields and choose what you want to scrape.",
        back: "Back to Structure"
      }
    }[step];

    host.innerHTML =
      "<div><small>" + cfg.small + "</small><h1>" + cfg.title + "</h1><p>" + cfg.copy + "</p></div>"
      + (cfg.back ? '<button id="discoverFlowBack" type="button">← ' + cfg.back + "</button>" : "");

    host.querySelector("#discoverFlowBack")?.addEventListener("click", () => {
      setStep(step === "fields" ? "structure" : "enter");
    });
  }

  function mountHeader() {
    if (document.getElementById("discoverFlowHeader")) return true;

    const main = document.querySelector(".exact-main");
    const urlBar = document.getElementById("discoverUrlBar");

    if (!main || !urlBar) return false;

    const header = document.createElement("section");
    header.id = "discoverFlowHeader";
    header.className = "discover-flow-header";
    main.insertBefore(header, urlBar);
    renderHeader();
    return true;
  }

  function mountFlow() {
    if (!isDiscover()) return false;

    const form = document.getElementById("discoverForm");
    const tree = document.getElementById("structureTree");

    if (!mountHeader() || !form || !tree) return false;

    if (form.dataset.discoverFlow !== "1") {
      form.dataset.discoverFlow = "1";
      form.addEventListener("submit", () => {
        waitingForDiscovery = true;
      }, true);
    }

    if (tree.dataset.discoverFlow !== "1") {
      tree.dataset.discoverFlow = "1";

      new MutationObserver(() => {
        if (!waitingForDiscovery) return;

        const count = document.getElementById("nodeCount")?.textContent?.trim() || "";
        if (tree.children.length > 0 && !/^0\s+nodes?$/iu.test(count)) {
          waitingForDiscovery = false;
          setStep("structure");
        }
      }).observe(tree, { childList: true, subtree: true });

      tree.addEventListener("click", event => {
        const target = event.target instanceof Element ? event.target : null;
        if (!target?.closest(".node-content")) return;

        setTimeout(() => setStep("fields"), 0);
      });
    }

    if (document.body.dataset.discoverNavFlow !== "1") {
      document.body.dataset.discoverNavFlow = "1";

      document.addEventListener("click", event => {
        const target = event.target instanceof Element ? event.target : null;
        const button = target?.closest(".exact-nav-button");
        if (!button) return;

        const text = String(button.textContent || "").replace(/\s+/gu, " ").trim().toLowerCase();
        if (text.includes("discover")) {
          setTimeout(() => {
            if (isDiscover()) {
              waitingForDiscovery = false;
              setStep("enter");
            }
          }, 0);
        }
      }, true);

      window.addEventListener("hashchange", () => {
        if (isDiscover()) {
          waitingForDiscovery = false;
          setStep("enter");
        } else {
          delete document.body.dataset.discoverStep;
          const h = document.getElementById("discoverFlowHeader");
          if (h) h.hidden = true;
        }
      });
    }

    setStep("enter");
    return true;
  }

  function ensure() {
    if (!mountFlow()) setTimeout(ensure, 80);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", ensure, { once: true });
  } else {
    ensure();
  }

  window.AgenticDiscoverFlow = {
    enter: () => setStep("enter"),
    structure: () => setStep("structure"),
    fields: () => setStep("fields")
  };
})();`;

const css = String.raw`
.discover-flow-header{
  display:flex;justify-content:space-between;align-items:center;gap:20px;
  width:100%;margin:0 0 14px;padding:2px 2px 8px
}
.discover-flow-header[hidden]{display:none!important}
.discover-flow-header small{display:block;margin-bottom:5px;color:#6d37d8;font-size:9px;font-weight:900;letter-spacing:.12em}
.discover-flow-header h1{margin:0;color:#152039;font-size:22px}
.discover-flow-header p{margin:5px 0 0;color:#7b8496;font-size:11px}
.discover-flow-header button{min-height:36px;padding:0 14px;border:1px solid #d9e1ed;border-radius:9px;background:#fff;color:#4d5b72;font-size:10px;font-weight:800;cursor:pointer}

/* STEP 1 — URL ONLY */
body[data-workspace-view="discover"][data-discover-step="enter"] .exact-topbar,
body[data-workspace-view="discover"][data-discover-step="enter"] .exact-workbench,
body[data-workspace-view="discover"][data-discover-step="enter"] .exact-bottom,
body[data-workspace-view="discover"][data-discover-step="enter"] .exact-data-actions{display:none!important}

body[data-workspace-view="discover"][data-discover-step="enter"] .exact-main{display:block!important}
body[data-workspace-view="discover"][data-discover-step="enter"] .discover-flow-header{max-width:980px;margin:42px auto 18px}
body[data-workspace-view="discover"][data-discover-step="enter"] .discover-url-bar{
  display:grid!important;width:min(980px,100%);min-height:0!important;margin:0 auto!important;
  padding:24px!important;grid-template-columns:minmax(220px,.75fr) minmax(420px,1.25fr)!important;
  border-radius:14px!important;box-shadow:0 12px 34px rgba(31,46,78,.07)!important
}

/* STEP 2 — TREE + PREVIEW ONLY */
body[data-workspace-view="discover"][data-discover-step="structure"] .discover-url-bar,
body[data-workspace-view="discover"][data-discover-step="structure"] .exact-data-host,
body[data-workspace-view="discover"][data-discover-step="structure"] .exact-data-actions,
body[data-workspace-view="discover"][data-discover-step="structure"] .exact-bottom{display:none!important}
body[data-workspace-view="discover"][data-discover-step="structure"] .exact-workbench{display:block!important}
body[data-workspace-view="discover"][data-discover-step="structure"] .exact-left-workbench{display:block!important;width:100%!important}
body[data-workspace-view="discover"][data-discover-step="structure"] #structureDiscoveryPreviewShell{width:100%!important}

/* STEP 3 — FIELDS ONLY */
body[data-workspace-view="discover"][data-discover-step="fields"] .discover-url-bar,
body[data-workspace-view="discover"][data-discover-step="fields"] .exact-left-workbench,
body[data-workspace-view="discover"][data-discover-step="fields"] .exact-bottom{display:none!important}
body[data-workspace-view="discover"][data-discover-step="fields"] .exact-workbench{display:block!important}
body[data-workspace-view="discover"][data-discover-step="fields"] .exact-data-host{display:block!important;width:100%!important}
body[data-workspace-view="discover"][data-discover-step="fields"] #scrapePlanLivePreview{width:100%!important;min-height:560px}

body:not([data-workspace-view="discover"]) .discover-url-bar,
body:not([data-workspace-view="discover"]) .discover-flow-header{display:none!important}
`;

fs.writeFileSync(jsFile, js, "utf8");
fs.writeFileSync(cssFile, css, "utf8");

let html = fs.readFileSync(index, "utf8");

if (!html.includes("/discover-flow.css")) {
  const anchor =
    html.includes("/discover-url-bar.css")
      ? '<link rel="stylesheet" href="/discover-url-bar.css">'
      : html.includes("/workspace-router.css")
        ? '<link rel="stylesheet" href="/workspace-router.css">'
        : null;

  if (!anchor || !html.includes(anchor)) {
    throw new Error("Could not find stylesheet anchor.");
  }

  html = html.replace(
    anchor,
    anchor + '\n    <link rel="stylesheet" href="/discover-flow.css">'
  );
}

if (!html.includes("/discover-flow.js")) {
  const anchor =
    html.includes("/discover-url-bar.js")
      ? '<script src="/discover-url-bar.js"></script>'
      : html.includes("/workspace-router.js")
        ? '<script src="/workspace-router.js"></script>'
        : null;

  if (!anchor || !html.includes(anchor)) {
    throw new Error("Could not find script anchor.");
  }

  html = html.replace(
    anchor,
    anchor + '\n    <script src="/discover-flow.js"></script>'
  );
}

fs.writeFileSync(index, html, "utf8");

for (const serverFile of ["server.ts", "server.js"]) {
  const p = path.join(ui, serverFile);
  if (!fs.existsSync(p)) continue;

  let s = fs.readFileSync(p, "utf8");
  if (s.includes("'/discover-flow.js'") && s.includes("'/discover-flow.css'")) continue;

  const m =
    s.match(/^(\s*)\[\r?\n(\s*)'\/discover-url-bar\.css',/m)
    || s.match(/^(\s*)\[\r?\n(\s*)'\/workspace-router\.css',/m)
    || s.match(/^(\s*)\[\r?\n(\s*)'\/exact-ui\.css',/m);

  if (!m) {
    console.warn("Static asset map not found in " + p);
    continue;
  }

  const a = m[1], b = m[2], c = b + "    ";
  const entries =
`${a}[
${b}'/discover-flow.css',
${b}{
${c}filename: 'discover-flow.css',
${c}contentType: 'text/css; charset=utf-8',
${b}},
${a}],
${a}[
${b}'/discover-flow.js',
${b}{
${c}filename: 'discover-flow.js',
${c}contentType: 'text/javascript; charset=utf-8',
${b}},
${a}],
`;

  s = s.replace(m[0], entries + m[0]);
  fs.writeFileSync(p, s, "utf8");
}

console.log("");
console.log("[Discover 3-Step Flow] Installed successfully.");
console.log("- Step 1: Enter Website");
console.log("- Step 2: Discovered Structure + Preview");
console.log("- Step 3: Scrapable Data Fields");
console.log("- No new sidebar tab added");
console.log("- Existing scraper/discovery logic reused");
console.log("- No automatic semantic AI call");
console.log("- OpenRouter calls from this installer: 0");
console.log("");

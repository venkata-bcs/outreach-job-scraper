(() => {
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
})();
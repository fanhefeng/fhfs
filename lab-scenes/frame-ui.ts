import { sceneCopy } from "./frame-copy";
import { chineseTerm } from "./frame-terms";

const params = new URLSearchParams(location.search);
const day = location.pathname.match(/\/(\d{3})(?:\/|$)/)?.[1];
if (params.get("embed") === "1" && day && sceneCopy[day]) {
  const language = params.get("lang")?.startsWith("zh") ? "zh" : "en";
  const html = document.documentElement;
  html.dataset.fhfsFrame = "";
  html.dataset.fhfsDay = day;
  html.lang = language === "zh" ? "zh-CN" : "en";
  const mount = () => mountFrame(day, language);
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  else mount();
}

function mountFrame(day: string, language: "zh" | "en") {
  const main = document.querySelector<HTMLElement>("main[data-cv]");
  if (!main || main.querySelector(".fhfs-frame-dock")) return;
  const text = sceneCopy[day];
  if (!text) return;
  const chinese = language === "zh";
  const dock = document.createElement("div");
  dock.className = "fhfs-frame-dock";
  const hud = main.querySelector<HTMLElement>(".cv-hud");
  if (hud) {
    // Keep the original input, output and button nodes and every listener attached to them.
    for (const dl of hud.querySelectorAll("dl")) {
      for (const label of dl.querySelectorAll(":scope > dt")) {
        const value = label.nextElementSibling;
        if (value?.tagName !== "DD") continue;
        const metric = document.createElement("div");
        metric.className = "fhfs-metric";
        dl.insertBefore(metric, label);
        metric.appendChild(label);
        metric.appendChild(value);
      }
    }
    if (day === "012") {
      const gust = document.createElement("button");
      gust.type = "button";
      gust.className = "cv-btn";
      gust.textContent = chinese ? "送风" : "Blow";
      gust.addEventListener("click", () =>
        main.querySelector("canvas")?.dispatchEvent(new Event("fhfs-feather-gust")),
      );
      hud.appendChild(gust);
    }
    dock.appendChild(hud);
    const details = document.createElement("details");
    details.className = "fhfs-frame-guide";
    const summary = document.createElement("summary");
    const instructions = document.createElement("p");
    summary.textContent = chinese ? "操作说明" : "Controls";
    instructions.textContent = text[language];
    details.appendChild(summary);
    details.appendChild(instructions);
    dock.appendChild(details);
  } else {
    const instructions = document.createElement("p");
    instructions.className = "fhfs-frame-instructions";
    instructions.textContent = text[language];
    dock.appendChild(instructions);
  }
  main.appendChild(dock);
  if (chinese) {
    document.title = text.title;
    main.querySelector("canvas")?.setAttribute("aria-label", `${text.image}${text.zh}`);
    for (const still of main.querySelectorAll(
      '.still[role="img"], .still [role="img"], img.still, .still img[alt]:not([alt=""])',
    )) {
      if (still.closest('[aria-hidden="true"]')) continue;
      still.setAttribute(still.tagName === "IMG" ? "alt" : "aria-label", text.image);
    }
    for (const controls of main.querySelectorAll(".cv-hud, .mat, .knobs")) localize(controls, day);
  }
  for (const panel of main.querySelectorAll<HTMLElement>(".mat, .knobs")) {
    const toggle = panel.querySelector<HTMLButtonElement>("[aria-expanded]");
    panel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || toggle?.getAttribute("aria-expanded") !== "true") return;
      event.stopPropagation();
      toggle.click();
      toggle.focus();
    });
  }
}

function localize(controls: Element, day: string) {
  const attributes = ["aria-label", "aria-valuetext", "title"];
  const textNode = (node: Node) => {
    const source = node.nodeValue;
    if (!source) return;
    const translated = chineseTerm(source, day);
    if (translated !== source) node.nodeValue = translated;
  };
  const attribute = (element: Element, name: string) => {
    const source = element.getAttribute(name);
    if (!source) return;
    const translated = chineseTerm(source, day);
    if (translated !== source) element.setAttribute(name, translated);
  };
  const subtree = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) return textNode(node);
    if (!(node instanceof Element)) return;
    const iterator = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    for (let next = iterator.nextNode(); next; next = iterator.nextNode()) textNode(next);
    for (const name of attributes) {
      attribute(node, name);
      for (const child of node.querySelectorAll(`[${name}]`)) attribute(child, name);
    }
  };
  subtree(controls);
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") textNode(record.target);
      else if (
        record.type === "attributes" &&
        record.attributeName &&
        record.target instanceof Element
      )
        attribute(record.target, record.attributeName);
      else for (const added of record.addedNodes) subtree(added);
    }
  }).observe(controls, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: attributes,
  });
}

import * as library from "./vendor/icons.js";
export const $ = (q) => document.querySelector(q);
export const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const icon = (name) => (name ? `<i data-lucide="${name}"></i>` : "");
export const draw = () => library.createIcons({ icons: library });
export const main = $("main");
export const route = () => location.hash.slice(1).split("/");
export function go(path) {
  if (path === "notifications")
    return window.dispatchEvent(new Event("open-notifications"));
  if (location.hash === "#" + path) refresh();
  else location.hash = path;
}
export function refresh() {
  window.dispatchEvent(new Event("render"));
}
let timer;
export function toast(message) {
  clearTimeout(timer);
  const node = $("[role=status]");
  node.textContent = message;
  timer = setTimeout(() => (node.textContent = ""), 3800);
}
const actions = [];
export function resetActions() {
  actions.length = 0;
}
export const action = (fn) => 'data-run="' + (actions.push(fn) - 1) + '"';
export function btn(label, target, i = "", cls = "soft") {
  return `<button type="button" aria-label="${esc(label)}" class="${cls}" ${typeof target === "string" ? 'data-go="' + esc(target) + '"' : action(target)}>${icon(i)}<span>${esc(label)}</span></button>`;
}
export const link = (label, target, i, sub = "") =>
  `<button type="button" class="line" ${typeof target === "string" ? 'data-go="' + esc(target) + '"' : action(target)}>${icon(i)}<span>${esc(label)}${sub ? "<small>" + esc(sub) + "</small>" : ""}</span>${icon("chevron-right")}</button>`;
export const menu = (items) => items.map((item) => link(...item)).join("");
export const input = (
  label,
  name,
  value = "",
  type = "text",
  attrs = "required",
) =>
  `<label>${esc(label)}<input type="${type}" name="${name}" value="${esc(value)}" ${attrs}></label>`;
export const select = (label, name, items, value = "", placeholder = "") =>
  `<label>${esc(label)}<select name="${name}">${placeholder ? `<option value="">${placeholder}</option>` : ""}${items.map((v) => `<option ${v === value ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>`;
export const block = (html) => `<section class="panel">${html}</section>`;
export const stat = (label, value) =>
  `<div class="metric"><small>${esc(label)}</small><strong>${esc(value)}</strong></div>`;
export const stats = (items) =>
  `<div class="metrics">${items.map((a) => stat(...a)).join("")}</div>`;
export const empty = (text, path = "explore", title = "Explorer") =>
  block(`<p>${esc(text)}</p>${btn(title, path, "arrow-right", "dark")}`);
export const title = (label, back = "home", sub = "") =>
  `<div class="pagehead">${btn("Retour", back, "arrow-left", "circle solo")}<div><h1>${esc(label)}</h1>${sub ? "<small>" + esc(sub) + "</small>" : ""}</div></div>`;
export const screen = (label, html, back = "home", sub = "") =>
  `<div class="narrow">${title(label, back, sub)}${html}</div>`;
export const step = (n, total) =>
  `<div class="progress"><progress value="${n}" max="${total}"></progress><small>Étape ${n} / ${total}</small></div>`;
export const summary = (c) =>
  `<div class="vehicle"><img src="${c.img}" alt=""><div><strong>${esc(c.name)}</strong><small>${esc(c.city)} · ${c.year}</small></div></div>`;
export function form(fields, label, fn) {
  return `<form class="stack" ${action(fn)}>${fields}<button class="dark" type="submit">${esc(label)}${icon("arrow-right")}</button></form>`;
}
async function run(el, ...args) {
  try {
    await actions[el.dataset.run](...args);
  } catch (err) {
    toast(err.message);
    console.error(err);
  }
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("button");
  if (!target) return;
  if (target.dataset.go) go(target.dataset.go);
  else if (target.dataset.run != null) run(target, target);
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const el = e.target;
  if (el.dataset.run == null) return;
  const data = Object.fromEntries(new FormData(el));
  for (const key in data)
    if (typeof data[key] === "string") data[key] = data[key].trim();
  const submit = el.querySelector("[type=submit]");
  if (submit) submit.disabled = true;
  run(el, data, el).finally(() => {
    if (submit) submit.disabled = false;
  });
});

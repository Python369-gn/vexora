import { s, filters, initial } from "./data.js";
import {
  $,
  main,
  draw,
  btn,
  route,
  go,
  refresh,
  resetActions,
  empty,
  menu,
  toast,
} from "./ui.js";
import { market } from "./market.js";
import { sales } from "./sales.js";
import { rental } from "./rental.js";
import { account } from "./account.js";
const nav = [
  ["home", "house", "Accueil"],
  ["explore", "compass", "Explorer"],
  ["favorites", "heart", "Favoris"],
  ["messages", "message-circle", "Messages"],
];
let timer;
const system = matchMedia("(prefers-color-scheme: dark)");
function theme() {
  document.body.classList.toggle(
    "night",
    s.theme === "dark" || (s.theme === "auto" && system.matches),
  );
}
system.onchange = theme;
function render() {
  clearTimeout(timer);
  resetActions();
  theme();
  const [view, id, mode] = route();
  if (!view) {
    location.replace("#home");
    return;
  }
  if (view === "notifications") {
    history.replaceState(null, "", "#profile");
    render();
    showNotifications();
    return;
  }
  const splash = view === "splash";
  document.querySelector("header").hidden = splash || view === "intro";
  const open = (path) => () => {
    Object.assign(filters, initial());
    go(path);
  };
  $("#bar").innerHTML =
    btn("VEXORA", open("home"), "chevrons-down", "logo") +
    "<nav>" +
    nav
      .map(([key, i, n]) => btn(n, open(key), i, view === key ? "active" : ""))
      .join("") +
    "</nav>" +
    btn("Déposer une annonce", "sell", "plus", "dark sell") +
    btn("Notifications", "notifications", "bell", "circle solo bell") +
    btn(
      s.name
        .split(" ")
        .map((v) => v[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "V",
      "profile",
      "",
      "circle avatar",
    );
  $(".bell").setAttribute("aria-haspopup", "dialog");
  $(".avatar").setAttribute("aria-label", "Mon profil");
  main.innerHTML = "";
  try {
    const html =
      market(view, id, mode) ??
      sales(view, id) ??
      rental(view, id) ??
      account(view, id);
    if (html) main.innerHTML = html;
  } catch (err) {
    console.warn("Lien indisponible", err);
  }
  if (!main.childElementCount)
    main.innerHTML = empty("Cette page est indisponible.", "home", "Accueil");
  draw();
  if (splash) timer = setTimeout(() => location.replace("#intro"), 1150);
  if (view === "chat" && $(".thread"))
    $(".thread").scrollTop = $(".thread").scrollHeight;
  document.title =
    "VEXORA · " +
    ($("h1")?.innerText.replaceAll("\n", " ") || "Marketplace automobile");
}
const popup = $("#notifications");
function showNotifications() {
  $(".notices").innerHTML =
    menu(s.notes.map((n) => [n.text, n.path, "bell", n.date])) ||
    "<p>Aucune notification pour le moment.</p>";
  draw();
  popup.showModal();
  $(".notices").scrollTop = 0;
}
popup.addEventListener("click", (event) => {
  if (event.target.closest("button")) popup.close();
  else if (event.target === popup) {
    const rect = popup.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      popup.close();
  }
});
window.addEventListener("notification", (e) => toast(e.detail));
window.addEventListener("open-notifications", showNotifications);
window.addEventListener("hashchange", () => {
  popup.close();
  render();
  scrollTo(0, 0);
});
window.addEventListener("render", render);
if (!location.hash)
  history.replaceState(null, "", s.seen ? "#home" : "#splash");
render();

// Trois touches rapides sur le logo ouvrent l’administration.
let taps = [];
document.addEventListener("click", (event) => {
  if (!event.target.closest(".logo")) return;
  const now = Date.now();
  taps = [...taps.filter((t) => now - t < 900), now];
  if (taps.length === 3) location.href = "./admin.html";
}, true);

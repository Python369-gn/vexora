import {
  s,
  save,
  car,
  fleet,
  filters as f,
  initial,
  types,
  fuels,
  unique,
  amount,
  price,
  promo,
  seller,
  money,
  today,
  overlaps,
} from "./data.js";
import {
  $,
  main,
  esc,
  btn,
  action,
  icon,
  draw,
  go,
  refresh,
  toast,
  menu,
  select,
  input,
  form,
  screen,
  title,
  stats,
  block,
  empty,
} from "./ui.js";
import { loadVideo } from "./media.js";
const cities = () => unique(fleet().map((c) => c.city));
const brands = () => unique(fleet().map((c) => c.brand));
const reset = () => Object.assign(f, initial());
const normalize = (v) =>
  v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
function matches(view, rent) {
  const list = fleet().filter(
    (c) =>
      !c.sold &&
      !c.hidden &&
      (view === "favorites"
        ? s.favorites.includes(c.id)
        : rent
          ? c.rent
          : c.price) &&
      (view !== "deals" || promo(c)) &&
      ["brand", "city", "type", "fuel", "gear"].every(
        (k) => !f[k] || f[k] === c[k],
      ) &&
      (!f.min || amount(c, rent) >= +f.min) &&
      (!f.max || amount(c, rent) <= +f.max) &&
      (!f.year || c.year >= +f.year) &&
      (!f.km || c.km <= +f.km) &&
      (!rent || !f.start || !f.end || !overlaps(c.id, f.start, f.end)) &&
      normalize([c.name, c.city, c.year, c.fuel, c.type].join(" ")).includes(
        normalize(f.query.trim()),
      ),
  );
  if (f.sort)
    list.sort(
      (a, b) =>
        (amount(a, rent) - amount(b, rent)) *
        (f.sort === "Prix croissant" ? 1 : -1),
    );
  return list;
}
function heart(c) {
  const on = s.favorites.includes(c.id);
  return btn(
    on ? "Retirer des favoris" : "Ajouter aux favoris",
    (el) => {
      s.favorites = on
        ? s.favorites.filter((id) => id !== c.id)
        : [...s.favorites, c.id];
      save();
      if (location.hash.startsWith("#favorites")) refresh();
      else {
        el.outerHTML = heart(c);
        draw();
      }
    },
    "heart",
    "circle solo heart " + (on ? "liked" : ""),
  );
}
export function cards(list, rent = false) {
  return (
    '<div class="grid">' +
    (list
      .map((c) => {
        const mode = rent || !c.price;
        return `<article><button class="card" data-go="detail/${c.id}/${mode ? "rent" : "buy"}"><img src="${c.img}" alt=""><span class="year">${c.year}${!mode && promo(c) ? " · −5 %" : ""}</span>
 <div class="row"><strong>${esc(c.name)}</strong><b>${price(c, mode)}</b></div><div class="spec">${icon("route")}${Number(c.km).toLocaleString("fr-FR")} km ${icon(c.fuel === "Électrique" ? "zap" : "fuel")}${c.fuel} ${icon("map-pin")}${esc(c.city)}</div></button>${heart(c)}</article>`;
      })
      .join("") ||
      '<div class="empty">' +
        empty(
          "Aucun véhicule à afficher.",
          () => {
            reset();
            go("explore");
          },
          "Voir tous les véhicules",
        ) +
        "</div>") +
    "</div>"
  );
}
const choose = (key, value, rent) => {
  reset();
  f[key] = value;
  go("results/" + (rent ? "rent" : "buy"));
};
function listing(view, mode) {
  const rent = mode === "rent" || view === "rent",
    suffix = rent ? "rent" : "buy";
  const home = view === "home";
  const modeBtn = (label, isRent) =>
    btn(
      label,
      () => {
        reset();
        go(isRent ? "rent" : "home");
      },
      isRent ? "key-round" : "car-front",
      isRent === rent ? "dark" : "",
    );
  const header = home
    ? `<section class="hero"><div class="intro"><h1>Trouvez la voiture<br>de vos rêves<span>.</span></h1><div class="switch">${modeBtn("Acheter", false)}${modeBtn("Louer", true)}</div></div></section>`
    : title(
        {
          rent: "Véhicules à louer",
          favorites: "Mes favoris",
          deals: "Promotions",
          results: "Résultats de recherche",
          explore: "Explorer",
          search: "Recherche",
          map: "Carte des véhicules",
        }[view],
      );
  const tools =
    view === "explore"
      ? `<div class="tiles">${[
          ["Catégories", "types", "layout-grid"],
          ["Marques", "brands", "store"],
          ["Promotions", "deals", "tags"],
          ["Location", "rent", "key-round"],
          ["Comparer", "compare", "scale"],
          ["Carte", "map", "map"],
          ["Recherche", "search", "search"],
        ]
          .map(([t, path, i]) =>
            btn(
              t,
              () => {
                reset();
                go(path);
              },
              i,
              "tile",
            ),
          )
          .join("")}</div>`
      : "";
  const search = `<form class="search" id="search">${icon("search")}<input name="query" type="search" aria-label="Rechercher" placeholder="Marque ou modèle" value="${esc(f.query)}">
 <label aria-label="Ville">${icon("map-pin")}${select("", "city", cities(), f.city, "Toutes les villes").replace(/<\/?label>/g, "")}</label>
 ${btn("Filtres", "filters/" + suffix, "sliders-horizontal", "filter")}<button class="orange" aria-label="Rechercher">${icon("search")}<span>Rechercher</span></button></form>`;
  const categories = ["Tous", ...types.slice(0, 3), "Électrique"];
  const chips = categories
    .map((v, j) =>
      btn(
        v,
        () => {
          f.type = j && j !== 4 ? v : "";
          f.fuel = j === 4 ? v : "";
          refresh();
        },
        ["layout-grid", "car", "car-front", "route", "zap"][j],
        (f.type || (f.fuel === "Électrique" ? f.fuel : "Tous")) === v
          ? "dark"
          : "",
      ),
    )
    .join("");
  const output = () => {
    const list = matches(view, rent);
    return (
      (view === "map" ? mapView(list, rent) : "") +
      `<div class="row heading"><h2>${home && !Object.entries(f).some(([k, v]) => k !== "sort" && v) ? "Véhicules à la une" : list.length + " véhicule" + (list.length === 1 ? "" : "s")}</h2>${select(
        "",
        "sort",
        ["Prix croissant", "Prix décroissant"],
        f.sort,
        "Pertinence",
      )
        .replace("<label>", "<label>" + icon("arrow-down-up"))
        .replace("<select", '<select aria-label="Trier"')}</div>` +
      cards(list, rent)
    );
  };
  const html =
    header +
    search +
    tools +
    `<div class="categories">${chips}${btn("Carte", "map/" + suffix, "map")}${btn("Comparer", "compare", "scale")}${btn(
      "Promos",
      () => {
        reset();
        go("deals");
      },
      "tags",
    )}</div>` +
    (Object.values(f).some(Boolean)
      ? btn(
          "Effacer les filtres",
          () => {
            reset();
            refresh();
          },
          "x",
          "clear",
        )
      : "") +
    '<div id="output">' +
    output() +
    "</div>";
  main.innerHTML = html;
  const update = () => {
    $("#output").innerHTML = output();
    draw();
  };
  $("#search").onsubmit = (e) => {
    e.preventDefault();
    go("results/" + suffix);
  };
  $("#search input").oninput = (e) => {
    f.query = e.target.value;
    update();
  };
  $("#search select").onchange = (e) => {
    f.city = e.target.value;
    update();
  };
  $("#output").onchange = (e) => {
    f.sort = e.target.value;
    update();
  };
  if (view === "search") $("#search input").focus();
}
function mapView(list, rent) {
  const coords = {
    Paris: [2.35, 48.86],
    Lyon: [4.84, 45.76],
    Lille: [3.06, 50.63],
    Nice: [7.26, 43.71],
    Bordeaux: [-0.58, 44.84],
    Marseille: [5.37, 43.3],
    Nantes: [-1.55, 47.22],
    Toulouse: [1.44, 43.6],
    Strasbourg: [7.75, 48.58],
  };
  const pins = unique(list.map((c) => c.city))
    .map((city) => {
      const point = Object.entries(coords).find(
        ([k]) => normalize(k) === normalize(city),
      )?.[1];
      if (!point) return "";
      const group = list.filter((c) => c.city === city);
      return `<button class="pin" style="left:${((point[0] + 5.5) * 100) / 15.5}%;top:${((51.6 - point[1]) * 100) / 11}%" ${action(
        () => {
          f.city = city;
          go("results/" + (rent ? "rent" : "buy"));
        },
      )}>${esc(city)} · ${group.length}</button>`;
    })
    .join("");
  return block(
    `<div class="map">${pins}</div><small>France métropolitaine · positions par ville. Les villes non cartographiées figurent dans la liste. Fond © IGN / ADMIN EXPRESS, France GeoJSON.</small>`,
  );
}
function filters(mode) {
  const rent = mode === "rent";
  return screen(
    "Filtres avancés",
    block(
      form(
        select("Ville", "city", cities(), f.city, "Toutes") +
          select("Marque", "brand", brands(), f.brand, "Toutes") +
          select("Catégorie", "type", types, f.type, "Toutes") +
          select("Énergie", "fuel", fuels, f.fuel, "Toutes") +
          select(
            "Boîte",
            "gear",
            ["Automatique", "Manuelle"],
            f.gear,
            "Toutes",
          ) +
          '<div class="pair">' +
          input(
            rent ? "Min. €/jour" : "Prix min. (€)",
            "min",
            f.min,
            "number",
            'min="0"',
          ) +
          input(
            rent ? "Max. €/jour" : "Prix max. (€)",
            "max",
            f.max,
            "number",
            'min="1"',
          ) +
          "</div>" +
          input("À partir de l’année", "year", f.year, "number", 'min="1900"') +
          input("Kilométrage maximum", "km", f.km, "number", 'min="0"') +
          (rent
            ? input(
                "Départ",
                "start",
                f.start,
                "date",
                'min="' + today() + '"',
              ) + input("Retour", "end", f.end, "date", 'min="' + today() + '"')
            : "") +
          btn(
            "Réinitialiser",
            () => {
              reset();
              refresh();
            },
            "x",
          ),
        "Afficher les résultats",
        (data) => {
          if (data.max && +data.min > +data.max)
            return toast("Vérifiez les limites de prix.");
          if (
            (data.start || data.end) &&
            (!data.start || data.end <= data.start)
          )
            return toast("Choisissez deux dates dans l’ordre.");
          Object.assign(f, data);
          go("results/" + (rent ? "rent" : "buy"));
        },
      ),
    ),
    rent ? "rent" : "explore",
  );
}
function compare() {
  const list = s.compare.map(car).filter(Boolean);
  const options = fleet().filter(
    (c) => !c.hidden && !c.sold && !s.compare.includes(c.id),
  );
  return (
    title(
      "Comparer les véhicules",
      "explore",
      "Jusqu’à trois modèles côte à côte",
    ) +
    (list.length < 3 && options.length
      ? '<div class="categories">' +
        options
          .map((c) =>
            btn(
              c.name,
              () => {
                s.compare.push(c.id);
                save();
                refresh();
              },
              "plus",
            ),
          )
          .join("") +
        "</div>"
      : "") +
    `<div class="grid comparison">${list
      .map((c) =>
        block(
          summaryCard(c) +
            stats([
              ["Prix", c.price ? price(c, false) : "—"],
              ["Location", c.rent ? price(c, true) : "—"],
              ["Année", c.year],
              ["Kilomètres", c.km],
              ["Énergie", c.fuel],
              ["Boîte", c.gear],
              ["Places", c.seats],
            ]) +
            btn(
              "Retirer",
              () => {
                s.compare = s.compare.filter((i) => i !== c.id);
                save();
                refresh();
              },
              "x",
            ),
        ),
      )
      .join("")}</div>`
  );
}
const summaryCard = (c) => `<img src="${c.img}" alt=""><h2>${esc(c.name)}</h2>`;
function details(c, mode) {
  const rent = mode === "rent" || !c.price,
    id = c.id;
  return (
    title("Détails du véhicule", rent ? "rent" : "explore") +
    `<div class="split"><section><div class="photo"><img src="${c.img}" alt="${esc(c.name)}">${heart(c)}</div>
 <div class="actions">${btn("Photos et vidéos", "gallery/" + id + "/" + mode, "gallery-horizontal-end")}${btn(
   "Comparer",
   () => {
     if (!s.compare.includes(id)) {
       if (s.compare.length >= 3)
         return toast("Retirez un véhicule du comparateur.");
       s.compare.push(id);
       save();
     }
     go("compare");
   },
   "scale",
 )}</div>
 ${stats([
   ["Année", c.year],
   ["Kilométrage", Number(c.km).toLocaleString("fr-FR") + " km"],
   ["Motorisation", c.fuel],
   ["Boîte", c.gear],
   ["Places", c.seats],
   ["Catégorie", c.type],
 ])}</section>
 ${block(`<small>${esc(c.city)} · ${c.owned ? "Mon annonce" : esc(seller(c))}</small><h2>${esc(c.name)}</h2>
 ${c.price && c.rent ? '<div class="actions">' + btn("Acheter", "detail/" + id + "/buy", "car", rent ? "soft" : "dark") + btn("Louer", "detail/" + id + "/rent", "key-round", rent ? "dark" : "soft") + "</div>" : ""}
 <h2 class="amount">${price(c, rent)}</h2>${!rent && promo(c) ? "<p>Remise de 5 % incluse · <s>" + money(c.price) + "</s></p>" : ""}
 <p>${esc(c.description)}</p><div class="stack">${c.sold || c.hidden ? "Annonce indisponible" : rent ? btn("Choisir mes dates", "dates/" + id, "calendar-days", "dark") : btn("Faire une offre", "negotiate/" + id, "handshake", "dark")}
 ${c.owned ? btn("Gérer mon annonce", "ads", "settings") : btn("Contacter le vendeur", "chat/" + id, "message-circle")}</div>
 ${menu([
   ["Profil du vendeur", "seller/" + id, "user-round", seller(c)],
   ["Avis et évaluations", "reviews/" + id, "star"],
 ])}`)}
 </div>`
  );
}
function gallery(c, mode) {
  const photos = c.photos || [c.img];
  main.innerHTML = screen(
    "Photos et vidéos",
    block(`<h2>${esc(c.name)}</h2><div class="zoom"><img id="large" src="${c.img}" alt="${esc(c.name)}"></div>
 <div class="categories">${photos
   .map(
     (src, j) =>
       `<button class="thumb" aria-label="Photo ${j + 1}" ${action(() => {
         $("#large").src = src;
       })}><img src="${src}" alt=""></button>`,
   )
   .join(
     "",
   )}${btn("Zoom", () => $(".zoom").classList.toggle("enlarged"), "search")}</div>
 <div id="clip"></div>`),
    "detail/" + c.id + "/" + mode,
  );
  const slot = $("#clip");
  if (c.video) loadVideo(c.id, slot);
  else if (!c.owned)
    slot.innerHTML = `<h3>Présentation vidéo</h3><video controls playsinline preload="none" poster="${c.img}" src="${new URL(`./vendor/clip-${c.id}.webm`, import.meta.url)}"></video>`;
  else slot.innerHTML = "<small>Aucune vidéo jointe.</small>";
}
export function market(view, id, mode) {
  if (
    [
      "home",
      "explore",
      "favorites",
      "deals",
      "rent",
      "search",
      "results",
      "map",
    ].includes(view)
  )
    return listing(view, id);
  if (view === "filters") return filters(id);
  if (["types", "brands"].includes(view)) {
    const category = view === "types";
    return screen(
      category ? "Catégories de véhicules" : "Marques",
      menu(
        (category ? types : brands()).map((v) => [
          v,
          () => choose(category ? "type" : "brand", v, false),
          "car-front",
          fleet().filter(
            (c) =>
              !c.hidden &&
              !c.sold &&
              c.price &&
              (category ? c.type : c.brand) === v,
          ).length + " en vente",
        ]),
      ),
      "explore",
    );
  }
  if (view === "compare") return compare();
  if (view === "detail") return details(car(id), mode);
  if (view === "gallery") return gallery(car(id), mode);
}

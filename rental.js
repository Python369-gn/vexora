import {
  s,
  save,
  note,
  car,
  fleet,
  flow,
  filters,
  money,
  today,
  date,
  active,
  blocked,
  overlaps,
} from "./data.js";
import {
  $,
  esc,
  btn,
  go,
  refresh,
  toast,
  select,
  input,
  form,
  screen,
  stats,
  block,
  empty,
  step,
  summary,
  menu,
} from "./ui.js";
const stages = ["dates", "pickup", "driver", "recap", "pay"];
const titles = [
  "Calendrier de réservation",
  "Lieu de récupération",
  "Choix du chauffeur",
  "Récapitulatif",
  "Paiement",
];
const period = (b) => date(b.start) + " → " + date(b.end);
const days = (b) => (Date.parse(b.end) - Date.parse(b.start)) / 86400000;
const ranges = (c) =>
  blocked(c.id).map(period).join(" · ") || "Aucune période bloquée";
function dates(c, b, submit, label) {
  return (
    "<p>Indisponibilités · " +
    ranges(c) +
    "</p>" +
    form(
      input(
        "Départ",
        "start",
        b.start,
        "date",
        'required min="' + today() + '"',
      ) +
        input(
          "Retour",
          "end",
          b.end,
          "date",
          'required min="' + today() + '"',
        ) +
        "<output></output>",
      label,
      (data) => {
        if (!(days(data) > 0)) return toast("Le retour doit suivre le départ.");
        if (overlaps(c.id, data.start, data.end))
          return toast("Ce véhicule est indisponible à ces dates.");
        submit(data);
      },
    )
  );
}
document.addEventListener("input", (e) => {
  const form = e.target.form;
  if (!form?.elements.start || !form.querySelector("output")) return;
  const b = Object.fromEntries(new FormData(form));
  if (b.start)
    form.elements.end.min = new Date(Date.parse(b.start) + 86400000)
      .toISOString()
      .slice(0, 10);
  const c = car(location.hash.split("/")[1]);
  form.querySelector("output").textContent =
    days(b) > 0
      ? overlaps(c.id, b.start, b.end)
        ? "Indisponible"
        : days(b) + " jour(s) · " + money(days(b) * c.rent)
      : "";
});
function book(view, c) {
  if (c.hidden || c.sold || !c.rent) return empty("Véhicule indisponible.");
  const j = stages.indexOf(view);
  if (flow.booking.id !== c.id)
    flow.booking = { id: c.id, start: filters.start, end: filters.end };
  const b = flow.booking;
  if (j && (!days(b) || (j >= 2 && !b.place) || (j >= 3 && !b.driver)))
    return empty(
      "Choisissez vos dates pour continuer.",
      "dates/" + c.id,
      "Calendrier",
    );
  const next = (data) => {
    Object.assign(b, data);
    go(stages[j + 1] + "/" + c.id);
  };
  const wrap = (html) =>
    screen(
      titles[j],
      block(step(j + 1, 5) + summary(c) + html),
      j ? stages[j - 1] + "/" + c.id : "detail/" + c.id + "/rent",
      "Réservation de démonstration",
    );
  if (j === 0) return wrap(dates(c, b, next, "Continuer"));
  if (j === 1)
    return wrap(
      form(
        select(
          "Point de retrait à " + c.city,
          "place",
          ["Centre-ville", "Gare principale", "Agence du propriétaire"],
          b.place,
        ) + input("Heure de retrait", "time", b.time || "10:00", "time"),
        "Continuer",
        next,
      ),
    );
  if (j === 2)
    return wrap(
      form(
        select(
          "Service",
          "driver",
          ["Sans chauffeur", "Avec chauffeur"],
          b.driver,
        ) + "<p>Option chauffeur · 45 € par jour</p>",
        "Voir le récapitulatif",
        next,
      ),
    );
  const base = days(b) * c.rent,
    extra = b.driver === "Avec chauffeur" ? days(b) * 45 : 0,
    total = base + extra;
  if (j === 3)
    return wrap(
      "<p>" +
        period(b) +
        " · " +
        days(b) +
        " jour(s)</p><h3>" +
        esc(b.place) +
        " · " +
        esc(b.time) +
        "</h3><p>" +
        b.driver +
        "</p>" +
        stats([
          ["Location", money(base)],
          ["Chauffeur", money(extra)],
          ["Total", money(total)],
        ]) +
        btn("Passer au paiement", "pay/" + c.id, "wallet", "dark wide"),
    );
  return wrap(
    "<h2>" +
      money(total) +
      "</h2><p>Aucun débit réel. Utilisez uniquement les moyens fictifs proposés.</p>" +
      form(
        select("Moyen de paiement", "method", [
          "Carte de démonstration • 4242",
          "Portefeuille de démonstration",
        ]),
        "Simuler le paiement",
        (data) => {
          if (b.start < today() || overlaps(c.id, b.start, b.end))
            return toast("Ces dates ne sont plus disponibles.");
          const ref = Date.now();
          s.bookings.unshift({
            ...b,
            ...data,
            total,
            ref,
            name: c.name,
            owner: c.owned,
          });
          flow.booking = {};
          filters.start = filters.end = "";
          note(c.name + " · réservation confirmée", "bookings");
          go("confirmed/" + ref);
        },
      ),
  );
}
function availability(id) {
  const list = fleet().filter((c) => c.owned && c.rent && !c.sold);
  const c = list.find((v) => v.id === Number(id));
  if (!c)
    return screen(
      "Gérer les disponibilités",
      menu(
        list.map((v) => [v.name, "availability/" + v.id, "car", ranges(v)]),
      ) ||
        empty(
          "Ajoutez une voiture à louer pour gérer son calendrier.",
          "sell",
          "Créer une annonce",
        ),
      "owner",
    );
  return screen(
    "Disponibilités",
    block(
      summary(c) +
        dates(
          c,
          {},
          (data) => {
            s.blocks.push({ ...data, id: c.id });
            save();
            refresh();
          },
          "Bloquer cette période",
        ),
    ) +
      s.blocks
        .filter((b) => b.id === c.id && active(b))
        .map((b) =>
          btn(
            period(b),
            () => {
              s.blocks = s.blocks.filter((a) => a !== b);
              save();
              refresh();
            },
            "trash-2",
            "line",
          ),
        )
        .join(""),
    "availability",
    "Retirez une période bloquée pour la libérer.",
  );
}
export function rental(view, id) {
  if (stages.includes(view)) return book(view, car(id));
  if (view === "availability") return availability(id);
  if (view === "confirmed") {
    const b = s.bookings.find((a) => a.ref === Number(id));
    if (!b) return empty("Réservation introuvable.");
    return screen(
      b.cancelled ? "Réservation annulée" : "Réservation confirmée",
      block(
        "<h2>" +
          esc(b.name) +
          "</h2><p>" +
          period(b) +
          " · " +
          esc(b.place) +
          " · " +
          esc(b.time) +
          "</p><p>" +
          b.driver +
          " · " +
          money(b.total) +
          "</p>" +
          btn("Mes réservations", "bookings", "calendar-days", "dark"),
      ),
      "home",
      "Simulation · réf. " + b.ref,
    );
  }
  if (["bookings", "history"].includes(view)) {
    const current = view === "bookings";
    return screen(
      current ? "Mes réservations" : "Historique des locations",
      btn(
        current ? "Historique" : "En cours",
        current ? "history" : "bookings",
        "history",
      ) +
        (s.bookings
          .filter((b) => active(b) === current)
          .map((b) =>
            block(
              "<h3>" +
                esc(b.name || car(b.id)?.name) +
                "</h3><p>" +
                period(b) +
                " · " +
                money(b.total) +
                "</p><p>" +
                esc(b.place || "") +
                " " +
                esc(b.time || "") +
                " · " +
                esc(b.driver || "Sans chauffeur") +
                "</p>" +
                (current
                  ? btn(
                      "Annuler la réservation",
                      () => {
                        if (confirm("Annuler cette réservation simulée ?")) {
                          b.cancelled = true;
                          note("Réservation annulée", "history");
                          refresh();
                        }
                      },
                      "x",
                    )
                  : b.cancelled
                    ? "Annulée · remboursement simulé"
                    : "Terminée"),
            ),
          )
          .join("") ||
          empty(
            "Aucune location dans cette rubrique.",
            "rent",
            "Trouver un véhicule",
          )),
      "profile",
    );
  }
}

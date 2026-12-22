import {
  s,
  save,
  note,
  car,
  fleet,
  flow,
  money,
  today,
  modes,
  types,
  fuels,
  amount,
  active,
} from "./data.js";
import {
  esc,
  btn,
  icon,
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
import { compress, videoStore } from "./media.js";
const stages = ["sell", "kind", "specs", "photos", "pricing", "preview"];
const titles = [
  "Déposer une annonce",
  "Type de véhicule",
  "Caractéristiques",
  "Photos et vidéo",
  "Définir le prix",
  "Prévisualisation",
];
function publish(view) {
  const d = flow.draft,
    j = stages.indexOf(view);
  const next = (data) => {
    Object.assign(d, data);
    go(stages[j + 1]);
  };
  const back = stages[j - 1] || "home";
  const wrap = (content) =>
    screen(
      titles[j],
      block(step(j + 1, 6) + content),
      back,
      "Annonce locale · visible sur cet appareil",
    );
  if (j === 0 && d.id && !s.ads.some((ad) => ad.id === d.id && !ad.sold)) {
    flow.draft = {};
    flow.clip = null;
    return publish(view);
  }
  if (j === 0)
    return wrap(
      (d.id
        ? btn(
            "Quitter la modification et créer une annonce",
            () => {
              flow.draft = {};
              flow.clip = null;
              refresh();
            },
            "plus",
          )
        : "") +
        form(
          input(
            "Marque et modèle",
            "name",
            d.name,
            "text",
            'required maxlength="45" pattern=".*\\S.*"',
          ) +
            input(
              "Ville",
              "city",
              d.city || s.city,
              "text",
              'required maxlength="35" pattern=".*\\S.*"',
            ) +
            select("Proposition", "mode", modes, d.mode),
          "Continuer",
          next,
        ),
    );
  if (
    (d.id && !s.ads.some((ad) => ad.id === d.id && !ad.sold)) ||
    !d.name ||
    (j > 1 && !d.type) ||
    (j > 2 && !d.year) ||
    (j > 3 && !d.img) ||
    (j > 4 && !d.price && !d.rent)
  )
    return empty("Reprenez votre annonce.", "sell", "Commencer");
  if (j === 1)
    return wrap(
      '<div class="tiles">' +
        types
          .map((t) =>
            btn(
              t,
              () => next({ type: t }),
              "car-front",
              d.type === t ? "tile dark" : "tile",
            ),
          )
          .join("") +
        "</div>",
    );
  if (j === 2)
    return wrap(
      form(
        input(
          "Année",
          "year",
          d.year,
          "number",
          'required min="1900" max="' + today().slice(0, 4) + '"',
        ) +
          input("Kilométrage", "km", d.km, "number", 'required min="0"') +
          select("Motorisation", "fuel", fuels, d.fuel) +
          select("Boîte", "gear", ["Automatique", "Manuelle"], d.gear) +
          input(
            "Places",
            "seats",
            d.seats || 5,
            "number",
            'required min="1" max="12"',
          ) +
          '<label>Description<textarea name="description" rows="3" maxlength="800">' +
          esc(d.description) +
          "</textarea></label>",
        "Continuer",
        next,
      ),
    );
  if (j === 3)
    return wrap(
      form(
        (d.img ? summary(d) : "") +
          `<label>Photos · 1 à 5 images<input type="file" name="images" accept="image/png,image/jpeg,image/webp" multiple ${d.img ? "" : "required"}></label><small>La première image sera la couverture. Une nouvelle sélection remplace les photos.</small>
 <label>Vidéo facultative · 30 Mo maximum<input type="file" name="clip" accept="video/mp4,video/webm"></label>` +
          (d.video || flow.clip
            ? btn(
                "Retirer la vidéo",
                () => {
                  d.video = false;
                  flow.clip = null;
                  refresh();
                },
                "trash-2",
              )
            : ""),
        "Continuer",
        async (data, el) => {
          const files = [...el.images.files];
          if (files.length > 5)
            return toast("Sélectionnez cinq images au maximum.");
          if (data.clip.size > 30000000)
            return toast("Vidéo trop volumineuse.");
          if (files.length) {
            try {
              d.photos = await Promise.all(files.map(compress));
              d.img = d.photos[0];
            } catch {
              return toast("Une image est illisible.");
            }
          }
          if (data.clip.size) flow.clip = data.clip;
          if (el.isConnected) next({});
        },
      ),
    );
  if (j === 4)
    return wrap(
      form(
        (d.mode !== modes[1]
          ? input(
              "Prix de vente (€)",
              "price",
              d.price || "",
              "number",
              'required min="1"',
            )
          : "") +
          (d.mode !== modes[0]
            ? input(
                "Location par jour (€)",
                "rent",
                d.rent || "",
                "number",
                'required min="1"',
              )
            : ""),
        "Prévisualiser",
        (data) => next({ price: 0, rent: 0, ...data }),
      ),
    );
  return wrap(
    `<img src="${d.img}" alt=""><h2>${esc(d.name)}</h2><p>${esc(d.city)} · ${d.year} · ${d.km} km · ${d.type} · ${d.gear} · ${d.fuel} · ${d.seats} places</p><p>${esc(d.description)}</p><p>${d.photos?.length || 1} photo(s) ${flow.clip || d.video ? "· Vidéo incluse" : ""}</p>` +
      stats([
        ...(d.price ? [["Vente", money(d.price)]] : []),
        ...(d.rent ? [["Par jour", money(d.rent)]] : []),
      ]) +
      btn(
        "Publier sur cet appareil",
        async (el) => {
          el.disabled = true;
          const id = d.id || Date.now(),
            ad = { ...d, id, video: !!(flow.clip || d.video) };
          const old = s.ads;
          try {
            if (flow.clip) await videoStore(id, flow.clip);
            s.ads = [ad, ...s.ads.filter((a) => a.id !== id)];
            save();
          } catch (err) {
            s.ads = old;
            el.disabled = false;
            throw err;
          }
          flow.draft = {};
          flow.clip = null;
          note(ad.name + " · annonce enregistrée", "ads");
          go("ads");
        },
        "check",
        "dark wide",
      ) +
      btn("Modifier", "sell", "pen-line", "wide"),
  );
}
function closeSale(c, total) {
  if (s.bookings.some((b) => b.id === c.id && active(b)))
    return toast("Une réservation est encore active.");
  const ad = s.ads.find((a) => a.id === c.id);
  if (!ad || ad.sold) return;
  ad.sold = true;
  s.sales.unshift({ id: c.id, name: c.name, total, date: today() });
  for (const o of s.offers)
    if (o.id === c.id && o.status === "En attente") o.status = "Clôturée";
  note(c.name + " · vente enregistrée", "sales");
  go("sales");
}
function ads() {
  const list = s.ads.filter((a) => !a.sold);
  return screen(
    "Mes annonces",
    btn(
      "Nouvelle annonce",
      () => {
        flow.draft = {};
        flow.clip = null;
        go("sell");
      },
      "plus",
      "dark",
    ) +
      list
        .map((c) =>
          block(
            summary(c) +
              `<p>${c.hidden ? "Suspendue" : "Active"} · ${c.price ? money(c.price) : ""} ${c.rent ? money(c.rent) + "/jour" : ""}</p>` +
              '<div class="actions">' +
              btn(
                "Voir",
                "detail/" + c.id + "/" + (c.price ? "buy" : "rent"),
                "eye",
              ) +
              btn(
                "Modifier",
                () => {
                  flow.draft = {
                    mode: modes[0],
                    gear: "Automatique",
                    seats: 5,
                    ...c,
                  };
                  flow.clip = null;
                  go("sell");
                },
                "pen-line",
              ) +
              btn(
                c.hidden ? "Réactiver" : "Suspendre",
                () => {
                  c.hidden = !c.hidden;
                  save();
                  refresh();
                },
                "pause",
              ) +
              (c.price
                ? btn(
                    "Marquer vendu",
                    () => {
                      if (
                        confirm(
                          "Enregistrer la vente à " + money(c.price) + " ?",
                        )
                      )
                        closeSale(c, c.price);
                    },
                    "check",
                  )
                : "") +
              (c.rent
                ? btn("Disponibilités", "availability/" + c.id, "calendar-days")
                : "") +
              btn(
                "Supprimer",
                async () => {
                  if (s.bookings.some((b) => b.id === c.id && active(b)))
                    return toast("Une réservation est encore active.");
                  if (!confirm("Supprimer cette annonce locale ?")) return;
                  s.ads = s.ads.filter((a) => a.id !== c.id);
                  s.favorites = s.favorites.filter((id) => id !== c.id);
                  s.compare = s.compare.filter((id) => id !== c.id);
                  s.offers = s.offers.filter((o) => o.id !== c.id);
                  s.blocks = s.blocks.filter((b) => b.id !== c.id);
                  save();
                  refresh();
                  if (c.video) await videoStore(c.id, null);
                },
                "trash-2",
              ) +
              "</div>",
          ),
        )
        .join("") +
      (!list.length ? "<p>Vos annonces apparaîtront ici.</p>" : ""),
    "dashboard",
  );
}
function offers() {
  return screen(
    "Gestion des offres",
    s.offers
      .map((o) => {
        const c = car(o.id);
        if (!c) return "";
        const decide = (status) => {
          if (
            status === "Acceptée" &&
            c.owned &&
            s.bookings.some((b) => b.id === c.id && active(b))
          )
            return toast("Une réservation est encore active.");
          o.status = status;
          note(c.name + " · offre " + status.toLowerCase(), "offers");
          if (c.owned && status === "Acceptée") closeSale(c, o.value);
          else refresh();
        };
        return block(
          summary(c) +
            `<p>${c.owned ? "Offre reçue de Camille" : "Offre envoyée"} · ${o.status}</p><h2>${money(o.value)}</h2><p>${esc(o.message)}</p>` +
            (o.status === "En attente"
              ? '<div class="actions">' +
                (c.owned
                  ? btn(
                      "Accepter la vente",
                      () => decide("Acceptée"),
                      "check",
                      "dark",
                    ) + btn("Refuser", () => decide("Refusée"), "x")
                  : btn("Retirer", () => decide("Retirée"), "x")) +
                btn("Modifier le montant", "negotiate/" + c.id, "pen-line") +
                "</div>"
              : ""),
        );
      })
      .join("") || empty("Faites une offre depuis la fiche d’un véhicule."),
    "dashboard",
    "Simulation locale",
  );
}
export function sales(view, id) {
  if (stages.includes(view)) return publish(view);
  if (view === "ads") return ads();
  if (view === "sales")
    return screen(
      "Historique des ventes",
      s.sales
        .map((a) =>
          block(
            "<h3>" +
              esc(a.name) +
              "</h3><p>" +
              a.date +
              " · " +
              money(a.total) +
              "</p>",
          ),
        )
        .join("") || empty("Aucune vente enregistrée.", "ads", "Mes annonces"),
      "dashboard",
    );
  if (view === "offers") return offers();
  if (view === "negotiate") {
    const c = car(id);
    if (!c.price || c.hidden || c.sold) return empty("Vente indisponible.");
    const old = s.offers.find(
      (o) => o.id === c.id && o.status === "En attente",
    );
    return screen(
      "Négociation",
      block(
        summary(c) +
          "<p>Prix affiché · " +
          money(amount(c, false)) +
          "</p>" +
          form(
            input(
              "Montant proposé (€)",
              "value",
              old?.value || Math.round(amount(c, false) * 0.9),
              "number",
              'required min="1"',
            ) +
              input(
                "Message facultatif",
                "message",
                old?.message,
                "text",
                'maxlength="300"',
              ),
            c.owned ? "Simuler une offre reçue" : "Simuler l’envoi",
            (data) => {
              if (old) Object.assign(old, data);
              else
                s.offers.unshift({ ...data, id: c.id, status: "En attente" });
              note(c.name + " · offre de " + money(data.value), "offers");
              go("offers");
            },
          ),
      ),
      "detail/" + id + "/buy",
      c.owned
        ? "Simulation du point de vue d’un acheteur"
        : "Aucun message réel ne sera envoyé",
    );
  }
}

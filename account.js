import {
  s,
  save,
  note,
  car,
  fleet,
  flow,
  active,
  money,
  seller,
} from "./data.js";
import {
  $,
  title,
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
  summary,
  menu,
} from "./ui.js";
import { cards } from "./market.js";
const local = "Démonstration locale · utilisez des données fictives";
const sum = (items) =>
  money(items.reduce((n, item) => n + Number(item.total), 0));
const business = [
  ["Mes annonces", "ads", "store"],
  ["Gestion des offres", "offers", "handshake"],
  ["Historique des ventes", "sales", "history"],
];
const owner = [
  ["Disponibilités", "availability", "calendar-days"],
  ["Mes réservations", "bookings", "key-round"],
  ["Historique des locations", "history", "history"],
];
const logout = () => {
  s.connected = false;
  save();
  go("welcome");
};
function auth(view, id) {
  const entry = (path) => {
    s.seen = true;
    save();
    go(path);
  };
  if (view === "splash")
    return (
      '<div class="splash">' +
      btn("VEXORA", "intro", "chevrons-down", "logo") +
      "</div>"
    );
  if (view === "intro") {
    const slides = [
      [
        "La route commence ici.",
        "Découvrez les modèles à acheter ou à louer et comparez vos favoris.",
      ],
      [
        "Partez à votre rythme.",
        "Choisissez vos dates, le lieu de retrait et les services qui vous conviennent.",
      ],
      [
        "Votre voiture, vos conditions.",
        "Proposez votre véhicule à la vente ou à la location depuis votre garage.",
      ],
    ];
    const j = Number(id) || 0;
    return `<div class="onboard"><div class="scenic slide${j}"></div><div class="story"><small>VEXORA · 0${j + 1} / 03</small><h1>${slides[j][0]}</h1><p>${slides[j][1]}</p><div class="actions">${btn(j === 2 ? "Commencer" : "Suivant", j === 2 ? "welcome" : "intro/" + (j + 1), "arrow-right", "dark")}${btn("Accès invité", () => entry("home"))}</div></div></div>`;
  }
  if (view === "welcome")
    return screen(
      "Bienvenue sur VEXORA",
      block(
        '<div class="scenic"></div><p>' +
          local +
          '</p><div class="stack">' +
          btn("Se connecter", "login", "key-round", "dark") +
          btn("Créer un compte", "signup", "user-round") +
          btn("Continuer en invité", () => entry("home"), "arrow-right") +
          "</div>",
      ),
      "intro",
    );
  if (["signup", "login"].includes(view)) {
    const signup = view === "signup";
    return screen(
      signup ? "Inscription" : "Connexion",
      block(
        form(
          (signup
            ? input(
                "Nom affiché",
                "name",
                "",
                "text",
                'required maxlength="35"',
              )
            : "") +
            input(
              "Numéro fictif",
              "phone",
              "0600000000",
              "tel",
              'required pattern="[+]?[0-9]{8,15}"',
            ) +
            "<small>Aucun SMS ne sera envoyé. Un code de test sera affiché.</small>",
          "Continuer",
          (data) => {
            flow.login = data;
            go("verify");
          },
        ),
      ),
      "welcome",
      local,
    );
  }
  if (view === "verify")
    return screen(
      "Vérifier mon numéro",
      flow.login.phone
        ? block(
            "<p>" +
              esc(flow.login.phone) +
              " · Code de test <b>123456</b></p>" +
              form(
                input(
                  "Code à six chiffres",
                  "code",
                  "",
                  "text",
                  'required inputmode="numeric" pattern="[0-9]{6}"',
                ),
                "Vérifier",
                (data) => {
                  if (data.code !== "123456")
                    return toast("Le code de démonstration est 123456.");
                  s.connected = true;
                  s.seen = true;
                  s.name = flow.login.name || s.name;
                  flow.login = {};
                  save();
                  go("setup");
                },
              ),
          )
        : empty(
            "Commencez par saisir votre numéro fictif.",
            "login",
            "Connexion",
          ),
      "login",
      local,
    );
  if (view === "setup")
    return screen(
      "Configurer mon profil",
      block(
        form(
          input(
            "Nom affiché",
            "name",
            s.name,
            "text",
            'required maxlength="35"',
          ) +
            input("Ville", "city", s.city, "text", 'maxlength="35"') +
            select(
              "Je souhaite surtout",
              "interest",
              ["Acheter", "Louer", "Vendre", "Mettre en location"],
              s.interest,
            ),
          "Enregistrer",
          (data) => {
            if (!data.name) return toast("Saisissez un nom.");
            Object.assign(s, data);
            save();
            go("profile");
          },
        ),
      ),
      "profile",
      local,
    );
}
function profile(view) {
  if (view === "profile")
    return screen(
      "Mon profil",
      block(
        `<div class="vehicle"><b class="portrait">${esc(s.name.slice(0, 1))}</b><div><h2>${esc(s.name)}</h2><small>${s.connected ? "Compte de démonstration" : "Mode invité"} · ${esc(s.city || "VEXORA")}</small></div></div>` +
          stats([
            ["Favoris", s.favorites.length],
            ["Annonces", s.ads.filter((a) => !a.sold).length],
            ["Locations", s.bookings.filter(active).length],
          ]) +
          menu([
            ["Modifier le profil", "setup", "pen-line"],
            ...(!s.connected
              ? [["Connexion ou inscription", "welcome", "key-round"]]
              : []),
          ]),
      ) +
        "<h3>Mon activité</h3>" +
        menu([
          ["Mon garage", "garage", "warehouse"],
          ["Tableau de bord vendeur", "dashboard", "chart-no-axes-combined"],
          ["Tableau de bord propriétaire", "owner", "car-front"],
          ["Mes réservations", "bookings", "calendar-days"],
          ["Transactions", "transactions", "wallet"],
          ["Notifications", "notifications", "bell"],
        ]) +
        "<h3>Mon compte</h3>" +
        menu([
          ["Vérification d’identité", "identity", "shield-check"],
          ["Paramètres", "settings", "settings"],
          ["Sécurité", "security", "lock-keyhole"],
          ["Assistance", "help", "life-buoy"],
        ]),
    );
  if (view === "garage")
    return (
      title("Mon garage", "profile") +
      btn("Ajouter un véhicule", "sell", "plus", "dark") +
      menu([
        ["Gérer mes annonces", "ads", "store"],
        ["Mes favoris", "favorites", "heart"],
      ]) +
      (s.ads.some((c) => !c.sold)
        ? cards(s.ads.filter((c) => !c.sold))
        : "<p>Vos véhicules publiés apparaîtront ici.</p>")
    );
  if (view === "dashboard")
    return screen(
      "Tableau de bord vendeur",
      stats([
        [
          "En ligne",
          s.ads.filter((c) => !c.sold && !c.hidden && c.price).length,
        ],
        [
          "Offres en attente",
          s.offers.filter((o) => o.status === "En attente").length,
        ],
        ["Ventes", sum(s.sales)],
      ]) +
        btn("Déposer une annonce", "sell", "plus", "dark") +
        menu(business),
      "profile",
    );
  if (view === "owner") {
    const trips = s.bookings.filter((b) => b.owner && !b.cancelled);
    return screen(
      "Tableau de bord propriétaire",
      stats([
        ["À louer", s.ads.filter((c) => c.rent && !c.hidden && !c.sold).length],
        ["Réservations", trips.filter(active).length],
        ["Montant réservé", sum(trips)],
      ]) +
        menu(owner) +
        trips
          .map((b) =>
            block(
              "<b>" +
                esc(b.name) +
                "</b><p>" +
                b.start +
                " → " +
                b.end +
                " · " +
                money(b.total) +
                "</p>",
            ),
          )
          .join(""),
      "profile",
      "Locations de vos annonces · démo",
    );
  }
  if (view === "transactions")
    return screen(
      "Transactions",
      [...s.bookings, ...s.sales]
        .map((a) =>
          block(
            "<h3>" +
              esc(a.name || car(a.id)?.name) +
              "</h3><p>" +
              esc(a.start || a.date) +
              " · " +
              (a.cancelled ? "Remboursé" : a.start ? "Location" : "Vente") +
              "</p><b>" +
              money(a.total) +
              "</b>",
          ),
        )
        .join("") || empty("Aucune transaction simulée."),
      "profile",
      local,
    );
  if (view === "identity")
    return screen(
      "Vérification d’identité",
      block(
        "<h3>" +
          (s.identity ? "Simulation terminée" : "Vérification fictive") +
          "</h3><p>Nous utilisons un exemple intégré. Aucun document personnel n’est demandé.</p>" +
          form(
            select(
              "Exemple de document",
              "identity",
              ["Carte fictive", "Passeport fictif"],
              s.identity,
            ),
            "Simuler la vérification",
            (data) => {
              s.identity = data.identity;
              note("Vérification simulée terminée", "identity");
              refresh();
            },
          ),
      ),
      "profile",
      local,
    );
  if (view === "settings")
    return screen(
      "Paramètres",
      menu([
        ["Apparence", "theme", "moon"],
        ["Sécurité", "security", "lock-keyhole"],
        [
          "Notifications",
          () => {
            s.alerts = !s.alerts;
            save();
            refresh();
          },
          "bell",
          s.alerts ? "Activées" : "Désactivées",
        ],
        ["Revoir la présentation", "splash", "play"],
      ]),
      "profile",
    );
  if (view === "theme")
    return screen(
      "Apparence",
      menu(
        [
          ["light", "Clair", "sun"],
          ["dark", "Sombre", "moon"],
          ["auto", "Système", "settings"],
        ].map(([key, label, i]) => [
          label,
          () => {
            s.theme = key;
            save();
            refresh();
          },
          i,
          s.theme === key ? "Sélectionné" : "",
        ]),
      ),
      "settings",
    );
  if (view === "security")
    return screen(
      "Sécurité",
      block(
        "<h3>Session de démonstration</h3><p>Le code fictif ne protège pas les données. Toutes les sessions de cet appareil partagent le même stockage. La déconnexion conserve les données.</p>" +
          btn(
            s.connected ? "Se déconnecter" : "Se connecter",
            s.connected ? logout : "login",
            "key-round",
            "dark",
          ),
      ) +
        menu([
          ["Vérification d’identité", "identity", "shield-check"],
          [
            "Effacer les conversations",
            () => {
              if (confirm("Supprimer toutes les conversations locales ?")) {
                s.messages = {};
                save();
                toast("Conversations effacées.");
              }
            },
            "trash-2",
          ],
        ]),
      "profile",
    );
}
function social(view, id) {
  const c = car(id);
  if (view === "notifications")
    return screen(
      "Notifications",
      menu(s.notes.map((n) => [n.text, n.path, "bell", n.date])) ||
        empty("Aucune notification pour le moment.", "settings", "Paramètres"),
      "profile",
    );
  if (view === "messages")
    return screen(
      "Messagerie",
      (fleet()
        .filter((a) => s.messages[a.id]?.length)
        .map(
          (a) =>
            `<button class="line" data-go="chat/${a.id}"><img src="${a.img}" alt=""><span>${esc(seller(a))}<small>${esc(s.messages[a.id].at(-1))}</small></span>${icon("chevron-right")}</button>`,
        )
        .join("") || empty("Contactez un vendeur depuis une fiche.")) +
        menu([
          ["Assistance", "help", "life-buoy"],
          ["Mes offres", "offers", "handshake"],
        ]),
      "home",
      local,
    );
  if (view === "chat") {
    const msgs = s.messages[c.id] || [];
    return screen(
      seller(c),
      block(
        summary(c) +
          '<div class="thread"><p>Bonjour, que souhaitez-vous savoir sur ce véhicule ?</p>' +
          msgs.map((m) => '<p class="mine">' + esc(m) + "</p>").join("") +
          "</div>" +
          form(
            input(
              "Votre message",
              "message",
              "",
              "text",
              'required maxlength="500"',
            ),
            "Envoyer",
            (data) => {
              if (!data.message) return;
              (s.messages[c.id] ??= []).push(data.message);
              note("Message enregistré · " + c.name, "chat/" + c.id);
              refresh();
            },
          ) +
          (c.price
            ? btn("Négocier", "negotiate/" + c.id, "handshake", "wide")
            : ""),
      ),
      "messages",
      "Conversation simulée · aucun envoi réel",
    );
  }
  if (["seller", "reviews"].includes(view)) {
    const name = seller(c),
      reviews = s.reviews.filter((a) => a.seller === name);
    if (view === "seller")
      return (
        title(name, "detail/" + id + "/" + (c.price ? "buy" : "rent")) +
        menu([
          [
            "Avis et évaluations",
            "reviews/" + id,
            "star",
            reviews.length
              ? (
                  reviews.reduce((a, r) => a + Number(r.rating), 0) /
                  reviews.length
                ).toFixed(1) + " / 5"
              : "Aucun avis",
          ],
          ["Contacter", "chat/" + id, "message-circle"],
        ]) +
        cards(fleet().filter((a) => seller(a) === name && !a.hidden && !a.sold))
      );
    return screen(
      "Avis et évaluations",
      block(
        form(
          select("Note sur 5", "rating", ["5", "4", "3", "2", "1"]) +
            input("Votre avis", "text", "", "text", 'required maxlength="300"'),
          "Publier localement",
          (data) => {
            s.reviews.unshift({ ...data, seller: name });
            save();
            refresh();
          },
        ),
      ) +
        reviews
          .map((r) =>
            block("<b>" + r.rating + " / 5</b><p>" + esc(r.text) + "</p>"),
          )
          .join(""),
      "seller/" + id,
      name,
    );
  }
  if (view === "help")
    return screen(
      "Assistance",
      block(
        [
          [
            "Comment déposer une annonce ?",
            "Utilisez le bouton + puis ajoutez les caractéristiques, les médias et le prix. Confirmez après prévisualisation.",
          ],
          [
            "Comment annuler une location ?",
            "Ouvrez Mon profil, puis Mes réservations et choisissez Annuler.",
          ],
          [
            "Pourquoi mes données ne sont-elles pas synchronisées ?",
            "La démo enregistre les données uniquement dans ce navigateur et sur cette adresse. Aucun paiement, SMS ou message réel n’est transmis.",
          ],
        ]
          .map(
            ([q, a]) =>
              "<details><summary>" + q + "</summary><p>" + a + "</p></details>",
          )
          .join(""),
      ) +
        menu([
          ["Mes réservations", "bookings", "calendar-days"],
          ["Mes annonces", "ads", "store"],
          ["Paramètres", "settings", "settings"],
        ]),
      "profile",
    );
}
export function account(view, id) {
  return auth(view, id) ?? profile(view) ?? social(view, id);
}

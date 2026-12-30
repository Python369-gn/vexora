const stock = [
  ["Tesla Model 3", 2024, 42990, "Berline", "Électrique", 8500, "Conakry", 119],
  ["Range Rover Sport", 2023, 89500, "SUV", "Hybride", 21000, "Kankan", 245],
  [
    "Porsche 911 Carrera",
    2024,
    132900,
    "Sportive",
    "Essence",
    4800,
    "Kindia",
    390,
  ],
  ["BMW M4 Coupé", 2023, 82900, "Sportive", "Essence", 15600, "Labé", 260],
  ["Toyota RAV4", 2022, 34900, "SUV", "Hybride", 32000, "Mamou", 95],
  ["Mercedes Classe E", 2024, 67990, "Berline", "Diesel", 11000, "Conakry", 180],
].map(([name, year, price, type, fuel, km, city, rent], id) => ({
  name,
  year,
  price,
  type,
  fuel,
  km,
  city,
  rent,
  id,
  img: new URL(`./vendor/${id}.webp`, import.meta.url).href,
}));
const defaults = {
  favorites: [],
  ads: [],
  messages: {},
  bookings: [],
  name: "Alex Martin",
  offers: [],
  sales: [],
  blocks: [],
  compare: [],
  notes: [],
  reviews: [],
  theme: "auto",
  alerts: true,
};
export const s = {
  ...defaults,
  ...JSON.parse(localStorage.getItem("vexora1") || "{}"),
};
export function save() {
  try {
    localStorage.setItem("vexora1", JSON.stringify(s));
  } catch {
    throw Error(
      "Espace insuffisant. Réduisez le nombre de photos ou retirez une annonce.",
    );
  }
}
export function note(text, path) {
  if (s.alerts)
    s.notes = [
      { text, path, date: new Date().toLocaleString("fr-FR") },
      ...s.notes,
    ].slice(0, 50);
  save();
  if (s.alerts)
    window.dispatchEvent(new CustomEvent("notification", { detail: text }));
}
export const fleet = () =>
  [...s.ads, ...stock].map((c) => ({
    gear: "Automatique",
    seats: 5,
    ...c,
    owned: c.id > 5,
    brand: c.name.split(" ")[0],
  }));
export const car = (id) => fleet().find((c) => c.id === Number(id));
export const today = () => new Date().toLocaleDateString("sv-SE");
export const active = (b) => !b.cancelled && b.end > today();
export const blocked = (id) =>
  [...s.blocks, ...s.bookings].filter((b) => b.id === id && active(b));
export const overlaps = (id, a, b) =>
  blocked(id).some((r) => a < r.end && b > r.start);
export const date = (d) => d.split("-").reverse().join("/");
export const money = (v) => Number(v).toLocaleString("fr-FR") + " €";
export const promo = (c) => [0, 4].includes(c.id);
export const amount = (c, rent) =>
  rent ? Number(c.rent) : Math.round(c.price * (promo(c) ? 0.95 : 1));
export const price = (c, rent) =>
  money(amount(c, rent)) + (rent ? " / jour" : "");
export const seller = (c) =>
  c.owned
    ? s.name
    : [
        "Auto Horizon",
        "Prestige Kankan",
        "Riviera Motors",
        "Auto Gironde",
        "Nord Mobilité",
        "Auto Horizon",
      ][c.id];
export const modes = ["Vente", "Location", "Vente et location"];
export const types = [
  "Berline",
  "SUV",
  "Sportive",
  "Citadine",
  "Utilitaire",
  "Coupé",
];
export const fuels = ["Essence", "Diesel", "Hybride", "Électrique"];
export const unique = (a) => [...new Set(a)].sort();
export const initial = () => ({
  query: "",
  city: "",
  brand: "",
  type: "",
  fuel: "",
  gear: "",
  min: "",
  max: "",
  km: "",
  year: "",
  sort: "",
  start: "",
  end: "",
});
export const filters = initial();
export const flow = { draft: {}, booking: {}, login: {}, editing: false };

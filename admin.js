import { URL_API, KEY } from "./admin-config.js";

const $ = (s) => document.querySelector(s);
const say = (t) => { $("#msg").textContent = t; };
let session = JSON.parse(sessionStorage.getItem("vx-admin") || "null");

async function api(path, { method = "GET", body, headers = {} } = {}) {
  const file = body instanceof Blob;
  const res = await fetch(URL_API + path, {
    method,
    headers: {
      apikey: KEY,
      ...(session && { Authorization: "Bearer " + session.access_token }),
      "Content-Type": file ? body.type : "application/json",
      ...headers,
    },
    body: body && (file ? body : JSON.stringify(body)),
  });
  const data = await res.json().catch(() => null);
  if (res.ok) return data;
  if (res.status === 401 && session) signOut();
  if (data?.code === "42501" || /row-level security/i.test(data?.message || "")) {
    $("#rights").open = true;
    throw new Error("Ce compte n’a pas encore les droits admin : voir le bloc ci-dessus.");
  }
  throw new Error(data?.msg || data?.error_description || data?.message || "Erreur " + res.status);
}

function signOut() {
  session = null;
  sessionStorage.removeItem("vx-admin");
  show();
}

// Toute action passe ici : message d’erreur lisible et bouton bloqué pendant l’envoi.
async function run(button, action) {
  button.disabled = true;
  say("");
  try { await action(); } catch (e) { say(e.message); }
  button.disabled = false;
}

function el(tag, text) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  return node;
}

function line(box, text, actions) {
  const row = el("div");
  row.className = "row";
  row.append(el("div", text));
  for (const [label, action] of actions) {
    const b = el("button", label);
    b.className = "soft";
    b.onclick = () => run(b, async () => { await action(); await refresh(); });
    row.append(b);
  }
  box.append(row);
}

const zeroDecimals = ["GNF"];
const price = (n, c) => (n == null ? "" : (zeroDecimals.includes(c) ? n : n / 100).toLocaleString("fr-FR") + " " + c);
const setStatus = (id, status) => api("/rest/v1/listings?id=eq." + id, { method: "PATCH", body: { status } });

async function refresh() {
  const ads = await api("/rest/v1/listings?select=id,status,city,currency,sale_price,daily_rate,vehicles(brand,model,year)&order=created_at.desc");
  $("#ads").replaceChildren();
  for (const a of ads) {
    const v = a.vehicles || {};
    const actions = [];
    if (["draft", "paused"].includes(a.status)) actions.push(["Publier", () => setStatus(a.id, "published")]);
    if (a.status === "published") actions.push(["Mettre en pause", () => setStatus(a.id, "paused")]);
    if (["draft", "published", "paused"].includes(a.status)) {
      actions.push(["Archiver", async () => { if (confirm("Archiver définitivement ?")) await setStatus(a.id, "archived"); }]);
    }
    line($("#ads"), `${v.brand ?? ""} ${v.model ?? ""} ${v.year ?? ""} · ${a.city} · ${a.status} · ${price(a.sale_price, a.currency)} ${a.daily_rate ? "· " + price(a.daily_rate, a.currency) + "/jour" : ""}`, actions);
  }
  if (!ads.length) $("#ads").textContent = "Aucune annonce.";

  const orders = await api("/rest/v1/orders?select=id,kind,status,vehicle_name,total,currency,start_date,end_date&order=created_at.desc&limit=50");
  $("#orders").replaceChildren();
  for (const o of orders) {
    const change = (p_action) => () => api("/rest/v1/rpc/change_order", { method: "POST", body: { p_order: o.id, p_action } });
    const actions = [];
    if (o.kind === "purchase" && o.status === "pending") actions.push(["Accepter", change("accept")], ["Refuser", change("decline")]);
    if (["pending", "accepted"].includes(o.status)) actions.push(["Annuler", change("cancel")]);
    line($("#orders"), `${o.kind === "rental" ? "Location" : "Achat"} · ${o.vehicle_name} · ${price(o.total, o.currency)} · ${o.status}${o.start_date ? ` · ${o.start_date} → ${o.end_date}` : ""}`, actions);
  }
  if (!orders.length) $("#orders").textContent = "Aucune commande visible.";
}

function show() {
  $("#auth").hidden = !!session;
  $("#app").hidden = !session;
  if (!session) return;
  $("#sql").textContent = `insert into private.catalog_admins(user_id) values ('${session.user.id}') on conflict do nothing;`;
  refresh().catch((e) => say(e.message));
}

$("#login").onsubmit = (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  const create = event.submitter.value === "up";
  run(event.submitter, async () => {
    const data = await api(create ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password", {
      method: "POST",
      body: { email: form.get("email"), password: form.get("password") },
    });
    if (!data.access_token) return say("Confirmez l’adresse avec l’e-mail reçu, puis « Se connecter ».");
    session = { access_token: data.access_token, user: data.user };
    sessionStorage.setItem("vx-admin", JSON.stringify(session));
    event.target.reset();
    show();
  });
};

$("#ad").onsubmit = (event) => {
  event.preventDefault();
  const form = event.target;
  const f = new FormData(form);
  run(event.submitter, async () => {
    const currency = f.get("currency");
    const minor = (name) => (f.get(name) ? Math.round(Number(f.get(name)) * (zeroDecimals.includes(currency) ? 1 : 100)) : null);
    const photos = [...form.photos.files];
    if (!minor("sale") && !minor("daily")) throw new Error("Indiquez un prix de vente ou de location.");
    if (photos.length > 5 || photos.some((p) => p.size > 30e6)) throw new Error("5 photos maximum, 30 Mo chacune.");
    const back = { Prefer: "return=representation" };
    const [vehicle] = await api("/rest/v1/vehicles", {
      method: "POST",
      headers: back,
      body: {
        brand: f.get("brand"), model: f.get("model"), year: +f.get("year"), km: +f.get("km"),
        category: f.get("category"), fuel: f.get("fuel"), gear: f.get("gear"), seats: +f.get("seats"),
      },
    });
    const [ad] = await api("/rest/v1/listings", {
      method: "POST",
      headers: back,
      body: { vehicle_id: vehicle.id, city: f.get("city"), description: f.get("description"), currency, sale_price: minor("sale"), daily_rate: minor("daily") },
    });
    // En cas d’échec ensuite, l’annonce reste en brouillon dans la liste.
    for (const [i, photo] of photos.entries()) {
      const ext = { "image/png": "png", "image/webp": "webp" }[photo.type] || "jpg";
      await api(`/storage/v1/object/vehicle-media/${ad.id}/photo-${i + 1}.${ext}`, { method: "POST", body: photo });
    }
    await setStatus(ad.id, "published");
    form.reset();
    say("Annonce publiée.");
    await refresh();
  });
};

$("#copy").onclick = () => navigator.clipboard.writeText($("#sql").textContent).then(() => say("Copié."));
$("#out").onclick = signOut;
show();

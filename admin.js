import { URL_API, KEY } from "./admin-config.js";

const $ = (s) => document.querySelector(s);
const say = (t) => { $("#msg").textContent = t; };
let session = JSON.parse(sessionStorage.getItem("vx-admin") || "null");
// "owner" ou "admin". L'affichage seulement : chaque droit est vérifié par le serveur.
let role = null;
let accounts = [];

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
    throw new Error("Ce compte n’a pas les droits pour cette action.");
  }
  throw new Error(data?.msg || data?.error_description || data?.message || "Erreur " + res.status);
}

function signOut() {
  session = null;
  role = null;
  accounts = [];
  $("#users").replaceChildren();
  $("#account").reset();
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
    b.onclick = () => run(b, async () => { await action(); await refresh(); await refreshAccounts(); });
    row.append(b);
  }
  box.append(row);
}

const zeroDecimals = ["GNF"];
const price = (n, c) => (n == null ? "" : (zeroDecimals.includes(c) ? n : n / 100).toLocaleString("fr-FR").replace(/\u202f/g, "\u00a0") + " " + c);

// 3000000 s’affiche 3 000 000 pendant la saisie ; les espaces sont retirés à l’envoi.
const plain = (text) => String(text || "").replace(/\s/g, "").replace(",", ".");
for (const input of document.querySelectorAll("input.amount")) {
  input.oninput = () => {
    const [whole, ...rest] = input.value.replace(/[^0-9.,]/g, "").split(/[.,]/);
    input.value = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0") + (rest.length ? "," + rest.join("") : "");
  };
}
const setStatus = (id, status) => api("/rest/v1/listings?id=eq." + id, { method: "PATCH", body: { status } });
const setStock = (id, stock) => api("/rest/v1/listing_stock?listing_id=eq." + id, { method: "PATCH", body: { stock } });

async function refresh() {
  const ads = await api("/rest/v1/listings?select=id,status,city,currency,sale_price,daily_rate,vehicles(brand,model,year),profile_photo,cover_photo,listing_stock(stock)&order=created_at.desc");
  $("#ads").replaceChildren();
  for (const a of ads) {
    const v = a.vehicles || {};
    const actions = [];
    if (["draft", "paused"].includes(a.status)) actions.push(["Publier", () => setStatus(a.id, "published")]);
    if (a.status === "published") actions.push(["Mettre en pause", () => setStatus(a.id, "paused")]);
    if (["draft", "published", "paused"].includes(a.status)) {
      actions.push(["Modifier le stock", async () => {
        const answer = prompt("Nombre en stock", a.listing_stock?.stock ?? 1);
        if (answer === null) return;
        if (!/^\d{1,4}$/.test(answer.trim())) throw new Error("Indiquez un nombre entier entre 0 et 9999.");
        await setStock(a.id, Number(answer));
      }]);
      actions.push(["Ajouter photos / vidéos", () => addMedia(a.id)]);
      actions.push(["Profil et couverture", () => choosePhotos(a)]);
      actions.push(["Archiver", async () => { if (confirm("Archiver définitivement ?")) await setStatus(a.id, "archived"); }]);
    }
    line($("#ads"), `${v.brand ?? ""} ${v.model ?? ""} ${v.year ?? ""} · ${a.city} · ${a.status} · ${price(a.sale_price, a.currency)} ${a.daily_rate ? "· " + price(a.daily_rate, a.currency) + "/jour" : ""} · En stock : ${a.listing_stock?.stock ?? "?"}`, actions);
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

const rpc = (name, body = {}) => api("/rest/v1/rpc/" + name, { method: "POST", body });
const manage = (body) => api("/functions/v1/accounts", { method: "POST", body });

function drawAccounts() {
  const search = $("#find").value.trim().toLowerCase();
  const labels = { owner: "Propriétaire", admin: "Admin", client: "Client" };
  $("#users").replaceChildren();
  for (const u of accounts) {
    if (search && ![u.name, u.email, u.phone].join(" ").toLowerCase().includes(search)) continue;
    const actions = [["Modifier", () => edit(u)]];
    if (u.role !== "owner") {
      actions.push(
        u.disabled
          ? ["Réactiver", () => manage({ action: "enable", id: u.id })]
          : ["Désactiver", async () => { if (confirm("Désactiver ce compte ?")) await manage({ action: "disable", id: u.id }); }],
        ["Supprimer", async () => { if (confirm(`Supprimer définitivement ${u.email || u.phone} ?`)) await manage({ action: "delete", id: u.id }); }],
      );
    }
    line($("#users"), `${u.name || "Sans nom"} · ${u.email || u.phone} · ${labels[u.role]}${u.disabled ? " · désactivé" : ""}`, actions);
  }
  if (!$("#users").children.length) $("#users").textContent = "Aucun compte.";
}

async function refreshAccounts() {
  if (role !== "owner") return;
  accounts = await rpc("list_accounts");
  drawAccounts();
}

function edit(u) {
  const form = $("#account");
  form.reset();
  form.elements.id.value = u.id;
  form.elements.name.value = u.name || "";
  form.elements.email.value = u.email || "";
  form.elements.email.dataset.old = u.email || "";
  form.elements.role.value = u.role === "client" ? "client" : "admin";
  form.elements.role.disabled = u.role === "owner";
  $("#save").textContent = "Enregistrer";
  form.scrollIntoView({ behavior: "smooth" });
}

$("#account").onreset = (event) => {
  event.target.elements.id.value = "";
  event.target.elements.role.disabled = false;
  $("#save").textContent = "Créer le compte";
};

$("#account").onsubmit = (event) => {
  event.preventDefault();
  const form = event.target;
  const { id, name, email, password, role: kind } = form.elements;
  const admin = kind.value === "admin";
  run(event.submitter, async () => {
    if (id.value) {
      const changes = {
        ...(email.value !== email.dataset.old && email.value && { email: email.value }),
        ...(password.value && { password: password.value }),
      };
      if (Object.keys(changes).length) await manage({ action: "update", id: id.value, ...changes });
      await rpc("save_account", { p_user: id.value, p_name: name.value, p_admin: admin });
    } else {
      if (!email.value || !password.value) throw new Error("E-mail et mot de passe requis.");
      await manage({ action: "create", name: name.value, email: email.value, password: password.value, admin });
    }
    form.reset();
    await refreshAccounts();
    say("Compte enregistré.");
  });
};

$("#find").oninput = drawAccounts;

async function show() {
  $("#auth").hidden = !!session;
  $("#app").hidden = true;
  $("#accounts").hidden = true;
  if (!session) return;
  try {
    role = await rpc("account_role");
    if (role === "client") {
      signOut();
      return say("Ce compte n’est pas administrateur.");
    }
    $("#app").hidden = false;
    $("#accounts").hidden = role !== "owner";
    await refresh();
    await refreshAccounts();
  } catch (e) {
    say(e.message);
  }
}

$("#login").onsubmit = (event) => {
  event.preventDefault();
  const form = new FormData(event.target);
  run(event.submitter, async () => {
    const data = await api("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: { email: form.get("email"), password: form.get("password") },
    });
    session = { access_token: data.access_token, user: data.user };
    sessionStorage.setItem("vx-admin", JSON.stringify(session));
    event.target.reset();
    await show();
  });
};

$("#ad").onsubmit = (event) => {
  event.preventDefault();
  const form = event.target;
  const f = new FormData(form);
  run(event.submitter, async () => {
    const currency = f.get("currency");
    const minor = (name) => (plain(f.get(name)) ? Math.round(Number(plain(f.get(name))) * (zeroDecimals.includes(currency) ? 1 : 100)) : null);
    const photos = picked.filter((f) => !f.type.startsWith("video/"));
    const videos = picked.filter((f) => f.type.startsWith("video/"));
    if (!minor("sale") && !minor("daily")) throw new Error("Indiquez un prix de vente ou de location.");
    if (photos.length > 999 || videos.length > 999) throw new Error("999 fichiers maximum.");
    if (videos.some((v) => v.size > 30e6)) throw new Error("Vidéo trop lourde : 30 Mo maximum chacune.");
    const back = { Prefer: "return=representation" };
    const [vehicle] = await api("/rest/v1/vehicles", {
      method: "POST",
      headers: back,
      body: {
        brand: f.get("brand"), model: f.get("model"), year: +f.get("year"), km: Math.round(Number(plain(f.get("km")))),
        category: f.get("category"), fuel: f.get("fuel"), gear: f.get("gear"), seats: +f.get("seats"),
        color: f.get("color").trim() || null, power_hp: +f.get("power") || null,
        condition: f.get("condition"), drivetrain: f.get("drivetrain") || null,
      },
    });
    const [ad] = await api("/rest/v1/listings", {
      method: "POST",
      headers: back,
      body: { vehicle_id: vehicle.id, city: f.get("city"), description: f.get("description"), currency, sale_price: minor("sale"), daily_rate: minor("daily") },
    });
    // En cas d’échec ensuite, l’annonce reste en brouillon dans la liste.
    await setStock(ad.id, +f.get("stock"));
    const names = await send(ad.id, [...photos, ...videos]);
    const chosen = {
      ...(names.has(chosenProfile) && { profile_photo: names.get(chosenProfile) }),
      ...(names.has(chosenCover) && { cover_photo: names.get(chosenCover) }),
    };
    if (Object.keys(chosen).length) await setPhotos(ad.id, chosen);
    await setStatus(ad.id, "published");
    form.reset();
    picked = [];
    drawPicked();
    say("Annonce publiée.");
    await refresh();
  });
};

// Fichiers choisis, en une ou plusieurs fois, avec aperçu et retrait.
let picked = [];
let chosenProfile = null;
let chosenCover = null;
const setPhotos = (id, body) => api("/rest/v1/listings?id=eq." + id, { method: "PATCH", body });

// Une vignette avec les deux boutons de choix.
function pickable(view, isProfile, isCover, onProfile, onCover) {
  const card = el("figure");
  const box = el("div");
  box.append(view);
  card.append(box);
  for (const [label, on, action] of [["Profil", isProfile, onProfile], ["Couverture", isCover, onCover]]) {
    const b = el("button", label);
    b.type = "button";
    b.className = on ? "pick on" : "pick";
    b.setAttribute("aria-pressed", on);
    b.onclick = action;
    card.append(b);
  }
  return card;
}
function drawPicked() {
  for (const node of $("#picked").querySelectorAll("img,video")) URL.revokeObjectURL(node.src);
  $("#picked").replaceChildren(...picked.map((file) => {
    const box = el("div");
    const view = el(file.type.startsWith("video/") ? "video" : "img");
    view.src = URL.createObjectURL(file);
    const remove = el("button", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", "Retirer " + file.name);
    remove.onclick = () => { picked = picked.filter((f) => f !== file); drawPicked(); };
    box.append(view, remove);
    if (file.type.startsWith("video/")) return box;
    const card = pickable(view, file === chosenProfile, file === chosenCover,
      () => { chosenProfile = file; drawPicked(); },
      () => { chosenCover = file; drawPicked(); });
    card.firstChild.append(remove);
    return card;
  }));
}
for (const name of ["photos", "videos"]) {
  $("#ad").elements[name].onchange = (event) => {
    picked.push(...event.target.files);
    event.target.value = "";
    drawPicked();
  };
}

// Envoie les fichiers à la suite de ceux que l’annonce a déjà.
async function send(id, files) {
  const present = await api("/storage/v1/object/list/vehicle-media", { method: "POST", body: { prefix: id, limit: 2000 } });
  const names = new Map();
  const last = { photo: 0, video: 0 };
  for (const { name } of present) {
    const found = /^(photo|video)(?:-(\d+))?\./.exec(name);
    if (found) last[found[1]] = Math.max(last[found[1]], Number(found[2] || 1));
  }
  for (const [i, file] of files.entries()) {
    say(`Envoi du fichier ${i + 1}/${files.length}…`);
    const video = file.type.startsWith("video/");
    if (video && file.size > 30e6) throw new Error("Vidéo trop lourde : 30 Mo maximum chacune.");
    const kind = video ? "video" : "photo";
    const n = ++last[kind];
    const name = video
      ? `video${n > 1 ? "-" + n : ""}.${file.type === "video/webm" ? "webm" : "mp4"}`
      : `photo-${n}.jpg`;
    await api(`/storage/v1/object/vehicle-media/${id}/${name}`, { method: "POST", body: video ? file : await shrink(file) });
    names.set(file, name);
  }
  return names;
}

async function choosePhotos(ad) {
  const present = await api("/storage/v1/object/list/vehicle-media", { method: "POST", body: { prefix: ad.id, limit: 2000 } });
  const names = present.map((f) => f.name).filter((n) => n.startsWith("photo-")).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!names.length) throw new Error("Cette annonce n’a pas encore de photo.");
  const signed = await api("/storage/v1/object/sign/vehicle-media", { method: "POST", body: { expiresIn: 600, paths: names.map((n) => `${ad.id}/${n}`) } });
  const draw = () => $("#choices").replaceChildren(...names.map((name, i) => {
    const view = el("img");
    view.src = URL_API + "/storage/v1" + signed[i].signedURL;
    view.alt = name;
    const choose = (field) => (event) => run(event.target, async () => {
      await setPhotos(ad.id, { [field]: name });
      ad[field] = name;
      draw();
    });
    return pickable(view, ad.profile_photo === name, ad.cover_photo === name, choose("profile_photo"), choose("cover_photo"));
  }));
  draw();
  $("#chooser").showModal();
}

function addMedia(id) {
  const input = $("#more");
  input.value = "";
  return new Promise((done, fail) => {
    input.oncancel = () => done();
    input.onchange = () => send(id, [...input.files]).then(() => { say("Fichiers ajoutés."); done(); }, fail);
    input.click();
  });
}

// Réduit la photo avant l’envoi : affichage rapide sur téléphone.
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error("Photo illisible."))), "image/jpeg", 0.8));
}

$("#out").onclick = signOut;

$("#forgot").onclick = (event) => {
  const input = $("#login").elements.email;
  if (!input.value || !input.checkValidity()) {
    say("Saisissez d’abord votre e-mail.");
    return input.focus();
  }
  run(event.target, async () => {
    const back = encodeURIComponent(location.origin + location.pathname);
    await api("/auth/v1/recover?redirect_to=" + back, { method: "POST", body: { email: input.value } });
    say("Si ce compte existe, un lien vient d’être envoyé par e-mail.");
  });
};

// Retour du lien reçu par e-mail : le jeton est dans l’adresse, on l’en retire aussitôt.
const link = new URLSearchParams(location.hash.slice(1));
const recovery = link.get("type") === "recovery" ? link.get("access_token") : null;
if (recovery || link.has("error")) history.replaceState(null, "", location.pathname);

$("#newpass").onsubmit = (event) => {
  event.preventDefault();
  const form = event.target;
  const { password, confirm } = form.elements;
  if (password.value !== confirm.value) return say("Les mots de passe diffèrent.");
  run(event.submitter, async () => {
    await api("/auth/v1/user", {
      method: "PUT",
      headers: { Authorization: "Bearer " + recovery },
      body: { password: password.value },
    });
    form.reset();
    signOut();
    $("#reset").hidden = true;
    say("Mot de passe modifié. Connectez-vous.");
  });
};

if (recovery) {
  $("#auth").hidden = true;
  $("#reset").hidden = false;
} else {
  show();
  if (link.has("error")) say("Lien expiré ou déjà utilisé. Demandez-en un nouveau.");
}

// Tudo o que fica guardado no celular (localStorage). Nada sai do aparelho.

/** Data local de hoje, AAAA-MM-DD (vira à meia-noite do celular, não do UTC). */
export function hoje() {
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function ler(chave, padrao) {
  try {
    const v = localStorage.getItem(chave);
    if (v === null) return padrao;
    const j = JSON.parse(v);
    return j ?? padrao;
  } catch {
    return padrao; // JSON estragado ou armazenamento bloqueado: segue com o padrão
  }
}

function gravar(chave, valor) {
  try { localStorage.setItem(chave, JSON.stringify(valor)); } catch { /* armazenamento cheio/bloqueado */ }
}

/** Paradas marcadas para hoje: Set de ids, ou null = todas (padrão). */
export function paradasDeHoje() {
  const v = ler("malote.hoje." + hoje(), null);
  return Array.isArray(v) ? new Set(v) : null;
}

/** Marca/desmarca uma parada para hoje. `todos` = todos os ids (para sair do "todas" padrão). */
export function marcarHoje(id, incluir, todos) {
  const atual = paradasDeHoje() ?? new Set(todos);
  if (incluir) atual.add(id); else atual.delete(id);
  gravar("malote.hoje." + hoje(), [...atual]);
}

/** Volta para "todas as paradas" hoje. */
export function hojeTodas() {
  try { localStorage.removeItem("malote.hoje." + hoje()); } catch { /* nada */ }
}

/** Ajustes feitos no celular: pinos arrastados, notas, estacionamento. Estragado = vazio. */
export function lerAjustes() {
  const a = ler("malote.ajustes", {});
  const obj = x => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
  const r = { pinos: obj(a.pinos), notas: obj(a.notas) };
  if (a.estac && Number.isFinite(a.estac.lat) && Number.isFinite(a.estac.lon)) r.estac = a.estac;
  return r;
}

/** Ids riscados (entregues) hoje. */
export function entregues() {
  const v = ler("malote.entregues." + hoje(), []);
  return new Set(Array.isArray(v) ? v.filter(x => typeof x === "string") : []);
}

function pilha() {
  const v = ler("malote.desfazer." + hoje(), []);
  return Array.isArray(v) ? v.filter(x => x && typeof x.id === "string") : [];
}

/** Risca (ou tira o risco, se já estava) e guarda para poder desfazer. */
export function alternarEntregue(id) {
  const e = entregues(), p = pilha();
  const marcou = !e.has(id);
  if (marcou) e.add(id); else e.delete(id);
  p.push({ id, marcou });
  gravar("malote.entregues." + hoje(), [...e]);
  gravar("malote.desfazer." + hoje(), p.slice(-50));
  return marcou;
}

/** Desfaz o último risco/desrisco de hoje. Devolve o id mexido, ou null. */
export function desfazer() {
  const p = pilha();
  const u = p.pop();
  if (!u) return null;
  const e = entregues();
  if (u.marcou) e.delete(u.id); else e.add(u.id);
  gravar("malote.entregues." + hoje(), [...e]);
  gravar("malote.desfazer." + hoje(), p);
  return u.id;
}

export function podeDesfazer() {
  return pilha().length > 0;
}

/** Guarda um ajuste feito no celular. tipo: "pino" (valor {lat, lon}), "nota" (texto), "estac" ({lat, lon, nota}). */
export function gravarAjuste(tipo, id, valor) {
  const a = lerAjustes();
  if (tipo === "pino") a.pinos[id] = { lat: valor.lat, lon: valor.lon, ...(valor.base ? { base: valor.base } : {}) };
  else if (tipo === "nota") { if (valor && valor.trim()) a.notas[id] = valor; else delete a.notas[id]; }
  else if (tipo === "estac") a.estac = valor;
  gravar("malote.ajustes", a);
}

/** Tira um ajuste (pino de um lugar, ou o estacionamento) do celular. */
export function apagarAjuste(tipo, id) {
  const a = lerAjustes();
  if (tipo === "pino") delete a.pinos[id];
  else if (tipo === "estac") delete a.estac;
  gravar("malote.ajustes", a);
}

/** Texto JSON com tudo o que foi ajustado no celular, para mandar ao Claude fixar no lugares.json. */
export function exportarAjustes() {
  return JSON.stringify({ app: "Rota do Malote", data: hoje(), ...lerAjustes() }, null, 1);
}

// Fotos: IndexedDB (cabe muito mais que o localStorage). Banco "malote", loja "fotos", chave = id do lugar.
function banco() {
  return new Promise((ok, erro) => {
    const r = indexedDB.open("malote", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("fotos");
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function reduzir(arquivo, lado = 1280) {
  const img = await createImageBitmap(arquivo);
  const k = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(img.width * k));
  c.height = Math.max(1, Math.round(img.height * k));
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(b => ok(b || arquivo), "image/jpeg", 0.82));
}

export async function gravarFoto(id, arquivo) {
  const blob = await reduzir(arquivo);
  const db = await banco();
  await new Promise((ok, erro) => {
    const tx = db.transaction("fotos", "readwrite");
    tx.objectStore("fotos").put(blob, id);
    tx.oncomplete = ok;
    tx.onerror = () => erro(tx.error);
  });
}

export async function lerFoto(id) {
  try {
    const db = await banco();
    return await new Promise(ok => {
      const r = db.transaction("fotos").objectStore("fotos").get(id);
      r.onsuccess = () => ok(r.result || null);
      r.onerror = () => ok(null);
    });
  } catch {
    return null;
  }
}

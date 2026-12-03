// Liga dados, ordem, links, guardado e mapa, e desenha a tela.
import { carregar } from "./dados.js";
import { melhorOrdem, grupoDoTurismo, ordemAPe, tempoAproximado } from "./ordem.js";
import { linkRota, linkIr, linkFachada } from "./links.js";
import { hoje, paradasDeHoje, marcarHoje, hojeTodas, entregues, alternarEntregue, desfazer, podeDesfazer,
  gravarAjuste, exportarAjustes, gravarFoto, lerFoto } from "./guardado.js";
import { criarMapa } from "./mapa.js";

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let D = null, mapa = null, estado = null;

/** Calcula tudo o que a tela mostra a partir dos dados e do que está guardado hoje. */
function calcular() {
  const porId = Object.fromEntries(D.lugares.map(l => [l.id, l]));
  const inicio = porId[D.inicio];
  const marcadas = paradasDeHoje();
  const vai = id => !marcadas || marcadas.has(id);
  const grupo = l => (l.grupo === "auto" ? grupoDoTurismo(l, D.estac) : l.grupo);
  const carro = D.lugares.filter(l => grupo(l) === "longe" && vai(l.id));
  const centroTodos = D.lugares.filter(l => grupo(l) === "centro");
  const centro = ordemAPe(centroTodos.filter(l => vai(l.id)), D.estac);
  const temCentro = centro.length > 0;
  const pos = id => (id === "estacionamento" ? D.estac : porId[id]);
  // estacionamento movido no celular: a linha dele na matriz não vale mais, usa o tempo aproximado
  const matriz = D.estac.movido ? { ...D.matriz, ids: D.matriz.ids.map(i => (i === "estacionamento" ? "~estac" : i)) } : D.matriz;
  const extra = (a, b) => tempoAproximado(pos(a), pos(b));
  const fim = temCentro ? "estacionamento" : D.inicio;
  const r = melhorOrdem(carro.map(l => l.id), matriz, D.inicio, fim, extra);
  const ordem = r.ordem.map(id => porId[id]);
  let seg = r.seg;
  if (temCentro) seg += D.estac.movido ? extra("estacionamento", D.inicio) : D.matriz.seg[D.matriz.ids.indexOf("estacionamento")][D.matriz.ids.indexOf(D.inicio)];
  const links = linkRota(inicio, ordem, D.estac, temCentro);
  const feitos = entregues();
  // entre o carro e o centro há um passo "Estacionar" (de carro até o estacionamento); o centro é a pé
  const passoEstac = { id: "estacionamento", apelido: "Estacionar", nome: "Estacionamento", endereco: D.estac.nota,
                       lat: D.estac.lat, lon: D.estac.lon };
  const passos = [...ordem, ...(temCentro ? [passoEstac] : []), ...centro];
  const proxima = passos.find(l => !feitos.has(l.id)) || null;
  return { porId, inicio, ordem, centro, centroTodos, temCentro, links, proxima, seg, grupo, marcadas, feitos,
           opcionais: D.lugares.filter(l => l.id !== D.inicio) };
}

function minutos(seg) {
  const m = Math.round((seg * (D.matriz.fator_tela || 1)) / 60);
  return m < 60 ? `~${m} min` : `~${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`;
}

/** O centro (depois de estacionar) é a pé; o resto, de carro. */
const modoIr = l => (estado && estado.grupo(l) === "centro" ? "walking" : "driving");

function itemLista(l, n, feito) {
  return `<li data-id="${esc(l.id)}" class="${feito ? "entregue" : ""}">
    <span class="num">${n}</span>
    <span class="nome"><strong>${esc(l.apelido || l.nome)}</strong><small>${esc(l.endereco)}</small></span>
    <button class="marcar" type="button" aria-pressed="${feito ? "true" : "false"}" aria-label="${feito ? "Tirar o risco de" : "Entreguei em"} ${esc(l.apelido)}">✓</button>
    <a class="ir botao-ir" href="${esc(linkIr(l, modoIr(l)))}" target="_blank" rel="noopener" aria-label="Ir até ${esc(l.apelido)}">Ir</a>
  </li>`;
}

function desenhar() {
  estado = calcular();
  const e = estado;
  const dataTxt = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  $("#data").textContent = dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1);
  const n = e.opcionais.filter(l => !e.marcadas || e.marcadas.has(l.id)).length;
  $("#btn-hoje").textContent = `Paradas de hoje (${n})`;

  const nada = !e.ordem.length && !e.centro.length;
  $("#vazio").hidden = !nada;
  $("#bloco-carro").hidden = !e.ordem.length;
  $("#bloco-centro").hidden = !e.centro.length;

  if (e.proxima) {
    const p = e.proxima;
    $("#proxima").hidden = false;
    $("#proxima").innerHTML = `<p class="rotulo">Próxima</p>
      <p class="prox-nome">${esc(p.apelido || p.nome)}</p>
      <p class="sub">${esc(p.endereco)}</p>
      <div class="acoes">
        <a class="ir botao-ir grande" href="${esc(linkIr(p, p.id === "estacionamento" ? "driving" : modoIr(p)))}" target="_blank" rel="noopener">Ir</a>
        <button class="entreguei botao-claro grande" type="button" data-id="${esc(p.id)}">${p.id === "estacionamento" ? "Estacionei" : "Entreguei"}</button>
      </div>`;
  } else if (!nada) {
    $("#proxima").hidden = false;
    $("#proxima").innerHTML = `<p class="rotulo">Tudo entregue</p>
      <p class="prox-nome">Volta para o ${esc(e.inicio.apelido)}</p>
      <a class="ir botao-ir grande" href="${esc(linkIr(e.inicio))}" target="_blank" rel="noopener">Ir</a>`;
  } else {
    $("#proxima").hidden = true;
    $("#proxima").innerHTML = "";
  }
  $("#desfazer").hidden = !podeDesfazer();

  $("#comecar").innerHTML = e.links.map((u, i) =>
    `<a class="botao" href="${esc(u)}" target="_blank" rel="noopener">${e.links.length > 1 ? `Começar a rota — parte ${i + 1} de ${e.links.length}` : "Começar a rota"}</a>`).join("");

  $("#tempo-carro").textContent = e.ordem.length || e.temCentro ? minutos(e.seg) : "";
  $("#lista-carro").innerHTML = e.ordem.map((l, i) => itemLista(l, i + 1, e.feitos.has(l.id))).join("");
  $("#estacione").innerHTML = `Estacione: <strong>${esc(D.estac.nota || "")}</strong>`;
  $("#aviso-estac").hidden = !(D.estac.movido && e.temCentro && e.ordem.length);
  $("#lista-centro").innerHTML = e.centro.map((l, i) => itemLista(l, "P" + (i + 1), e.feitos.has(l.id))).join("");

  const num = new Map(e.ordem.map((l, i) => [l.id, String(i + 1)]));
  e.centro.forEach((l, i) => num.set(l.id, "P" + (i + 1)));
  mapa.desenhar([
    ...D.lugares.map(l => ({
      id: l.id, lat: l.lat, lon: l.lon, titulo: l.nome,
      rotulo: l.id === D.inicio ? "★" : (num.get(l.id) || ""),
      classe: [l.id === D.inicio ? "inicio" : "", e.grupo(l) === "centro" ? "centro" : "",
               num.has(l.id) || l.id === D.inicio ? "" : "fora"].join(" "),
    })),
    { id: "estacionamento", lat: D.estac.lat, lon: D.estac.lon, rotulo: "E", classe: "estac", titulo: "Estacionamento" },
  ]);

  $("#hoje-itens").innerHTML = ["longe", "centro"].map(g => {
    const itens = e.opcionais.filter(l => e.grupo(l) === g);
    return `<h3>${g === "longe" ? "De carro" : "Centro (a pé)"}</h3>` + itens.map(l =>
      `<label class="linha-hoje"><input type="checkbox" data-id="${esc(l.id)}" ${!e.marcadas || e.marcadas.has(l.id) ? "checked" : ""}>
       <span>${esc(l.apelido || l.nome)}</span></label>`).join("");
  }).join("");
}

const tel = t => "tel:+55" + t.replace(/\D/g, "");

async function abrirFicha(id) {
  const l = D.lugares.find(x => x.id === id);
  if (!l) return;
  const c = $("#ficha-corpo");
  c.dataset.id = id;
  c.innerHTML = `
    <div class="ficha-topo">
      <div><h2 id="ficha-nome">${esc(l.nome)}</h2><p class="sub">Você chama de: <strong>${esc(l.apelido)}</strong></p></div>
      <button class="fechar botao-claro" type="button" aria-label="Fechar a ficha">Fechar</button>
    </div>
    <p class="ficha-end">${esc(l.endereco)}</p>
    ${l.ajustado ? `<p class="aviso">Pino ajustado no celular (mande os ajustes para fixar).</p>` : ""}
    ${l.horario ? `<p class="sub">Horário: ${esc(l.horario)}</p>` : ""}
    <div class="ficha-botoes">
      <a class="ir botao-ir" href="${esc(linkIr(l))}" target="_blank" rel="noopener">Ir</a>
      <a class="fachada botao-claro" href="${esc(linkFachada(l))}" target="_blank" rel="noopener">Ver fachada</a>
    </div>
    ${(l.telefones || []).length ? `<div class="ficha-tels">${l.telefones.map(t => `<a class="botao-claro" href="${esc(tel(t))}">Ligar ${esc(t)}</a>`).join("")}</div>` : ""}
    <label class="ficha-campo">Observação (fica só no celular)
      <textarea class="nota" rows="3" placeholder="ex.: entrar pela lateral, falar com a recepção">${esc((D.notas || {})[id] || "")}</textarea>
    </label>
    <div class="ficha-foto"></div>
    <label class="botao-claro foto-botao">Tirar foto da fachada
      <input type="file" accept="image/*" capture="environment" hidden>
    </label>
    <div class="ficha-botoes">
      <button class="arrastar botao-claro" type="button">Pino no lugar errado? Arrastar</button>
      <button class="exportar botao-claro" type="button">Exportar meus ajustes</button>
    </div>`;
  $("#ficha").hidden = false;
  const f = await lerFoto(id);
  if (f && c.dataset.id === id) mostrarFoto(f);
}

function mostrarFoto(blob) {
  const img = document.createElement("img");
  img.className = "foto";
  img.alt = "Foto tirada por você";
  img.src = URL.createObjectURL(blob);
  const caixa = $("#ficha-corpo .ficha-foto");
  caixa.replaceChildren(img);
}

async function exportar() {
  const texto = exportarAjustes();
  const nome = `ajustes-malote-${hoje()}.json`;
  const arq = new File([texto], nome, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: "Ajustes da Rota do Malote" }); return; } catch { /* cancelou: baixa */ }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(arq);
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function modoArrastar(id) {
  $("#ficha").hidden = true;
  $("#barra-arrastar").hidden = false;
  $("#mapa").scrollIntoView({ block: "center" });
  mapa.arrastar(id, (lat, lon) => {
    const l = D.lugares.find(x => x.id === id);
    gravarAjuste("pino", id, { lat, lon, base: l.original });
    Object.assign(l, { lat, lon, ajustado: true });
  });
}

function ligar() {
  $("#ficha").addEventListener("click", ev => {
    const id = $("#ficha-corpo").dataset.id;
    if (ev.target === $("#ficha") || ev.target.closest(".fechar")) $("#ficha").hidden = true;
    else if (ev.target.closest(".arrastar")) modoArrastar(id);
    else if (ev.target.closest(".exportar")) exportar();
  });
  $("#ficha").addEventListener("input", ev => {
    if (ev.target.matches("textarea.nota")) {
      const id = $("#ficha-corpo").dataset.id;
      gravarAjuste("nota", id, ev.target.value);
      D.notas = { ...(D.notas || {}), [id]: ev.target.value };
    }
  });
  $("#ficha").addEventListener("change", async ev => {
    if (!ev.target.matches("input[type=file]") || !ev.target.files[0]) return;
    const id = $("#ficha-corpo").dataset.id;
    try {
      await gravarFoto(id, ev.target.files[0]);
      const f = await lerFoto(id);
      if (f) mostrarFoto(f);
    } catch {
      $("#ficha-corpo .ficha-foto").textContent = "Não consegui abrir essa foto. Tente tirar de novo.";
    }
    ev.target.value = "";
  });
  $("#fim-arrastar").addEventListener("click", () => { $("#barra-arrastar").hidden = true; desenhar(); });
  let cancelarEstac = null;
  $("#mudar-estac").addEventListener("click", () => {
    $("#barra-estac").hidden = false;
    $("#mapa").scrollIntoView({ block: "center" });
    cancelarEstac = mapa.escolherPonto((lat, lon) => {
      const nota = "ponto marcado no mapa do celular";
      gravarAjuste("estac", null, { lat, lon, nota, base: D.estac.original });
      D.estac = { ...D.estac, lat, lon, nota, movido: true };
      $("#barra-estac").hidden = true;
      desenhar();
    });
  });
  $("#cancelar-estac").addEventListener("click", () => {
    if (cancelarEstac) cancelarEstac();
    $("#barra-estac").hidden = true;
  });
  document.addEventListener("click", ev => {
    const n = ev.target.closest("li[data-id] .nome");
    if (n) abrirFicha(n.closest("li").dataset.id);
  });
  document.addEventListener("click", ev => {
    const b = ev.target.closest(".entreguei, li[data-id] .marcar");
    if (!b) return;
    alternarEntregue(b.dataset.id || b.closest("li").dataset.id);
    desenhar();
  });
  $("#desfazer").addEventListener("click", () => { desfazer(); desenhar(); });
  $("#btn-hoje").addEventListener("click", () => { $("#painel-hoje").hidden = false; });
  $("#painel-hoje .fechar").addEventListener("click", () => { $("#painel-hoje").hidden = true; });
  $("#hoje-todas").addEventListener("click", () => { hojeTodas(); desenhar(); });
  $("#hoje-itens").addEventListener("change", ev => {
    const cx = ev.target.closest("input[data-id]");
    if (!cx) return;
    marcarHoje(cx.dataset.id, cx.checked, estado.opcionais.map(l => l.id));
    desenhar();
  });
  let dia = hoje();
  const virouDia = () => { if (hoje() !== dia) { dia = hoje(); desenhar(); } };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) virouDia(); });
  setInterval(virouDia, 60000);
}

async function iniciar() {
  try {
    D = await carregar();
  } catch (err) {
    document.querySelector("main").innerHTML = `<p class="vazio">Não consegui abrir a lista de lugares. Abra com internet uma vez.<br><small>${esc(err.message)}</small></p>`;
    return;
  }
  mapa = criarMapa($("#mapa"), id => { if (id !== "estacionamento" && $("#barra-arrastar").hidden) abrirFicha(id); });
  ligar();
  desenhar();
  mapa.seguirGps();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => { /* sem SW: só não funciona sem rede */ });
  window.rota.pronta = true;
}

window.rota = {
  pronta: false,
  ordemAtual: () => estado.ordem.map(l => l.id),
  proxima: () => estado.proxima?.id ?? null,
  links: () => estado.links,
  pinos: () => mapa.pinos(),
  pontoNaTela: (lat, lon) => mapa.pontoNaTela(lat, lon),
  redesenhar: () => desenhar(),
};
iniciar();

// Carrega lugares.json e aplica por cima os ajustes guardados no celular (pinos arrastados, estacionamento).
// Um ajuste guarda a coordenada do json sobre a qual foi feito (base). Se o json mudou desde então (o Claude fixou
// o ajuste ou corrigiu o ponto de outro jeito), o ajuste velho sai sozinho: o json corrigido manda.
import { lerAjustes, apagarAjuste } from "./guardado.js";
import { distancia } from "./ordem.js";

const ok = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lon);
const perto = (a, b) => distancia(a, b) < 2;

/** O ajuste ainda vale sobre esta coordenada do json? Sem base (formato antigo) = vale. */
function vale(ajuste, doJson) {
  if (!ok(ajuste)) return false;
  if (perto(ajuste, doJson)) return false; // já está no json
  return !ok(ajuste.base) || perto(ajuste.base, doJson);
}

export async function carregar() {
  const r = await fetch("lugares.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("não consegui ler lugares.json (" + r.status + ")");
  const d = await r.json();
  const aj = lerAjustes();
  const lugares = d.lugares.map(l => {
    const original = { lat: l.lat, lon: l.lon };
    const p = aj.pinos[l.id];
    if (p && !vale(p, original)) { apagarAjuste("pino", l.id); return { ...l, original }; }
    return p ? { ...l, lat: p.lat, lon: p.lon, ajustado: true, original } : { ...l, original };
  });
  const origEstac = { lat: d.estacionamento.lat, lon: d.estacionamento.lon };
  let ajEstac = aj.estac;
  if (ajEstac && !vale(ajEstac, origEstac)) { apagarAjuste("estac"); ajEstac = null; }
  const estac = { id: "estacionamento", ...d.estacionamento, original: origEstac, movido: !!ajEstac };
  if (ajEstac) Object.assign(estac, { lat: ajEstac.lat, lon: ajEstac.lon, nota: ajEstac.nota || estac.nota });
  return { versao: d.versao, inicio: d.inicio, lugares, estac, matriz: d.matriz, notas: aj.notas };
}

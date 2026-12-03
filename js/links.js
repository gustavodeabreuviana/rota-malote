// Links do Google Maps (sem chave de API). O Google é quem guia curva a curva e respeita a mão das ruas.

const BASE = "https://www.google.com/maps/dir/?api=1";
const ponto = l => `${l.lat.toFixed(6)},${l.lon.toFixed(6)}`;

function montar(origem, destino, meio) {
  const p = new URLSearchParams({ origin: ponto(origem), destination: ponto(destino), travelmode: "driving" });
  if (meio.length) p.set("waypoints", meio.map(ponto).join("|"));
  return BASE + "&" + p.toString().replace(/%2C/g, ",");
}

/**
 * Rota inteira: início -> paradas de carro -> (estacionamento do centro) -> início.
 * O Google aceita até 9 paradas no meio (3 em navegador de celular): passou disso, vira links encadeados,
 * divididos por igual, e o destino de um é a origem do seguinte. Nada a fazer = [].
 */
export function linkRota(inicio, paradasCarro, estac, temCentro, maxParadas = 9) {
  const paradas = temCentro ? [...paradasCarro, estac] : [...paradasCarro];
  if (!paradas.length) return [];
  const pts = [inicio, ...paradas, inicio];
  const trechos = pts.length - 1;
  const partes = Math.ceil(trechos / (maxParadas + 1));
  const links = [];
  let i = 0;
  for (let k = 0; k < partes; k++) {
    const j = i + Math.ceil((trechos - i) / (partes - k));
    links.push(montar(pts[i], pts[j], pts.slice(i + 1, j)));
    i = j;
  }
  return links;
}

/** Só até este lugar, saindo de onde o celular está (sem origin o Google usa a posição do aparelho).
 *  modo: "driving" (carro) ou "walking" (centro, depois de estacionar). */
export function linkIr(lugar, modo = "driving") {
  const p = new URLSearchParams({ destination: ponto(lugar), travelmode: modo });
  return BASE + "&" + p.toString().replace(/%2C/g, ",");
}

/** Street View no ponto do lugar, para ver a fachada. */
export function linkFachada(lugar) {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ponto(lugar)}`;
}

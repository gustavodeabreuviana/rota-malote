// Ordem das paradas. Tudo roda no celular, sem internet, em cima da matriz gravada no lugares.json.

const RAIO_TERRA = 6371000;

/** Distância em linha reta, em metros (haversine). */
export function distancia(a, b) {
  const rad = x => (x * Math.PI) / 180;
  const dp = rad(b.lat - a.lat), dl = rad(b.lon - a.lon);
  const h = Math.sin(dp / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dl / 2) ** 2;
  return 2 * RAIO_TERRA * Math.asin(Math.sqrt(h));
}

/** Tempo de carro estimado (s) para um ponto que não está na matriz: linha reta × 1,4 a 25 km/h. */
export function tempoAproximado(a, b) {
  return (distancia(a, b) * 1.4) / (25 / 3.6);
}

/** Turismo vai de carro se a caminhada do estacionamento passar de ~600 m (linha reta × 1,3). */
export function grupoDoTurismo(turismo, estac) {
  return distancia(turismo, estac) * 1.3 > 600 ? "longe" : "centro";
}

/**
 * Melhor caminho início -> todas as paradas -> fim (Held-Karp, exato). custo(i, j) com i, j índices de `pontos`
 * (0 = início, n+1 = fim). Devolve os índices das paradas na ordem e a soma.
 */
function heldKarp(n, custo) {
  if (n === 0) return { seq: [], total: custo(0, 1) };
  const cheio = (1 << n) - 1;
  const dp = new Float64Array((1 << n) * n).fill(Infinity);
  const de = new Int8Array((1 << n) * n).fill(-1);
  for (let j = 0; j < n; j++) dp[(1 << j) * n + j] = custo(0, j + 1);
  for (let m = 1; m <= cheio; m++) {
    for (let j = 0; j < n; j++) {
      const v = dp[m * n + j];
      if (!(m & (1 << j)) || v === Infinity) continue;
      for (let k = 0; k < n; k++) {
        if (m & (1 << k)) continue;
        const m2 = m | (1 << k), c = v + custo(j + 1, k + 1);
        if (c < dp[m2 * n + k]) { dp[m2 * n + k] = c; de[m2 * n + k] = j; }
      }
    }
  }
  let fimJ = 0, total = Infinity;
  for (let j = 0; j < n; j++) {
    const c = dp[cheio * n + j] + custo(j + 1, n + 1);
    if (c < total) { total = c; fimJ = j; }
  }
  const seq = [];
  for (let m = cheio, j = fimJ; j >= 0; ) {
    seq.push(j);
    const ant = de[m * n + j];
    m &= ~(1 << j);
    j = ant;
  }
  return { seq: seq.reverse(), total };
}

/**
 * Ordem de carro com a matriz de tempos (s). `extra(a, b)` opcional dá o tempo para id fora da matriz
 * (estacionamento movido no celular). Devolve {ordem: ids sem início/fim, seg}.
 */
export function melhorOrdem(ids, matriz, inicio, fim, extra) {
  const pontos = [inicio, ...ids, fim];
  const idx = pontos.map(id => matriz.ids.indexOf(id));
  const custo = (i, j) => {
    if (idx[i] >= 0 && idx[j] >= 0) return matriz.seg[idx[i]][idx[j]];
    if (extra) return extra(pontos[i], pontos[j]);
    throw new Error("sem tempo para " + pontos[i] + " -> " + pontos[j]);
  };
  const { seq, total } = heldKarp(ids.length, custo);
  return { ordem: seq.map(k => ids[k]), seg: Math.round(total) };
}

/** Caminhada a pé que sai do estacionamento e volta a ele, pela menor distância em linha reta. */
export function ordemAPe(lugares, estac) {
  const pontos = [estac, ...lugares, estac];
  const { seq } = heldKarp(lugares.length, (i, j) => distancia(pontos[i], pontos[j]));
  return seq.map(k => lugares[k]);
}

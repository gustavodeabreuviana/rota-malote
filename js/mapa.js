// Mapa de fundo (OpenStreetMap, sem chave) só com os pinos dos departamentos e o número da ordem.
// Não desenha caminho nenhum: quem guia é o Google Maps.
const L = window.L;

export function criarMapa(elemento, aoTocarPino) {
  const mapa = L.map(elemento, { zoomControl: true, attributionControl: true, tap: true });
  const fundo = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  }).addTo(mapa);
  const aviso = document.getElementById("aviso-mapa");
  let erros = 0;
  fundo.on("tileerror", () => { if (++erros >= 3 && aviso) aviso.hidden = false; });
  fundo.on("tileload", () => { erros = 0; if (aviso) aviso.hidden = true; });

  const camada = L.layerGroup().addTo(mapa);
  const pinos = new Map();
  let voce = null, enquadrado = false;

  function desenhar(itens) {
    // itens: [{id, lat, lon, rotulo, classe, titulo}]
    camada.clearLayers();
    pinos.clear();
    for (const it of itens) {
      const icone = L.divIcon({
        className: "pino " + (it.classe || ""),
        html: `<span>${it.rotulo ?? ""}</span>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      const m = L.marker([it.lat, it.lon], { icon: icone, title: it.titulo, keyboard: true, riseOnHover: true });
      m.on("click", () => aoTocarPino && aoTocarPino(it.id));
      m.addTo(camada);
      pinos.set(it.id, m);
    }
    if (!enquadrado && itens.length) {
      mapa.fitBounds(L.latLngBounds(itens.map(i => [i.lat, i.lon])), { padding: [24, 24] });
      enquadrado = true;
    }
  }

  function seguirGps() {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.watchPosition(
      p => {
        const ll = [p.coords.latitude, p.coords.longitude];
        if (!voce) {
          voce = L.marker(ll, {
            icon: L.divIcon({ className: "voce-esta-aqui", iconSize: [22, 22], iconAnchor: [11, 11] }),
            title: "Você está aqui", interactive: false, zIndexOffset: 1000,
          }).addTo(mapa);
        } else voce.setLatLng(ll);
      },
      () => { /* GPS negado ou sem sinal: segue sem o "você está aqui" */ },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  }

  /** Deixa só este pino arrastável; aoSoltar(lat, lon) a cada soltada. */
  function arrastar(id, aoSoltar) {
    const m = pinos.get(id);
    if (!m) return;
    mapa.setView(m.getLatLng(), Math.max(mapa.getZoom(), 18));
    m.dragging.enable();
    m.on("dragend", () => { const p = m.getLatLng(); aoSoltar(p.lat, p.lng); });
  }

  /** Próximo toque no mapa chama aoTocar(lat, lon). Devolve função que cancela. */
  function escolherPonto(aoTocar) {
    const f = e => aoTocar(e.latlng.lat, e.latlng.lng);
    mapa.once("click", f);
    return () => mapa.off("click", f);
  }

  /** Posição na página (px) de um ponto do mapa (para os testes tocarem nele). */
  function pontoNaTela(lat, lon) {
    elemento.scrollIntoView({ block: "center" });
    const p = mapa.latLngToContainerPoint([lat, lon]);
    const b = elemento.getBoundingClientRect();
    return [b.x + p.x, b.y + p.y];
  }

  return { mapa, desenhar, seguirGps, arrastar, escolherPonto, pontoNaTela,
           pinos: () => [...pinos.keys()], pino: id => pinos.get(id) };
}

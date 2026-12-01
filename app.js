const API = "https://open.er-api.com/v6/latest/BRL";
const CACHE_MS = 60 * 60 * 1000; // 1h
const MOEDAS = {
  USD: { logo: "US", titulo: "Stake em dólar", sub: "Suas unidades em dólares americanos.", rotulo: "EM DÓLARES",
         fmt: v => "US$ " + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) },
  ARS: { logo: "AR", titulo: "Stake em pesos", sub: "Suas unidades em pesos argentinos.", rotulo: "EM PESOS ARGENTINOS",
         fmt: v => "ARS " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
};
const $ = id => document.getElementById(id);
let estado = { moeda: "USD", unidades: "1", valorUnidade: "150" };
let taxas = null, dataTaxas = null;

const num = s => {
  const n = parseFloat(String(s || "").replace(/u/gi, "").replace(/\s/g, "").replace(",", "."));
  return isFinite(n) ? n : 0;
};
const brlFmt = v => "R$ " + v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const store = {
  get: k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const salvar = () => store.set("estado", estado);

function calcular() {
  const m = MOEDAS[estado.moeda];
  const brl = num(estado.unidades) * num(estado.valorUnidade);
  const taxa = taxas?.[estado.moeda];
  const dest = taxa ? brl * taxa : 0;
  $("brl").textContent = brlFmt(brl);
  $("dest").textContent = taxa ? m.fmt(dest) : "—";
  $("brl").dataset.raw = brl.toFixed(2);
  $("dest").dataset.raw = taxa ? dest.toFixed(2) : "";
}

function render() {
  const m = MOEDAS[estado.moeda];
  $("logo").textContent = m.logo; $("titulo").textContent = m.titulo;
  $("subtitulo").textContent = m.sub; $("rotuloDest").textContent = m.rotulo;
  document.querySelectorAll(".tab").forEach(b => b.classList.toggle("ativo", b.dataset.moeda === estado.moeda));
  const taxa = taxas?.[estado.moeda];
  $("taxa").textContent = taxa ? `R$ 1 = ${estado.moeda} ${taxa.toLocaleString("pt-BR", { maximumFractionDigits: 6 })}` : "Sem cotação";
  $("dataCotacao").textContent = dataTaxas
    ? "Cotação de " + new Date(dataTaxas).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }) + " (Brasília)" : "";
  calcular();
}

async function buscar(forcar = false) {
  const cache = store.get("cache");
  if (cache) { taxas = cache.taxas; dataTaxas = cache.data; render(); }
  if (!forcar && cache && Date.now() - cache.buscado < CACHE_MS) { $("status").textContent = ""; return; }
  $("status").textContent = "Verificando atualização…"; $("atualizar").disabled = true;
  try {
    const r = await fetch(API); const j = await r.json();
    if (j.result !== "success") throw new Error();
    taxas = { USD: j.rates.USD, ARS: j.rates.ARS };
    dataTaxas = j.time_last_update_unix * 1000;
    store.set("cache", { taxas, data: dataTaxas, buscado: Date.now() });
    $("status").textContent = "";
  } catch { $("status").textContent = cache ? "Falha ao atualizar — usando última cotação." : "Não foi possível obter a cotação."; }
  $("atualizar").disabled = false; render();
}

async function copiar(texto, botao) {
  if (!texto) return;
  try { await navigator.clipboard.writeText(texto); }
  catch { const t = document.createElement("textarea"); t.value = texto; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
  const t = botao.textContent; botao.textContent = "Copiado!"; setTimeout(() => botao.textContent = t, 1200);
}

document.addEventListener("DOMContentLoaded", async () => {
  const salvo = store.get("estado");
  if (salvo) estado = { ...estado, ...salvo };
  $("unidades").value = estado.unidades; $("valorUnidade").value = estado.valorUnidade;
  
  ["unidades", "valorUnidade"].forEach(id => $(id).addEventListener("input", e => { estado[id] = e.target.value; salvar(); calcular(); }));
  document.querySelectorAll(".tab").forEach(b => b.addEventListener("click", () => { estado.moeda = b.dataset.moeda; salvar(); render(); }));
  $("atualizar").addEventListener("click", () => buscar(true));
  $("copiarBrl").addEventListener("click", e => copiar($("brl").dataset.raw, e.target));
  $("copiarDest").addEventListener("click", e => copiar($("dest").dataset.raw, e.target));
  $("copiarTodos").addEventListener("click", e => copiar(`${$("brl").dataset.raw}\n${$("dest").dataset.raw}`, e.target));
  render(); buscar();
});

document.addEventListener("visibilitychange", () => { if (!document.hidden) buscar(); });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

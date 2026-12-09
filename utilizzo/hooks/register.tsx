// Pannello «Utilizzo» accanto alla chat: limiti delle 5 ore e settimanale, memoria della sessione, sessioni al lavoro,
// ferme o bloccate, messaggi e token (in totale, per chat, per richiesta) e un grafico a barre blu, una per giorno, del
// mese scelto. I numeri delle chat li conta strumenti/conta.js dai file delle conversazioni su questo PC (solo numeri).
import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { Altri, Api, Dati, Limite, Memoria, Prezzo, Ripiego, Scelta, SpesaApprovata, SpesaInAttesa } from '../types'
import { MISURE, valoreMisura } from './misure'
import { LOGO_QR_YOUPPY } from './youppy-firma'
import { TESTI, TESTI_ALTRI, TESTI_API, TESTI_BOX, TESTI_RIPIEGO, TESTI_SPESA, TESTI_TETTO, TESTI_TETTO_CONSOLE, codiceLingua, linguaNota, type Lingua } from './testi'
import { SALDO_URL, TETTO_CONSOLE_URL, TETTI_CONSOLE, spesaMeseUtc, spesoSuCrediti, statoTetto, tettoConsoleValido, finitiSecondoAnthropic, leggiSegno, segnoDopoLavoro, stimaSaldo, testoLimiti, type SegnoFiniti, modoTetto, aggiungiACoda, budgetRipiego, daYannisOrigine, dividiCoda, leggiCoda, statoRimasto, testoDaCoda, deveRipiegare, eErroreCredito, eErroreLimite, limiteFino, limitiSalvati, scriviSeCambia, attendiQuiete, nonDeviare, pesoDi, pianoMassimo, uniscFinestre } from './ripiego'

// lingua del pannello: impostazione "language" di Claude Code, poi lingua del computer, altrimenti inglese
let T = TESTI.en
async function rilevaLingua($: any): Promise<Lingua> {
  try {
    const righe: any[] = await $.config.list()
    const r = righe.find(x => /^(language|preferredLanguage)$/i.test(String(x.key)))
    const v = r && r.value ? String(r.value) : ''
    const l = v && !/default|predefin|auto/i.test(v) ? linguaNota(v) : null
    if (l) return l
  } catch (e) { /* si prova con la lingua del computer */ }
  try { const l = linguaNota(Intl.DateTimeFormat().resolvedOptions().locale); if (l && l !== 'en') return l } catch (e) { /* niente Intl qui */ }
  try {
    const r = await $.process.run(['node', '-e', 'process.stdout.write(Intl.DateTimeFormat().resolvedOptions().locale)'], { timeoutMs: 10000 })
    if (r.exitCode === 0 && r.stdout) return codiceLingua(r.stdout)
  } catch (e) { /* inglese */ }
  return 'en'
}

const PANNELLO = 'utilizzo'

// 0.9.19: pulsanti disegnati dal pannello (pulsante.tsx) al posto di quelli dell'app, che mettono il testo 2–3 px
// sotto il centro. Ogni disegno registra qui le azioni; il clic arriva come messaggio { premi: id }.
const azioniPulsanti = new Map<string, (e: any) => unknown>()
function pulsanteDelPannello(Client: any, BottoneApp: any, Box: any) {
  return (q: any) => {
    // 0.9.27: `stretto` = pulsante largo quanto la sua scritta, con mezzo spazio ai lati (solo per i pulsanti disegnati dal pannello)
    const { stretto, nome, ...p } = q
    if (!Client || p.plain) return BottoneApp(p)
    const id = String(nome ?? p.key ?? p.label ?? '')
    if (p.onPress) azioniPulsanti.set(id, p.onPress)
    const fondo = p.variant === 'primary' ? '#2563eb' : '#3a3a3a', sopra = p.variant === 'primary' ? '#3b82f6' : '#4a4a4a'
    // bordo sottile e sfondo qui (nel disegno del pannello il bordo è una linea, nel modulo sarebbe una riga intera)
    return Box({ key: `pb-${id}`, alignSelf: 'flex-start', flexShrink: 0, ...(p.minWidth ? { minWidth: p.minWidth, justifyContent: 'center' } : {}), borderStyle: 'bold', borderColor: fondo, backgroundColor: fondo, paddingX: stretto ? 0.5 : 1, paddingTop: 0, paddingBottom: 0.17,   // il corpo delle lettere stava 3 px sotto il centro: un piccolo spazio sotto lo alza
      hover: { backgroundColor: sopra, borderColor: sopra },
      children: [Client({ key: `p-${id}`, module: './pulsante.tsx', props: { id, testo: String(p.label ?? ''), spento: !!p.dimColor } })] })
  }
}
// 0.9.37: interruttore a levetta come quelli delle impostazioni di Claude Code: una pillola arrotondata grigia (spento)
// o colorata (acceso) con dentro un pallino bianco a sinistra o a destra. Disegnato in SVG (l'SVG funziona qui in register,
// non dentro i moduli client), con sopra uno strato Box invisibile e cliccabile (clic.tsx) come fa la griglia del menu.
function levettaSvg(on: boolean, coloreOn?: string): string {
  const traccia = on ? (coloreOn ?? '#3b82f6') : '#52525b'
  const cx = on ? 21 : 7
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 16" width="28" height="16"><rect x="0" y="0" width="28" height="16" rx="8" fill="${traccia}"/><circle cx="${cx}" cy="8" r="6" fill="#ffffff"/></svg>`
}
function casellaDelPannello(Client: any, Text: any, Box: any, Svg?: any) {
  return (q: { id: string; etichetta: string; spuntato: boolean; onPress: () => void; coloreOn?: string }) => {
    azioniPulsanti.set(q.id, q.onPress)
    const on = q.spuntato
    const traccia = on ? (q.coloreOn ?? '#3b82f6') : '#52525b'
    const lev = (Svg && Client && !senzaClic)
      ? Box({ key: `lev-${q.id}`, position: 'relative', flexShrink: 0, children: [
          Svg({ source: levettaSvg(on, q.coloreOn), alt: on ? 'acceso' : 'spento', width: 28, height: 16 }),
          Box({ key: `lo-${q.id}`, position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, children: [
            Client({ key: `lc-${q.id}`, module: './clic.tsx', width: '100%', height: '100%', props: { id: q.id } }),
          ] }),
        ] })
      : (Client ? Client({ key: `cq-${q.id}`, module: './pulsante.tsx', props: { id: q.id, testo: on ? '◉' : '◯', colore: traccia } })
               : Text({ color: traccia, children: [on ? '◉' : '◯'] }))
    return Box({ key: `cas-${q.id}`, flexDirection: 'row', alignItems: 'center', gap: 1, flexShrink: 0, children: [
      lev,
      Text({ children: [q.etichetta] }),
    ] })
  }
}
// compressione automatica: alla fine di una risposta, se la memoria della chat supera questa soglia
const SOGLIA = 40
let senzaClic = false
// il contatore (strumenti/conta.js) viaggia dentro il modulo e gira con `node -e`: così funziona in qualsiasi cartella
const CONTA_JS = "// Conta messaggi e token di tutte le conversazioni di Claude Code salvate su questo PC (~/.claude/projects).\n// Legge solo i numeri: messaggi dell'utente, token di ogni risposta, data e titolo della chat. Nessun testo esce da qui.\n// Legge ogni file una volta sola e poi solo le righe nuove (cache in ~/.claude/utilizzo-cache.json).\n// Uscita (stdout): JSON { aggiornato, totali, sessioni: [...], giorni: { \"2026-10-23\": { token, messaggi } } }\n'use strict';\nconst fs = require('fs'), path = require('path'), os = require('os');\nconst RADICE = path.join(os.homedir(), '.claude', 'projects');\nconst CACHE = path.join(os.homedir(), '.claude', 'utilizzo-cache.json');\nconst VERSIONE = 5;   // 5: anche i token scritti dalla persona (stima dalla lunghezza dei suoi messaggi)\n\nlet cache = { v: VERSIONE, file: {}, sessioni: {} };\ntry { const c = JSON.parse(fs.readFileSync(CACHE, 'utf8')); if (c.v === VERSIONE) cache = c; } catch (e) {}\n\nfunction fileJsonl(dir, out = []) {\n  let voci; try { voci = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }\n  for (const v of voci) {\n    const p = path.join(dir, v.name);\n    if (v.isDirectory()) fileJsonl(p, out);\n    else if (v.name.endsWith('.jsonl')) out.push(p);\n  }\n  return out;\n}\nconst giorno = ts => { const d = new Date(ts); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };\nfunction sessione(id) {\n  return cache.sessioni[id] || (cache.sessioni[id] = { messaggi: 0, richieste: 0, token: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0, titolo: '', progetto: '', primo: 0, ultimo: 0, giorni: {}, bloccata: false });\n}\n// un messaggio scritto dalla persona (non i risultati degli strumenti, non gli avvisi del sistema)\nfunction testoUtente(m) {\n  if (!m || m.role !== 'user') return null;\n  if (typeof m.content === 'string') return m.content;\n  if (!Array.isArray(m.content) || m.content.some(b => b && b.type === 'tool_result')) return null;\n  const t = m.content.find(b => b && b.type === 'text');\n  return t ? t.text : null;\n}\n\n// righe complete dalla posizione `da` alla fine del file, lette a pezzi di 4 MB: in memoria c'\u00e8 una riga alla volta,\n// cos\u00ec funzionano anche le chat enormi. `righe` si scorre una volta sola; `nuovoInizio` si legge dopo il ciclo.\n// Una riga sola pi\u00f9 lunga di RIGA_MAX si salta.\nconst PEZZO = 4 * 1024 * 1024, RIGA_MAX = 128 * 1024 * 1024;\nfunction leggiRighe(file, da) {\n  const fd = fs.openSync(file, 'r');\n  let dim;\n  try { dim = fs.fstatSync(fd).size; } catch (e) { fs.closeSync(fd); throw e; }\n  let nuovoInizio = da;\n  function* righe() {\n    try {\n      const buf = Buffer.alloc(Math.min(PEZZO, Math.max(1, dim - da)));\n      let pos = da, pezzi = [], lungo = 0, salta = false;\n      while (pos < dim) {\n        const n = fs.readSync(fd, buf, 0, Math.min(buf.length, dim - pos), pos);\n        if (!n) break;\n        const c = buf.subarray(0, n);\n        let a = 0;\n        for (let i = c.indexOf(10); i !== -1; i = c.indexOf(10, a)) {\n          let riga = null;\n          if (!salta) riga = pezzi.length ? Buffer.concat([...pezzi, c.subarray(a, i)]).toString('utf8') : c.toString('utf8', a, i);\n          pezzi = []; lungo = 0; salta = false; a = i + 1;\n          nuovoInizio = pos + a;\n          if (riga !== null) yield riga;\n        }\n        if (a < n && !salta) {   // inizio di una riga che continua nel pezzo dopo\n          lungo += n - a;\n          if (lungo > RIGA_MAX) { pezzi = []; lungo = 0; salta = true; }\n          else pezzi.push(Buffer.from(c.subarray(a)));\n        }\n        pos += n;\n      }\n    } catch (e) { /* errore di lettura: ci si ferma all'ultima riga intera e si riprende la volta dopo */ }\n    finally { fs.closeSync(fd); }\n  }\n  return { righe: righe(), get nuovoInizio() { return nuovoInizio; } };\n}\n\nconst ora = Date.now(), visti = new Set();\nfor (const file of fileJsonl(RADICE)) {\n  visti.add(file);\n  let st; try { st = fs.statSync(file); } catch (e) { continue; }\n  const f = cache.file[file] || (cache.file[file] = { inizio: 0, richieste: [], mtime: 0 });\n  f.mtime = st.mtimeMs;\n  if (st.size < f.inizio) { f.inizio = 0; f.richieste = []; }   // file riscritto: si ricomincia\n  if (st.size === f.inizio) continue;\n  const secondario = file.includes(`${path.sep}subagents${path.sep}`);\n  const giaContate = new Set(f.richieste);\n  let letto; try { letto = leggiRighe(file, f.inizio); } catch (e) { continue; }\n  for (const r of letto.righe) {\n    if (!r) continue;\n    let j; try { j = JSON.parse(r); } catch (e) { continue; }\n    if (!j.sessionId) continue;\n    const s = sessione(j.sessionId);\n    if (!s.progetto) s.progetto = path.basename(secondario ? path.dirname(path.dirname(path.dirname(file))) : path.dirname(file));\n    if (j.type === 'custom-title' && j.customTitle) { s.titolo = j.customTitle; continue; }\n    const ts = j.timestamp ? Date.parse(j.timestamp) : NaN;\n    if (!isNaN(ts)) { if (!s.primo || ts < s.primo) s.primo = ts; if (ts > s.ultimo) s.ultimo = ts; }\n    if (j.type === 'assistant' && j.message && j.message.usage) {\n      const id = j.requestId || j.message.id;\n      if (id && giaContate.has(id)) continue;   // la stessa risposta \u00e8 scritta su pi\u00f9 righe\n      if (id) { giaContate.add(id); f.richieste.push(id); }\n      const u = j.message.usage, tot = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);\n      s.richieste++; s.token += tot; s.input += u.input_tokens || 0; s.output += u.output_tokens || 0;\n      s.cacheScritta += u.cache_creation_input_tokens || 0; s.cacheLetta += u.cache_read_input_tokens || 0;\n      if (!isNaN(ts)) {\n        const g = s.giorni[giorno(ts)] || (s.giorni[giorno(ts)] = [0, 0, 0, 0, 0, 0, 0]);\n        g[0] += tot; g[2] = (g[2] || 0) + 1; g[3] = (g[3] || 0) + (u.input_tokens || 0); g[4] = (g[4] || 0) + (u.output_tokens || 0);\n        g[5] = (g[5] || 0) + (u.cache_creation_input_tokens || 0); g[6] = (g[6] || 0) + (u.cache_read_input_tokens || 0);\n      }\n      s.bloccata = false;\n      if (f.richieste.length > 50000) f.richieste = f.richieste.slice(-20000);\n    } else if (j.type === 'assistant' && j.isApiErrorMessage) {\n      const t = JSON.stringify(j.message || '').toLowerCase();\n      s.bloccata = /limit|limite|quota|rate/.test(t);\n    } else if (!secondario && j.type === 'user' && !j.isMeta && !j.isCompactSummary) {\n      const t = testoUtente(j.message);\n      if (t == null || /^\\s*</.test(t)) continue;   // avvisi e comandi interni, non messaggi della persona\n      s.messaggi++;\n      const stima = Math.ceil(t.length / 4);   // ~4 caratteri per token: si conta solo la lunghezza, il testo non si salva\n      s.scritti = (s.scritti || 0) + stima;\n      if (!s.titolo && !s.primoTesto) s.primoTesto = t.replace(/\\s+/g, ' ').slice(0, 60);\n      if (!isNaN(ts)) { const g = s.giorni[giorno(ts)] || (s.giorni[giorno(ts)] = [0, 0, 0, 0, 0, 0, 0, 0]); g[1]++; g[7] = (g[7] || 0) + stima; }\n    }\n  }\n  f.inizio = letto.nuovoInizio;   // si conosce solo dopo aver letto le righe\n}\nfor (const k of Object.keys(cache.file)) if (!visti.has(k)) delete cache.file[k];\ntry { fs.writeFileSync(CACHE, JSON.stringify(cache)); } catch (e) {}\n\n// ---- riepilogo ----\nconst ultimoFile = {};\nfor (const [p, f] of Object.entries(cache.file)) { const id = path.basename(p, '.jsonl'); ultimoFile[id] = Math.max(ultimoFile[id] || 0, f.mtime); }\n// per ogni mese \"2026-10\": [token, messaggi, richieste] della chat\nfunction perMese(g) { const m = {}; for (const [k, v] of Object.entries(g)) { const x = m[k.slice(0, 7)] || (m[k.slice(0, 7)] = [0, 0, 0]); x[0] += v[0] || 0; x[1] += v[1] || 0; x[2] += v[2] || 0; } return m; }\nconst totali = { messaggi: 0, richieste: 0, token: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0, sessioni: 0 };\nconst giorni = {}, sessioni = [];\nfor (const [id, s] of Object.entries(cache.sessioni)) {\n  if (!s.richieste && !s.messaggi) continue;\n  for (const k of ['messaggi', 'richieste', 'token', 'input', 'output', 'cacheScritta', 'cacheLetta', 'scritti']) totali[k] += s[k] || 0;\n  totali.sessioni++;\n  for (const [g, v] of Object.entries(s.giorni)) {\n    const x = giorni[g] || (giorni[g] = { token: 0, messaggi: 0, richieste: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0 });\n    x.token += v[0] || 0; x.messaggi += v[1] || 0; x.richieste += v[2] || 0; x.input += v[3] || 0; x.output += v[4] || 0; x.cacheScritta += v[5] || 0; x.cacheLetta += v[6] || 0; x.scritti += v[7] || 0;\n  }\n  const attivita = Math.max(s.ultimo, ultimoFile[id] || 0);\n  const stato = ora - attivita < 120000 ? 'al lavoro' : s.bloccata ? 'bloccata' : 'ferma';\n  sessioni.push({ id, titolo: s.titolo || s.primoTesto || 'Senza titolo', progetto: s.progetto.replace(/^C--Users-[^-]+-(Documents-)?/, '').replace(/-/g, ' '),\n    messaggi: s.messaggi, richieste: s.richieste, token: s.token, u: [s.input || 0, s.output || 0, s.cacheScritta || 0, s.cacheLetta || 0], ultimo: attivita, stato, mesi: perMese(s.giorni), giorni: Object.fromEntries(Object.entries(s.giorni).map(([k, v]) => [k, [v[0] || 0, v[1] || 0, v[2] || 0]])) });\n}\nsessioni.sort((a, b) => b.ultimo - a.ultimo);\nprocess.stdout.write(JSON.stringify({ aggiornato: ora, totali, sessioni, giorni }));\n"
// i crediti API (strumenti/api.js), anche loro dentro il modulo
const API_JS = "// Crediti API per il pannello \u00abUtilizzo\u00bb (facoltativo): legge ~/.claude/utilizzo-api/config.json (crediti, scadenze, prezzi)\n// e, se c'\u00e8, uso.jsonl (una riga per lavoro: { data, titolo, modello, costo }). Solo numeri. Senza config.json la sezione non compare.\n// Uscita (stdout): JSON { crediti, speso, lavori, prezzi, ricarica, chiave, agente, auto, soglia, scelta, perModello, risparmio, ultimi, tettoConsole, righe }\n'use strict';\nconst fs = require('fs'), path = require('path'), os = require('os');\nconst CARTELLA = path.join(os.homedir(), '.claude', 'utilizzo-api');\nlet config = { crediti: [], prezzi_per_milione: {}, ricarica: 'https://console.anthropic.com/settings/billing' };\nlet presente = false;\ntry { config = { ...config, ...JSON.parse(fs.readFileSync(path.join(CARTELLA, 'config.json'), 'utf8')) }; presente = true; } catch (e) {}\nconst lavori = [];\ntry {\n  for (const r of fs.readFileSync(path.join(CARTELLA, 'uso.jsonl'), 'utf8').split('\\n')) {\n    if (!r.trim()) continue;\n    try {\n      const j = JSON.parse(r)\n      lavori.push({ data: j.data, titolo: j.titolo, modello: j.modello, costo: Number(j.costo) || 0, minuti: j.minuti, esito: j.esito, livello: j.livello,\n        u: [Number(j.entrata) || 0, Number(j.uscita) || 0, Number(j.cache_scritta) || 0, Number(j.cache_letta) || 0] });\n    } catch (e) {}\n  }\n} catch (e) {}\nconst speso = lavori.reduce((s, l) => s + l.costo, 0);\n// passaggio automatico ai crediti API (hooks/register.tsx): serve l'aiutante agente.py e il file della chiave.\n// Della chiave si guarda solo che il file esista e non sia vuoto: non si legge mai.\nconst dim = f => { try { return fs.statSync(path.join(CARTELLA, f)).size; } catch (e) { return 0; } };\nconst agente = dim('agente.py') > 0 ? path.join(CARTELLA, 'agente.py') : '';\nconst auto = config.passaggio_api !== false, soglia = Number(config.soglia_piano) || 90;\n// scelta automatica del modello: lavori per modello e quanto si \u00e8 risparmiato rispetto a fare tutto con il modello di punta\nconst scelta = config.scelta_modello !== false;\n// tetto mensile della Console scelto dalla persona in config.json (tetto_console, dollari; 0 = nessuno). Non si legge dalla Console e non serve nessuna chiave.\nconst tettoConsole = Number(config.tetto_console) > 0 ? Number(config.tetto_console) : 0;\nconst punta = config.modello_punta || 'claude-opus-5-5', pp = (config.prezzi_per_milione || {})[punta];\nconst perModello = {};\nlet risparmio = 0;\nfor (const l of lavori) {\n  const m = perModello[l.modello] || (perModello[l.modello] = { lavori: 0, costo: 0 });\n  m.lavori++; m.costo += l.costo;\n  if (pp && l.modello !== punta && l.u.some(x => x > 0)) {\n    const comePunta = (l.u[0] * pp.entrata + l.u[1] * pp.uscita + l.u[2] * pp.cache_scritta + l.u[3] * pp.cache_letta) / 1e6;\n    risparmio += Math.max(0, comePunta - l.costo);\n  }\n}\nprocess.stdout.write(JSON.stringify({\n  crediti: config.crediti, speso, lavori: lavori.length, prezzi: config.prezzi_per_milione, ricarica: config.ricarica,\n  presente, chiave: dim('chiave.txt') > 10, agente, auto, soglia, scelta, perModello, risparmio,\n  tettoConsole, righe: lavori.map(l => ({ data: l.data, costo: l.costo })),\n  ultimi: lavori.slice(-5).reverse().map(({ u, ...x }) => x),\n}));\n"
// gli altri strumenti (Codex, Gemini, Qwen, Kimi…) e i prezzi di tutti i fornitori: generato da strumenti/genera-altri.js
const ALTRI_JS = "// Lettori degli altri strumenti (da vscode/src) e strumenti/altri.js, impacchettati da strumenti/genera-altri.js. Non modificare qui.\n'use strict';\nconst __m = {}, __c = {}, __req = require;\nfunction __r(n) {\n  if (!n.startsWith('./')) return __req(n);\n  n = n.slice(2).replace(/\\.js$/, '');\n  if (__c[n]) return __c[n].exports;\n  const module = { exports: {} }; __c[n] = module;\n  __m[n](module, module.exports, __r);\n  return module.exports;\n}\n__m[\"altri\"] = function (module, exports, require) {\n// Readers for Continue and Aider. Formats checked against the official source code only (not on real files).\n//   Continue  github.com/continuedev/continue core/data/log.ts: ~/.continue/dev_data/0.2.0/tokensGenerated.jsonl\n//             one line per model call { timestamp, model, provider, promptTokens, generatedTokens } (counted by Continue's own\n//             tokenizer; no cache, no session). chatInteraction.jsonl holds the chat text and is never opened.\n//   Aider     github.com/Aider-AI/aider io.py + base_coder.py: .aider.chat.history.md in each project (git root):\n//             \"# aider chat started at 2026-10-26 09:12:03\", \"> Model: <name> with \u2026\", \"#### <message>\",\n//             \"> Tokens: 12k sent, 2.3k cache write, 8.1k cache hit, 512 received.\" Numbers like 2.3k / 1235k.\n//             Aider has no global usage log by default, so only the open project folders (and the ones in the\n//             \"folders\" setting, separated by ;) are read.\n'use strict';\nconst fs = require('fs'), path = require('path');\nconst { giorno, leggiRighe, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\n\nconst VERSIONE = 1;\nconst nuovaSessione = (id, titolo, progetto, modello) => ({ id, titolo, progetto, modello, messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, ultimo: 0, bloccata: false, giorni: {} });\n\n// ---------- Continue ----------\n// no sessions in the file: one row per model in the list\nfunction leggiContinue(radice, cacheIn) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, inizio: 0, modelli: {} };\n  const file = path.join(radice, 'dev_data', '0.2.0', 'tokensGenerated.jsonl');\n  let st; try { st = fs.statSync(file); } catch (e) { return { cache, sessioni: [], limiti: [], avvisi: [] }; }\n  if (st.size < cache.inizio) { cache.inizio = 0; cache.modelli = {}; }\n  if (st.size > cache.inizio) {\n    const l = leggiRighe(file, cache.inizio);\n    for (const r of l.righe) {\n      let j; try { j = JSON.parse(r); } catch (e) { continue; }\n      if (!j || (j.eventName && j.eventName !== 'tokensGenerated')) continue;\n      const modello = String(j.model || '?').slice(0, 40);\n      const s = cache.modelli[modello] || (cache.modelli[modello] = nuovaSessione(`continue:${modello}`, modello, String(j.provider || ''), modello));\n      const ts = Date.parse(j.timestamp), g = isNaN(ts) ? null : giorno(ts);\n      if (!isNaN(ts) && ts > s.ultimo) s.ultimo = ts;\n      aggiungiRichiesta(s, g, Number(j.promptTokens) || 0, Number(j.generatedTokens) || 0, 0, 0);\n    }\n    cache.inizio = l.nuovoInizio;\n  }\n  return { cache, sessioni: Object.values(cache.modelli), limiti: [], avvisi: [] };\n}\n\n// ---------- Aider ----------\nconst numero = t => { const m = /^([\\d.]+)\\s*([kKmM]?)$/.exec(String(t).trim()); if (!m) return 0; return Math.round(parseFloat(m[1]) * (m[2].toLowerCase() === 'k' ? 1e3 : m[2].toLowerCase() === 'm' ? 1e6 : 1)); };\n\nfunction leggiAider(radice, cacheIn, extra) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, file: {} };\n  const cartelle = new Set(extra.progetti || []);\n  for (const c of String(radice || '').split(';').map(x => x.trim()).filter(Boolean)) cartelle.add(c);\n  const viste = new Set();\n  for (const c of cartelle) {\n    const file = path.join(c, '.aider.chat.history.md');\n    let st; try { st = fs.statSync(file); } catch (e) { continue; }\n    viste.add(file);\n    let f = cache.file[file];\n    if (!f || st.size < f.inizio) f = cache.file[file] = { inizio: 0, n: 0, sessioni: {}, attuale: '' };\n    if (st.size === f.inizio) continue;\n    const l = leggiRighe(file, f.inizio);\n    const progetto = path.basename(c.replace(/[\\\\/]+$/, ''));\n    for (const r of l.righe) {\n      const inizio = /^# aider chat started at (\\d{4})-(\\d{2})-(\\d{2}) (\\d{2}):(\\d{2}):(\\d{2})/.exec(r);\n      if (inizio) {\n        const ts = new Date(+inizio[1], +inizio[2] - 1, +inizio[3], +inizio[4], +inizio[5], +inizio[6]).getTime();   // local time, as Aider writes it\n        f.n++; f.attuale = `aider:${require('crypto').createHash('md5').update(file).digest('hex').slice(0, 10)}:${f.n}`;\n        f.sessioni[f.attuale] = Object.assign(nuovaSessione(f.attuale, '', progetto, ''), { ultimo: ts, inizio: ts });\n        continue;\n      }\n      const s = f.sessioni[f.attuale];\n      if (!s) continue;\n      const g = giorno(s.inizio);\n      const modello = /^> (?:Main model|Model): (\\S+)/.exec(r);\n      if (modello) { s.modello = modello[1].slice(0, 40); continue; }\n      if (/^#### /.test(r)) { aggiungiMessaggio(s, g, Math.ceil((r.length - 5) / 4)); continue; }\n      const tok = /Tokens: ([\\d.]+[kKmM]?) sent(?:, ([\\d.]+[kKmM]?) cache write)?(?:, ([\\d.]+[kKmM]?) cache hit)?, ([\\d.]+[kKmM]?) received/.exec(r);\n      if (tok) {\n        const inviati = numero(tok[1]), cw = tok[2] ? numero(tok[2]) : 0, cr = tok[3] ? numero(tok[3]) : 0;\n        // \"sent\" already contains the cache writes\n        aggiungiRichiesta(s, g, Math.max(0, inviati - cw), numero(tok[4]), cw, cr);\n      }\n    }\n    f.inizio = l.nuovoInizio;\n    f.mtime = st.mtimeMs;\n  }\n  for (const k of Object.keys(cache.file)) if (!viste.has(k)) delete cache.file[k];\n  const sessioni = [];\n  for (const f of Object.values(cache.file)) for (const s of Object.values(f.sessioni)) {\n    if (!s.richieste && !s.messaggi) continue;\n    const { inizio, ...resto } = s;\n    sessioni.push(resto);\n  }\n  return { cache, sessioni, limiti: [], avvisi: [] };\n}\n\nmodule.exports = { leggiContinue, leggiAider };\n\n};\n__m[\"codex\"] = function (module, exports, require) {\n// OpenAI Codex CLI reader: counts messages and tokens from ~/.codex/sessions/**/rollout-*.jsonl\r\n// (and archived_sessions/), including old rollouts that Codex compresses to .jsonl.zst.\r\n// Format checked against the official source code (github.com/openai/codex, codex-rs/history + protocol):\r\n//   every line is { \"timestamp\", \"type\", \"payload\" } with type\r\n//   - \"session_meta\"        payload { id, timestamp, cwd, ... }\r\n//   - \"turn_context\"        payload { model, cwd, ... }\r\n//   - \"token_usage_record\"  payload { response_id, usage: TokenUsage, ... }    (one per model reply, newer Codex)\r\n//   - \"event_msg\"           payload { type: \"token_count\", info: { total_token_usage, last_token_usage }, rate_limits }\r\n//                           payload { type: \"user_message\", message }           (only the length is used)\r\n//   TokenUsage = { input_tokens (includes cached_input_tokens), cached_input_tokens, cache_write_input_tokens?,\r\n//                  output_tokens (includes reasoning_output_tokens), reasoning_output_tokens, total_tokens }\r\n// Thread names come from ~/.codex/session_index.jsonl ({ id, thread_name, updated_at }) when present.\r\n'use strict';\r\nconst fs = require('fs'), path = require('path'), zlib = require('zlib');\r\nconst { giorno, leggiRighe, fileConFine, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\r\n\r\nconst VERSIONE = 1;\r\nconst vuota = () => ({ messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, giorni: {} });\r\n\r\nfunction leggiCodex(radice, cacheIn) {\r\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, file: {} };\r\n  const avvisi = [];\r\n  const zstd = typeof zlib.zstdDecompressSync === 'function';\r\n  const elenco = [...fileConFine(path.join(radice, 'sessions'), ['.jsonl', '.jsonl.zst']), ...fileConFine(path.join(radice, 'archived_sessions'), ['.jsonl', '.jsonl.zst'])]\r\n    .filter(p => path.basename(p).startsWith('rollout-'))\r\n    // oldest first (the name starts with the creation time), so an original thread is counted before its forks\r\n    .sort((a, b) => (path.basename(a) < path.basename(b) ? -1 : path.basename(a) > path.basename(b) ? 1 : 0));\r\n  const visti = new Set(elenco);\r\n  for (const k of Object.keys(cache.file)) if (!visti.has(k)) delete cache.file[k];\r\n  // replies already counted in any file (a forked thread copies the history of the original one)\r\n  const risposte = new Set();\r\n  for (const f of Object.values(cache.file)) for (const id of f.risposte || []) risposte.add(id);\r\n  let saltati = 0;\r\n\r\n  for (const file of elenco) {\r\n    let st; try { st = fs.statSync(file); } catch (e) { continue; }\r\n    const compresso = file.endsWith('.zst');\r\n    let f = cache.file[file];\r\n    const nuovo = () => ({ inizio: 0, dim: 0, mtime: 0, id: '', progetto: '', modello: '', primo: 0, ultimo: 0, rec: vuota(), tc: vuota(), msg: vuota(), totale: -1, risposte: [], limiti: null });\r\n    if (!f) f = cache.file[file] = nuovo();\r\n    if (compresso) {\r\n      if (f.dim === st.size && f.mtime === st.mtimeMs) continue;\r\n      if (!zstd) { saltati++; continue; }\r\n      for (const id of f.risposte) risposte.delete(id);\r\n      f = cache.file[file] = nuovo();\r\n    } else {\r\n      if (st.size < f.inizio) { for (const id of f.risposte) risposte.delete(id); f = cache.file[file] = nuovo(); }\r\n      if (st.size === f.inizio) { f.mtime = st.mtimeMs; continue; }\r\n    }\r\n    f.mtime = st.mtimeMs; f.dim = st.size;\r\n    let righe, letto = null;\r\n    try {\r\n      if (compresso) { righe = zlib.zstdDecompressSync(fs.readFileSync(file)).toString('utf8').split('\\n'); f.inizio = st.size; }\r\n      else { letto = leggiRighe(file, f.inizio); righe = letto.righe; }\r\n    } catch (e) { continue; }\r\n    if (!f.id) { const m = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(path.basename(file)); f.id = m ? m[1] : path.basename(file); }\r\n    for (const r of righe) {\r\n      if (!r) continue;\r\n      let j; try { j = JSON.parse(r); } catch (e) { continue; }\r\n      const p = j && j.payload;\r\n      if (!p || typeof j.type !== 'string') continue;\r\n      const ts = j.timestamp ? Date.parse(j.timestamp) : NaN;\r\n      const g = isNaN(ts) ? null : giorno(ts);\r\n      if (!isNaN(ts)) { if (!f.primo || ts < f.primo) f.primo = ts; if (ts > f.ultimo) f.ultimo = ts; }\r\n      if (j.type === 'session_meta') {\r\n        if (p.id && !f.metaId) f.metaId = String(p.id);\r\n        if (p.cwd && !f.progetto) f.progetto = path.basename(String(p.cwd).replace(/[\\\\/]+$/, ''));\r\n      } else if (j.type === 'turn_context') {\r\n        if (p.model) f.modello = String(p.model).slice(0, 40);\r\n        if (p.cwd && !f.progetto) f.progetto = path.basename(String(p.cwd).replace(/[\\\\/]+$/, ''));\r\n      } else if (j.type === 'token_usage_record' && p.usage) {\r\n        const id = p.response_id ? String(p.response_id) : '';\r\n        if (id && risposte.has(id)) continue;\r\n        if (id) { risposte.add(id); f.risposte.push(id); }\r\n        aggiungi(f.rec, g, p.usage);\r\n      } else if (j.type === 'event_msg' && p.type === 'token_count') {\r\n        if (p.rate_limits && !isNaN(ts)) f.limiti = { ts, primary: finestra(p.rate_limits.primary, ts), secondary: finestra(p.rate_limits.secondary, ts) };\r\n        const info = p.info;\r\n        if (!info || !info.last_token_usage) continue;\r\n        const tot = info.total_token_usage ? Number(info.total_token_usage.total_tokens) || 0 : -2;\r\n        if (tot === f.totale) continue;   // the same count is repeated when nothing new happened\r\n        f.totale = tot;\r\n        aggiungi(f.tc, g, info.last_token_usage);\r\n      } else if (j.type === 'event_msg' && p.type === 'user_message') {\r\n        if (p.kind && p.kind !== 'plain') continue;   // older Codex: instructions and environment context\r\n        const t = typeof p.message === 'string' ? p.message : '';\r\n        if (/^\\s*</.test(t)) continue;\r\n        aggiungiMessaggio(f.msg, g, Math.ceil(t.length / 4));   // only the length is used, the text is not kept\r\n      }\r\n    }\r\n    if (letto) f.inizio = letto.nuovoInizio;   // known only after the lines have been read\r\n  }\r\n  if (saltati) avvisi.push({ chiave: 'codexZst', n: saltati });\r\n\r\n  // thread names, if Codex saved any\r\n  const nomi = {};\r\n  try {\r\n    for (const r of fs.readFileSync(path.join(radice, 'session_index.jsonl'), 'utf8').split('\\n')) {\r\n      try { const j = JSON.parse(r); if (j && j.id && j.thread_name) nomi[j.id] = String(j.thread_name).slice(0, 80); } catch (e) { /* next line */ }\r\n    }\r\n  } catch (e) { /* no index */ }\r\n\r\n  const sessioni = [];\r\n  let limiti = null;\r\n  for (const f of Object.values(cache.file)) {\r\n    // newer Codex writes one record per reply; older Codex only the running token_count\r\n    const base = f.rec.richieste > 0 ? f.rec : f.tc;\r\n    if (!base.richieste && !f.msg.messaggi) continue;\r\n    const giorni = {};\r\n    for (const [k, v] of Object.entries(base.giorni)) giorni[k] = v.slice();\r\n    for (const [k, v] of Object.entries(f.msg.giorni)) { const x = giorni[k] || (giorni[k] = [0, 0, 0, 0, 0, 0, 0, 0]); x[1] += v[1]; x[7] += v[7]; }\r\n    const id = f.metaId || f.id;\r\n    const pieno = w => w && w.used_percent >= 100 && (!w.resets_at || w.resets_at * 1000 > Date.now());\r\n    sessioni.push({\r\n      id, fonte: 'codex', titolo: nomi[id] || nomi[f.id] || '', progetto: f.progetto || '', modello: f.modello || '',\r\n      messaggi: f.msg.messaggi, richieste: base.richieste, token: base.token, u: base.u.slice(), scritti: f.msg.scritti,\r\n      ultimo: Math.max(f.ultimo, f.mtime || 0), bloccata: !!(f.limiti && (pieno(f.limiti.primary) || pieno(f.limiti.secondary))), giorni,\r\n    });\r\n    if (f.limiti && (!limiti || f.limiti.ts > limiti.ts)) limiti = f.limiti;\r\n  }\r\n  const elencoLimiti = [];\r\n  if (limiti) for (const w of [limiti.primary, limiti.secondary]) if (w) elencoLimiti.push({ fonte: 'codex', minuti: w.window_minutes, percento: w.used_percent, azzera: w.resets_at ? w.resets_at * 1000 : 0, letto: limiti.ts });\r\n  return { cache, sessioni, limiti: elencoLimiti, avvisi };\r\n}\r\n\r\n// Codex TokenUsage \u2192 the four numbers used by the panel (new input, output, cache write, cache read)\r\nfunction aggiungi(s, g, u) {\r\n  const entrata = Number(u.input_tokens) || 0, letti = Number(u.cached_input_tokens) || 0, scritti = Number(u.cache_write_input_tokens) || 0;\r\n  aggiungiRichiesta(s, g, Math.max(0, entrata - letti - scritti), Number(u.output_tokens) || 0, scritti, letti);\r\n}\r\n\r\n// a rate-limit window with an absolute reset time (older Codex wrote resets_in_seconds)\r\nfunction finestra(w, ts) {\r\n  if (!w || typeof w.used_percent !== 'number') return null;\r\n  const azzera = typeof w.resets_at === 'number' ? w.resets_at : typeof w.resets_in_seconds === 'number' ? Math.round(ts / 1000 + w.resets_in_seconds) : 0;\r\n  return { used_percent: w.used_percent, window_minutes: typeof w.window_minutes === 'number' ? w.window_minutes : 0, resets_at: azzera };\r\n}\r\n\r\nmodule.exports = { leggiCodex };\r\n\n};\n__m[\"comune\"] = function (module, exports, require) {\n// Helpers shared by the readers.\r\n// Common session shape returned by every reader:\r\n//   { id, fonte: 'claude' | 'codex', titolo, progetto, modello, messaggi, richieste, token,\r\n//     u: [input, output, cacheWrite, cacheRead], scritti, ultimo (ms), bloccata,\r\n//     giorni: { 'YYYY-MM-DD': [token, messages, requests, input, output, cacheWrite, cacheRead, written] } }\r\n'use strict';\r\nconst fs = require('fs'), path = require('path');\r\n\r\nconst due = n => String(n).padStart(2, '0');\r\n// local calendar day of a timestamp, e.g. \"2026-10-26\"\r\nconst giorno = ts => { const d = new Date(ts); return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`; };\r\n\r\n// all files under dir whose name ends with one of the suffixes\r\nfunction fileConFine(dir, fini, out = []) {\r\n  let voci; try { voci = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return out; }\r\n  for (const v of voci) {\r\n    const p = path.join(dir, v.name);\r\n    if (v.isDirectory()) fileConFine(p, fini, out);\r\n    else if (fini.some(f => v.name.endsWith(f))) out.push(p);\r\n  }\r\n  return out;\r\n}\r\n\r\n// complete lines from byte position `da` to the end of the file, read in 4 MB pieces:\r\n// `righe` is iterated once (only one line is in memory at a time, so huge chats work too);\r\n// read `nuovoInizio` after the loop. A single line longer than RIGA_MAX is skipped.\r\nconst PEZZO = 4 * 1024 * 1024, RIGA_MAX = 128 * 1024 * 1024;\r\nfunction leggiRighe(file, da) {\r\n  const fd = fs.openSync(file, 'r');\r\n  let dim;\r\n  try { dim = fs.fstatSync(fd).size; } catch (e) { fs.closeSync(fd); throw e; }\r\n  let nuovoInizio = da;\r\n  function* righe() {\r\n    try {\r\n      const buf = Buffer.alloc(Math.min(PEZZO, Math.max(1, dim - da)));\r\n      let pos = da, pezzi = [], lungo = 0, salta = false;\r\n      while (pos < dim) {\r\n        const n = fs.readSync(fd, buf, 0, Math.min(buf.length, dim - pos), pos);\r\n        if (!n) break;\r\n        const c = buf.subarray(0, n);\r\n        let a = 0;\r\n        for (let i = c.indexOf(10); i !== -1; i = c.indexOf(10, a)) {\r\n          let riga = null;\r\n          if (!salta) riga = pezzi.length ? Buffer.concat([...pezzi, c.subarray(a, i)]).toString('utf8') : c.toString('utf8', a, i);\r\n          pezzi = []; lungo = 0; salta = false; a = i + 1;\r\n          nuovoInizio = pos + a;\r\n          if (riga !== null) yield riga;\r\n        }\r\n        if (a < n && !salta) {   // start of a line that continues in the next piece\r\n          lungo += n - a;\r\n          if (lungo > RIGA_MAX) { pezzi = []; lungo = 0; salta = true; }\r\n          else pezzi.push(Buffer.from(c.subarray(a)));\r\n        }\r\n        pos += n;\r\n      }\r\n    } catch (e) { /* read error: stop at the last complete line and go on from there next time */ }\r\n    finally { fs.closeSync(fd); }\r\n  }\r\n  return { righe: righe(), get nuovoInizio() { return nuovoInizio; } };\r\n}\r\n\r\nconst nuovoGiorno = () => [0, 0, 0, 0, 0, 0, 0, 0];\r\n\r\n// one model reply: adds its tokens to the session and to its day\r\nfunction aggiungiRichiesta(s, g, input, output, cw, cr) {\r\n  const tot = input + output + cw + cr;\r\n  s.richieste++; s.token += tot;\r\n  s.u[0] += input; s.u[1] += output; s.u[2] += cw; s.u[3] += cr;\r\n  if (g) {\r\n    const x = s.giorni[g] || (s.giorni[g] = nuovoGiorno());\r\n    x[0] += tot; x[2]++; x[3] += input; x[4] += output; x[5] += cw; x[6] += cr;\r\n  }\r\n}\r\n\r\n// one message written by the person: only an estimate of its tokens is kept, never the text\r\nfunction aggiungiMessaggio(s, g, stima) {\r\n  s.messaggi++; s.scritti += stima;\r\n  if (g) { const x = s.giorni[g] || (s.giorni[g] = nuovoGiorno()); x[1]++; x[7] += stima; }\r\n}\r\n\r\nmodule.exports = { giorno, fileConFine, leggiRighe, nuovoGiorno, aggiungiRichiesta, aggiungiMessaggio };\r\n\n};\n__m[\"editori\"] = function (module, exports, require) {\n// Readers for AI tools that live inside the editor: Cline and Roo Code (in VS Code, Cursor, Windsurf\u2026), plus the Cline CLI / SDK.\n// Formats checked against the official source code only (not on real files):\n//   Cline legacy  github.com/cline/cline apps/vscode (v4.1.25): <globalStorage>/saoudrizwan.claude-dev/tasks/<id>/ui_messages.json\n//                 api_req_started.text = JSON { tokensIn (without cache), tokensOut, cacheWrites, cacheReads, cost, request\u2026 }, modelInfo { modelId }\n//   Cline SDK     ~/.cline/data/sessions/<id>/<id>.messages.json { messages: [{ role, ts, modelInfo { id }, metrics { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens } }] }\n//   Roo Code      github.com/RooCodeInc/Roo-Code (archived 2026-05-15): <globalStorage>/rooveterinaryinc.roo-cline/tasks/<id>/ui_messages.json\n//                 same api_req_started, but tokensIn INCLUDES the cache; history_item.json { workspace }; no model id is saved\n// These files also contain the text of the chat: it is parsed in memory and dropped, only numbers are kept.\n'use strict';\nconst fs = require('fs'), path = require('path');\nconst { giorno, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\n\nconst VERSIONE = 1;\nconst nuovaSessione = (id, progetto) => ({ id, titolo: '', progetto: progetto ? path.basename(String(progetto).replace(/[\\\\/]+$/, '')) : '', modello: '', messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, ultimo: 0, bloccata: false, giorni: {} });\nconst num = v => Number(v) || 0;\nconst sottocartelle = d => { try { return fs.readdirSync(d, { withFileTypes: true }).filter(x => x.isDirectory()).map(x => path.join(d, x.name)); } catch (e) { return []; } };\n\n// one task folder of Cline or Roo Code \u2192 numbers of that task\nfunction compito(cartella, roo, progetto) {\n  const s = nuovaSessione(path.basename(cartella), progetto);\n  let messaggi; try { messaggi = JSON.parse(fs.readFileSync(path.join(cartella, 'ui_messages.json'), 'utf8')); } catch (e) { return null; }\n  if (!Array.isArray(messaggi)) return null;\n  for (const m of messaggi) {\n    if (!m || m.type !== 'say') continue;\n    const ts = num(m.ts), g = ts ? giorno(ts) : null;\n    if (ts > s.ultimo) s.ultimo = ts;\n    if (m.modelInfo && m.modelInfo.modelId) s.modello = String(m.modelInfo.modelId).slice(0, 40);\n    if (m.say === 'api_req_started' && typeof m.text === 'string') {\n      let x; try { x = JSON.parse(m.text); } catch (e) { continue; }\n      const entrata = num(x.tokensIn), cw = num(x.cacheWrites), cr = num(x.cacheReads);\n      if (!entrata && !num(x.tokensOut) && !cw && !cr) continue;\n      aggiungiRichiesta(s, g, roo ? Math.max(0, entrata - cw - cr) : entrata, num(x.tokensOut), cw, cr);\n    } else if (m.say === 'task' || m.say === 'user_feedback') {\n      aggiungiMessaggio(s, g, Math.ceil((typeof m.text === 'string' ? m.text.length : 0) / 4));\n    }\n  }\n  return s;\n}\n\n// shared logic: reads only the task folders whose ui_messages.json changed\nfunction leggiCompiti(cartelleTask, cacheIn, roo, progettoDi) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, task: {} };\n  const viste = new Set();\n  for (const c of cartelleTask) {\n    const f = path.join(c, 'ui_messages.json');\n    let st; try { st = fs.statSync(f); } catch (e) { continue; }\n    viste.add(c);\n    const vecchio = cache.task[c];\n    if (vecchio && vecchio.mtime === st.mtimeMs && vecchio.dim === st.size) continue;\n    const s = compito(c, roo, progettoDi(c));\n    cache.task[c] = { mtime: st.mtimeMs, dim: st.size, s };\n  }\n  for (const k of Object.keys(cache.task)) if (!viste.has(k)) delete cache.task[k];\n  const sessioni = Object.values(cache.task).map(t => t.s).filter(s => s && (s.richieste || s.messaggi));\n  return { cache, sessioni };\n}\n\n// ---------- Cline ----------\nfunction leggiCline(radice, cacheIn, extra) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE };\n  // the extension, in every editor on this computer\n  const cartelle = (extra.archivi || []).map(a => path.join(a, 'saoudrizwan.claude-dev'));\n  const progetti = {};\n  for (const c of cartelle) {\n    try {\n      for (const h of JSON.parse(fs.readFileSync(path.join(c, 'state', 'taskHistory.json'), 'utf8'))) {\n        if (h && h.id && h.cwdOnTaskInitialization) progetti[h.id] = h.cwdOnTaskInitialization;   // the \"task\" field is the prompt: not read\n      }\n    } catch (e) { /* no history */ }\n  }\n  const r = leggiCompiti(cartelle.flatMap(c => sottocartelle(path.join(c, 'tasks'))), cache.legacy, false, c => progetti[path.basename(c)]);\n  cache.legacy = r.cache;\n  // the Cline CLI / SDK\n  const sdk = leggiClineSdk(radice, cache.sdk);\n  cache.sdk = sdk.cache;\n  return { cache, sessioni: [...r.sessioni, ...sdk.sessioni], limiti: [], avvisi: [] };\n}\n\nfunction leggiClineSdk(radice, cacheIn) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, file: {} };\n  const viste = new Set();\n  for (const c of sottocartelle(path.join(radice, 'sessions'))) {\n    const id = path.basename(c), f = path.join(c, `${id}.messages.json`);\n    let st; try { st = fs.statSync(f); } catch (e) { continue; }\n    viste.add(f);\n    const v = cache.file[f];\n    if (v && v.mtime === st.mtimeMs && v.dim === st.size) continue;\n    let progetto = '';\n    try { const m = JSON.parse(fs.readFileSync(path.join(c, `${id}.json`), 'utf8')); progetto = m.cwd || m.workspace_root || m.workspaceRoot || ''; } catch (e) { /* no manifest */ }\n    const s = nuovaSessione(id, progetto);\n    try {\n      const j = JSON.parse(fs.readFileSync(f, 'utf8'));\n      for (const m of Array.isArray(j.messages) ? j.messages : []) {\n        const ts = num(m.ts) || Date.parse(m.ts) || 0, g = ts ? giorno(ts) : null;\n        if (ts > s.ultimo) s.ultimo = ts;\n        if (m.role === 'user') {\n          const t = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map(b => (b && typeof b.text === 'string' ? b.text : '')).join('') : '';\n          if (t) aggiungiMessaggio(s, g, Math.ceil(t.length / 4));\n        } else if (m.metrics) {\n          const x = m.metrics;\n          aggiungiRichiesta(s, g, num(x.inputTokens), num(x.outputTokens), num(x.cacheWriteTokens), num(x.cacheReadTokens));\n          if (m.modelInfo && m.modelInfo.id) s.modello = String(m.modelInfo.id).slice(0, 40);\n        }\n      }\n    } catch (e) { continue; }\n    cache.file[f] = { mtime: st.mtimeMs, dim: st.size, s };\n  }\n  for (const k of Object.keys(cache.file)) if (!viste.has(k)) delete cache.file[k];\n  return { cache, sessioni: Object.values(cache.file).map(x => x.s).filter(s => s.richieste || s.messaggi) };\n}\n\n// ---------- Roo Code ----------\nfunction leggiRoo(radice, cacheIn, extra) {\n  const cartelle = (extra.archivi || []).map(a => path.join(a, 'rooveterinaryinc.roo-cline'));\n  if (radice) cartelle.push(radice);   // the \"roo-cline.customStoragePath\" setting, if the person set it in \"folders\"\n  const r = leggiCompiti(cartelle.flatMap(c => sottocartelle(path.join(c, 'tasks'))), cacheIn, true, c => {\n    try { return JSON.parse(fs.readFileSync(path.join(c, 'history_item.json'), 'utf8')).workspace || ''; } catch (e) { return ''; }\n  });\n  return { cache: r.cache, sessioni: r.sessioni, limiti: [], avvisi: [] };\n}\n\nmodule.exports = { leggiCline, leggiRoo };\n\n};\n__m[\"fonti\"] = function (module, exports, require) {\n// The list of tools the panel can read. Each one has its own switch in the settings\n// (pannelloUtilizzo.sources.<id>), its own color and its own button in the selector.\n// \"fornitore\" is the API provider (for credits and price links); '*' = the tool can use any provider.\n// \"verificato\" says how the file format was checked: 'dati' = on real files, 'sorgente' = only on the official source code.\n'use strict';\nconst path = require('path'), os = require('os');\n\nconst casa = (...p) => path.join(os.homedir(), ...p);\n\nconst FONTI = [\n  { id: 'claude', nome: 'Claude Code', breve: 'Claude', colore: '#3b82f6', fornitore: 'anthropic', verificato: 'dati',\n    cartella: () => casa('.claude', 'projects'), modulo: './claude', funzione: 'leggiClaude' },\n  { id: 'codex', nome: 'OpenAI Codex', breve: 'Codex', colore: '#10b981', fornitore: 'openai', verificato: 'sorgente',\n    cartella: () => casa('.codex'), modulo: './codex', funzione: 'leggiCodex' },\n  { id: 'gemini', nome: 'Gemini CLI', breve: 'Gemini', colore: '#f59e0b', fornitore: 'google', verificato: 'sorgente',\n    cartella: () => casa('.gemini'), modulo: './gemini', funzione: 'leggiGemini' },\n  { id: 'qwen', nome: 'Qwen Code', breve: 'Qwen', colore: '#8b5cf6', fornitore: 'alibaba', verificato: 'sorgente',\n    cartella: () => casa('.qwen'), modulo: './qwen', funzione: 'leggiQwen' },\n  { id: 'kimi', nome: 'Kimi CLI', breve: 'Kimi', colore: '#ec4899', fornitore: 'moonshot', verificato: 'sorgente',\n    cartella: () => casa('.kimi'), modulo: './kimi', funzione: 'leggiKimi' },\n  { id: 'zcode', nome: 'ZCode (GLM)', breve: 'GLM', colore: '#06b6d4', fornitore: 'zhipu', verificato: 'sorgente',\n    cartella: () => casa('.zcode'), modulo: './sqlite', funzione: 'leggiZcode' },\n  { id: 'minimax', nome: 'MiniMax Code', breve: 'MiniMax', colore: '#ef4444', fornitore: 'minimax', verificato: 'sorgente',\n    cartella: () => casa('.minimax'), modulo: './sqlite', funzione: 'leggiMinimax' },\n  { id: 'opencode', nome: 'opencode', breve: 'opencode', colore: '#a3a3a3', fornitore: '*', verificato: 'sorgente',\n    cartella: () => casa('.local', 'share', 'opencode'), modulo: './sqlite', funzione: 'leggiOpencode' },\n  { id: 'kilo', nome: 'Kilo Code', breve: 'Kilo', colore: '#eab308', fornitore: '*', verificato: 'sorgente',\n    cartella: () => casa('.local', 'share', 'kilo'), modulo: './sqlite', funzione: 'leggiKilo' },\n  { id: 'cline', nome: 'Cline', breve: 'Cline', colore: '#14b8a6', fornitore: '*', verificato: 'sorgente',\n    cartella: () => casa('.cline', 'data'), modulo: './editori', funzione: 'leggiCline' },\n  { id: 'roo', nome: 'Roo Code', breve: 'Roo', colore: '#f97316', fornitore: '*', verificato: 'sorgente',\n    cartella: () => '', modulo: './editori', funzione: 'leggiRoo' },\n  { id: 'continue', nome: 'Continue', breve: 'Continue', colore: '#6366f1', fornitore: '*', verificato: 'sorgente',\n    cartella: () => casa('.continue'), modulo: './altri', funzione: 'leggiContinue' },\n  { id: 'aider', nome: 'Aider', breve: 'Aider', colore: '#84cc16', fornitore: '*', verificato: 'sorgente',\n    cartella: () => '', modulo: './altri', funzione: 'leggiAider' },\n];\n\nmodule.exports = { FONTI, casa };\n\n};\n__m[\"gemini\"] = function (module, exports, require) {\n// Gemini CLI reader: ~/.gemini/tmp/<project>/chats/*.jsonl (and the older single-JSON session-*.json).\n// Format checked against the official source code only (github.com/google-gemini/gemini-cli, commit cd1b45c,\n// packages/core/src/services/chatRecordingTypes.ts + chatRecordingService.ts), NOT on real files:\n//   first line   { sessionId, projectHash, startTime, lastUpdated, kind? }\n//   message      { id, timestamp, type: 'user' | 'gemini' | 'info' | ..., content, model?, tokens?: { input, output, cached, thoughts?, tool?, total } }\n//   updates      { \"$set\": { ... } }  ($set.messages replaces the whole list), { \"$rewindTo\": id }, { \"$patch\": ... }\n//   The same message id can be written again (tokens arrive later): the last line wins.\n//   input already includes cached; thoughts are billed as output and are not inside output.\n// Only numbers are kept: for messages written by the person, only the length of their text.\n'use strict';\nconst fs = require('fs'), path = require('path');\nconst { giorno, leggiRighe, fileConFine, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\n\nconst VERSIONE = 1;\n\nfunction leggiGemini(radice, cacheIn) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, file: {} };\n  const tmp = path.join(radice, 'tmp');\n  const elenco = fileConFine(tmp, ['.jsonl', '.json']).filter(p => p.split(path.sep).includes('chats'));\n  const visti = new Set(elenco);\n  for (const k of Object.keys(cache.file)) if (!visti.has(k)) delete cache.file[k];\n\n  for (const file of elenco) {\n    let st; try { st = fs.statSync(file); } catch (e) { continue; }\n    const nuovo = () => ({ inizio: 0, mtime: 0, dim: 0, sessione: '', sub: false, m: {} });\n    let f = cache.file[file] || (cache.file[file] = nuovo());\n    if (file.endsWith('.json')) {\n      // older format: one JSON document rewritten as a whole\n      if (f.mtime === st.mtimeMs && f.dim === st.size) continue;\n      f = cache.file[file] = nuovo();\n      f.mtime = st.mtimeMs; f.dim = st.size;\n      try {\n        const j = JSON.parse(fs.readFileSync(file, 'utf8'));\n        f.sessione = String(j.sessionId || ''); f.sub = j.kind === 'subagent';\n        for (const m of Array.isArray(j.messages) ? j.messages : []) ricorda(f, m);\n      } catch (e) { /* half-written: next time */ }\n      continue;\n    }\n    if (st.size < f.inizio) f = cache.file[file] = nuovo();\n    f.mtime = st.mtimeMs;\n    if (st.size === f.inizio) continue;\n    let letto; try { letto = leggiRighe(file, f.inizio); } catch (e) { continue; }\n    for (const r of letto.righe) {\n      if (!r) continue;\n      let j; try { j = JSON.parse(r); } catch (e) { continue; }\n      if (!j || typeof j !== 'object') continue;\n      if (j.$rewindTo != null) { riavvolgi(f, String(j.$rewindTo)); continue; }\n      if (j.$set) { if (Array.isArray(j.$set.messages)) { f.m = {}; for (const m of j.$set.messages) ricorda(f, m); } continue; }\n      if (j.$patch) continue;\n      if (j.sessionId && !j.type) { f.sessione = String(j.sessionId); if (j.kind === 'subagent') f.sub = true; continue; }\n      ricorda(f, j);\n    }\n    f.inizio = letto.nuovoInizio;\n  }\n\n  // project names: each project folder keeps its full path in .project_root\n  const progetti = {};\n  const progettoDi = file => {\n    const cartella = file.slice(0, file.lastIndexOf(`${path.sep}chats${path.sep}`));\n    if (progetti[cartella] == null) {\n      let nome = path.basename(cartella);\n      try { const p = fs.readFileSync(path.join(cartella, '.project_root'), 'utf8').trim(); if (p) nome = path.basename(p.replace(/[\\\\/]+$/, '')); } catch (e) { /* the folder name is fine */ }\n      progetti[cartella] = nome;\n    }\n    return progetti[cartella];\n  };\n\n  const sessioni = {};\n  for (const [file, f] of Object.entries(cache.file)) {\n    const id = f.sessione || path.basename(file).replace(/\\.jsonl?$/, '');\n    const s = sessioni[id] || (sessioni[id] = { id, titolo: '', progetto: progettoDi(file), modello: '', messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, ultimo: 0, bloccata: false, giorni: {} });\n    for (const m of Object.values(f.m)) {\n      const ts = m[1], g = ts ? giorno(ts) : null;\n      if (ts > s.ultimo) s.ultimo = ts;\n      if (m[0] === 'u') { if (!f.sub) aggiungiMessaggio(s, g, Math.ceil(m[2] / 4)); continue; }\n      const [, , input, output, cached, thoughts, tool, modello] = m;\n      if (!input && !output && !cached) continue;   // reply still without its numbers\n      aggiungiRichiesta(s, g, Math.max(0, input - cached) + tool, output + thoughts, 0, cached);\n      if (modello) s.modello = modello;\n    }\n    s.ultimo = Math.max(s.ultimo, f.mtime || 0);\n  }\n  return { cache, sessioni: Object.values(sessioni).filter(s => s.richieste || s.messaggi), limiti: [], avvisi: [] };\n}\n\n// keeps only the numbers of one message: ['u', time, text length] or ['g', time, input, output, cached, thoughts, tool, model]\nfunction ricorda(f, m) {\n  if (!m || m.id == null) return;\n  const ts = m.timestamp ? Date.parse(m.timestamp) || 0 : 0;\n  if (m.type === 'user') {\n    const n = lunghezza(m.content);\n    if (n >= 0) f.m[String(m.id)] = ['u', ts, n];\n  } else if (m.type === 'gemini') {\n    const t = m.tokens || {};\n    const num = v => Number(v) || 0;\n    f.m[String(m.id)] = ['g', ts, num(t.input), num(t.output), num(t.cached), num(t.thoughts), num(t.tool), m.model ? String(m.model).slice(0, 40) : ''];\n  }\n}\n// { \"$rewindTo\": id }: that message and every later one are dropped\nfunction riavvolgi(f, id) {\n  const chiavi = Object.keys(f.m), i = chiavi.indexOf(id);\n  if (i < 0) return;\n  for (const k of chiavi.slice(i)) delete f.m[k];\n}\nfunction lunghezza(c) {\n  let t = '';\n  if (typeof c === 'string') t = c;\n  else if (Array.isArray(c)) t = c.map(p => (typeof p === 'string' ? p : p && typeof p.text === 'string' ? p.text : '')).join('');\n  else if (c && typeof c.text === 'string') t = c.text;\n  if (!t || /^\\s*</.test(t)) return -1;\n  return t.length;\n}\n\nmodule.exports = { leggiGemini };\n\n};\n__m[\"kimi\"] = function (module, exports, require) {\n// Kimi CLI reader (Moonshot AI): ~/.kimi/sessions/<md5 of work dir>/<session id>/wire.jsonl (and subagents/<id>/wire.jsonl).\n// Format checked against the official source code (github.com/MoonshotAI/kimi-cli, main, src/kimi_cli/wire/*.py, soul/context.py,\n// metadata.py). On this PC only a session without any model call exists, so the token part was NOT tried on real files.\n//   wire.jsonl: header { type: \"metadata\", protocol_version }, then { timestamp (epoch seconds), message: { type, payload } }\n//     StatusUpdate.payload.token_usage = { input_other, output, input_cache_read, input_cache_creation }   (one per step; may be null)\n//     TurnBegin = a message written by the person (only the length of user_input is used)\n//     SubagentEvent = a subagent's events copied into the parent: skipped here, the subagent's own wire.jsonl is counted instead\n//   context.jsonl \"_usage\" lines are the context size, not usage: never summed.\n//   ~/.kimi/kimi.json { work_dirs: [{ path, kaos, last_session_id }] } gives the project of each folder (md5 of path).\n//   The model is not written per session: default_model from ~/.kimi/config.toml (subagents: meta.json launch_spec.effective_model).\n// ~/.kimi/credentials is never opened.\n'use strict';\nconst fs = require('fs'), path = require('path'), crypto = require('crypto');\nconst { giorno, leggiRighe, fileConFine, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\n\nconst VERSIONE = 1;\n\nfunction leggiKimi(radice, cacheIn) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, file: {} };\n  const cartella = path.join(radice, 'sessions');\n  const elenco = fileConFine(cartella, ['wire.jsonl']).filter(p => path.basename(p) === 'wire.jsonl');\n  const visti = new Set(elenco);\n  for (const k of Object.keys(cache.file)) if (!visti.has(k)) delete cache.file[k];\n\n  // projects: md5(work dir) \u2192 folder name\n  const progetti = {};\n  try {\n    const meta = JSON.parse(fs.readFileSync(path.join(radice, 'kimi.json'), 'utf8'));\n    for (const w of Array.isArray(meta.work_dirs) ? meta.work_dirs : []) {\n      if (!w || typeof w.path !== 'string') continue;\n      const h = crypto.createHash('md5').update(w.path, 'utf8').digest('hex');\n      const nome = path.basename(w.path.replace(/[\\\\/]+$/, ''));\n      progetti[h] = nome;\n      if (w.kaos) progetti[`${w.kaos}_${h}`] = nome;\n    }\n  } catch (e) { /* folder names stay as they are */ }\n  let modelloBase = '';\n  try { const m = /^\\s*default_model\\s*=\\s*[\"']([^\"']+)[\"']/m.exec(fs.readFileSync(path.join(radice, 'config.toml'), 'utf8')); if (m) modelloBase = m[1].slice(0, 40); } catch (e) { /* unknown */ }\n\n  for (const file of elenco) {\n    let st; try { st = fs.statSync(file); } catch (e) { continue; }\n    const nuovo = () => ({ inizio: 0, mtime: 0, s: { messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, giorni: {} }, ultimo: 0 });\n    let f = cache.file[file] || (cache.file[file] = nuovo());\n    if (st.size < f.inizio) f = cache.file[file] = nuovo();\n    f.mtime = st.mtimeMs;\n    if (st.size === f.inizio) continue;\n    const sub = file.split(path.sep).includes('subagents');\n    let letto; try { letto = leggiRighe(file, f.inizio); } catch (e) { continue; }\n    for (const r of letto.righe) {\n      if (!r) continue;\n      let j; try { j = JSON.parse(r); } catch (e) { continue; }\n      const m = j && j.message;\n      if (!m || typeof m.type !== 'string') continue;\n      const ts = typeof j.timestamp === 'number' ? j.timestamp * 1000 : NaN, g = isNaN(ts) ? null : giorno(ts);\n      if (!isNaN(ts) && ts > f.ultimo) f.ultimo = ts;\n      const p = m.payload || {};\n      if (m.type === 'StatusUpdate' && p.token_usage) {\n        const u = p.token_usage, n = v => Number(v) || 0;\n        if (!n(u.input_other) && !n(u.output) && !n(u.input_cache_read) && !n(u.input_cache_creation)) continue;\n        aggiungiRichiesta(f.s, g, n(u.input_other), n(u.output), n(u.input_cache_creation), n(u.input_cache_read));\n      } else if (m.type === 'TurnBegin' && !sub) {\n        const t = p.user_input;\n        const n = typeof t === 'string' ? t.length : Array.isArray(t) ? t.reduce((x, b) => x + (b && typeof b.text === 'string' ? b.text.length : 0), 0) : 0;\n        aggiungiMessaggio(f.s, g, Math.ceil(n / 4));\n      }\n    }\n    f.inizio = letto.nuovoInizio;\n  }\n\n  // one session per main session folder; its subagents are added to it\n  const sessioni = {};\n  for (const [file, f] of Object.entries(cache.file)) {\n    const rel = path.relative(cartella, file).split(path.sep);   // <hash>/<session>/wire.jsonl or <hash>/<session>/subagents/<id>/wire.jsonl\n    if (rel.length < 3) continue;\n    const [hash, sid] = rel;\n    const s = sessioni[sid] || (sessioni[sid] = { id: sid, titolo: titolo(path.join(cartella, hash, sid)), progetto: progetti[hash] || '', modello: modelloBase, messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, ultimo: 0, bloccata: false, giorni: {} });\n    s.messaggi += f.s.messaggi; s.richieste += f.s.richieste; s.token += f.s.token; s.scritti += f.s.scritti;\n    for (let i = 0; i < 4; i++) s.u[i] += f.s.u[i];\n    for (const [k, v] of Object.entries(f.s.giorni)) { const x = s.giorni[k] || (s.giorni[k] = [0, 0, 0, 0, 0, 0, 0, 0]); for (let i = 0; i < 8; i++) x[i] += v[i]; }\n    s.ultimo = Math.max(s.ultimo, f.ultimo, f.mtime || 0);\n  }\n  return { cache, sessioni: Object.values(sessioni).filter(s => s.richieste || s.messaggi), limiti: [], avvisi: [] };\n}\n\n// the session title kept by Kimi in state.json (a title, not message text)\nfunction titolo(cartella) {\n  try { const j = JSON.parse(fs.readFileSync(path.join(cartella, 'state.json'), 'utf8')); return typeof j.title === 'string' ? j.title.slice(0, 80) : ''; } catch (e) { return ''; }\n}\n\nmodule.exports = { leggiKimi };\n\n};\n__m[\"prezzi\"] = function (module, exports, require) {\n// Official API prices (US dollars per 1 million tokens), read on the providers' own pricing pages on 2026-10-26.\r\n// Used for the table in \"Top up and what it costs\" and to estimate what the chats would cost if paid with the API.\r\n// Prices in the person's own configuration file always win over these.\r\n// Only the models whose id and price were read on the official page are here; uncertain ones are left out.\r\n'use strict';\r\n\r\nconst P = (entrata, uscita, cache_letta, cache_scritta, nota) => ({ entrata, uscita, cache_letta: cache_letta == null ? null : cache_letta, cache_scritta: cache_scritta == null ? null : cache_scritta, valuta: 'USD', nota: nota || '' });\r\n\r\nconst LISTINO = {\r\n  letto: '2026-10-26',\r\n  fornitori: {\r\n    anthropic: { nome: 'Anthropic', link: 'prezzi-anthropic', ricarica: 'ricarica-anthropic', modelli: {\r\n      'claude-fable-5-1': P(10, 50, 0.25, 12.5, 'cache write 5 min; 1 h: $20'),\r\n      'claude-opus-5-5': P(4, 20, 0.2, 5, 'cache write 5 min; 1 h: $8'),\r\n      'claude-sonnet-5-5': P(2, 10, 0.1, 2.5, 'cache write 5 min; 1 h: $4'),\r\n      'claude-haiku-5-5': P(0.1, 0.5, 0.01, 0.125, 'prompt > 100k: 0.50 / 2.50'),\r\n    } },\r\n    openai: { nome: 'OpenAI', link: 'prezzi-openai', ricarica: 'ricarica-openai', modelli: {\r\n      'gpt-6-astra': P(10, 50, 1, null, '> 272k input: 20 / 75'),\r\n      'gpt-6.1-sol': P(2, 10, 0.1, null, '> 272k input: 4 / 15'),\r\n      'gpt-6-sol': P(2, 10, 0.2, null, '> 272k input: 4 / 15'),\r\n      'gpt-6-luna': P(0.1, 0.5, 0.01, null, '> 272k input: 0.20 / 0.75'),\r\n      'gpt-5.5': P(5, 30, 0.5, null, '> 272k input: 10 / 45'),\r\n      'gpt-5.3-codex': P(1.75, 14, 0.175, null, ''),\r\n      'gpt-5.1': P(1.25, 10, 0.125, null, ''),\r\n      'gpt-5': P(1.25, 10, 0.125, null, ''),\r\n      'gpt-5-mini': P(0.25, 2, 0.025, null, ''),\r\n      'gpt-5-nano': P(0.05, 0.4, 0.005, null, ''),\r\n    } },\r\n    google: { nome: 'Google Gemini', link: 'prezzi-google', modelli: {\r\n      'gemini-4-argon': P(2, 10, 0.1, null, 'until 30.11.2026; from 1.12.2026: 4 / 20'),\r\n      'gemini-3.8-flash': P(0.75, 3.75, 0.075, null, 'from 1.1.2027: 1.50 / 7.50'),\r\n      'gemini-3.6-flash': P(0.75, 3.75, 0.075, null, ''),\r\n      'gemini-3.5-flash-lite': P(0.3, 2.5, 0.03, null, ''),\r\n      'gemini-3.1-pro-preview': P(2, 12, 0.2, null, '> 200k: 4 / 18'),\r\n      'gemini-2.5-pro': P(1.25, 10, 0.125, null, '> 200k: 2.50 / 15'),\r\n      'gemini-2.5-flash': P(0.3, 2.5, 0.03, null, ''),\r\n    } },\r\n    deepseek: { nome: 'DeepSeek', link: 'prezzi-deepseek', modelli: {\r\n      'deepseek-v4-pro': P(1.32, 3.96, 0.044, null, 'peak hours; off-peak half price'),\r\n      'deepseek-flash': P(0.3, 1.2, 0.006, null, 'off-peak half price; also deepseek-v4-flash'),\r\n      'deepseek-v4-flash': P(0.3, 1.2, 0.006, null, 'billed as deepseek-flash'),\r\n    } },\r\n    alibaba: { nome: 'Alibaba Qwen', link: 'prezzi-alibaba', modelli: {\r\n      'qwen3.8-max': P(2, 6, null, null, 'international (Singapore)'),\r\n      'qwen3.7-plus': P(0.4, 1.6, null, null, 'up to 256k; 256k\u20131M: 1.20 / 4.80'),\r\n      'qwen3.8-flash': P(0.15, 0.47, null, null, 'up to 1M'),\r\n      'qwen3-coder-flash': P(0.3, 1.5, null, null, '0\u201332k; up to 1.60 / 9.60 for 256k\u20131M'),\r\n    } },\r\n    moonshot: { nome: 'Moonshot Kimi', link: 'prezzi-moonshot', modelli: {\r\n      'kimi-k3.1-pro': P(2, 10, 0.2, 2, 'cache write 5 min; 1 h: $4'),\r\n      'kimi-k3': P(3, 15, 0.3, 3, 'cache write 5 min; 1 h: $6'),\r\n      'kimi-k2.7-code': P(0.95, 4, 0.19, null, 'K2 series retiring by end of 2026'),\r\n      'kimi-k2.6': P(0.95, 4, 0.16, null, 'K2 series retiring'),\r\n    } },\r\n    zhipu: { nome: 'Z.ai GLM', link: 'prezzi-zhipu', modelli: {\r\n      'glm-5.3': P(1.4, 4.4, 0.26, null, 'also glm-5.2 and glm-5.1'),\r\n      'glm-5': P(1, 3.2, 0.2, null, ''),\r\n      'glm-4.7': P(0.6, 2.2, 0.11, null, ''),\r\n      'glm-4.6': P(0.6, 2.2, 0.11, null, ''),\r\n      'glm-4.5': P(0.6, 2.2, 0.11, null, ''),\r\n      'glm-4.5-air': P(0.2, 1.1, 0.03, null, ''),\r\n    } },\r\n    minimax: { nome: 'MiniMax', link: 'prezzi-minimax', modelli: {\r\n      'MiniMax-M3': P(0.3, 1.2, 0.06, null, 'up to 512k; above: 0.60 / 2.40'),\r\n      'MiniMax-M3.1-Flash': P(0.15, 0.6, 0.015, null, ''),\r\n    } },\r\n    xai: { nome: 'xAI Grok', link: 'prezzi-xai', modelli: {\r\n      'grok-4.7': P(2, 6, 0.5, null, 'from 200k prompt: 4 / 12'),\r\n      'grok-4.3': P(1.25, 2.5, 0.2, null, 'from 200k: 2.50 / 5'),\r\n      'grok-build-0.1': P(1, 2, 0.2, null, 'from 200k: 2 / 4'),\r\n    } },\r\n  },\r\n};\r\n\r\n// the only pages the panel can open (in the normal browser, after a click)\r\nconst LINK = {\r\n  'prezzi-anthropic': 'https://platform.claude.com/docs/en/about-claude/pricing',\r\n  'prezzi-openai': 'https://developers.openai.com/api/docs/pricing',\r\n  'prezzi-google': 'https://ai.google.dev/gemini-api/docs/pricing',\r\n  'prezzi-deepseek': 'https://api-docs.deepseek.com/quick_start/pricing/',\r\n  'prezzi-alibaba': 'https://www.alibabacloud.com/help/en/model-studio/model-pricing',\r\n  'prezzi-moonshot': 'https://platform.kimi.ai/docs/pricing/chat',\r\n  'prezzi-zhipu': 'https://docs.z.ai/guides/overview/pricing',\r\n  'prezzi-minimax': 'https://platform.minimax.io/docs/guides/pricing',\r\n  'prezzi-xai': 'https://docs.x.ai/docs/models',\r\n  'saldo-anthropic': 'https://platform.claude.com/settings/billing',\r\n  'tetto-anthropic': 'https://platform.claude.com/settings/limits',\r\n  'ricarica-anthropic': 'https://console.anthropic.com/settings/billing',\r\n  'saldo-openai': 'https://platform.openai.com/settings/organization/billing/overview',\r\n  'tetto-openai': 'https://platform.openai.com/settings/organization/limits',\r\n  'ricarica-openai': 'https://platform.openai.com/settings/organization/billing',\r\n};\r\n\r\nmodule.exports = { LISTINO, LINK };\r\n\n};\n__m[\"qwen\"] = function (module, exports, require) {\n// Qwen Code reader: ~/.qwen/projects/<project>/chats/<sessionId>.jsonl (also chats/archive/, and the older ~/.qwen/tmp/*/chats/).\n// Format checked against the official source code only (github.com/QwenLM/qwen-code, commit ef4c132,\n// packages/core/src/services/chatRecordingService.ts), NOT on real files. Append-only JSONL, one record per line:\n//   { uuid, parentUuid, sessionId, timestamp, type: 'user' | 'assistant' | 'tool_result' | 'system', subtype?, cwd, model?,\n//     message?, usageMetadata?: { promptTokenCount, candidatesTokenCount, cachedContentTokenCount, thoughtsTokenCount, totalTokenCount } }\n//   promptTokenCount already includes the cached tokens; candidatesTokenCount already includes reasoning.\n//   Only \"assistant\" lines are counted (\"system\" lines may repeat the same numbers for the interface).\n// Only numbers are kept: for messages written by the person, only the length of their text.\n'use strict';\nconst fs = require('fs'), path = require('path');\nconst { giorno, leggiRighe, fileConFine, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\n\nconst VERSIONE = 1;\nconst NOME = /^[0-9a-fA-F-]{32,36}\\.jsonl$/;\n\nfunction leggiQwen(radice, cacheIn) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE, file: {}, sessioni: {} };\n  const elenco = [...fileConFine(path.join(radice, 'projects'), ['.jsonl']), ...fileConFine(path.join(radice, 'tmp'), ['.jsonl'])]\n    .filter(p => NOME.test(path.basename(p)) && p.split(path.sep).includes('chats'));\n  const visti = new Set(elenco);\n  for (const k of Object.keys(cache.file)) if (!visti.has(k)) delete cache.file[k];\n  const sessione = (id, file) => cache.sessioni[id] || (cache.sessioni[id] = {\n    id, titolo: '', progetto: '', modello: '', messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, ultimo: 0, bloccata: false, giorni: {}, file,\n  });\n\n  for (const file of elenco) {\n    let st; try { st = fs.statSync(file); } catch (e) { continue; }\n    const f = cache.file[file] || (cache.file[file] = { inizio: 0, mtime: 0, visti: [] });\n    f.mtime = st.mtimeMs;\n    if (st.size < f.inizio) { f.inizio = 0; f.visti = []; }\n    if (st.size === f.inizio) continue;\n    const giaVisti = new Set(f.visti);\n    let letto; try { letto = leggiRighe(file, f.inizio); } catch (e) { continue; }\n    for (const r of letto.righe) {\n      if (!r) continue;\n      let j; try { j = JSON.parse(r); } catch (e) { continue; }\n      if (!j || !j.type) continue;\n      if (j.uuid) { if (giaVisti.has(j.uuid)) continue; giaVisti.add(j.uuid); f.visti.push(j.uuid); }\n      const s = sessione(String(j.sessionId || path.basename(file, '.jsonl')), file);\n      if (j.cwd && !s.progetto) s.progetto = path.basename(String(j.cwd).replace(/[\\\\/]+$/, ''));\n      const ts = j.timestamp ? Date.parse(j.timestamp) : NaN, g = isNaN(ts) ? null : giorno(ts);\n      if (!isNaN(ts) && ts > s.ultimo) s.ultimo = ts;\n      if (j.type === 'assistant' && j.usageMetadata) {\n        const u = j.usageMetadata, n = v => Number(v) || 0;\n        let entrata = n(u.promptTokenCount), uscita = n(u.candidatesTokenCount);\n        const letti = n(u.cachedContentTokenCount);\n        if (!entrata && !uscita) entrata = n(u.totalTokenCount);   // some providers send only a total\n        if (!entrata && !uscita) continue;\n        aggiungiRichiesta(s, g, Math.max(0, entrata - letti), uscita, 0, letti);\n        if (j.model) s.modello = String(j.model).slice(0, 40);\n      } else if (j.type === 'user' && !j.subtype) {\n        const parti = j.message && Array.isArray(j.message.parts) ? j.message.parts : [];\n        const t = parti.map(p => (p && typeof p.text === 'string' ? p.text : '')).join('');\n        if (t && !/^\\s*</.test(t)) aggiungiMessaggio(s, g, Math.ceil(t.length / 4));\n      }\n    }\n    if (f.visti.length > 50000) f.visti = f.visti.slice(-20000);\n    f.inizio = letto.nuovoInizio;\n  }\n  const sessioni = [];\n  for (const s of Object.values(cache.sessioni)) {\n    if (!visti.has(s.file)) continue;\n    if (!s.richieste && !s.messaggi) continue;\n    const { file, ...resto } = s;\n    sessioni.push({ ...resto, giorni: s.giorni, u: s.u.slice(), ultimo: Math.max(s.ultimo, (cache.file[file] || {}).mtime || 0) });\n  }\n  for (const [id, s] of Object.entries(cache.sessioni)) if (!visti.has(s.file)) delete cache.sessioni[id];\n  return { cache, sessioni, limiti: [], avvisi: [] };\n}\n\nmodule.exports = { leggiQwen };\n\n};\n__m[\"raccolta\"] = function (module, exports, require) {\n// Collects the numbers of every enabled source. Runs in a worker thread so the editor never freezes,\n// even the first time, when all the chat files are read (afterwards only the new lines are read).\n// Everything stays on this computer: no network, no API key, no message text.\n'use strict';\nconst fs = require('fs'), path = require('path'), os = require('os');\nconst { FONTI } = require('./fonti');\n\nconst casa = p => (p && p.startsWith('~') ? path.join(os.homedir(), p.slice(1)) : p);\n\nfunction caricaCache(file) { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; } }\nfunction salvaCache(file, dati) {\n  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file + '.tmp', JSON.stringify(dati)); fs.renameSync(file + '.tmp', file); } catch (e) { /* next time */ }\n}\n\n// optional \"API credits\" section: a JSON file the person writes by hand (credits, expiry dates, prices).\n// No key is ever read or needed; without the file the section does not appear.\nfunction leggiApi(file) {\n  const out = { presente: false, crediti: [], speso: 0, lavori: 0, prezzi: {}, ultimi: [] };\n  try {\n    const c = JSON.parse(fs.readFileSync(file, 'utf8'));\n    out.presente = true;\n    if (Array.isArray(c.crediti)) out.crediti = c.crediti.map(x => ({\n      dollari: Number(x.dollari) || 0, arrivo: str(x.arrivo), scadenza: str(x.scadenza), nota: str(x.nota),\n      // which provider the credit belongs to; \"fonte\": \"openai\" of the first version still works\n      fornitore: str(x.fornitore) || (x.fonte === 'openai' ? 'openai' : 'anthropic'),\n    }));\n    if (c.prezzi_per_milione && typeof c.prezzi_per_milione === 'object') {\n      for (const [m, p] of Object.entries(c.prezzi_per_milione)) out.prezzi[m] = { entrata: Number(p.entrata) || 0, uscita: Number(p.uscita) || 0, cache_scritta: Number(p.cache_scritta) || 0, cache_letta: Number(p.cache_letta) || 0 };\n    }\n  } catch (e) { return out; }\n  try {\n    const lavori = [];\n    for (const r of fs.readFileSync(path.join(path.dirname(file), 'uso.jsonl'), 'utf8').split('\\n')) {\n      if (!r.trim()) continue;\n      try { const j = JSON.parse(r); lavori.push({ data: str(j.data), titolo: str(j.titolo).slice(0, 60), modello: str(j.modello), costo: Number(j.costo) || 0 }); } catch (e) { /* next line */ }\n    }\n    out.lavori = lavori.length; out.speso = lavori.reduce((s, l) => s + l.costo, 0); out.ultimi = lavori.slice(-5).reverse();\n  } catch (e) { /* no spending log */ }\n  return out;\n}\nconst str = v => (typeof v === 'string' ? v : '');\n\n// o = { attive: { id: bool }, cartelle: { id: path }, cache, api, fileApi, archivi: [editor globalStorage dirs], progetti: [workspace dirs] }\nfunction raccogli(o) {\n  const risultato = { aggiornato: Date.now(), sessioni: [], limiti: [], avvisi: [], fonti: {}, api: null, listino: require('./prezzi').LISTINO };\n  for (const f of FONTI) {\n    if (!o.attive || !o.attive[f.id]) continue;\n    const radice = casa((o.cartelle || {})[f.id]) || (f.cartella ? f.cartella() : '');\n    const info = { nome: f.nome, breve: f.breve, colore: f.colore, fornitore: f.fornitore, verificato: f.verificato, cartella: radice || '', sessioni: 0, errore: '' };\n    risultato.fonti[f.id] = info;\n    try {\n      const cf = path.join(o.cache, `${f.id}.json`);\n      const r = require(f.modulo)[f.funzione](radice, caricaCache(cf), { archivi: o.archivi || [], progetti: o.progetti || [] });\n      salvaCache(cf, r.cache);\n      for (const s of r.sessioni) s.fonte = f.id;\n      info.sessioni = r.sessioni.length;\n      risultato.sessioni.push(...r.sessioni);\n      for (const l of r.limiti || []) { l.fonte = f.id; risultato.limiti.push(l); }\n      for (const a of r.avvisi || []) { a.fonte = f.id; risultato.avvisi.push(a); }\n    } catch (e) {\n      // one broken source never stops the others\n      info.errore = String((e && e.message) || e).slice(0, 200);\n    }\n  }\n  if (o.api) risultato.api = leggiApi(casa(o.fileApi) || path.join(os.homedir(), '.claude', 'utilizzo-api', 'config.json'));\n  risultato.sessioni.sort((a, b) => b.ultimo - a.ultimo);\n  return risultato;\n}\n\nmodule.exports = { raccogli, leggiApi };\n\n// as a worker thread: receive the options, send back the result\ntry {\n  const { parentPort, workerData } = require('worker_threads');\n  if (parentPort && workerData && workerData.pannelloUtilizzo) {\n    try { parentPort.postMessage({ ok: true, dati: raccogli(workerData.opzioni) }); }\n    catch (e) { parentPort.postMessage({ ok: false, errore: String((e && e.message) || e).slice(0, 300) }); }\n  }\n} catch (e) { /* not in a worker */ }\n\n};\n__m[\"scelta\"] = function (module, exports, require) {\n// \"Model choice\" (model routing): which model to use for a job, to save money.\r\n// Cheap model for simple jobs, the flagship for complex ones (design, 3D and render, new sites, architecture).\r\n// Same rules as the Claude Code panel. Everything is local: no network, the text of the job is never saved.\r\n// Works both in Node (require) and in the panel (window.SCELTA), so the \"Try it\" box answers instantly.\r\n'use strict';\r\n(function (radice) {\r\n  const LIMITE_BREVE = 600;    // a light job must be shorter than this (characters)\r\n  const LIMITE_LUNGO = 1500;   // anything longer is heavy\r\n\r\n  // heavy has precedence over the other levels\r\n  const PESANTE = [\r\n    ['progett', /\\bprogett/], ['architettur', /\\barchitettur/], ['design', /\\bdesign/], ['3d', /\\b3d\\b/], ['blender', /\\bblender/],\r\n    ['render', /\\brender/], ['modell', /\\bmodell/], ['sito', /\\bsit[oi]\\b/], ['backend', /\\bback-?end/], ['frontend', /\\bfront-?end/],\r\n    ['app nuova', /\\b(?:app|applicazione) nuova\\b|\\bnuova (?:app|applicazione)\\b/], ['da zero', /\\bda zero\\b/], ['refactor', /\\brefactor/],\r\n    ['migra', /\\bmigra/], ['sicurezza', /\\bsicurezza/], ['debug difficile', /\\bdebug difficile/], ['ottimizz', /\\bottimizz/],\r\n    ['plan', /\\bplan/], ['architect', /\\barchitect/], ['build', /\\bbuild/], ['from scratch', /\\bfrom scratch\\b/],\r\n    ['website', /\\bwebsite/], ['security', /\\bsecurity/], ['migrate', /\\bmigrat/],\r\n  ];\r\n  // light: only for short jobs\r\n  const LEGGERO = [\r\n    ['cerca', /\\bcerca/], ['trova', /\\btrova/], ['elenca', /\\belenca/], ['leggi', /\\blegg(?:i|ere|imi)\\b/], ['riassumi', /\\briassum/],\r\n    ['conta', /\\bcont(?:a|are|ami)\\b/], ['rinomina', /\\brinomin/], ['traduci', /\\btradu/], ['formatta', /\\bformatt/],\r\n    ['log', /\\blogs?\\b/], ['stato', /\\bstato\\b/], ['search', /\\bsearch/], ['find', /\\bfind/], ['list', /\\blist(?:s|ing)?\\b/],\r\n    ['read', /\\bread\\b|\\breads\\b|\\breading\\b/], ['summarize', /\\bsummar/], ['count', /\\bcount/], ['rename', /\\brenam/],\r\n    ['translate', /\\btranslat/], ['format', /\\bformat/], ['status', /\\bstatus\\b/],\r\n  ];\r\n\r\n  const pulisci = t => String(t == null ? '' : t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');\r\n  const cerca = (elenco, t) => { for (const [nome, re] of elenco) if (re.test(t)) return nome; return ''; };\r\n\r\n  // \u2192 { livello: 'leggero' | 'medio' | 'pesante', motivo, codice, parola, caratteri }\r\n  // codice: 'vuoto' | 'pesanteParola' | 'pesanteLungo' | 'leggeroParola' | 'leggeroLungo' (light word, but too long) | 'medio'\r\n  function scegliLivello(testo) {\r\n    const grezzo = String(testo == null ? '' : testo).trim(), t = pulisci(grezzo), n = grezzo.length;\r\n    const esito = (livello, codice, parola, motivo) => ({ livello, motivo, codice, parola: parola || '', caratteri: n });\r\n    if (!n) return esito('medio', 'vuoto', '', 'empty text: medium');\r\n    const pesante = cerca(PESANTE, t);\r\n    if (pesante) return esito('pesante', 'pesanteParola', pesante, `contains \"${pesante}\"`);\r\n    if (n > LIMITE_LUNGO) return esito('pesante', 'pesanteLungo', '', `long job (${n} characters, over ${LIMITE_LUNGO})`);\r\n    const leggero = cerca(LEGGERO, t);\r\n    if (leggero && n < LIMITE_BREVE) return esito('leggero', 'leggeroParola', leggero, `short job with \"${leggero}\"`);\r\n    if (leggero) return esito('medio', 'leggeroLungo', leggero, `\"${leggero}\" but ${n} characters (light only under ${LIMITE_BREVE})`);\r\n    return esito('medio', 'medio', '', 'no keyword: medium');\r\n  }\r\n\r\n  // preferred models where the price list also has older or special models (they must exist in the list, otherwise the\r\n  // automatic choice is used): Anthropic Haiku / Sonnet / Opus 5.5, the newest OpenAI family, the stable Gemini models\r\n  const PREFERITI = {\r\n    anthropic: { leggero: 'claude-haiku-5-5', medio: 'claude-sonnet-5-5', pesante: 'claude-opus-5-5' },\r\n    openai: { leggero: 'gpt-6-luna', medio: 'gpt-6.1-sol', pesante: 'gpt-6-astra' },\r\n    google: { leggero: 'gemini-3.5-flash-lite', medio: 'gemini-3.8-flash', pesante: 'gemini-4-argon' },\r\n  };\r\n\r\n  const listinoBase = () => { try { return require('./prezzi').LISTINO; } catch (e) { return { fornitori: {} }; } };\r\n  const peso = p => p.entrata + p.uscita;\r\n\r\n  // \u2192 { leggero, medio, pesante } each { id, entrata, uscita, valuta } (null if the provider is unknown).\r\n  // Automatic choice: the cheapest, the one closest to the middle (geometric mean of the two prices) and the most expensive.\r\n  // Models with the same price as a cheaper-listed one are aliases (e.g. deepseek-v4-flash) and are skipped.\r\n  // With two models: light and medium use the cheaper one; with one model: all three use it.\r\n  function modelliPerFornitore(fornitore, listino) {\r\n    const L = listino || listinoBase();\r\n    const f = L && L.fornitori && L.fornitori[fornitore];\r\n    if (!f || !f.modelli) return null;\r\n    const voce = (id) => { const p = f.modelli[id]; return p ? { id, entrata: p.entrata, uscita: p.uscita, cache_letta: p.cache_letta == null ? null : p.cache_letta, cache_scritta: p.cache_scritta == null ? null : p.cache_scritta, valuta: p.valuta || 'USD' } : null; };\r\n    const pref = PREFERITI[fornitore];\r\n    if (pref && f.modelli[pref.leggero] && f.modelli[pref.medio] && f.modelli[pref.pesante]) {\r\n      return { leggero: voce(pref.leggero), medio: voce(pref.medio), pesante: voce(pref.pesante) };\r\n    }\r\n    const visti = new Set(), elenco = [];\r\n    for (const [id, p] of Object.entries(f.modelli)) {\r\n      if (p.entrata == null || p.uscita == null || (p.valuta && p.valuta !== 'USD')) continue;\r\n      const k = `${p.entrata}/${p.uscita}`;\r\n      if (visti.has(k)) continue;\r\n      visti.add(k); elenco.push(voce(id));\r\n    }\r\n    if (!elenco.length) return null;\r\n    elenco.sort((a, b) => peso(a) - peso(b));\r\n    const leggero = elenco[0], pesante = elenco[elenco.length - 1];\r\n    let medio = leggero;\r\n    if (elenco.length >= 3) {\r\n      const centro = Math.sqrt(peso(leggero) * peso(pesante));\r\n      const medi = elenco.slice(1, -1);\r\n      medio = medi.reduce((m, x) => (Math.abs(Math.log(peso(x) / centro)) < Math.abs(Math.log(peso(m) / centro)) ? x : m), medi[0]);\r\n    }\r\n    return { leggero, medio, pesante };\r\n  }\r\n\r\n  // the assumed mix for the savings estimate\r\n  const QUOTE = { leggero: 0.4, medio: 0.4, pesante: 0.2 };\r\n  // cost of tokens { input, output, cacheScritta, cacheLetta } with one model; where the price list has no cache price:\r\n  // cache write at the input price, cache read at 10% of it (as most providers do; it is an estimate)\r\n  const costoCon = (m, t) => (t.input * m.entrata + t.output * m.uscita\r\n    + t.cacheScritta * (m.cache_scritta != null ? m.cache_scritta : m.entrata)\r\n    + t.cacheLetta * (m.cache_letta != null ? m.cache_letta : m.entrata * 0.1)) / 1e6;\r\n  // \u2192 { sempreTop, conScelta, risparmio } in dollars\r\n  function stimaRisparmio(modelli, t) {\r\n    if (!modelli) return null;\r\n    const sempreTop = costoCon(modelli.pesante, t);\r\n    const conScelta = QUOTE.leggero * costoCon(modelli.leggero, t) + QUOTE.medio * costoCon(modelli.medio, t) + QUOTE.pesante * sempreTop;\r\n    return { sempreTop, conScelta, risparmio: Math.max(0, sempreTop - conScelta) };\r\n  }\r\n\r\n  // documented options to choose the model in a tool's own configuration (only the ones found in this extension's\r\n  // code and documentation; for the other tools the model is set in the tool itself)\r\n  const CONFIG = {\r\n    kimi: { file: '~/.kimi/config.toml', opzione: 'default_model' },\r\n  };\r\n\r\n  const api = { scegliLivello, modelliPerFornitore, stimaRisparmio, QUOTE, CONFIG, LIMITE_BREVE, LIMITE_LUNGO };\r\n  if (typeof module === 'object' && module.exports) module.exports = api;\r\n  else radice.SCELTA = api;\r\n})(typeof self !== 'undefined' ? self : this);\r\n\n};\n__m[\"sqlite\"] = function (module, exports, require) {\n// Readers for tools that keep their history in a SQLite database: opencode, ZCode (Z.ai / GLM) and MiniMax Code.\n// The database is opened READ-ONLY with Node's built-in SQLite (node:sqlite); only numeric columns, ids, dates,\n// model names, titles and folders are selected, never message text. Without node:sqlite (older editors) the\n// panel says so instead of counting.\n// Formats checked against the official source code only (not on real files):\n//   opencode   github.com/anomalyco/opencode v1.19.4, packages/core/src/session/sql.ts + packages/schema/src/v1/session.ts\n//   ZCode      github.com/zai-org/ZCode, apps/zcode-cli/.../storage/session-store\n//   MiniMax    github.com/MiniMax-AI/minimax-code, packages/config/src/data-dir.ts + local runtime storage\n'use strict';\nconst fs = require('fs'), path = require('path');\nconst { giorno, fileConFine, aggiungiRichiesta, aggiungiMessaggio } = require('./comune');\n\nconst VERSIONE = 1;\n\nfunction apri(file) {\n  let sqlite;\n  try { sqlite = require('node:sqlite'); } catch (e) { return { errore: 'sqlite' }; }\n  try { return { db: new sqlite.DatabaseSync(file, { readOnly: true }) }; } catch (e) { return { errore: String((e && e.message) || e).slice(0, 120) }; }\n}\nconst tabelle = db => new Set(db.prepare(\"SELECT name FROM sqlite_master WHERE type = 'table'\").all().map(r => r.name));\nconst colonne = (db, t) => new Set(db.prepare(`PRAGMA table_info(\"${t.replace(/\"/g, '')}\")`).all().map(r => r.name));\n// a database changes when the file or its -wal file changes\nfunction impronta(file) {\n  let x = '';\n  for (const f of [file, file + '-wal']) { try { const s = fs.statSync(f); x += `${s.size}:${s.mtimeMs};`; } catch (e) { x += '-;'; } }\n  return x;\n}\nconst nuovaSessione = (id, titolo, progetto, modello) => ({ id: String(id), titolo: titolo ? String(titolo).slice(0, 80) : '', progetto: progetto ? path.basename(String(progetto).replace(/[\\\\/]+$/, '')) : '', modello: modello ? String(modello).slice(0, 40) : '', messaggi: 0, richieste: 0, token: 0, u: [0, 0, 0, 0], scritti: 0, ultimo: 0, bloccata: false, giorni: {} });\nconst ms = v => { if (v == null) return NaN; if (typeof v === 'number') return v < 1e12 ? v * 1000 : v; const n = Number(v); if (!isNaN(n)) return n < 1e12 ? n * 1000 : n; return Date.parse(v); };\nconst num = v => Number(v) || 0;\n\n// reads the databases only when they changed; otherwise the last result is reused\nfunction conCache(file, cacheIn, leggi) {\n  const cache = cacheIn && cacheIn.v === VERSIONE ? cacheIn : { v: VERSIONE };\n  if (!fs.existsSync(file)) return { cache: { v: VERSIONE }, sessioni: [], limiti: [], avvisi: [] };\n  const imp = impronta(file);\n  if (cache.impronta === imp && cache.sessioni) return { cache, sessioni: cache.sessioni, limiti: [], avvisi: cache.avvisi || [] };\n  const { db, errore } = apri(file);\n  if (!db) return { cache, sessioni: cache.sessioni || [], limiti: [], avvisi: [{ chiave: errore === 'sqlite' ? 'senzaSqlite' : 'sqliteErrore', testo: errore }] };\n  try {\n    const sessioni = leggi(db).filter(s => s.richieste || s.messaggi);\n    return { cache: { v: VERSIONE, impronta: imp, sessioni }, sessioni, limiti: [], avvisi: [] };\n  } finally { try { db.close(); } catch (e) { /* closed */ } }\n}\n\n// ---------- opencode ----------\n// <home>/.local/share/opencode/opencode.db: table session (id, directory, title, time_updated, model JSON) and\n// message (session_id, time_created, data JSON with role, modelID, tokens { input, output, reasoning, cache { read, write } })\n// or, in newer builds, session_message (session_id, type, data JSON with model { id }, tokens, time { created }).\n// Older opencode wrote JSON files in storage/message/<session>/<message>.json: read when there is no database.\nfunction leggiOpencode(radice, cacheIn) {\n  const file = path.join(radice, 'opencode.db');\n  if (!fs.existsSync(file)) return leggiOpencodeJson(radice, cacheIn);\n  return opencodeDb(file, cacheIn);\n}\n// Kilo Code (kilocode.kilo-code v7, an opencode fork): ~/.local/share/kilo/kilo.db, same tables\n// (github.com/Kilo-Org/kilocode packages/opencode/src/storage/db.ts)\nfunction leggiKilo(radice, cacheIn) { return opencodeDb(path.join(radice, 'kilo.db'), cacheIn); }\n\nfunction opencodeDb(file, cacheIn) {\n  return conCache(file, cacheIn, db => {\n    const t = tabelle(db), sessioni = {};\n    for (const nomeT of ['session', 'session_v2']) {\n      if (!t.has(nomeT)) continue;\n      const c = colonne(db, nomeT);\n      const sel = ['id', c.has('directory') ? 'directory' : 'NULL AS directory', c.has('title') ? 'title' : 'NULL AS title', c.has('time_updated') ? 'time_updated' : 'NULL AS time_updated'].join(', ');\n      for (const r of db.prepare(`SELECT ${sel} FROM \"${nomeT}\"`).all()) {\n        const s = sessioni[r.id] || (sessioni[r.id] = nuovaSessione(r.id, r.title, r.directory, ''));\n        s.ultimo = Math.max(s.ultimo, ms(r.time_updated) || 0);\n      }\n    }\n    const conta = (sql) => {\n      for (const r of db.prepare(sql).all()) {\n        const s = sessioni[r.sid] || (sessioni[r.sid] = nuovaSessione(r.sid, '', '', ''));\n        const ts = ms(r.creato), g = isNaN(ts) ? null : giorno(ts);\n        if (!isNaN(ts) && ts > s.ultimo) s.ultimo = ts;\n        if (r.ruolo === 'user') { aggiungiMessaggio(s, g, 0); continue; }\n        if (r.ruolo !== 'assistant') continue;\n        if (!num(r.ti) && !num(r.tout) && !num(r.cr) && !num(r.cw)) continue;\n        // opencode keeps input without the cache; reasoning is billed as output\n        aggiungiRichiesta(s, g, num(r.ti), num(r.tout) + num(r.tr), num(r.cw), num(r.cr));\n        if (r.modello) s.modello = String(r.modello).slice(0, 40);\n      }\n    };\n    const usati = new Set();\n    if (t.has('message')) {\n      const n = db.prepare(\"SELECT COUNT(*) AS n FROM message WHERE json_extract(data, '$.role') = 'assistant'\").get().n;\n      if (n) {\n        conta(`SELECT session_id AS sid, COALESCE(json_extract(data, '$.time.created'), time_created) AS creato, json_extract(data, '$.role') AS ruolo,\n          json_extract(data, '$.modelID') AS modello, json_extract(data, '$.tokens.input') AS ti, json_extract(data, '$.tokens.output') AS tout,\n          json_extract(data, '$.tokens.reasoning') AS tr, json_extract(data, '$.tokens.cache.read') AS cr, json_extract(data, '$.tokens.cache.write') AS cw FROM message`);\n        usati.add('message');\n      }\n    }\n    if (!usati.size && t.has('session_message')) {\n      conta(`SELECT session_id AS sid, COALESCE(json_extract(data, '$.time.created'), time_created) AS creato, type AS ruolo,\n        json_extract(data, '$.model.id') AS modello, json_extract(data, '$.tokens.input') AS ti, json_extract(data, '$.tokens.output') AS tout,\n        json_extract(data, '$.tokens.reasoning') AS tr, json_extract(data, '$.tokens.cache.read') AS cr, json_extract(data, '$.tokens.cache.write') AS cw FROM session_message`);\n    }\n    return Object.values(sessioni);\n  });\n}\n\nfunction leggiOpencodeJson(radice, cacheIn) {\n  const cartella = path.join(radice, 'storage');\n  const file = fileConFine(path.join(cartella, 'message'), ['.json']);\n  if (!file.length) return { cache: { v: VERSIONE }, sessioni: [], limiti: [], avvisi: [] };\n  const imp = `${file.length}:${file.reduce((x, f) => { try { return Math.max(x, fs.statSync(f).mtimeMs); } catch (e) { return x; } }, 0)}`;\n  if (cacheIn && cacheIn.v === VERSIONE && cacheIn.impronta === imp) return { cache: cacheIn, sessioni: cacheIn.sessioni, limiti: [], avvisi: [] };\n  const info = {};\n  for (const f of fileConFine(path.join(cartella, 'session'), ['.json'])) {\n    try { const j = JSON.parse(fs.readFileSync(f, 'utf8')); if (j && j.id) info[j.id] = { titolo: j.title, cartella: j.directory }; } catch (e) { /* next */ }\n  }\n  const sessioni = {};\n  for (const f of file) {\n    let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { continue; }\n    const sid = j.sessionID || path.basename(path.dirname(f));\n    const i = info[sid] || {};\n    const s = sessioni[sid] || (sessioni[sid] = nuovaSessione(sid, i.titolo, i.cartella, ''));\n    const ts = ms(j.time && j.time.created), g = isNaN(ts) ? null : giorno(ts);\n    if (!isNaN(ts) && ts > s.ultimo) s.ultimo = ts;\n    if (j.role === 'user') { aggiungiMessaggio(s, g, 0); continue; }\n    const k = j.tokens;\n    if (j.role !== 'assistant' || !k) continue;\n    aggiungiRichiesta(s, g, num(k.input), num(k.output) + num(k.reasoning), num(k.cache && k.cache.write), num(k.cache && k.cache.read));\n    if (j.modelID) s.modello = String(j.modelID).slice(0, 40);\n  }\n  const elenco = Object.values(sessioni).filter(s => s.richieste || s.messaggi);\n  return { cache: { v: VERSIONE, impronta: imp, sessioni: elenco }, sessioni: elenco, limiti: [], avvisi: [] };\n}\n\n// ---------- ZCode (Z.ai, GLM) ----------\n// ~/.zcode/cli/db/db.sqlite: table model_usage (session_id, model_id, started_at, input_tokens, output_tokens, reasoning_tokens,\n// cache_creation_input_tokens, cache_read_input_tokens) and session (directory, title). ZCode deletes usage rows after 30 days.\nfunction leggiZcode(radice, cacheIn) {\n  return conCache(path.join(radice, 'cli', 'db', 'db.sqlite'), cacheIn, db => {\n    const t = tabelle(db), sessioni = {};\n    if (t.has('session')) {\n      const c = colonne(db, 'session');\n      if (c.has('id')) for (const r of db.prepare(`SELECT id, ${c.has('directory') ? 'directory' : 'NULL AS directory'}, ${c.has('title') ? 'title' : 'NULL AS title'} FROM session`).all()) sessioni[r.id] = nuovaSessione(r.id, r.title, r.directory, '');\n    }\n    if (!t.has('model_usage')) return [];\n    for (const r of db.prepare(`SELECT session_id AS sid, model_id AS modello, started_at AS creato, input_tokens AS ti, output_tokens AS tout, reasoning_tokens AS tr,\n      cache_creation_input_tokens AS cw, cache_read_input_tokens AS cr FROM model_usage`).all()) {\n      const s = sessioni[r.sid] || (sessioni[r.sid] = nuovaSessione(r.sid, '', '', ''));\n      const ts = ms(r.creato), g = isNaN(ts) ? null : giorno(ts);\n      if (!isNaN(ts) && ts > s.ultimo) s.ultimo = ts;\n      // Anthropic-style names: input without the cache (not confirmed in the source)\n      aggiungiRichiesta(s, g, num(r.ti), num(r.tout) + num(r.tr), num(r.cw), num(r.cr));\n      if (r.modello) s.modello = String(r.modello).slice(0, 40);\n    }\n    return Object.values(sessioni);\n  });\n}\n\n// ---------- MiniMax Code ----------\n// ~/.minimax/v2/sqlite/*.sqlite (older: ~/.mavis): table local_runtime_token_usage (session_id, model, ts in ms,\n// input_tokens, output_tokens, reasoning_tokens, cache_read_tokens, cache_write_tokens).\nfunction leggiMinimax(radice, cacheIn) {\n  const candidati = ['runtime-state.sqlite', 'usage-state.sqlite'].map(n => path.join(radice, 'v2', 'sqlite', n)).filter(f => fs.existsSync(f));\n  const cache = cacheIn && cacheIn.v === VERSIONE && cacheIn.parti ? cacheIn : { v: VERSIONE, parti: {} };\n  const sessioni = [], avvisi = [];\n  for (const f of candidati) {\n    const r = conCache(f, cache.parti[f], db => {\n      if (!tabelle(db).has('local_runtime_token_usage')) return [];\n      const s = {};\n      for (const x of db.prepare(`SELECT session_id AS sid, model AS modello, ts AS creato, input_tokens AS ti, output_tokens AS tout, reasoning_tokens AS tr,\n        cache_read_tokens AS cr, cache_write_tokens AS cw FROM local_runtime_token_usage`).all()) {\n        const q = s[x.sid] || (s[x.sid] = nuovaSessione(x.sid, '', '', ''));\n        const ts = ms(x.creato), g = isNaN(ts) ? null : giorno(ts);\n        if (!isNaN(ts) && ts > q.ultimo) q.ultimo = ts;\n        aggiungiRichiesta(q, g, num(x.ti), num(x.tout) + num(x.tr), num(x.cw), num(x.cr));\n        if (x.modello) q.modello = String(x.modello).slice(0, 40);\n      }\n      return Object.values(s);\n    });\n    cache.parti[f] = r.cache;\n    sessioni.push(...r.sessioni); avvisi.push(...r.avvisi);\n  }\n  return { cache, sessioni, limiti: [], avvisi };\n}\n\nmodule.exports = { leggiOpencode, leggiKilo, leggiZcode, leggiMinimax };\n\n};\n__m[\"__entrata\"] = function (module, exports, require) {\n// Altri strumenti per il pannello \u00abUtilizzo\u00bb di Claude Code: OpenAI Codex, Gemini CLI, Qwen Code, Kimi CLI, ZCode (GLM),\r\n// MiniMax Code, opencode, Kilo Code, Cline, Roo Code, Continue e Aider. Usa gli stessi lettori dell'estensione VS Code\r\n// (vscode/src), impacchettati dentro hooks/register.tsx da strumenti/genera-altri.js. Claude Code lo conta gi\u00e0 conta.js.\r\n// Legge solo i numeri dai file di quegli strumenti su questo PC: niente rete, nessuna chiave, nessun testo dei messaggi.\r\n// Uscita (stdout): JSON { aggiornato, fonti: { id: { nome, breve, colore, fornitore, dati } }, limiti, cercati, listino }\r\n'use strict';\r\nconst fs = require('fs'), path = require('path'), os = require('os');\r\nconst { FONTI } = require('./fonti');\r\nconst { raccogli } = require('./raccolta');\r\n\r\n// le cartelle \u00abglobalStorage\u00bb degli editor (Cline e Roo Code ci tengono i loro compiti); solo i posti standard\r\nfunction archiviEditor() {\r\n  const out = [];\r\n  const editori = ['Code', 'Code - Insiders', 'Cursor', 'Windsurf', 'VSCodium', 'Trae', 'Kiro'];\r\n  const basi = process.platform === 'win32' ? [path.join(os.homedir(), 'AppData', 'Roaming')]\r\n    : process.platform === 'darwin' ? [path.join(os.homedir(), 'Library', 'Application Support')]\r\n      : [path.join(os.homedir(), '.config')];\r\n  for (const b of basi) for (const e of editori) {\r\n    const p = path.join(b, e, 'User', 'globalStorage');\r\n    try { if (fs.statSync(p).isDirectory()) out.push(p); } catch (x) { /* non installato */ }\r\n  }\r\n  return out;\r\n}\r\n\r\nconst attive = {};\r\nfor (const f of FONTI) if (f.id !== 'claude') attive[f.id] = true;\r\nconst { LINK } = require('./prezzi');\r\nconst r = raccogli({ attive, cartelle: {}, cache: path.join(os.homedir(), '.claude', 'utilizzo-altri'), archivi: archiviEditor(), progetti: [] });\r\n\r\n// ogni strumento nella stessa forma dei numeri di Claude Code (conta.js): { aggiornato, totali, sessioni, giorni }\r\nconst ora = Date.now();\r\nconst fonti = {};\r\nfor (const [id, info] of Object.entries(r.fonti)) {\r\n  const sue = r.sessioni.filter(s => s.fonte === id);\r\n  if (!sue.length) continue;\r\n  const totali = { messaggi: 0, richieste: 0, token: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0, sessioni: 0 };\r\n  const giorni = {}, sessioni = [];\r\n  for (const s of sue) {\r\n    const u = s.u || [0, 0, 0, 0];\r\n    totali.messaggi += s.messaggi || 0; totali.richieste += s.richieste || 0; totali.token += s.token || 0; totali.scritti += s.scritti || 0;\r\n    totali.input += u[0]; totali.output += u[1]; totali.cacheScritta += u[2]; totali.cacheLetta += u[3]; totali.sessioni++;\r\n    const mesi = {}, g3 = {};\r\n    for (const [k, v] of Object.entries(s.giorni || {})) {\r\n      const x = giorni[k] || (giorni[k] = { token: 0, messaggi: 0, richieste: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0 });\r\n      x.token += v[0] || 0; x.messaggi += v[1] || 0; x.richieste += v[2] || 0; x.input += v[3] || 0; x.output += v[4] || 0;\r\n      x.cacheScritta += v[5] || 0; x.cacheLetta += v[6] || 0; x.scritti += v[7] || 0;\r\n      const m = mesi[k.slice(0, 7)] || (mesi[k.slice(0, 7)] = [0, 0, 0]);\r\n      m[0] += v[0] || 0; m[1] += v[1] || 0; m[2] += v[2] || 0;\r\n      g3[k] = [v[0] || 0, v[1] || 0, v[2] || 0];\r\n    }\r\n    const stato = ora - s.ultimo < 120000 ? 'al lavoro' : s.bloccata ? 'bloccata' : 'ferma';\r\n    sessioni.push({ id: `${id}:${s.id}`, titolo: s.titolo || 'Senza titolo', progetto: s.progetto || info.nome, modello: s.modello || '',\r\n      messaggi: s.messaggi || 0, richieste: s.richieste || 0, token: s.token || 0, u, ultimo: s.ultimo || 0, stato, mesi, giorni: g3 });\r\n  }\r\n  sessioni.sort((a, b) => b.ultimo - a.ultimo);\r\n  fonti[id] = { nome: info.nome, breve: info.breve, colore: info.colore, fornitore: info.fornitore, dati: { aggiornato: ora, totali, sessioni, giorni } };\r\n}\r\n// limiti riportati dagli strumenti stessi (per ora Codex: finestra di 5 ore e settimanale)\r\nconst limiti = r.limiti.filter(l => fonti[l.fonte]).map(l => ({ fonte: l.fonte, minuti: l.minuti, percento: l.percento, azzera: l.azzera }));\r\n// gli strumenti cercati, anche quelli non trovati, e gli errori (uno strumento rotto non ferma gli altri)\r\nconst cercati = Object.entries(r.fonti).map(([id, f]) => ({ id, nome: f.nome, trovato: !!fonti[id], errore: f.errore || '' }));\r\nprocess.stdout.write(JSON.stringify({ aggiornato: ora, fonti, limiti, cercati, listino: r.listino, link: LINK }));\r\n\n};\n__r('./__entrata');\n"
const BLU = '#3b82f6', BLU_SCURO = '#1d4ed8', GRIGIO = '#94a3b8'

const dati = atom({ plugin: 'utilizzo', key: 'dati' } as const, null)
const limiti = atom({ plugin: 'utilizzo', key: 'limiti' } as const, [])
const memoria = atom({ plugin: 'utilizzo', key: 'memoria' } as const, null)
const scelta = atom({ plugin: 'utilizzo', key: 'scelta' } as const, null)
const tutte = atom({ plugin: 'utilizzo', key: 'tutte' } as const, false)
const errore = atom({ plugin: 'utilizzo', key: 'errore' } as const, '')
const aperto = atom({ plugin: 'utilizzo', key: 'aperto' } as const, false)
const chatAperte = atom({ plugin: 'utilizzo', key: 'chatAperte' } as const, false)
// '' a riposo, 'conferma' dopo il primo tocco, 'in corso' mentre comprime, oppure il messaggio dell'esito
const comprimi = atom({ plugin: 'utilizzo', key: 'comprimi' } as const, '')
// quale scelta del grafico è aperta: '', 'giorno', 'mese' o 'anno'
const menu = atom({ plugin: 'utilizzo', key: 'menu' } as const, '')
// il riquadro dei totali di cui si sta mostrando la spiegazione ('' nessuno)
const info = atom({ plugin: 'utilizzo', key: 'info' } as const, '')
const misura = atom({ plugin: 'utilizzo', key: 'misura' } as const, 'a4')
// true quando il pannello è stato chiuso: sopra la casella dei messaggi compare il pulsante per riaprirlo
const chiuso = atom({ plugin: 'utilizzo', key: 'chiuso' } as const, false)
// crediti API (strumenti/api.js) e riquadro «Ricarica» aperto o chiuso
const api = atom({ plugin: 'utilizzo', key: 'api' } as const, null)
const apiAperto = atom({ plugin: 'utilizzo', key: 'apiAperto' } as const, false)
// 0.9.5: il box unico «API» della barra (tutto ciò che riguarda l'API): chiuso di default, ricordato in $.store
const boxApi = atom({ plugin: 'utilizzo', key: 'boxApi' } as const, false)
// spiegazione dietro l'icona ⓘ accanto a «Ricarica e quanto costa» (chiesta dall'utente il 26.10.2026)
const apiInfo = atom({ plugin: 'utilizzo', key: 'apiInfo' } as const, false)
// quanti giri di loop al massimo per richiesta (scelti nel pannello, ricordati tra le chat in $.store)
const giri = atom({ plugin: 'utilizzo', key: 'giri' } as const, 0)   // 0 = consigliato in automatico
const giriAperto = atom({ plugin: 'utilizzo', key: 'giriAperto' } as const, false)
const ultimoLivello = atom({ plugin: 'utilizzo', key: 'ultimoLivello' } as const, 'medio')
// costo effettivo delle ultime richieste (dal costo della sessione ai prezzi API, come /cost), ricordate tra le chat
type Richiesta = { ora: number; liv: string; stima: number; costo: number; inCorso: boolean }
const richieste = atom({ plugin: 'utilizzo', key: 'richieste' } as const, [] as Richiesta[])
const costoSessione = atom({ plugin: 'utilizzo', key: 'costoSessione' } as const, 0)   // costo totale della chat aperta, prezzi API
let usdInizio = -1   // costo della sessione quando è partita la richiesta in corso
const usdOra = async ($: any): Promise<number> => { try { return Number((await $.session.usage()).cost?.usd ?? 0) } catch (x) { return 0 } }
// banner di approvazione spesa (chiesto da Yannis il 27.10.2026): un lavoro dell'aiutante API con --budget oltre la soglia
// non parte finché lui non risponde nel banner sopra la chat. Gli ok valgono solo per questa sessione.
const SOGLIA_APPROVAZIONE = 1.5   // dollari
const spesaInAttesa = atom({ plugin: 'utilizzo', key: 'spesaInAttesa' } as const, null as SpesaInAttesa | null)
// l'ok vale per titolo + budget (non per la stringa esatta del comando) e per 30 minuti
const APPROVAZIONE_MS = 30 * 60 * 1000
const spesaApprovate = atom({ plugin: 'utilizzo', key: 'spesaApprovate' } as const, [] as SpesaApprovata[])
const titoloNorm = (t: string) => t.trim().toLowerCase()
// senza --titolo l'ok non può valere per tutti i lavori senza titolo: lì conta il comando intero
const chiaveSpesa = (titolo: string, comando: string) => (titolo.trim() ? titoloNorm(titolo) : comando)
// tetto alzato da Yannis per il lavoro in corso (dollari; 0 = predefinito), accanto al pulsante Utilizzo. Vale per questa chat.
// Un budget fino al tetto scelto è già approvato da lui; sopra il tetto il banner resta. Si azzera a fine lavoro (turn.complete).
const TETTI_USD = [2, 3, 4, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50]   // le scelte dell'elenco; qualsiasi valore fino a TETTO_MAX si può anche digitare
const TETTO_MAX = 60
// scala tetto → giri: i punti fissi della 0.8.0 (2→3, 4→5, 8→8, 15→12, 25→16) e in mezzo si interpola; minimo 1, massimo 20 giri
const SCALA_TETTO: [number, number][] = [[0, 0], [2, 3], [4, 5], [8, 8], [15, 12], [25, 16], [40, 19], [60, 20]]
const giriPerTetto = (usd: number) => {
  for (let i = 1; i < SCALA_TETTO.length; i++) {
    const [x0, y0] = SCALA_TETTO[i - 1]!, [x1, y1] = SCALA_TETTO[i]!
    if (usd <= x1) return Math.max(1, Math.min(20, Math.round(y0 + ((y1 - y0) * (usd - x0)) / (x1 - x0))))
  }
  return 20
}
const GIRI_MAX = 20
// l'inverso della scala: dai giri scelti al tetto in $ corrispondente, così il budget resta coerente con giriPerTetto
const tettoDaGiri = (g: number) => {
  for (let i = 1; i < SCALA_TETTO.length; i++) {
    const [x0, y0] = SCALA_TETTO[i - 1]!, [x1, y1] = SCALA_TETTO[i]!
    if (g <= y1) return Math.round((x0 + ((x1 - x0) * (g - y0)) / (y1 - y0)) * 100) / 100
  }
  return TETTO_MAX
}
// valore digitato come numero di giri: «3», «3 giri»; null se non è un intero tra 1 e GIRI_MAX
const leggiGiri = (t: string) => {
  const m = /^\s*(\d+)\s*(?:giri|giro|rounds?)?\s*$/i.exec(t)
  const v = m ? parseInt(m[1] ?? '', 10) : NaN
  return v >= 1 && v <= GIRI_MAX ? v : null
}
const tettoLavoro = atom({ plugin: 'utilizzo', key: 'tettoLavoro' } as const, 0)
const tettoAltro = atom({ plugin: 'utilizzo', key: 'tettoAltro' } as const, false)   // «Altro…»: sulla stessa riga il campo per scrivere il valore prende il posto dell'elenco
const ALTRO = 'altro'
let altroDa = 0   // quando «Altro…» è stato scelto: il passaggio del fuoco da elenco a campo non deve chiudere il campo
const tettoDigitato = atom({ plugin: 'utilizzo', key: 'tettoDigitato' } as const, '')   // quello che sta scrivendo nel campo, per mostrare subito il costo previsto
const tettoErrore = atom({ plugin: 'utilizzo', key: 'tettoErrore' } as const, '')      // messaggio breve se il valore digitato non va
let tettoInUso = false   // il tetto vale per la richiesta in corso (scelto prima dell'invio o durante il lavoro): finisce con la sua risposta
const tettoDi = (usd: number) => (usd > 0 ? { usd, giri: giriPerTetto(usd) } : undefined)
// valore digitato: «7.5», «7,5» o «7,5 $»; null se non è un numero tra 0.5 e TETTO_MAX
const leggiTetto = (t: string) => {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*\$?\s*$/.exec(t)
  const v = m ? Math.round(Number((m[1] ?? '').replace(',', '.')) * 100) / 100 : NaN
  return v >= 0.5 && v <= TETTO_MAX ? v : null
}
// budget e titolo di un comando che lancia agente.py (null se non è l'aiutante API)
function spesaDi(comando: string): { budget: number; titolo: string } | null {
  if (!/agente\.py/.test(comando)) return null
  const b = /--budget(?:\s+|=)["']?(\d+(?:[.,]\d+)?)/.exec(comando)
  if (!b) return null
  const t = /--titolo(?:\s+|=)(?:"([^"]*)"|'([^']*)'|(\S+))/.exec(comando)
  return { budget: Number((b[1] ?? '0').replace(',', '.')), titolo: (t?.[1] ?? t?.[2] ?? t?.[3] ?? '').trim() }
}
// il controllo del hook tool.call: un lavoro API sopra la soglia non parte, resta in attesa dell'ok nel banner
async function guardiaSpesa($: any, e: any, next: any): Promise<any> {
  try {
    const comando = String((e as any).command ?? '').trim()
    const sp = spesaDi(comando)
    if (!sp) return next(e)
    const via = () => { void update($, agenteLavoro, () => true); return next(e) }   // l'aiutante parte: il lavoro va sui crediti API
    if (sp.budget <= SOGLIA_APPROVAZIONE) return via()
    if (sp.budget <= (await read($, tettoLavoro)) + 1e-9) return via()   // già scelto da Yannis con «Tetto»
    const ora = Date.now(), nome = chiaveSpesa(sp.titolo, comando)
    if ((await read($, spesaApprovate)).some(a => ora - a.ora < APPROVAZIONE_MS && a.titolo === nome && a.budget === sp.budget)) return via()
    const S = TESTI_SPESA[(linguaDa || 'it') as Lingua] ?? TESTI_SPESA.it
    await update($, spesaInAttesa, () => ({ titolo: sp.titolo, budget: sp.budget, comando, ora: Date.now() }))
    // 0.9.4: questo banner sostituisce quello del ripiego: i messaggi della coda che aspettavano lì tornano in coda
    if (ripiegoInAttesa) { const vecchie = partiInAttesa; ripiegoInAttesa = null; partiInAttesa = []; void (async () => { for (const t of vecchie) await mettiInCoda($, t) })() }
    return { deny: S.inAttesa(String(sp.budget)) }
  } catch (x) { return next(e) }
}
// altri strumenti (Codex, Gemini, Qwen…), quale si guarda ('claude', il loro id o 'tutti') e il riquadro dei prezzi di tutti i fornitori
const altri = atom({ plugin: 'utilizzo', key: 'altri' } as const, null)
const strumento = atom({ plugin: 'utilizzo', key: 'strumento' } as const, 'claude')
const prezziAperti = atom({ plugin: 'utilizzo', key: 'prezziAperti' } as const, false)
const fornitore = atom({ plugin: 'utilizzo', key: 'fornitore' } as const, 'anthropic')
// prezzi di riserva se config.json manca (dollari per milione di token, Opus 5.5)
const OPUS: Prezzo = { entrata: 4, uscita: 20, cache_scritta: 8, cache_letta: 0.2 }
// costo in dollari di [entrata, uscita, cache scritta, cache riletta]
const costo = (p: Prezzo, i: number, o: number, cw: number, cr: number) => (i * p.entrata + o * p.uscita + cw * p.cache_scritta + cr * p.cache_letta) / 1e6

const nomeMisura = (k: string) => (T.misure as any)[k] ?? T.misure.a4

// ---- numeri leggibili ----
const intero = (n: number) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, T.migliaia)
const dec = (n: number, cifre: number) => n.toFixed(cifre).replace('.', T.decimale)
function breve(n: number): string {
  if (n >= 1e9) return dec(n / 1e9, n >= 1e10 ? 0 : 1) + ' ' + T.mld
  if (n >= 1e6) return dec(n / 1e6, n >= 1e7 ? 0 : 1) + ' ' + T.mln
  if (n >= 1e4) return Math.round(n / 1e3) + ' ' + T.mila
  return intero(n)
}
// un numero di token reali riportato alla misura scelta (1 Token = 1 pagina A4, 1 libro…), es. "17 mila"
function inMisura(n: number, m: string): string {
  const v = valoreMisura(n, m)
  return v >= 1e4 ? breve(v) : v >= 10 ? intero(v) : dec(v, 1).replace(T.decimale + '0', '')
}
// griglia di scelta (mesi, anni) disegnata come immagine: caselle uguali con angoli smussati come i pulsanti dei giorni
function grigliaSvg(voci: { nome: string; scelta: boolean; oggi?: boolean }[], colonne: number): string {
  const W = 300, cw = (W - (colonne - 1) * 6) / colonne, ch = 30, gap = 6, righe = Math.ceil(voci.length / colonne)
  const H = righe * ch + (righe - 1) * gap
  const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;')
  let r = ''
  voci.forEach((v, i) => {
    const x = (i % colonne) * (cw + gap), y = Math.floor(i / colonne) * (ch + gap)
    // la scelta in bianco; oggi (giorno, mese o anno attuale) con il bordo blu
    r += `<rect x="${x + 1.5}" y="${y + 1.5}" width="${cw - 3}" height="${ch - 3}" rx="6" fill="${v.scelta ? '#ffffff' : '#2b2b2b'}"${v.oggi ? ` stroke="${BLU}" stroke-width="2.5"` : ''}/>`
    r += `<text x="${x + cw / 2}" y="${y + ch / 2 + 6}" font-size="16.5" text-anchor="middle" font-family="system-ui, sans-serif" fill="${v.scelta ? '#111111' : '#e5e5e5'}">${esc(v.nome)}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1000" viewBox="0 0 ${W} ${H}">${r}</svg>`
}
const due = (n: number) => String(n).padStart(2, '0')
const chiave = (a: number, m: number, g: number) => `${a}-${due(m + 1)}-${due(g)}`
const giorniNelMese = (a: number, m: number) => new Date(a, m + 1, 0).getDate()
function quando(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso), oggi = new Date()
  const ora = `${due(d.getHours())}:${due(d.getMinutes())}`
  if (d.toDateString() === oggi.toDateString()) return T.oggi(ora)
  const domani = new Date(oggi.getTime() + 86400000)
  if (d.toDateString() === domani.toDateString()) return T.domani(ora)
  return T.giornoAlle(`${T.giorniBrevi[d.getDay()]} ${d.getDate()} ${T.mesi[d.getMonth()].slice(0, 3)}`, ora)
}
function fa(ms: number, ora: number): string {
  const s = Math.max(0, Math.round((ora - ms) / 1000))
  if (s < 90) return T.adesso
  if (s < 3600) return T.minFa(Math.round(s / 60))
  if (s < 86400) return T.hFa(Math.round(s / 3600))
  return T.gFa(Math.round(s / 86400))
}

// numeri di più strumenti insieme (scelta «Tutti»), nella stessa forma di conta.js
function unisci(elenco: Dati[]): Dati {
  const totali = { messaggi: 0, richieste: 0, token: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0, sessioni: 0 }
  const giorni: Dati['giorni'] = {}
  for (const d of elenco) {
    for (const k of Object.keys(totali) as (keyof typeof totali)[]) totali[k] += (d.totali as any)[k] ?? 0
    for (const [g, v] of Object.entries(d.giorni)) {
      const x = giorni[g] ?? (giorni[g] = { token: 0, messaggi: 0, richieste: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0 })
      for (const k of Object.keys(x) as (keyof typeof x)[]) (x as any)[k] += (v as any)[k] ?? 0
    }
  }
  const sessioni = elenco.flatMap(d => d.sessioni).sort((a, b) => b.ultimo - a.ultimo)
  return { aggiornato: Math.max(...elenco.map(d => d.aggiornato)), totali, sessioni, giorni }
}

// ---- scelta automatica del modello ----
// Testo fisso (uguale in ogni chat, quindi resta nella cache): regole per scegliere il modello dei subagenti.
const SCELTA_MODELLO = [
  '# Model routing (Pannello Utilizzo)',
  'To save usage, give each subagent (Agent tool, `model` parameter) the cheapest model that can do its job well:',
  '- haiku: searching, finding files, listing, reading and summarising, counting, renaming, translating, formatting, checking logs or status.',
  '- sonnet: ordinary code changes, bug fixes, pages and components, tests, data cleaning, reviews and QA, running prepared renders or builds.',
  '- opus (or inherit): design and architecture, 3D modelling and rendering work that needs judgement, new websites or apps with backend and frontend, hard debugging, security, migrations, anything long or open-ended.',
  'If a cheaper model fails or the result is weak, redo that piece once with a stronger model. Never downgrade the main conversation or a subagent whose definition fixes its model.',
  'For the API helper (agente.py) pass `--modello auto`: it picks Haiku, Sonnet or Opus by itself.',
].join('\n')

// ---- giri di loop e spesa massima per richiesta ----
const T_GIRI = {
  titolo: 'Loop per richiesta',
  colonne: 'semplice · intermedia · difficile',
  nome: (n: number) => `${({ 1: 'Rapido', 2: 'Normale', 3: 'Accurato', 5: 'Preciso', 8: 'Massimo' } as Record<number, string>)[n] ?? ''} · ${n} ${n === 1 ? 'giro' : 'giri'}`,
  // «intermedia», non «media»: è la difficoltà della richiesta, e «media» accanto a un costo sembrava una media dei costi
  livelli: { leggero: 'semplice', medio: 'intermedia', pesante: 'difficile' } as Record<string, string>,
  avviso: (l: string, m: string, g: number, giro: string, max: string) => `Richiesta ${l} (${m}): ${g} ${g === 1 ? 'giro' : 'giri'} × ~${giro} → al massimo ~${max}`,
  avvisoGiri: (l: string, m: string, g: number) => `Richiesta ${l} (${m}): ${g} ${g === 1 ? 'giro' : 'giri'}`,
  consigliato: 'consigliato',
  auto: 'Consigliato (automatico)',
  autoBreve: 'auto',
  costoEffettivo: 'Costo effettivo',
  sessione: 'Prezzo API chat generale (teorico)',
  spesoVero: 'Spese effettive in crediti API',
  inCorso: 'in corso… ',
  nessuna: 'Nessuna richiesta ancora',
  totale: (n: number, t: string) => `Ultime ${n} richieste: ${t} in tutto`,
  nota: 'Consigliato (automatico) sceglie i giri migliori per costo e produttività. In bianco: la spesa massima per il livello riconosciuto nell’ultima richiesta (giri + revisione finale, prezzi API).',
}
// Livello della richiesta con le stesse regole dell'aiutante API (agente.py) e dell'estensione VS Code.
type Livello = 'leggero' | 'medio' | 'pesante'
const RE_PESANTE = /progett|architettur|design|\b3d\b|blender|render|modell|\bsito\b|siti\b|backend|frontend|app nuova|da zero|refactor|migra|sicurezza|debug difficil|ottimizz|\bplan\b|architect|from scratch|website|security|infrastruttur/i
const RE_LEGGERO = /\bcerca|\btrova|\belenca|\bleggi|riassum|\bcont(?:a|are|ami)\b|rinomin|tradu|formatt|\blog\b|\bstato\b|\bsearch|\bfind\b|\blist\b|\bread\b|summar|\bcount\b|rename|translat|\bformat\b|\bstatus\b/i
function livelloDi(t: string): Livello {
  if (RE_PESANTE.test(t) || t.length > 1500) return 'pesante'
  if (RE_LEGGERO.test(t) && t.length < 600) return 'leggero'
  return 'medio'
}
// costo stimato di UN giro ai prezzi API (lavoro + controllo); misurato: un giro di progettazione 3D con Opus ≈ 2,5 $
const COSTO_GIRO: Record<Livello, number> = { leggero: 0.05, medio: 0.4, pesante: 2.5 }
const MODELLO_LIVELLO: Record<Livello, string> = { leggero: 'Haiku', medio: 'Sonnet', pesante: 'Opus' }
// le 5 scelte: giri massimi per richiesta
const OPZIONI_GIRI = [1, 2, 3, 5, 8]
// consigliato per costo e produttività: oltre questi giri ogni giro in più migliora poco e costa di più
const CONSIGLIATI: Record<Livello, number> = { leggero: 1, medio: 2, pesante: 3 }
const giriEffettivi = (scelta: number, l: Livello) => (scelta > 0 ? scelta : CONSIGLIATI[l])
// spesa massima: i giri più la revisione finale (mezzo giro)
const dollari = (n: number) => `${n.toFixed(2).replace(".", ",")} $`
const tetto = (g: number, l: Livello) => Math.round((g + 0.5) * COSTO_GIRO[l] * 100) / 100

// ---- passaggio automatico ai crediti API ----
// Dalla soglia del piano (la finestra più piena tra 5 ore, settimana e settimana del modello), se ci sono crediti API non scaduti, la chiave e l'aiutante agente.py,
// ogni messaggio porta a Claude l'indicazione di far fare il lavoro all'aiutante, che paga con i crediti API.
// Senza crediti, chiave o aiutante non cambia niente: si continua con il piano.
// 0.9.7: è una STIMA (caricati meno registrati in uso.jsonl): il saldo vero è nella Console. Se l'aiutante ha avuto un errore di credito
// (segnoFiniti) la stima è 0 $ finché un lavoro successivo non riesce o non si carica altro credito.
let segnoFiniti: SegnoFiniti = null
function caricati(ap: Api | null): number {
  const ora = Date.now()
  return (ap?.crediti ?? []).filter(c => !c.scadenza || Date.parse(c.scadenza + 'T00:00:00') > ora).reduce((x, c) => x + (Number(c.dollari) || 0), 0)
}
// l'ultimo lavoro riuscito registrato in uso.jsonl (anche se l'ha lanciato Claude a mano): dopo l'errore di credito vuol dire che i crediti ci sono
const ultimoOk = (ap: Api | null) => Math.max(0, ...((ap as any)?.ultimi ?? []).filter((l: any) => l?.esito === 'ok').map((l: any) => Date.parse(String(l.data)) || 0))
// 0.9.24: dal rimasto si tolgono solo i lavori da quando è arrivato il credito attivo più vecchio (spesoSuCrediti); senza elenco dei lavori, il totale di prima
const spesoCredito = (ap: Api | null) => spesoSuCrediti(ap?.righe, (ap?.crediti ?? []).filter(c => !c.scadenza || Date.parse(c.scadenza + 'T00:00:00') > Date.now())) ?? ap?.speso ?? 0
function crediti(ap: Api | null): number { return stimaSaldo(caricati(ap), spesoCredito(ap), segnoFiniti, ultimoOk(ap)) }
const finitiPerAnthropic = (ap: Api | null) => (ap?.crediti ?? []).length > 0 && finitiSecondoAnthropic(segnoFiniti, caricati(ap), ultimoOk(ap))
// crediti finiti o scaduti: l'ultima lettura dice davvero 0 (o scaduti), oppure l'aiutante ha avuto un errore di credito; senza crediti inseriti non c'è nulla da dire «finiti»
function creditiFinitiDi(ap: Api | null, rip: Ripiego | null): { finiti: boolean; erroreCredito: boolean; anthropic: boolean } {
  const anthropic = finitiPerAnthropic(ap)   // 0.9.7: errore di credito segnato e ancora valido (nessuna ricarica, nessun lavoro riuscito dopo)
  const ricaricati = (ap?.crediti ?? []).length > 0 && crediti(ap) > 0.5   // dopo una ricarica un vecchio errore di credito non vale più
  const erroreCredito = !ricaricati && rip?.stato === 'errore' && /credit balance|insufficient|billing|crediti? (?:finiti|esauriti)/i.test(rip.testo ?? '')
  return { erroreCredito, anthropic, finiti: !!ap?.presente && (((ap.crediti ?? []).length > 0 && crediti(ap) <= 0.5) || erroreCredito || anthropic) }
}
let modelloInUso = ''   // per il limite settimanale del singolo modello
// il piano è la finestra più piena (5 ore, settimanale, settimanale del modello in uso), non solo le 5 ore
function passaggioApi(L: Limite[], ap: Api | null, soglia = 95, acceso = true): { attivo: boolean; piano: number; rimasto: number; manca: string } {
  const piano = pianoMassimo(L, modelloInUso).piano, rimasto = crediti(ap)
  const manca = !ap?.presente ? 'crediti' : !acceso ? 'spento' : rimasto <= 0.5 ? 'crediti' : !ap.chiave ? 'chiave' : !ap.agente ? 'agente' : ''
  return { attivo: !manca && piano >= soglia, piano, rimasto, manca }
}

// ---- ripiego automatico sui crediti API (0.9.0) ----
// Dalla soglia del piano (predefinita 95%, prima che finisca) o dopo un turno finito per limite raggiunto, il messaggio
// di Yannis non va al modello: la mod lancia da sola l'aiutante agente.py, che paga con i crediti API (la chiave la legge lui).
const ripiegoAuto = atom({ plugin: 'utilizzo', key: 'ripiegoAuto' } as const, true)
const ripiegoSoglia = atom({ plugin: 'utilizzo', key: 'ripiegoSoglia' } as const, 95)
const tettoConsole = atom({ plugin: 'utilizzo', key: 'tettoConsole' } as const, -1)   // 0.9.24: tetto mensile della Console scelto dalla persona (-1 = mai scelto → config.json, 0 = non impostato)
const larghezzaPannello = atom({ plugin: 'utilizzo', key: 'larghezza' } as const, 0)   // 0.9.27: larghezza del pannello in caratteri (larghezza.tsx); 0 = non ancora misurata
const agenteLavoro = atom({ plugin: 'utilizzo', key: 'agenteLavoro' } as const, false)   // 0.9.6: un lavoro lanciato con agente.py è in corso (il «Tetto» allora mostra il costo)
const ripiego = atom({ plugin: 'utilizzo', key: 'ripiego' } as const, null as Ripiego | null)
const inCoda = atom({ plugin: 'utilizzo', key: 'ripiegoCoda' } as const, 0)   // 0.9.4: messaggi di questa chat in coda per l'aiutante
const SOGLIE_RIPIEGO = [80, 85, 90, 95, 98]
const RIPIEGO = '(ripiego API)'   // il «comando» della spesa in attesa quando è il ripiego a chiedere l'ok
let limiteFinoA = 0          // limite raggiunto (errore del turno) valido fino a quest'ora (0 = no)
let occupato = false         // un solo aiutante alla volta: si segna subito, senza attese in mezzo (niente doppio lancio)
let fermaFiglio: (() => void) | null = null   // il pulsante Ferma della riga sopra la chat
let figlioDa = 0                              // da quando lavora l'aiutante (oltre 2 ore si ferma)
let lanciato = { testo: '', ora: 0 }          // l'ultimo messaggio dato all'aiutante: il ritento dello stesso non riparte
let cartellaSessione = ''
let ultimoTesto = ''         // l'ultimo messaggio di Yannis: si rilancia con l'aiutante se il turno finisce per limite
let ripiegoInAttesa: { testo: string; titolo: string; budget: number; giri: number; alzato: boolean } | null = null
const storia: string[] = []  // gli ultimi messaggi della chat visti dal pannello, come contesto per l'aiutante
const ricorda = (chi: string, t: string) => { if (t.trim()) { storia.push(`${chi}: ${t.trim().slice(0, 800)}`); storia.splice(0, Math.max(0, storia.length - 8)) } }
const testiRipiego = () => TESTI_RIPIEGO[(linguaDa || 'it') as Lingua] ?? TESTI_RIPIEGO.it

async function avviaRipiego($: any, r: { testo: string; titolo: string; budget: number; giri: number; alzato: boolean }) {
  if (occupato) { $.ui.toast(testiRipiego().inCoda(await mettiInCoda($, r.testo))); return }
  occupato = true
  lanciato = { testo: r.testo.trim(), ora: Date.now() }
  try { await lavoraRipiego($, r) } finally {
    occupato = false; fermaFiglio = null
    // fermato da Yannis: la coda non parte da sola, si unisce al suo prossimo messaggio
    if (fermatoDaYannis) fermatoDaYannis = false; else void svuotaCoda($).catch(() => {})
  }
}
// ---- 0.9.4: coda. Con l'aiutante occupato un messaggio di Yannis non si scarta più: va in $.store e parte dopo ----
const CODA = 'codaRipiego'
let fermatoDaYannis = false
let codaDaBanner = { testo: '', parti: [] as string[] }   // il testo unito appena preso dalla coda e i suoi messaggi
let partiInAttesa: string[] = []   // i messaggi della coda dentro il lavoro che aspetta l'ok nel banner: con «No» tornano in coda
// $.store non ha scritture atomiche: letture e scritture della coda passano una alla volta (due invii vicini non si perdono né si doppiano)
let catenaCoda: Promise<unknown> = Promise.resolve()
function inSerie<T>(f: () => Promise<T>): Promise<T> { const p = catenaCoda.then(f, f); catenaCoda = p.catch(() => {}); return p }
async function sessioneDi($: any): Promise<string> {   // si rilegge ogni volta: dopo /clear la chat ha un id nuovo
  let id = ''
  try { id = String((await $.session.id()) ?? '') } catch (x) { /* senza id: la cartella */ }
  return id || cartellaSessione || '?'
}
function mettiInCoda($: any, testo: string): Promise<number> {
  return inSerie(async () => {
    const sess = await sessioneDi($)
    let coda = leggiCoda(await Promise.resolve($.store.get(CODA)).catch(() => undefined))
    coda = aggiungiACoda(coda, testo, sess)
    try { await $.store.set(CODA, coda) } catch (x) { /* resta il conteggio: la riga lo mostra */ }
    const n = dividiCoda(coda, sess).miei.length
    try { await update($, inCoda, () => n) } catch (x) { /* solo il numero sulla riga */ }
    return n
  })
}
// toglie dalla coda i messaggi di questa chat e li restituisce (nell'ordine in cui sono stati scritti)
function prendiCoda($: any): Promise<{ testo: string }[]> {
  return inSerie(async () => {
    const sess = await sessioneDi($)
    const { miei, altri } = dividiCoda(leggiCoda(await Promise.resolve($.store.get(CODA)).catch(() => undefined)), sess)
    if (!miei.length) return []
    try { await $.store.set(CODA, altri) } catch (x) { return [] }   // se non si può togliere, restano in coda
    try { await update($, inCoda, () => 0) } catch (x) { /* solo il numero sulla riga */ }
    return miei
  })
}
// finito un lavoro (o all'avvio della chat): i messaggi in coda partono insieme, in un solo lavoro
async function svuotaCoda($: any) {
  if (occupato) return
  const miei = await prendiCoda($)
  if (!miei.length) return
  const testo = testoDaCoda(miei as any)
  let motivo: string | null = null
  try { codaDaBanner = { testo, parti: miei.map(c => c.testo) }; motivo = await ripiega($, testo, true, true) } catch (x) { motivo = null }
  if (motivo) { $.ui.toast(motivo); return }
  // l'aiutante non può partire (spento, senza crediti o chiave) o c'è stato un errore: i messaggi tornano in coda
  codaDaBanner = { testo: '', parti: [] }
  for (const c of miei) await mettiInCoda($, c.testo)
  $.ui.toast(testiRipiego().codaFerma(miei.length))
}
async function lavoraRipiego($: any, r: { testo: string; titolo: string; budget: number; giri: number; alzato: boolean }) {
  const R = testiRipiego(), ap = await read($, api), rimasti = crediti(ap)
  if (!ap?.agente) { await update($, ripiego, () => ({ stato: 'errore', titolo: r.titolo, budget: r.budget, rimasti, testo: R.manca('agente'), costo: '', aperto: true })); return }
  const prima = storia.slice(0, -1)   // l'ultimo è il messaggio stesso
  const compito = (r.testo + (prima.length ? `\n\n${R.contesto}\n${prima.join('\n')}` : '')).slice(0, 24000)
  await update($, ripiego, () => ({ stato: 'in corso', titolo: r.titolo, budget: r.budget, rimasti, testo: '', costo: '', aperto: false }))
  $.ui.toast(R.parte(dollari(rimasti)))
  let out = '', err = '', codice: number | null = null, fermato = false
  try {
    const figlio = $.process.spawn({ argv: ['python', '-I', ap.agente, '--cartella', cartellaSessione || '.', '--titolo', r.titolo, '--budget', String(r.budget), '--giri', String(r.giri), '--modello', 'auto', compito] })
    const it = figlio[Symbol.asyncIterator]()
    // Ferma (o 2 ore senza fine, al messaggio dopo): chiudere il flusso termina il figlio
    fermaFiglio = () => { fermato = true; fermatoDaYannis = true; void it.return?.() }
    figlioDa = Date.now()
    for (;;) {
      const { value, done } = await it.next()
      if (done) { codice = value?.code ?? null; break }
      if (value.stream === 'stdout') out += value.text; else err += value.text
    }
  } catch (x) { err += String((x as Error)?.message ?? x) }
  const costo = /---\s*costo:\s*([\d.,]+)\s*\$/.exec(out)?.[1] ?? ''
  const resoconto = (out.split(/\n---\s*costo:/)[0] ?? '').replace(/^---\s*modello:.*$/m, '').trim()
  // 0.9.7: l'errore di credito arriva spesso come risultato dell'aiutante con «esito: errore» e codice 0: non è un lavoro riuscito
  const testoEsito = `${resoconto}
${err}
${out}`
  const creditoErr = (codice !== 0 || !resoconto || /esito:\s*errore/i.test(out)) && eErroreCredito(testoEsito)
  const ok = codice === 0 && !!resoconto && !creditoErr
  // errore di credito dell'aiutante -> la stima va subito a 0 $ («crediti finiti secondo Anthropic»); un lavoro riuscito toglie il segno
  try {
    const nuovo = segnoDopoLavoro(segnoFiniti, ok, testoEsito, caricati(ap))
    if (JSON.stringify(nuovo) !== JSON.stringify(segnoFiniti)) { segnoFiniti = nuovo; try { await $.store.set('creditiFiniti', nuovo) } catch (x) { /* solo in questa sessione */ } }
  } catch (x) { /* la stima resta com'era */ }
  await update($, ripiego, () => ({ stato: ok ? 'finito' : 'errore', titolo: r.titolo, budget: r.budget, rimasti, testo: (ok ? resoconto : (fermato ? R.fermato + '\n' : '') + ((resoconto + '\n' + err).trim() || R.fallito)).slice(-6000), costo, aperto: true }))
  $.ui.toast(ok ? R.finito(costo || '?') : fermato ? R.fermato : R.fallito)
  ricorda('Aiutante API', resoconto)
  if (r.alzato) await update($, tettoLavoro, () => 0)   // lavoro finito: il tetto torna al predefinito
  void aggiornaApi($)
}

// decide se il messaggio va all'aiutante: null = no (resta al piano), altrimenti il motivo mostrato al posto del turno
// i limiti letti adesso uniti a quelli già noti (una lettura può portare solo le 5 ore: il settimanale resta fino al suo azzeramento)
const daLimiti = (x: any[]): Limite[] => (x ?? []).map((r: Limite) => ({ kind: r.kind, percentUsed: r.percentUsed, resetsAt: r.resetsAt }))
// 0.9.3: i limiti restano anche in $.store, con l'azzeramento: dopo un riavvio del PC la sessione nuova non ha ancora
// letto niente (rateLimits vuoto fino alla prima risposta), e senza questi il settimanale al 100% non faceva scattare il ripiego
let apiProvata = 0   // ultima rilettura dei crediti chiesta dal ripiego (al massimo una al minuto)
// Lo store si rilegge ogni volta (è un piccolo file): vale anche per più sessioni insieme, e per i valori scritti da altre.
async function limitiConSalvati($: any): Promise<{ L: Limite[]; salvati: Limite[] }> {
  const sess: Limite[] = (await read($, limiti)) ?? []
  let salvati: Limite[] = []
  try { salvati = limitiSalvati(await $.store.get('limiti')) } catch (x) { /* solo quelli della sessione */ }
  // quelli senza azzeramento non si confrontano e restano; gli altri: il più recente tra sessione e store
  return { L: uniscFinestre(sess.filter(l => !l.resetsAt), [...sess, ...salvati]), salvati }
}
async function limitiNoti($: any): Promise<Limite[]> {
  const sess = (await read($, limiti)) ?? [], { L } = await limitiConSalvati($)
  if (JSON.stringify(L) !== JSON.stringify(sess)) await metti(() => read($, limiti), (x: any) => update($, limiti, () => x), L)
  return L
}
async function salvaLimiti($: any, nuove: Limite[]): Promise<Limite[]> {
  const { L: prima, salvati } = await limitiConSalvati($), L = uniscFinestre(nuove, prima)   // la lettura di adesso vince
  await metti(() => read($, limiti), (x: any) => update($, limiti, () => x), L)
  const daSalvare = limitiSalvati(L)
  if (JSON.stringify(daSalvare) !== JSON.stringify(salvati)) try { await $.store.set('limiti', daSalvare) } catch (x) { /* si riprova alla prossima lettura */ }
  return L
}
// daYannis = scritto da lui (composer, telefono, app desktop); altrimenti viene da altre sessioni o plugin: budget minimo
async function ripiega($: any, testo: string, forza: boolean, daYannis = true): Promise<string | null> {
  const acceso = await read($, ripiegoAuto), soglia = await read($, ripiegoSoglia)
  if (!acceso || !testo.trim()) return null
  let L = await limitiNoti($)   // anche a sessione appena avviata: gli ultimi salvati, se il loro azzeramento non è passato
  try { L = await salvaLimiti($, daLimiti((await $.session.usage()).rateLimits)) } catch (x) { /* gli ultimi letti */ }
  try { modelloInUso = String((await $.session.model()) ?? '') || modelloInUso } catch (x) { /* quello già letto */ }
  let ap = await read($, api)
  if (!ap?.presente && Date.now() - apiProvata > 60000 && (forza || limiteFinoA > 0 || pianoMassimo(L, modelloInUso).piano >= soglia)) try { apiProvata = Date.now(); await aggiornaApi($); ap = await read($, api) } catch (x) { /* senza crediti letti */ }   // appena avviata: crediti non ancora letti
  const p = passaggioApi(L, ap, soglia, acceso), R = testiRipiego()
  if (limiteFinoA && Date.now() > limiteFinoA) limiteFinoA = 0   // la finestra piena si è azzerata
  if (!deveRipiegare(acceso, p.piano, soglia, limiteFinoA > 0, forza)) return null
  if (p.manca) { if (daYannis) $.ui.toast(R.manca(p.manca)); return null }   // senza crediti, chiave o aiutante si continua con il piano
  if (occupato && Date.now() - figlioDa > 2 * 3600000) fermaFiglio?.()   // bloccato da più di 2 ore: si ferma
  // 0.9.4: «in corso» senza aiutante vivo = rimasto da un ricaricamento del pannello (prima bloccava tutto, Ferma non c'era)
  if (statoRimasto((await read($, ripiego))?.stato, occupato)) await update($, ripiego, (v: Ripiego | null) => (v ? { ...v, stato: 'errore' as const, testo: R.interrotto, aperto: true } : v))
  if (occupato) return daYannis ? R.inCoda(await mettiInCoda($, testo)) : null   // le notifiche non si perdono
  // il ritento dello stesso messaggio (dopo l'errore di limite il lavoro è già partito da solo) non lo rifà: se è fallito sì
  if (daYannis && testo.trim() === lanciato.testo && Date.now() - lanciato.ora < 30 * 60000 && (await read($, ripiego))?.stato === 'finito') return R.giaFatto
  // budget proporzionato: breve 0,3 $, medio 1 $, pesante il tetto scelto (o quello calcolato); il tetto vale solo per i pesanti
  const peso = pesoDi(testo, livelloDi(testo), daYannis), scelto = tettoDi(await read($, tettoLavoro))
  const alzato = peso === 'pesante' ? scelto : undefined
  const giri_ = peso === 'breve' ? 1 : alzato ? alzato.giri : giriEffettivi(await read($, giri), peso === 'pesante' ? 'pesante' : 'medio')
  const budget = budgetRipiego(peso, alzato ? alzato.usd : tetto(giri_, 'pesante'), p.rimasto)
  const titolo = testo.trim().split(/\s+/).slice(0, 6).join(' ').slice(0, 60)
  const r = { testo, titolo, budget, giri: giri_, alzato: !!alzato }
  // le regole del banner di spesa valgono uguale: sopra 1,5 $ e sopra il tetto scelto serve l'ok
  const ora = Date.now(), nome = chiaveSpesa(titolo, RIPIEGO)
  const approvata = (await read($, spesaApprovate)).some(a => ora - a.ora < APPROVAZIONE_MS && a.titolo === nome && a.budget === budget)
  if (budget > SOGLIA_APPROVAZIONE && budget > (await read($, tettoLavoro)) + 1e-9 && !approvata) {
    // un banner nuovo sostituisce quello vecchio: i messaggi della coda che aspettavano lì tornano in coda
    // (si assegnano solo dopo che il banner è comparso: se l'update fallisce, chi ha chiamato rimette i messaggi in coda una volta sola)
    await update($, spesaInAttesa, () => ({ titolo, budget, comando: RIPIEGO, ora }))
    if (ripiegoInAttesa && partiInAttesa.length) { const vecchie = partiInAttesa; void (async () => { for (const t of vecchie) await mettiInCoda($, t) })() }
    partiInAttesa = codaDaBanner.testo && codaDaBanner.testo === testo ? codaDaBanner.parti : []
    codaDaBanner = { testo: '', parti: [] }
    ripiegoInAttesa = r
    return R.attesa(dollari(budget))
  }
  if (occupato) return daYannis ? R.inCoda(await mettiInCoda($, testo)) : null   // un altro messaggio è partito nel frattempo
  void avviaRipiego($, r)   // segna «occupato» subito, prima di ogni attesa
  return R.riga(dollari(p.rimasto))
}

// ---- disegni (SVG) ----
function barra(percento: number, colore: string): string {
  const p = Math.max(0, Math.min(100, percento))
  return `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="10" viewBox="0 0 260 10" preserveAspectRatio="none"><rect width="260" height="10" rx="5" fill="#94a3b8" fill-opacity="0.25"/><rect width="${(260 * p) / 100}" height="10" rx="5" fill="${colore}"/></svg>`
}
const coloriCss: Record<string, string> = { promptBorder: '#94a3b8', inactive: '#64748b', permission: '#8b5cf6', claude: '#d97757', warning: '#f59e0b', success: '#22c55e', error: '#ef4444', suggestion: '#3b82f6', remember: '#06b6d4', autoAccept: '#a855f7', planMode: '#14b8a6', ide: '#eab308', bashBorder: '#ec4899', cyan_FOR_SUBAGENTS_ONLY: '#06b6d4' }
const colore = (c: string) => (c.startsWith('#') ? c : coloriCss[c] ?? BLU)
function strisce(cat: { tokens: number; colore: string }[], totale: number): string {
  let x = 0, r = ''
  for (const c of cat) { const w = (260 * c.tokens) / Math.max(1, totale); r += `<rect x="${x}" y="0" width="${Math.max(0, w)}" height="10" fill="${colore(c.colore)}"/>`; x += w }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="260" height="10" viewBox="0 0 260 10" preserveAspectRatio="none"><clipPath id="c"><rect width="260" height="10" rx="5"/></clipPath><g clip-path="url(#c)"><rect width="260" height="10" fill="#94a3b8" fill-opacity="0.25"/>${r}</g></svg>`
}
const coloreLimite = (p: number) => (p >= 90 ? '#ef4444' : p >= 70 ? '#f59e0b' : BLU)

function grafico(d: Dati, s: Scelta): string {
  const n = giorniNelMese(s.anno, s.mese), larg = 9, spazio = 3, alto = 120, base = alto - 16
  const valori = Array.from({ length: n }, (_, i) => d.giorni[chiave(s.anno, s.mese, i + 1)]?.token ?? 0)
  const massimo = Math.max(1, ...valori), W = n * (larg + spazio) + 4
  // 0.9.27: il giorno si evidenzia solo nel mese di oggi; negli altri mesi nessuna barra è evidenziata
  const oggi = new Date(), meseDiOggi = s.anno === oggi.getFullYear() && s.mese === oggi.getMonth()
  let barre = ''
  valori.forEach((v, i) => {
    const h = v ? Math.max(2, ((base - 4) * v) / massimo) : 0, x = 2 + i * (larg + spazio), sel = meseDiOggi && i + 1 === s.giorno
    const titolo = T.barra(i + 1, T.mesi[s.mese], breve(v), d.giorni[chiave(s.anno, s.mese, i + 1)]?.messaggi ?? 0)
    barre += `<g><title>${titolo}</title><rect x="${x}" y="0" width="${larg}" height="${base}" fill="transparent"/>`
    barre += `<rect x="${x}" y="${base - h}" width="${larg}" height="${h}" rx="2" fill="${sel ? BLU_SCURO : BLU}"${sel ? ' stroke="#93c5fd" stroke-width="1.5"' : ''}/></g>`
    if ((i + 1) % 5 === 0 || i === 0) barre += `<text x="${x + larg / 2}" y="${alto - 3}" font-size="9" text-anchor="middle" fill="${GRIGIO}" font-family="system-ui">${i + 1}</text>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${alto}" viewBox="0 0 ${W} ${alto}"><line x1="0" y1="${base + 0.5}" x2="${W}" y2="${base + 0.5}" stroke="${GRIGIO}" stroke-opacity="0.4"/>${barre}</svg>`
}

// ---- compressione: nell'app desktop un pannello non può comprimere direttamente, quindi manda /compact come un messaggio ----
// un errore resta visibile 6 secondi, poi la scritta sparisce
async function mostraErrore($: any, testo: string) {
  await update($, comprimi, () => testo)
  $.clock.after(6000, () => { void update($, comprimi, (v: string) => (v === testo ? '' : v)) })
}
async function comprimiChat($: any): Promise<string> {
  try {
    const r: any = await $.session.compact({ instructions: T.istruzioni })
    return r && r.skip ? 'Compressione annullata' : 'Chat compressa'
  } catch (x) {
    // /compact lanciato come comando, come se la persona lo scrivesse: parte appena Claude non sta lavorando
    await $.command.run({ command: 'compact', args: T.istruzioni })
    return 'Compressione avviata (/compact)'
  }
}

// ---- 0.9.8: scritture solo se il valore cambia, e non mentre si scorre il pannello ----
let ultimoScorrimento = 0
const pausa = (ms: number) => new Promise(ok => { (globalThis as any).setTimeout(ok, ms) })
const quiete = () => attendiQuiete(() => ultimoScorrimento, pausa)
// (read e update con l'atom scritto per nome: la validazione lo richiede)
async function metti(leggi: () => Promise<any>, scrivi: (x: any) => Promise<unknown>, v: any): Promise<boolean> {
  return scriviSeCambia(leggi, scrivi, v)   // senza attese: il ripiego e i messaggi non devono mai aspettare
}

// ---- raccolta dei numeri ----
let inCorso = false
let linguaDa = ''
// ogni 2 secondi: il pannello è ancora aperto? (l'app non avvisa quando lo si chiude). Una volta per caricamento del modulo.
let controllo = false
function controllaPannello($: any) {
  if (controllo) return
  controllo = true
  $.clock.every(2000, () => {
    void (async () => {
      try {
        const su = (await $.ui.panes()).some((p: any) => p.id === PANNELLO && p.isShown)
        if ((await read($, chiuso)) === su) await update($, chiuso, () => !su)
      } catch (x) { /* si riprova */ }
    })()
  })
}
// icona del tasto «aggiorna spesa API»: due frecce in cerchio, tratto bianco sottile, sfondo trasparente
const ICONA_RICARICA = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">'
  + '<path d="M4 12a8 8 0 0 1 13.66-5.66L20 8.5"/><path d="M20 3.5v5h-5"/>'
  + '<path d="M20 12a8 8 0 0 1-13.66 5.66L4 15.5"/><path d="M4 20.5v-5h5"/></svg>'
async function ricaricaApi($: any) {
  const A = TESTI_API[(linguaDa || 'it') as Lingua] ?? TESTI_API.it
  const ok = await aggiornaApi($)
  $.ui.toast(ok ? A.aggiornato : A.nonAggiornato)
}
// rilegge solo crediti e spesa API (registro dei lavori): veloce, usata anche dall'icona «aggiorna»
async function aggiornaApi($: any): Promise<boolean> {
  try {
    const ra = await $.process.run(['node', '-e', API_JS], { timeoutMs: 20000 })
    if (ra.exitCode === 0 && ra.stdout) { const x = JSON.parse(ra.stdout) as Api; await metti(() => read($, api), (x: any) => update($, api, () => x), x); return true }
  } catch (e) { /* la sezione API resta com'era */ }
  return false
}
async function aggiorna($: any) {
  controllaPannello($)
  await quiete()   // 0.9.8: se la persona sta scorrendo il pannello, il giro dei 60 s parte dopo (al massimo 15 s); poi letture fresche
  { const tot = await usdOra($); await metti(() => read($, costoSessione), (x: any) => update($, costoSessione, () => x), tot) }
  if (usdInizio >= 0) { const c = Math.max(0, (await usdOra($)) - usdInizio); await update($, richieste, (v: Richiesta[]) => (v ?? []).map((x, i) => (i === 0 && x.inCorso ? { ...x, costo: c } : x))) }
  if (!linguaDa) {
    void update($, menu, () => '')   // una volta per caricamento: nessun menu rimasto aperto da prima
    const l = await rilevaLingua($)
    linguaDa = l
    if (TESTI[l] !== T) { T = TESTI[l]; $.ui.invalidate('ui.render') }
  }
  try {
    // "summary": la composizione della memoria stimata sul PC, senza chiamate in più
    const u = await $.session.usage({ breakdown: 'summary' })
    await salvaLimiti($, daLimiti(u.rateLimits))
    const categorie = (u.context.breakdown?.categories ?? []).filter((c: any) => !c.isDeferred && c.tokens > 0)
      .map((c: any) => ({ nome: String(c.name), tokens: Number(c.tokens), colore: String(c.color || GRIGIO) }))
    const [id, turni, modello] = await Promise.all([$.session.id(), $.session.turns(), $.session.model()])
    modelloInUso = String(modello ?? '')
    await metti(() => read($, memoria), (x: any) => update($, memoria, () => x), ({ tokens: u.context.tokens, window: u.context.window, percent: u.context.percent, categorie, id, inizio: u.startedAt, turni, modello }))
  } catch (e) { /* i limiti arrivano con la prossima risposta */ }
  await aggiornaApi($)
  if (inCorso) return
  inCorso = true
  try {
    const r = await $.process.run(['node', '-e', CONTA_JS], { timeoutMs: 300000 })
    if (r.exitCode === 0 && r.stdout) {
      const nuovi = JSON.parse(r.stdout) as Dati
      await metti(() => read($, dati), (x: any) => update($, dati, () => x), nuovi)
      await metti(() => read($, errore), (x: any) => update($, errore, () => x), '')
      await update($, scelta, (s: Scelta | null) => s ?? (() => { const o = new Date(nuovi.aggiornato); return { anno: o.getFullYear(), mese: o.getMonth(), giorno: o.getDate() } })())
    } else await metti(() => read($, errore), (x: any) => update($, errore, () => x), (r.stderr || '?').slice(0, 200))
  } catch (e) {
    await metti(() => read($, errore), (x: any) => update($, errore, () => x), String((e as Error)?.message ?? e).slice(0, 200))
  } finally { inCorso = false }
  try {
    const ra = await $.process.run(['node', '-'], { stdin: ALTRI_JS, timeoutMs: 300000 })
    if (ra.exitCode === 0 && ra.stdout) { const x = JSON.parse(ra.stdout) as Altri; await metti(() => read($, altri), (x: any) => update($, altri, () => x), x) }
  } catch (e) { /* gli altri strumenti restano com'erano */ }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const avviata = await next(e)
    try { const r0 = await $.store.get('richieste'); if (Array.isArray(r0)) await update($, richieste, () => (r0 as Richiesta[]).slice(0, 15)) } catch (x) { /* nessuna */ }
    try { const v = await $.store.get('ripiegoAuto'); if (typeof v === 'boolean') await update($, ripiegoAuto, () => v) } catch (x) { /* acceso */ }
    try { const v = await $.store.get('boxApi'); if (typeof v === 'boolean') await update($, boxApi, () => v) } catch (x) { /* chiuso */ }
    try { segnoFiniti = leggiSegno(await $.store.get('creditiFiniti')) } catch (x) { /* nessun errore di credito noto */ }
    try { const v = Number(await $.store.get('ripiegoSoglia')); if (SOGLIE_RIPIEGO.includes(v)) await update($, ripiegoSoglia, () => v) } catch (x) { /* 95% */ }
    try { const v = await $.store.get('tettoConsole'); if (typeof v === 'number' && Number.isFinite(v) && v >= 0) await update($, tettoConsole, () => v) } catch (x) { /* quello di config.json, se c'è */ }
    try { await limitiNoti($) } catch (x) { /* al primo messaggio */ }
    // 0.9.4: messaggi rimasti in coda prima del riavvio: partono con il prossimo messaggio di Yannis (si unisce a loro)
    try { const n = dividiCoda(leggiCoda(await $.store.get(CODA)), await sessioneDi($)).miei.length; await update($, inCoda, () => n); if (n) $.ui.toast(testiRipiego().codaAvvio(n)) } catch (x) { /* nessuna */ }   // i limiti salvati prima del riavvio: pannello e ripiego li hanno subito
    try { cartellaSessione = String((e as any).cwd ?? '') || (await $.process.run(['node', '-e', 'process.stdout.write(process.cwd())'], { timeoutMs: 10000 })).stdout.trim() } catch (x) { cartellaSessione = '' }
    try { const v = Number(await $.store.get('giri')); if (v === 0 || (Number.isInteger(v) && v >= 1 && v <= GIRI_MAX)) await update($, giri, () => v) } catch (x) { /* resta consigliato */ }
    // la lingua prima di aprire il pannello, così anche il titolo è nella lingua giusta
    try { linguaDa = await rilevaLingua($); T = TESTI[linguaDa] } catch (x) { linguaDa = '' }
    await update($, comprimi, () => '')   // via le scritte rimaste dalle volte prima
    await update($, menu, () => '')       // e nessun menu rimasto aperto
    await $.command.register({ name: 'utilizzo', description: T.comando })
    void $.ui.open({ id: PANNELLO, title: T.titoloPannello })
    void aggiorna($)
    $.clock.every(60000, () => { void aggiorna($) })
    controllaPannello($)
    return avviata
  })

  on('command.run', { command: 'utilizzo' }, async $ => {
    await $.ui.open({ id: PANNELLO, title: T.titoloPannello })
    void aggiorna($)
    return { text: T.pannelloAperto }
  })

  // ogni messaggio della persona: se il piano è oltre la soglia e ci sono crediti API, il lavoro va all'aiutante API
  on('prompt.submit', async ($, e, next) => {
    if (nonDeviare(e as any)) return next(e)   // /utilizzo, /compact, !comandi e messaggi interni vanno sempre al motore
    let unito = ''   // 0.9.4: il testo con i messaggi presi dalla coda (se la coda è stata svuotata, non deve perdersi)
    try {
      const scritto = String((e as any).text ?? '')
      // scritto da Yannis: al terminale, dal telefono o dall'app desktop (che arriva come «sdk»); il resto viene da altre sessioni o plugin
      const daYannis = daYannisOrigine((e as any).origin?.kind)
      if (daYannis) { ultimoTesto = scritto; ricorda('Yannis', scritto) }
      // 0.9.4: messaggi rimasti in coda (aiutante che non poteva partire): vanno insieme a questo, prima di lui
      const prima = daYannis && !occupato ? await prendiCoda($) : []
      const testoPersona = prima.length ? testoDaCoda([...prima, { testo: scritto }] as any) : scritto
      if (prima.length) { unito = testoPersona; codaDaBanner = { testo: testoPersona, parti: prima.map(c => c.testo) } }
      const motivo = await ripiega($, testoPersona, false, daYannis)
      if (motivo) return { drop: motivo }
      const contesto: string[] = []
      // il piano oltre la soglia senza ripiego (spento, crediti o aiutante mancanti): lo si dice al modello
      const sogliaR = await read($, ripiegoSoglia)
      const pa = passaggioApi(await read($, limiti), await read($, api), sogliaR, await read($, ripiegoAuto))
      // 0.9.7: il lavoro va davvero sui crediti API solo se il ripiego è attivo (piano oltre la soglia, interruttore acceso, crediti, chiave e aiutante presenti)
      const suApi = pa.attivo
      { const pm = pianoMassimo(await read($, limiti), modelloInUso)
        if (pm.piano >= sogliaR) contesto.push(`[Pannello Utilizzo] Il piano Claude è al ${Math.round(pm.piano)}% (finestra più piena: ${pm.kind}). ${pa.manca === 'spento' ? 'Ripiego automatico sui crediti API spento da Yannis.' : pa.manca ? `Ripiego sui crediti API non possibile (${pa.manca}): si continua con il piano.` : "Per i lavori usa l'aiutante agente.py (crediti API), non i crediti di utilizzo extra di claude.ai."}`) }
      const liv = livelloDi(testoPersona)
      const alzato = tettoDi(await read($, tettoLavoro))   // tetto scelto accanto a Utilizzo: sostituisce quello calcolato
      tettoInUso = !!alzato
      const g = alzato ? alzato.giri : giriEffettivi(await read($, giri), liv), max = alzato ? alzato.usd : tetto(g, liv)
      if (testoPersona.trim().length > 40) await update($, ultimoLivello, () => liv)
      usdInizio = await usdOra($)
      await update($, richieste, (v: Richiesta[]) => [{ ora: Date.now(), liv, stima: max, costo: 0, inCorso: true }, ...(v ?? []).filter(x => !x.inCorso)].slice(0, 15))
      // richieste vere (non le domande di una riga): avviso subito della stima e limiti per il loop
      if (testoPersona.trim().length > 40 || alzato) {
        $.ui.toast(suApi ? T_GIRI.avviso(T_GIRI.livelli[liv] ?? liv, MODELLO_LIVELLO[liv], g, dollari(COSTO_GIRO[liv]), dollari(max)) : T_GIRI.avvisoGiri(T_GIRI.livelli[liv] ?? liv, MODELLO_LIVELLO[liv], g))
        contesto.push(testoLimiti({ liv, modello: MODELLO_LIVELLO[liv], g, max, costoGiro: COSTO_GIRO[liv], suApi, alzato: alzato ? TESTI_TETTO.it.alzato : undefined }))
      }
      const e2 = unito ? { ...e, text: unito } : e
      return contesto.length ? next({ ...e2, context: [...(e.context ?? []), ...contesto] }) : next(e2)
    } catch (x) { return next(unito ? { ...e, text: unito } : e) }
  })

  // scelta automatica del modello: una sezione fissa nel prompt di sistema (resta nella cache, costa quasi niente),
  // così Claude dà ai subagenti il modello adatto al lavoro. Si spegne con "scelta_modello": false in config.json.
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    try {
      const ap = await read($, api)
      if (ap?.scelta === false) return r
      return { ...r, sections: [...r.sections, { id: 'utilizzo:scelta-modello', scope: 'session', text: SCELTA_MODELLO }] }
    } catch (x) { return r }
  })

  // i limiti spinti dal motore (dopo ogni turno e quando una finestra si muove di un punto)
  on('session.measure', async ($, e, next) => {
    try { const rl = (e as any).rateLimits; if (Array.isArray(rl) && rl.length) await salvaLimiti($, daLimiti(rl)) } catch (x) { /* alla prossima lettura */ }
    return next(e)
  })

  // dopo ogni risposta i limiti e la memoria cambiano: si rileggono subito
  let ultimaCompressione = 0
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId !== undefined) return r
    try {
      const motivoFine = String((e as any).reason ?? ''), risposta = String(e.answer ?? '')
      let L: Limite[] = await limitiNoti($), pieno = false
      if (motivoFine === 'error') try { L = await salvaLimiti($, daLimiti((await $.session.usage()).rateLimits)); pieno = pianoMassimo(L, modelloInUso).piano >= 100 } catch (x) { /* solo il testo */ }
      if (eErroreLimite(motivoFine, risposta) || pieno) {
          limiteFinoA = limiteFino(L, await read($, ripiegoSoglia))
          tettoInUso = false   // il tetto resta per il lavoro rilanciato con l'aiutante
          const motivo = await ripiega($, ultimoTesto, true)
          if (motivo) $.ui.toast(motivo)
      } else if (motivoFine !== 'error') ricorda('Claude', risposta)
    } catch (x) { /* resta il messaggio di Claude Code */ }
    if (tettoInUso) { tettoInUso = false; await update($, tettoLavoro, () => 0) }   // lavoro finito: torna il predefinito
    if (await read($, agenteLavoro)) await update($, agenteLavoro, () => false)
    if (usdInizio >= 0) {
      const costo = Math.max(0, (await usdOra($)) - usdInizio)
      usdInizio = -1
      { const tot = await usdOra($); await metti(() => read($, costoSessione), (x: any) => update($, costoSessione, () => x), tot) }
      await update($, richieste, (v: Richiesta[]) => (v ?? []).map((x, i) => (i === 0 && x.inCorso ? { ...x, costo, inCorso: false } : x)))
      try { await $.store.set('richieste', (await read($, richieste)).filter(x => !x.inCorso)) } catch (x) { /* resta solo in questa chat */ }
    }
    void aggiorna($)
    // compressione automatica al 40%: solo a fine risposta, al massimo una volta ogni 5 minuti
    try {
      const u = await $.session.usage()
      const p = u.context.percent ?? (u.context.tokens ? (100 * u.context.tokens) / u.context.window : 0)
      const ora = await $.clock.now()
      if (p >= SOGLIA && ora - ultimaCompressione > 300000) {
        ultimaCompressione = ora
        $.clock.after(2000, () => {
          void (async () => {
            await update($, comprimi, () => 'in corso')
            try {
              await comprimiChat($)
              await update($, comprimi, () => '')
            } catch (x) { await mostraErrore($, T.autoFallita(String((x as Error)?.message ?? x).slice(0, 160))) }
            void aggiorna($)
          })()
        })
      }
    } catch (x) { /* si riprova alla prossima risposta */ }
    return r
  })

  // clic su un riquadro del Totale (da titolo-clic.tsx): apre la sua spiegazione, o la chiude se era già aperta
  on('ui.message', async ($, e, next) => {
    const premuto = (e.data as any)?.premi
    if (typeof premuto === 'string') { const f = azioniPulsanti.get(premuto); if (f) await f({}); return {} }
    const nuovaMisura = (e.data as any)?.misura
    if (typeof nuovaMisura === 'string') { await update($, misura, () => nuovaMisura); await update($, menu, () => ''); return {} }
    // clic sull'icona delle due frecce accanto a ⓘ: rilegge subito la spesa API
    if ((e.data as any)?.ricaricaApi) { await ricaricaApi($); return {} }
    // mese o anno scelto nella griglia del menu (griglia-clic.tsx)
    const nuovoMese = (e.data as any)?.mese, nuovoAnno = (e.data as any)?.anno, nuovoGiorno = (e.data as any)?.giorno
    if (typeof nuovoMese === 'number' || typeof nuovoAnno === 'number' || typeof nuovoGiorno === 'number') {
      await update($, scelta, (v: Scelta | null) => {
        if (!v) return v
        const x = { ...v, ...(typeof nuovoMese === 'number' ? { mese: nuovoMese } : {}), ...(typeof nuovoAnno === 'number' ? { anno: nuovoAnno } : {}), ...(typeof nuovoGiorno === 'number' ? { giorno: nuovoGiorno } : {}) }
        return { ...x, giorno: Math.min(x.giorno, giorniNelMese(x.anno, x.mese)) }
      })
      await update($, menu, () => '')
      return {}
    }
    // 0.9.27: zona-info.tsx: il cursore entra su una scritta (apre la sua finestra) o ne esce (la chiude, se è ancora la sua)
    const colonne = (e.data as any)?.colonne
    if (typeof colonne === 'number' && colonne > 0) { await update($, larghezzaPannello, (x: number) => (x === colonne ? x : colonne)); return {} }
    const sopra = (e.data as any)?.infoSopra, via = (e.data as any)?.infoVia
    if (typeof sopra === 'string') { await update($, info, () => sopra); return {} }
    if (typeof via === 'string') { await update($, info, (v: string) => (v === via ? '' : v)); return {} }
    const id = (e.data as any)?.info
    if (typeof id !== 'string') return next(e)
    await update($, info, (v: string) => (v === id ? '' : id))
    return {}
  })
  // lavoro API sopra la soglia: non parte, resta in attesa dell'ok nel banner sopra la chat
  on('tool.call', { tool: 'Bash' }, ($, e, next) => guardiaSpesa($, e, next))
  on('tool.call', { tool: 'PowerShell' }, ($, e, next) => guardiaSpesa($, e, next))

  // sopra la casella dei messaggi: il banner della spesa da approvare (se c'è) e, sulla stessa riga se c'è spazio, altrimenti sotto,
  // «Tetto» per il lavoro in corso (a destra) e, a pannello chiuso, il pulsante per riaprirlo
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if ((e.props as any)?.hasSurvey) return next(e)
    const attesa = await read($, spesaInAttesa)
    const { Box, Text, Button: BottoneApp, Input, Select, Svg, Client } = $.ui.resolve(e) as any
    const Button = pulsanteDelPannello(Client, BottoneApp, Box)
    const Casella = casellaDelPannello(Client, Text, Box, Svg)
    const S = TESTI_SPESA[(linguaDa || 'it') as Lingua] ?? TESTI_SPESA.it
    const W = TESTI_TETTO[(linguaDa || 'it') as Lingua] ?? TESTI_TETTO.it
    const attuale = await read($, tettoLavoro)
    const menuTetto = (await read($, menu)) === 'tetto'   // elenco del Tetto aperto
    const scelto = tettoDi(attuale)
    const altro = !!(await read($, tettoAltro)) && !!Input   // il campo per scrivere il valore prende il posto dell'elenco, sulla stessa riga
    const errore = await read($, tettoErrore)
    const digitato = leggiTetto(String(await read($, tettoDigitato)))
    // costo totale previsto: giri × costo per giro del livello (come nel pannello) + revisione finale, mai sopra il tetto
    const liv = ((await read($, ultimoLivello)) || 'medio') as Livello
    const apT = await read($, api)
    const rimasti = apT?.presente && (apT.crediti ?? []).length ? crediti(apT) : null   // null = il pannello non li conosce
    // 0.9.6: il costo compare solo se il lavoro va davvero sui crediti API e i crediti ci sono; altrimenti solo i giri
    const rip = await read($, ripiego), R = testiRipiego(), nCoda = (await read($, inCoda)) ?? 0
    const autoT = await read($, ripiegoAuto), sogliaT = await read($, ripiegoSoglia), lavoroAgente = !!(await read($, agenteLavoro))
    const paT = passaggioApi(await read($, limiti), apT, sogliaT, autoT)
    const cf = creditiFinitiDi(apT, rip)
    const modo = modoTetto({
      apiAttivo: paT.attivo, inUso: (rip?.stato === 'in corso' && !!fermaFiglio) || (lavoroAgente && !!(e.props as any)?.isWorking),   // agenteLavoro vecchio (turno interrotto) non vale se non si sta lavorando
      servePiano: !!autoT && paT.piano >= sogliaT, creditiOk: !!apT?.presente && !!apT.chiave && !!apT.agente && crediti(apT) > 0.5, finiti: cf.finiti,
    })
    const previstoDi = (usd: number, g: number) => Math.min(usd, tetto(g, liv))
    const oltre = (prev: number) => modo === 'costo' && rimasti !== null && prev > rimasti + 1e-9
    const gPred = giriEffettivi(await read($, giri), liv), usdPred = tetto(gPred, liv)
    const chiuso_ = await read($, chiuso)
    const titolo = attesa ? (attesa.titolo || S.senzaTitolo).slice(0, 20) : ''
    const budget = attesa ? String(attesa.budget) : ''
    const imposta = (usd: number) => {
      tettoInUso = !!(e.props as any)?.isWorking || usdInizio >= 0
      void update($, tettoLavoro, () => usd)
      void update($, tettoErrore, () => '')
      void update($, tettoDigitato, () => '')
      void update($, tettoAltro, () => false)
    }
    // elenco: auto + le scelte (con i giri e il costo previsto) + «Altro…»; un valore digitato fuori elenco compare al suo posto come voce attuale
    const usdVoci = (attuale > 0 && !TETTI_USD.includes(attuale) ? [attuale, ...TETTI_USD] : TETTI_USD.slice()).sort((x, y) => x - y)
    const voce = (testo: string, prev: number, usd: number) => modo === 'costo' ? `${testo} · ${W.previsto(prev, usd)}${oltre(prev) ? ` ${W.oltre}` : ''}` : testo
    const voci0 = [
      { value: '0', label: voce(`${W.auto} · ${W.nGiri(gPred)}`, usdPred, usdPred) },
      ...usdVoci.map(u => ({ value: String(u), label: voce(W.elenco(u, giriPerTetto(u)), previstoDi(u, giriPerTetto(u)), u) })),
      ...(Input ? [{ value: ALTRO, label: W.altro }] : []),
    ]
    // crediti finiti con l'API che servirebbe: il ⚠ sta sulla voce scelta (quella che si vede nel controllo)
    const voci = modo === 'finiti' ? voci0.map(v => (v.value === String(attuale) ? { ...v, label: `${v.label} ${W.oltre}` } : v)) : voci0
    const prevDigitato = digitato !== null ? previstoDi(digitato, giriPerTetto(digitato)) : 0
    const coloreOltre = '#f97316'
    const scegli = (v: string) => {
      if (v === ALTRO) {
        altroDa = Date.now()
        void update($, tettoDigitato, () => ''); void update($, tettoErrore, () => ''); void update($, tettoAltro, () => true)
        const rid = (e as any).requestId
        if (rid) (globalThis as any).setTimeout(() => { void Promise.resolve($.ui.focus({ requestId: rid, key: 'tetto-digita' })).catch(() => {}) }, 50)   // il fuoco passa al campo appena compare
      }
      else imposta(Number(v))
    }
    const rigaRipiego = rip ? (
      <Box key="ripiego" flexDirection="column">
        <Box flexDirection="row" gap={1}>
          <Text color={rip.stato === 'errore' ? '#ef4444' : rip.stato === 'finito' ? '#22c55e' : '#3b82f6'} wrap="truncate-end">
            {rip.stato === 'in corso' ? R.riga(dollari(rip.rimasti)) : rip.stato === 'finito' ? R.fatto(rip.costo || '?') : R.fallito}
          </Text>
          {nCoda > 0 ? <Text key="ripiego-coda" dimColor>{R.inCodaRiga(nCoda)}</Text> : null}
          {rip.stato === 'in corso' ? <Button key="ripiego-ferma" label={R.ferma} onPress={() => { if (fermaFiglio) fermaFiglio(); else void update($, ripiego, (v: Ripiego | null) => (v ? { ...v, stato: 'errore' as const, testo: R.interrotto, aperto: true } : v)) }} /> : null}
          {rip.stato === 'in corso' ? null : <Button key="ripiego-apri" label={rip.aperto ? R.nascondi : R.resoconto} onPress={() => { void update($, ripiego, (v: Ripiego | null) => (v ? { ...v, aperto: !v.aperto } : v)) }} />}
          {rip.stato === 'in corso' ? null : <Button key="ripiego-chiudi" label="×" onPress={() => { void update($, ripiego, () => null) }} />}
        </Box>
        {rip.aperto && rip.testo ? <Text key="ripiego-testo" wrap="wrap">{rip.testo}</Text> : null}
      </Box>
    ) : null
    return (
      <Box flexDirection="column">
        {rigaRipiego}
        <Box flexDirection="row" flexWrap="wrap" columnGap={1} justifyContent="space-between" alignItems="center">   {/* tutto centrato in altezza nella fascia */}
          {attesa ? (
            <Box key="spesa-banner" flexDirection="row" gap={1}>
              <Text color="#f59e0b">⚠ {S.etichetta}</Text>
              <Text dimColor wrap="truncate-end">{titolo}</Text>
              <Text bold color="#ffffff">{budget} $</Text>
              <Button key="spesa-approva" label={S.approva} variant="primary" onPress={async () => {
                const ora = Date.now()
                await update($, spesaApprovate, (v: SpesaApprovata[]) => [...(v ?? []).filter(a => ora - a.ora < APPROVAZIONE_MS), { titolo: chiaveSpesa(attesa.titolo, attesa.comando), budget: attesa.budget, ora }])
                await update($, spesaInAttesa, () => null)
                if (attesa.comando === RIPIEGO) { const r = ripiegoInAttesa; ripiegoInAttesa = null; partiInAttesa = []; if (r) void avviaRipiego($, r); return }
                void $.prompt.submit({ text: S.ok(budget, titolo) })
              }} />
              <Button key="spesa-no" label={S.no} onPress={async () => {
                await update($, spesaInAttesa, () => null)
                if (attesa.comando === RIPIEGO) {
                  // 0.9.4: se aspettavano l'ok i messaggi presi dalla coda, con «No» non si perdono: tornano in coda
                  const r = ripiegoInAttesa; ripiegoInAttesa = null
                  const parti = partiInAttesa; partiInAttesa = []
                  if (r && parti.length) void (async () => { for (const t of parti) await mettiInCoda($, t) })()
                  return
                }
                void $.prompt.submit({ text: S.rifiuto(budget, titolo) })
              }} />
            </Box>
          ) : <Box />}
          <Box key="tetto-riga" position="relative" flexDirection="row" gap={1} alignSelf="center" alignItems="center">   {/* «Tetto» e la scelta sulla stessa linea, centrati in altezza */}
            {modo === 'finiti' ? <Box position="absolute" bottom={1} right={0} width={52} backgroundColor="#1c1c1c" display="none" hover={{ display: 'flex' }} borderStyle="round" borderColor="#f59e0b" paddingX={1}><Text color="#f59e0b" wrap="wrap">{W.oltre} {W.finiti}</Text></Box> : null}
            {altro ? (
              // un solo controllo, una riga: il campo prende il posto dell'elenco; Invio o uscire dal campo conferma, Esc lo chiude
              <Box key="tetto-digita-riga" flexDirection="row" gap={1}>
                <Input key="tetto-digita" label={W.etichetta} placeholder={W.digita} submitLabel="↵" autoFocus
                  onInput={(v: string) => { void update($, tettoDigitato, () => v); if (errore) void update($, tettoErrore, () => '') }}
                  onSubmit={(v: string) => { const u = leggiTetto(v); if (u === null) void update($, tettoErrore, () => W.nonValido(TETTO_MAX)); else imposta(u) }} />
                {errore ? <Text key="tetto-errore" color="#ef4444" wrap="truncate-end">{errore}</Text>
                  : digitato !== null ? <Text key="tetto-digitato-previsto" wrap="truncate-end" color={oltre(prevDigitato) ? coloreOltre : undefined}>{voce(W.elenco(digitato, giriPerTetto(digitato)), prevDigitato, digitato)}{modo === 'finiti' ? ` ${W.oltre}` : ''}</Text> : null}
              </Box>
            ) : Select ? (
              // pulsante del pannello al posto della tendina dell'app (testo centrato); le scelte si aprono sopra
              <Box key="tetto-scelta" flexDirection="column" gap={1} alignItems="flex-end">
                {menuTetto ? (
                  // 0.9.30: stesso aspetto della sezione «Loop per richiesta» — casella di selezione «auto» (■ quando attiva),
                  // campo per digitare il numero di giri, e la scritta «giri»
                  <Box key="tetto-due" flexDirection="row" gap={1} alignItems="center" justifyContent="flex-end" flexWrap="wrap">
                    <Casella id="tetto-auto" etichetta={W.auto} spuntato={attuale === 0} onPress={() => { imposta(attuale === 0 ? tettoDaGiri(gPred) : 0) }} />
                    {Input ? (
                      <Box key="tetto-giribox" borderStyle="round" borderColor="#3f3f46" width={Math.max(4, String(attuale > 0 ? giriPerTetto(attuale) : gPred).length + 3)} flexShrink={0} alignItems="center" justifyContent="center">
                        <Input key="tetto-giri" label="" defaultValue={String(attuale > 0 ? giriPerTetto(attuale) : gPred)} placeholder={String(attuale > 0 ? giriPerTetto(attuale) : gPred)} textAlign="center" width={Math.max(2, String(attuale > 0 ? giriPerTetto(attuale) : gPred).length + 1)} autoFocus
                          onInput={(v: string) => { void update($, tettoDigitato, () => v); if (errore) void update($, tettoErrore, () => '') }}
                          onSubmit={(v: string) => { const g = leggiGiri(v); if (g === null) void update($, tettoErrore, () => W.nonValidoGiri(GIRI_MAX)); else { imposta(tettoDaGiri(g)) } }} />
                      </Box>
                    ) : null}
                    <Text dimColor>{W.unitGiri}</Text>
                    {errore ? <Text key="tetto-giri-err" color="#ef4444" wrap="truncate-end">{errore}</Text> : null}
                  </Box>
                ) : null}
                <Box flexDirection="row" gap={1} alignItems="center">
                  <Text dimColor>{W.etichetta}</Text>
                  <Button key="tetto-elenco" label={`${(voci.find(v => v.value === String(attuale)) ?? voci[0]!).label} ${menuTetto ? '▴' : '▾'}`}
                    onPress={() => { void update($, menu, (x: string) => (x === 'tetto' ? '' : 'tetto')) }} />
                </Box>
              </Box>
            ) : (
              <Button key="tetto-lavoro" label={`${W.etichetta} ${(voci.find(v => v.value === String(attuale)) ?? voci[0]!).label}`}
                onPress={() => { const i = voci.findIndex(v => v.value === String(attuale)); scegli(voci[(i + 1) % voci.length]!.value === ALTRO ? '0' : voci[(i + 1) % voci.length]!.value) }} />
            )}
            {chiuso_ && !attesa ? (
              <Button key="riapri-utilizzo" label={`▤ ${T.titoloPannello}`} onPress={() => {
                void $.ui.open({ id: PANNELLO, title: T.titoloPannello })
                void update($, chiuso, () => false)
                void aggiorna($)
              }} />
            ) : null}
          </Box>
        </Box>
      </Box>
    )
  })

  // uscita dal campo del tetto (il fuoco passa ad altro): il valore valido si conferma e torna l'elenco
  on('ui.focus', { component: 'AbovePrompt' }, async ($, e, next) => {
    try {
      if (!String((e as any).element ?? '').startsWith('tetto-') && (!(e as any).plugin || (e as any).plugin === 'utilizzo') && (await read($, tettoAltro)) && Date.now() - altroDa > 600) {
        const u = leggiTetto(String(await read($, tettoDigitato)))   // uscire dal campo conferma il valore scritto, se valido
        if (u !== null) { tettoInUso = tettoInUso || usdInizio >= 0; await update($, tettoLavoro, () => u) }
        await update($, tettoAltro, () => false)
        await update($, tettoErrore, () => '')
        await update($, tettoDigitato, () => '')
      }
    } catch (x) { /* il menu resta com'è */ }
    return next(e)
  })

  // 0.9.8: mentre la persona scorre il pannello, i dati nuovi aspettano (vedi metti)
  on('ui.scroll', { component: 'Pane', requestId: PANNELLO }, async ($, e, next) => { ultimoScorrimento = Date.now(); return next(e) })

  on('ui.render', { component: 'Pane', requestId: PANNELLO }, async ($, e) => {
    const { Box, Text, Button: BottoneApp, Input, Select, Svg, Client, Link } = $.ui.resolve(e) as any
    const Button = pulsanteDelPannello(Client, BottoneApp, Box)
    const Casella = casellaDelPannello(Client, Text, Box, Svg)
    const A = TESTI_API[(linguaDa || 'it') as Lingua] ?? TESTI_API.it
    const ap = await read($, api), apApert = await read($, apiAperto), apInfo = await read($, apiInfo), boxAperto = await read($, boxApi)
    const autoRip = await read($, ripiegoAuto), sogliaRip = await read($, ripiegoSoglia)
    // 0.9.36: cliccare la levetta del ripiego (indicatore accanto alla cifra) la accende/spegne come il controllo nel box
    const cambiaRipiego = async () => { const v = !autoRip; await update($, ripiegoAuto, () => v); try { await $.store.set('ripiegoAuto', v) } catch (x) { /* solo questa chat */ } }
    azioniPulsanti.set('ripiego', cambiaRipiego)
    const X = TESTI_ALTRI[(linguaDa || 'it') as Lingua] ?? TESTI_ALTRI.en
    const alt = await read($, altri), str = await read($, strumento), przAperti = await read($, prezziAperti), forn = await read($, fornitore)
    const trovati = Object.keys(alt?.fonti ?? {})
    // 0.9.40: i link di saldo/tetto/ricarica seguono il fornitore dello strumento scelto (Claude→Anthropic, Codex→OpenAI, Gemini→Google…).
    // Dove non c'è l'indirizzo esatto di fatturazione/limiti di quel fornitore, si apre la sua pagina prezzi; per Claude restano gli indirizzi di sempre.
    const fornApi: string = str === 'claude' ? 'anthropic' : ((alt?.fonti?.[str!] as any)?.fornitore ?? 'anthropic')
    const linkFor = (ruolo: string, difetto: string): string => (alt?.link?.[`${ruolo}-${fornApi}`] ?? alt?.link?.[`prezzi-${fornApi}`] ?? difetto)
    const urlSaldo = alt?.link?.[`saldo-${fornApi}`] ?? alt?.link?.[`ricarica-${fornApi}`] ?? alt?.link?.[`prezzi-${fornApi}`] ?? SALDO_URL
    const urlTetto = linkFor('tetto', TETTO_CONSOLE_URL)
    const urlRicarica = alt?.link?.[`ricarica-${fornApi}`] ?? (fornApi === 'anthropic' ? undefined : alt?.link?.[`prezzi-${fornApi}`])
    const d = await read($, dati), L = await read($, limiti), mem = await read($, memoria)
    const s = await read($, scelta), mostraTutte = await read($, tutte), err = await read($, errore), espanso = await read($, aperto), elencoAperto = await read($, chatAperte), statoComprimi = await read($, comprimi), menuAperto = await read($, menu), infoAperta = await read($, info), m = await read($, misura)
    const mis = (n: number) => inMisura(n, m)
    const ora = d?.aggiornato ?? Date.now()
    const disegno = (source: string, alt: string, w?: number, hh?: number, interattivo?: boolean) =>
      (Svg ? <Svg source={source} alt={alt} width={w} height={hh} isInteractive={interattivo ? true : undefined} /> : <Text dimColor>{alt}</Text>)
    const barraSvg = (p: number, c: string, alt: string) => disegno(barra(p, c), alt, undefined, 10)   // 0.9.27: larghezza libera (al massimo 260 px): non blocca più il restringimento del pannello
    type Cifre = { messaggi: number; richieste: number; token: number; input: number; output: number; cacheScritta: number; cacheLetta: number; scritti?: number }
    // riquadri due per riga. Le righe sono scritte dall'ultima alla prima e mostrate al contrario (column-reverse):
    // così ogni riga è disegnata DOPO quella sotto, e la finestrella che compare sotto un riquadro resta visibile sopra di essa
    const riquadri = (c: Cifre, gruppo: string) => {
      const voci: [string, string, string][] = [
        [T.messaggiInviati, intero(c.messaggi), T.quelliCheScrivi],
        [T.richieste, intero(c.richieste), T.passiClaude],
        [T.tokenTotale, mis(c.token), T.tuttoPassato],
        [T.tokenRiletti, mis(c.cacheLetta), T.rilettiCache],
        [T.perMessaggio, mis(c.messaggi ? c.token / c.messaggi : 0), T.tokenMedia],
        [T.scrittiDaTe, mis(c.scritti ?? 0), T.tokenTuoi],
        [T.scrittiClaude, mis(c.output), T.tokenRisposta],
        [T.nuoviEntrata, mis(c.input + c.cacheScritta), T.tokenPrimaVolta],
      ]
      // tutti i riquadri larghi come quello con la scritta più lunga (celle di carattere: testo + spazi + bordo)
      // larghezza uguale per tutti senza contare celle: ogni riquadro contiene, alto 0 e invisibile, il titolo più lungo;
      // così è largo esattamente come quella scritta, con lo stesso margine a sinistra e a destra
      const piuLungo = voci.reduce((m, v) => (v[0].length > m.length ? v[0] : m), '')
      const riquadro = ([nome, valore, nota]: [string, string, string], n: number) => (
        // titolo e numero disegnati da titolo-clic.tsx: un clic sul riquadro apre la spiegazione sotto, un altro la chiude
        // (niente Button: l'app desktop lo disegna come pulsante nativo e rovina il riquadro)
        <Box key={`${gruppo}-${n}`} flexDirection="column" alignSelf="flex-start" flexGrow={0} flexShrink={0}>
        <Box flexDirection="column" borderStyle="bold" borderColor="#a1a1aa" paddingX={1} paddingY={0}>
          {Client && !senzaClic
            ? <Client key={`${gruppo}-${n}-clic`} module="./titolo-clic.tsx" props={{ id: `${gruppo}-${n}`, nome, valore, piuLungo }} />
            : [<Text dimColor size="footnote">{nome}</Text>, <Text bold size="heading">{valore}</Text>, <Box height={0} overflow="hidden"><Text size="footnote">{piuLungo}</Text></Box>]}
        </Box>
          {/* 0.9.27: la finestra blu è agganciata a un punto alto 0 messo subito sotto il riquadro bianco e largo come lui:
              parte dal suo bordo inferiore, qualunque sia l'altezza del riquadro, e copre i riquadri sotto senza spostarli.
              Deve essere «absolute»: solo quelle vengono disegnate sopra il resto (una finestra nel flusso finiva sotto le scritte) */}
          <Box position="relative" height={0}>
            <Box position="absolute" top={0} left={0} right={0} display={infoAperta === `${gruppo}-${n}` ? 'flex' : 'none'} borderStyle="bold" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}
              hover={senzaClic ? { display: 'flex' } : undefined}>
              <Text size="caption" color="#e2e8f0" wrap="wrap">{nota}</Text>
            </Box>
          </Box>
        </Box>
      )
      const righe: any[] = []
      for (let i = 0; i < voci.length; i += 2)
        righe.push(<Box key={`${gruppo}-riga-${i}`} flexDirection="row" justifyContent="flex-start" alignItems="flex-start" gap={1}>{voci.slice(i, i + 2).map((v, j) => riquadro(v, i + j))}</Box>)
      return <Box flexDirection="column-reverse" gap={1}>{righe.reverse()}</Box>
    }
    // column-reverse con l'elenco al contrario: stesso ordine a schermo, ma ogni elemento è disegnato dopo quelli sotto,
    // così le finestre che si aprono sotto un pulsante restano sopra al resto
    const sezione = (nome: string, ...righe: any[]) => <Box flexDirection="column-reverse" gap={0}>{[titolo(nome), ...righe].reverse()}</Box>
    const titolo = (t: string) => <Text bold>{t}</Text>

    // limiti
    const nomeLimite = (k: string) => (k === 'five_hour' ? T.ultime5 : k === 'seven_day' ? T.settimanale : k === 'spend_limit' ? T.spesa : k)
    const righeLimiti = L.length
      ? L.map(l => (
          <Box flexDirection="column" key={l.kind}>
            <Text>{nomeLimite(l.kind)}: <Text bold>{l.percentUsed}%</Text></Text>
            {l.resetsAt ? <Text dimColor>{T.siAzzera(quando(l.resetsAt))}</Text> : null}
            {barraSvg(l.percentUsed, coloreLimite(l.percentUsed), `${nomeLimite(l.kind)} ${l.percentUsed}%`)}
          </Box>
        ))
      : [<Text dimColor>{T.limitiDopo}</Text>]
    for (const l of alt?.limiti ?? []) {
      const nome = `${alt?.fonti[l.fonte]?.breve ?? l.fonte} · ${l.minuti >= 1440 ? X.settimana : X.ore(Math.round(l.minuti / 60))}`
      righeLimiti.push(
        <Box flexDirection="column" key={`lim-${l.fonte}-${l.minuti}`}>
          <Text>{nome}: <Text bold>{Math.round(l.percento)}%</Text></Text>
          {l.azzera ? <Text dimColor>{T.siAzzera(quando(new Date(l.azzera).toISOString()))}</Text> : null}
          {barraSvg(l.percento, coloreLimite(l.percento), `${nome} ${Math.round(l.percento)}%`)}
        </Box>,
      )
    }

    // memoria della sessione
    const pMem = mem?.percent ?? (mem?.tokens && mem.window ? (100 * mem.tokens) / mem.window : 0)

    // ---- crediti API: rimasti, scadenza, quanto costerebbe questa chat, riquadro per ricaricare ----
    const soldi = (n: number) => `${dec(n, n >= 100 ? 0 : 2)} $`
    const prezzo: Prezzo = ap?.prezzi?.['claude-opus-5-5'] ?? OPUS
    const adessoMs = Date.now()
    const attivi = (ap?.crediti ?? []).filter(c => !c.scadenza || Date.parse(c.scadenza + 'T00:00:00') > adessoMs)
    const totCredito = attivi.reduce((x, c) => x + c.dollari, 0)
    const rimasto = crediti(ap)   // 0.9.7: stima; 0 se Anthropic ha detto che i crediti sono finiti
    const dataBreve = (iso: string) => { const x = new Date(iso + 'T00:00:00'); return `${T.giorniBrevi[x.getDay()]} ${x.getDate()} ${T.mesi[x.getMonth()]}` }
    const righeCrediti: any[] = []
    if (!ap || !(ap.crediti ?? []).length) righeCrediti.push(<Text dimColor>{A.nessunCredito}</Text>)
    for (const c of ap?.crediti ?? []) {
      if (!c.scadenza) continue
      const ms = Date.parse(c.scadenza + 'T00:00:00') - adessoMs, gg = Math.ceil(ms / 86400000)
      righeCrediti.push(ms > 0
        ? <Text color={gg <= 7 ? '#f59e0b' : undefined}>{A.scade(dataBreve(c.scadenza), gg)} · {soldi(c.dollari)}</Text>
        : <Text dimColor>{A.scaduto(dataBreve(c.scadenza))}</Text>)
    }
    const dChat = d?.sessioni.find(x => x.id === mem?.id)
    const costoChat = dChat?.u ? costo(prezzo, dChat.u[0], dChat.u[1], dChat.u[2], dChat.u[3]) : 0
    const oggiK = (() => { const o = new Date(); return chiave(o.getFullYear(), o.getMonth(), o.getDate()) })()
    const costoGiorno = (k: string) => { const g = d?.giorni[k]; return g ? costo(prezzo, g.input ?? 0, g.output ?? 0, g.cacheScritta ?? 0, g.cacheLetta ?? 0) : 0 }
    const meseK = oggiK.slice(0, 7)
    const costoMese = Object.keys(d?.giorni ?? {}).filter(k => k.startsWith(meseK)).reduce((x, k) => x + costoGiorno(k), 0)
    const cfApi = creditiFinitiDi(ap, await read($, ripiego))
    // 0.9.27: larghezza che una finestra puo avere senza uscire dal pannello (4 caratteri in meno per bordo e margine del box)
    const colPannello = Number(await read($, larghezzaPannello)) || 0
    const largFinestra = (massimo: number) => (colPannello > 0 ? Math.max(16, Math.min(massimo, colPannello - 4)) : Math.min(massimo, 36))
    const TCs = TESTI_TETTO_CONSOLE[(linguaDa || 'it') as Lingua] ?? TESTI_TETTO_CONSOLE.it
    const sezioneApi = sezione(A.sez,
      // 0.9.7: il saldo è una stima (caricati meno registrati): «≈ X $ (stima)», la spiegazione al passaggio del mouse, e il collegamento al saldo vero
      totCredito > 0 ? (
        // 0.9.27: la spiegazione compare SOTTO la riga, nel flusso (non sovrapposta): pulsanti, menu e collegamenti dell'app
        // sono disegnati sempre sopra a tutto, quindi una finestra sovrapposta a loro finiva dietro
        <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end" gap={1}>
          <Box flexShrink={1}><Text>{A.rimasti(soldi(rimasto), soldi(totCredito))}</Text></Box>
          {/* la scritta blu, vera (un clic apre la Console), dentro una zona con chiave: la finestra si apre solo con il cursore sulla scritta.
              La finestra deve stare dentro la zona; parte da sotto la scritta e si allarga verso sinistra */}
          <Box key="saldo-zona" flexDirection="column" flexShrink={0}>
            {Link ? <Link key="saldo-vero" href={urlSaldo} label={A.saldoVero} /> : <Text key="saldo-vero" dimColor>{A.saldoVero}: {urlSaldo}</Text>}
            <Box position="relative" height={0}>
              <Box position="absolute" top={0} right={0} width={largFinestra(44)} display="none" hover={{ display: 'flex' }} borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}><Text wrap="wrap">{A.saldoNota}</Text></Box>
            </Box>
          </Box>
        </Box>
      ) : null,
      totCredito > 0 ? barraSvg(totCredito ? (100 * rimasto) / totCredito : 0, rimasto / Math.max(1, totCredito) < 0.2 ? '#ef4444' : '#22c55e', `${A.rimasti(soldi(rimasto), soldi(totCredito))} · ${A.saldoNota}`) : null,
      totCredito > 0 ? <Text key="stima-nota" size="caption" color={(ap?.lavori ?? 0) === 0 ? '#f59e0b' : undefined} dimColor={(ap?.lavori ?? 0) > 0}>{(ap?.lavori ?? 0) === 0 ? TCs.stimaVuota(A.saldoVero) : TCs.stimaNota(A.saldoVero)}</Text> : null,
      cfApi.anthropic ? <Text key="saldo-anthropic" size="caption" color="#f59e0b">● {A.anthropicFiniti}</Text> : null,
      // il box «Ricarica e quanto costa» con accanto la piccola icona ⓘ: la spiegazione compare solo toccandola
      <Box flexDirection="column" borderStyle="bold" paddingX={1} gap={0}>
        <Box flexDirection="row" alignItems="center" gap={1}>
          <Button key="api-ricarica" label={`${apApert ? '▾' : '▸'} ${A.apriRicarica}`} onPress={() => { void update($, apiAperto, (v: boolean) => !v) }} />
          <Button key="api-info" label="ⓘ" variant={apInfo ? 'primary' : undefined} onPress={() => { void update($, apiInfo, (v: boolean) => !v) }} />
          {/* 🔄 rilegge subito la spesa API, senza aspettare il minuto né riaprire Claude */}
          {/* due frecce bianche sottili, senza sfondo: il disegno con sopra uno strato invisibile che riceve il clic */}
          {Svg && Client
            ? <Box key="api-ricarica-dati" position="relative" flexShrink={0} flexGrow={0}>
                {disegno(ICONA_RICARICA, A.aggiorna, 22, 22)}
                <Box position="absolute" top={0} left={0} right={0} bottom={0}>
                  <Client key="clic-ricarica-api" module="./griglia-clic.tsx" width="100%" height="100%" props={{ dati: { ricaricaApi: 1 } }} />
                </Box>
              </Box>
            : <Button key="api-ricarica-dati" label="↻" plain onPress={() => { void ricaricaApi($) }} />}
        </Box>
        {apApert ? [
          // 1) quanto costa: etichetta corta a sinistra, prezzo a destra, una riga ciascuno
          <Text key="api-t1" bold color={BLU}>{A.costiTitolo}</Text>,
          ...A.costi.map(([nome, quanto]) => <Box key={`costo-${nome}`} flexDirection="row" justifyContent="space-between"><Text>{nome}</Text><Text bold>{quanto}</Text></Box>),
          <Text key="api-cento" dimColor>{A.conCento} {A.esempiCento.join(' · ')}</Text>,
          // 2) prezzi dei modelli: nome e due numeri, entrata · uscita
          <Box key="api-t2" flexDirection="row" justifyContent="space-between" marginTop={1}><Text bold color={BLU}>{A.prezziTitolo}</Text></Box>,
          <Box key="api-col" flexDirection="row" justifyContent="flex-end"><Text dimColor size="caption">{A.colonne}</Text></Box>,
          ...Object.entries(ap?.prezzi ?? { 'claude-opus-5-5': OPUS }).map(([m, p]) => (
            <Box key={`prezzo-${m}`} flexDirection="row" justifyContent="space-between">
              <Text>{A.nomeModello[m] ?? m}</Text>
              <Text bold>{dec(p.entrata, p.entrata < 1 ? 2 : 0)} $ · {dec(p.uscita, p.uscita < 1 ? 2 : 0)} $</Text>
            </Box>
          )),
          // 3) come ricaricare: tre passi numerati e il link
          <Box key="api-t3" marginTop={1}><Text bold color={BLU}>{A.ricaricaTitolo}</Text></Box>,
          ...A.passi.map((x, i) => <Text key={`passo-${i}`}>{i + 1}. {x}</Text>),
          Link ? <Link key="api-link" href={urlRicarica ?? ap?.ricarica ?? 'https://console.anthropic.com/settings/billing'} label={A.vaiConsole} /> : <Text key="api-link">{urlRicarica ?? ap?.ricarica}</Text>,
          ap?.ultimi?.length ? <Box key="api-t4" marginTop={1}><Text bold color={BLU}>{A.ultimi}</Text></Box> : null,
          ...(ap?.ultimi ?? []).map((l, i) => <Text key={`lav-${i}`} dimColor>{l.data.slice(5, 16).replace('T', ' ')} · {l.titolo} · {A.nomeModello[l.modello] ?? l.modello} · {soldi(l.costo)}</Text>),
        ] : null}
      </Box>,
      // toccando ⓘ la spiegazione compare qui, SOTTO il box di «Ricarica e costo» (0.9.27: prima si apriva sopra)
      apInfo ? (
        <Box flexDirection="column" borderStyle="bold" borderColor={BLU} paddingX={1} gap={1}>
          {/* tutto il testo dei crediti sta qui dentro: si vede solo toccando ⓘ */}
          <Box flexDirection="column">
            {righeCrediti}
            <Text dimColor>{A.lavori(ap?.lavori ?? 0, soldi(ap?.speso ?? 0))}</Text>
            {d ? <Text>{A.questaChat(soldi(costoChat))}</Text> : null}
            {d ? <Text dimColor>{A.oggiMese(soldi(costoGiorno(oggiK)), soldi(costoMese))}</Text> : null}
          </Box>
          {/* scelta automatica del modello: regole, lavori per modello, risparmio rispetto al modello di punta */}
          <Box flexDirection="column">
            <Text bold color={BLU}>{A.sceltaTitolo}: {ap?.scelta === false ? A.sceltaSpenta : A.sceltaAttiva}</Text>
            {ap?.scelta === false ? null : A.sceltaRegole.map((r, i) => <Text key={`regola-${i}`} size="caption">{r}</Text>)}
            {Object.entries(ap?.perModello ?? {}).map(([m, x]) => <Text key={`permod-${m}`} dimColor size="caption">{A.perModello(A.nomeModello[m] ?? m, x.lavori, soldi(x.costo))}</Text>)}
            {(ap?.risparmio ?? 0) > 0 ? <Text color="#22c55e" size="caption">{A.risparmio(soldi(ap?.risparmio ?? 0))}</Text> : null}
          </Box>
          {ap && !ap.chiave ? <Text color="#f59e0b" size="caption">{A.senzaChiave}</Text> : null}
          <Text size="caption">{A.nonClaudeCode}</Text>
          <Text dimColor size="caption">{A.stima}</Text>
          <Text dimColor size="caption">{A.saldoNota}</Text>
        </Box>
      ) : null,
    )

    // giri di loop per richiesta: un menu a scelta multipla (consigliato o una delle 5 scelte, con i costi),
    // e sotto un secondo menu, solo da guardare, con il costo effettivo delle ultime richieste
    const NBSP = String.fromCharCode(160)
    const gScelta = await read($, giri)
    const livNow = ((await read($, ultimoLivello)) || 'medio') as Livello
    const gAttivi = giriEffettivi(gScelta, livNow)
    const rich = (await read($, richieste)) ?? []
    const totSessione = await read($, costoSessione)
    const scegli = (n: number) => { void update($, giri, () => n); void $.store.set('giri', n) }
    const tre = (n: number) => `${soldi(tetto(n, 'leggero'))} · ${soldi(tetto(n, 'medio'))} · ${soldi(tetto(n, 'pesante'))}`
    // cifra con il $ attaccato ("1,00$"): cosi non va mai a capo da solo
    const soldiUniti = (n: number) => soldi(n).replace(/\s+\$/g, '$')
    // voce corta, su una riga: nome · numero di giri · ≈ costo
    const voceGiri = (n: number, auto: boolean) => `${T_GIRI.nome(n).split(' · ')[0]} · ${n}${auto ? ' (auto)' : ''} · ≈ ${soldiUniti(tetto(n, livNow))}`
    const opzGiri = [
      // 0.9.27: voci corte, su una riga sola: nome · numero di giri · ≈ costo (gli spazi non vanno a capo)
      { value: '0', label: voceGiri(CONSIGLIATI[livNow], true) },
      ...OPZIONI_GIRI.map(n => ({ value: String(n), label: voceGiri(n, false) })),
    ]
    const ora2 = (t: number) => { const d0 = new Date(t); return `${String(d0.getHours()).padStart(2, '0')}:${String(d0.getMinutes()).padStart(2, '0')}` }
    // 0.9.27: al posto della parola un cerchio colorato: verde semplice, arancione intermedia, rosso difficile
    const CERCHIO_LIVELLO: Record<string, string> = { leggero: '#22c55e', medio: '#f59e0b', pesante: '#ef4444' }
    const opzCosti = rich.length
      ? rich.map((x, i) => ({ value: String(i), label: `${ora2(x.ora)} · ${soldi(x.costo)}${x.inCorso ? ' …' : ''}` }))
      : [{ value: '0', label: T_GIRI.nessuna }]
    const totale = rich.filter(x => !x.inCorso).reduce((t, x) => t + x.costo, 0)
    const rigaCosto = (scritta: string, cifra: string, sopra: number) => (
      <Box flexDirection="row" flexWrap="wrap" alignItems="flex-end" marginTop={sopra}>
        {String(scritta).split(' ').filter(Boolean).map(parola => <Text>{parola + NBSP}</Text>)}
        <Box flexGrow={1} flexShrink={0} flexDirection="row" justifyContent="flex-end"><Text bold color="#ffffff">{cifra.split(' ').join(NBSP)}</Text></Box>
      </Box>
    )
    // 0.9.30: il selettore «Loop per richiesta», estratto in una funzione così compare sia nel box API sia nel box «Cosa contiene
    // la chat» (serve anche quando si lavora sul piano, non solo sui crediti API; «pref» dà chiavi diverse alle due copie).
    // Niente più tendina: una casella di selezione «auto» (quadrato pieno ■ quando è attiva), un campo in cui si digita il numero
    // di giri, e il costo stimato. Digitare un numero spegne «auto»; premere «auto» torna al valore consigliato.
    const faiGiri = (pref: string) => (
      <Box flexDirection="row" alignItems="center" gap={1} flexWrap="wrap">
        <Casella id={`${pref}-auto`} etichetta={T_GIRI.autoBreve} spuntato={gScelta === 0} onPress={() => { scegli(gScelta === 0 ? gAttivi : 0) }} />
        {Input ? (
          <Box key={`${pref}-numbox`} borderStyle="round" borderColor="#3f3f46" width={Math.max(4, String(gAttivi).length + 3)} flexShrink={0} alignItems="center" justifyContent="center">
            <Input key={`${pref}-num`} label="" defaultValue={String(gAttivi)} placeholder={String(gAttivi)} textAlign="center" width={Math.max(2, String(gAttivi).length + 1)}
              onSubmit={(v: string) => { const n = leggiGiri(v); if (n !== null) scegli(n) }} />
          </Box>
        ) : (
          <Button key={`${pref}-num-b`} label={String(gAttivi)} onPress={() => { scegli(gScelta === 0 ? gAttivi : 0) }} />
        )}
        <Text dimColor>{`≈ ${soldiUniti(tetto(gAttivi, livNow))}`}</Text>
      </Box>
    )
    // 0.9.29: la stessa sezione «loop per richiesta», da mostrare anche dentro il box «Cosa contiene la chat»
    const sezioneGiriChat = sezione(T_GIRI.titolo, <Box key="giri2-riquadro" flexDirection="column" borderStyle="bold" paddingX={1}>{faiGiri('giri2')}</Box>)
    const sezioneGiri = sezione(T_GIRI.titolo,
      // il riquadro è scritto al contrario (column-reverse) perché la finestra sia disegnata per ultima e copra quello che c'è
      // sotto; mentre è aperta, il menu dei costi sotto diventa testo semplice (i menu dell'app sono disegnati sempre sopra a tutto).
      <Box key="giri-riquadro" flexDirection="column-reverse" borderStyle="bold" paddingX={1} gap={0}>
        {[
        faiGiri('giri'),
        <Box marginTop={1}><Text dimColor size="caption">{T_GIRI.costoEffettivo}</Text></Box>,
        // 0.9.27: menu dei costi disegnato dal pannello (quello dell'app accetta solo testo e si apre dove vuole lui):
        // si apre sempre verso il basso e ogni riga ha accanto il cerchio colorato del suo livello
        <Box key="giri-costi-blocco" flexDirection="column">
          <Box flexDirection="row" alignItems="center" gap={1}>
            <Button key="giri-costi-apri" label={`${opzCosti[0].label.split(' ').join(NBSP)} ${menuAperto === 'costi' ? '▴' : '▾'}`} onPress={() => { void update($, menu, (x: string) => (x === 'costi' ? '' : 'costi')) }} />
            {rich.length ? <Text color={CERCHIO_LIVELLO[rich[0].liv] ?? '#f59e0b'}>●</Text> : null}
          </Box>
          {menuAperto === 'costi' && rich.length ? (
            <Box position="relative" height={0}>
              <Box position="absolute" top={0} left={0} width={largFinestra(Math.max(...opzCosti.map(o => o.label.length)) + 7)} flexDirection="column" borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}>
                {rich.map((x, i) => (
                  <Box key={`giri-costi-voce-${i}`} flexDirection="row" alignItems="center" gap={1}>
                    <Text color="#e2e8f0">{opzCosti[i].label.split(' ').join(NBSP)}</Text>
                    <Text color={CERCHIO_LIVELLO[x.liv] ?? '#f59e0b'}>●</Text>
                  </Box>
                ))}
              </Box>
            </Box>
          ) : null}
        </Box>,
        // 0.9.27: con il pannello stretto la scritta va a capo parola per parola e la cifra resta a destra, sulla stessa riga
        // dell'ultima parola; solo se non ci sta scende sotto, sempre a destra e mai spezzata tra numero e $
        rigaCosto(T_GIRI.sessione, soldi(totSessione), 1),
        ap?.presente ? rigaCosto(T_GIRI.spesoVero, soldi(ap.speso ?? 0), 0) : null,
        rich.length > 1 ? <Text dimColor size="caption">{T_GIRI.totale(rich.filter(x => !x.inCorso).length, soldi(totale))}</Text> : null,
        ].filter(Boolean).reverse()}
      </Box>,
    )

    const listino = alt?.listino
    const fornitori = Object.entries(listino?.fornitori ?? {})
    const fScelto = listino?.fornitori[forn] ? forn : fornitori[0]?.[0]
    const cifra = (n: number) => dec(n, n < 1 ? 2 : n < 10 && n % 1 ? 2 : 0)
    const sezionePrezzi = fornitori.length ? (
      <Box flexDirection="column" borderStyle="bold" paddingX={1} gap={1}>
        <Box flexDirection="row" alignItems="center"><Button key="prezzi-tutti" label={`${przAperti ? '▾' : '▸'} ${X.prezzi(fornitori.length)}`} onPress={() => { void update($, prezziAperti, (v: boolean) => !v) }} /></Box>
        {przAperti ? [
          <Box key="prezzi-fornitori" flexDirection="row" flexWrap="wrap" gap={1}>
            {fornitori.map(([id, f]) => <Button key={`forn-${id}`} label={f.nome} variant={id === fScelto ? 'primary' : undefined} onPress={() => { void update($, fornitore, () => id) }} />)}
          </Box>,
          <Box key="prezzi-col" flexDirection="row" justifyContent="flex-end"><Text dimColor size="caption">{X.colonne}</Text></Box>,
          ...Object.entries(listino?.fornitori[fScelto ?? '']?.modelli ?? {}).map(([m, p]) => (
            <Box key={`listino-${m}`} flexDirection="column">
              <Box flexDirection="row" justifyContent="space-between"><Text>{m}</Text><Text bold>{cifra(p.entrata)} $ · {cifra(p.uscita)} $</Text></Box>
              {p.nota ? <Text dimColor size="caption">{p.nota}</Text> : null}
            </Box>
          )),
          <Text key="prezzi-nota" dimColor size="caption">{X.nota}</Text>,
          listino?.letto ? <Text key="prezzi-letto" dimColor size="caption">{X.letto(listino.letto)}</Text> : null,
          (() => {
            const f = listino?.fornitori[fScelto ?? ''], url = f && alt?.link?.[f.link]
            return url ? (Link ? <Link key="prezzi-link" href={url} label={X.pagina(f.nome)} /> : <Text key="prezzi-link">{url}</Text>) : null
          })(),
        ] : null}
      </Box>
    ) : null

    // ---- 0.9.5: tutto ciò che riguarda l'API in UN solo box, chiuso di default (la riga sola ricorda crediti e ripiego) ----
    const BX = TESTI_BOX[(linguaDa || 'it') as Lingua] ?? TESTI_BOX.it
    const rip0 = await read($, ripiego)
    const pa = passaggioApi(L, ap, sogliaRip, autoRip)
    // l'avviso solo se l'ultima lettura dice davvero crediti a 0 (o scaduti), o se l'aiutante ha avuto un errore di credito: mai perché manca altro
    const creditiFiniti = creditiFinitiDi(ap, rip0).finiti
    const ripiegoRiga = ap?.presente ? (() => {
      const testo = creditiFiniti && !pa.attivo ? '' : pa.attivo ? X.apiAttivo(Math.round(pa.piano))
        : pa.manca === 'chiave' ? X.apiChiave : pa.manca === 'agente' ? X.apiAgente
          : pa.manca === 'spento' ? '' : pa.manca === 'crediti' ? '' : X.apiPronto(sogliaRip)
      const RR = testiRipiego()
      return (
        <Box flexDirection="column">
          {testo ? <Text size="caption" color={pa.attivo ? '#22c55e' : pa.manca && pa.manca !== 'spento' ? '#f59e0b' : undefined} dimColor={!pa.attivo && !pa.manca}>{testo}</Text> : null}
          <Box flexDirection="row" gap={1} flexWrap="wrap">
            <Casella id="ripiego-auto" etichetta={RR.interruttore} spuntato={autoRip} onPress={cambiaRipiego} />
            {Select ? <Select key="ripiego-soglia" label={RR.soglia} options={SOGLIE_RIPIEGO.map(s => ({ value: String(s), label: `${s}%` }))} value={String(sogliaRip)}
              onSelect={async (v: string) => { const n = Number(v); await update($, ripiegoSoglia, () => n); try { await $.store.set('ripiegoSoglia', n) } catch (x) { /* solo questa chat */ } }} /> : null}
          </Box>
        </Box>
      )
    })() : null
    // ---- 0.9.24: tetto mensile della Console: link alla Console, menu del tetto, spesa del mese. Nessun collegamento alla Console, nessuna chiave ----
    const TC = TESTI_TETTO_CONSOLE[(linguaDa || 'it') as Lingua] ?? TESTI_TETTO_CONSOLE.it
    const tettoC = tettoConsoleValido(await read($, tettoConsole), (ap as any)?.tettoConsole)
    const usatiMese = spesaMeseUtc((ap as any)?.righe, Date.now())
    const stTetto = statoTetto(tettoC, usatiMese)
    const opzioniTetto = [0, ...TETTI_CONSOLE, ...(tettoC > 0 && !TETTI_CONSOLE.includes(tettoC) ? [tettoC] : [])].sort((a, b) => a - b)
    const tettoRiga = ap?.presente ? (
      // scritto al contrario e mostrato con column-reverse: la riga con la finestra è disegnata per ultima, così la finestra copre la scritta sotto
      <Box key="tetto-console" flexDirection="column-reverse">
        {[
        // riga scritta al contrario (row-reverse + wrap-reverse, allineata a sinistra): a schermo resta «Alza il tetto · Tetto · si imposta
        // manualmente», anche quando va a capo, ma la nota è disegnata PRIMA della finestra, che così la copre.
        // La finestra si apre solo con il cursore sulla scritta blu (gruppo «scope») e parte subito sotto la riga di «Alza il tetto».
        <Box flexDirection="row-reverse" justifyContent="flex-end" alignItems="center" gap={1} flexWrap="wrap-reverse">
          <Text key="tetto-nota" size="caption" dimColor>{TC.nota}</Text>
          <Box flexDirection="column">
            <Box flexDirection="row" alignItems="center" gap={1}>
              <Box key="tetto-zona" flexDirection="column" flexShrink={0}>
                {Link ? <Link key="tetto-alza" href={urlTetto} label={TC.alza} /> : <Text key="tetto-alza" dimColor>{TC.alza}: {urlTetto}</Text>}
                <Box position="relative" height={0}>
                  <Box position="absolute" top={0} left={0} width={largFinestra(44)} display="none" hover={{ display: 'flex' }} borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}><Text wrap="wrap">{TC.info}</Text></Box>
                </Box>
              </Box>
              {Select ? <Select key="tetto-menu" label={TC.menu} options={opzioniTetto.map(n => ({ value: String(n), label: n > 0 ? `${n} $` : TC.nonImp }))} value={String(tettoC)}
                onSelect={async (v: string) => { const n = Number(v); await update($, tettoConsole, () => n); try { await $.store.set('tettoConsole', n) } catch (x) { /* solo questa chat */ } }} /> : null}
            </Box>
          </Box>
        </Box>,
        stTetto.stato === 'nonImpostato'
          ? <Text size="caption" dimColor>{TC.invito}</Text>
          : <Text size="caption" color={stTetto.stato === 'raggiunto' ? '#ef4444' : stTetto.stato === 'vicino' ? '#f59e0b' : undefined}>{TC.riga(soldi(tettoC), soldi(usatiMese))}{stTetto.stato === 'raggiunto' ? ` · ${TC.raggiunto}` : ''}</Text>,
        ].reverse()}
      </Box>
    ) : null
    // 0.9.27: il box finisce dopo la cifra; lo stato del ripiego è il cerchio accanto (verde acceso, arancione spento)
    const titoloBox = `${boxAperto ? '▾' : '▸'} ${BX.titolo}${ap?.presente ? ` · ${BX.rimasti(soldi(rimasto))}` : ''}`
    const interni = [
      creditiFiniti ? <Box key="box-finiti" flexDirection="row" flexWrap="wrap" gap={1}><Text size="caption" color="#f59e0b">● {cfApi.anthropic ? A.anthropicFiniti : X.apiFiniti}</Text>{Link ? <Link key="box-saldo-vero" href={urlSaldo} label={A.saldoVero} /> : <Text size="caption" dimColor>{urlSaldo}</Text>}</Box> : null,
      ripiegoRiga,
      tettoRiga,
      (ap as any)?.presente ? sezioneApi : null,
      sezioneGiri,
      sezionePrezzi,
    ].filter(Boolean)
    const sezioneBox = (
      <Box flexDirection="column-reverse" borderStyle="bold" paddingX={1} gap={1}>
        {[
          <Box flexDirection="column">
            <Box flexDirection="row" alignItems="center" gap={1}>
              <Button key="box-api" label={titoloBox} onPress={() => { const v = !boxAperto; void update($, boxApi, () => v); try { void Promise.resolve($.store.set('boxApi', v)).catch(() => {}) } catch (x) { /* solo questa chat */ } }} />
              {/* 0.9.37: interruttore a levetta del ripiego (Svg + strato cliccabile): verde acceso / grigio spento; cliccandolo si accende/spegne, passandoci sopra si apre la spiegazione */}
              {Svg && Client && !senzaClic
                ? <Box key="lev-ripiego" position="relative" flexShrink={0}>
                    <Svg source={levettaSvg(autoRip, '#3b82f6')} alt={autoRip ? 'acceso' : 'spento'} width={28} height={16} />
                    <Box position="absolute" top={0} left={0} right={0} bottom={0}>
                      <Client key="zona-ripiego" module="./clic.tsx" width="100%" height="100%" props={{ id: 'ripiego', info: true }} />
                    </Box>
                  </Box>
                : <Text color={autoRip ? '#3b82f6' : '#52525b'}>{autoRip ? '◉' : '◯'}</Text>}
              {/* 0.9.31: pallino rosso dei crediti finiti, anch'esso con la sua spiegazione quando lo si preme */}
              {creditiFiniti && !boxAperto ? (Client ? <Client key="zona-finiti" module="./zona-info.tsx" props={{ id: 'finiti', testo: '●', colore: '#ef4444' }} />
                : <Text color="#ef4444">●</Text>) : null}
            </Box>
            <Box position="relative" height={0}>
              <Box position="absolute" top={0} left={0} right={0} display={infoAperta === 'ripiego' ? 'flex' : 'none'} borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}><Text wrap="wrap">{BX.ripiegoInfo(autoRip, sogliaRip)}</Text></Box>
              <Box position="absolute" top={0} left={0} right={0} display={infoAperta === 'finiti' ? 'flex' : 'none'} borderStyle="round" borderColor="#ef4444" backgroundColor="#1c1c1c" paddingX={1}><Text wrap="wrap">{BX.finitiInfo}</Text></Box>
            </Box>
          </Box>,
          boxAperto ? <Box flexDirection="column-reverse" gap={1}>{[...interni].reverse()}</Box> : null,
        ].filter(Boolean).reverse()}
      </Box>
    )

    const parti: any[] = [
      // solo mentre conta la prima volta; poi la riga sparisce
      d ? null : <Text dimColor>{T.stoContando}</Text>,
      sezione(T.sezLimiti, <Box flexDirection="column" gap={1}>{righeLimiti}</Box>),
      sezioneBox,
      sezione(T.sezMemoria,
        // comprimere adesso: Claude riassume la chat e libera memoria, senza aspettare il 97%. Chiede conferma.
        <Box flexDirection="row" justifyContent="space-between" alignItems="center">
          <Text><Text bold>{Math.round(pMem)}%</Text><Text dimColor>  {T.autoAl(SOGLIA)}</Text></Text>
          {statoComprimi === 'in corso'
            ? <Text dimColor>{T.comprimo}</Text>
            : statoComprimi === 'conferma'
              ? <Box flexDirection="row" gap={1}>
                  <Button key="comprimi-si" label={T.siComprimi} onPress={async () => {
                    await update($, comprimi, () => 'in corso')
                    try {
                      await comprimiChat($)
                      await update($, comprimi, () => '')
                    } catch (x) {
                      // si mostra il motivo vero per qualche secondo, poi sparisce
                      await mostraErrore($, T.nonRiuscita(String((x as Error)?.message ?? x).slice(0, 160)))
                    }
                    void aggiorna($)
                  }} />
                  <Button key="comprimi-no" label={T.annulla} onPress={() => { void update($, comprimi, () => '') }} />
                </Box>
              : <Button key="comprimi" label={T.comprimiOra} onPress={() => { void update($, comprimi, () => 'conferma') }} />}
        </Box>,
        statoComprimi === 'conferma' ? <Text dimColor>{T.spiegaComprimi}</Text>
          : statoComprimi && statoComprimi !== 'in corso' ? <Text dimColor>{statoComprimi}</Text> : null,
        <Text dimColor>{mem?.tokens ? T.diToken(breve(mem.tokens), breve(mem.window)) : '—'}</Text>,
        mem?.categorie?.length
          ? disegno(strisce(mem.categorie.filter(c => c.nome !== 'Free space'), mem.window), T.composizione, undefined, 10)
          : barraSvg(pMem, pMem >= 85 ? '#f59e0b' : BLU, T.memoriaPct(Math.round(pMem)))),
      // il riquadro che spiega cosa c'è nella memoria di questa chat
      mem ? (
        <Box flexDirection="column" borderStyle="bold" paddingX={1} gap={0}>
<Box flexDirection="row" alignItems="center"><Button key="contenuto" label={`${espanso ? '▾' : '▸'} ${T.cosaContiene}`} onPress={() => { void update($, aperto, (v: boolean) => !v) }} /></Box>
          {espanso ? [
          // 0.9.29: la sezione «loop per richiesta» anche qui, così è a portata di mano anche lavorando sul piano
          <Box key="giri-chat-wrap" marginBottom={1}>{sezioneGiriChat}</Box>,
          (() => {
            const d0 = d?.sessioni.find(x => x.id === mem.id)
            return [
              <Text>{d0 && d0.titolo !== 'Senza titolo' ? d0.titolo : T.questaChat}</Text>,
              <Text dimColor>{T.iniziata(mem.inizio ? quando(new Date(mem.inizio).toISOString()) : '—', mem.turni, mem.modello)}</Text>,
            ]
          })(),
          mem.categorie.filter(c => c.nome !== 'Free space').sort((a, b) => b.tokens - a.tokens).map(c => (
            <Box flexDirection="column" key={c.nome}>
              <Text><Text color={colore(c.colore)}>● </Text>{T.memoria[c.nome] ?? c.nome}: <Text bold>{breve(c.tokens)}</Text></Text>
              <Text dimColor>{T.dellaMemoria(Math.round((100 * c.tokens) / Math.max(1, mem.window)))}</Text>
            </Box>
          )),
          mem.categorie.length === 0 ? <Text dimColor>{T.composizioneArriva}</Text> : null,
          (() => { const libero = mem.categorie.find(c => c.nome === 'Free space'); return libero ? <Text dimColor>{T.spazioLibero(breve(libero.tokens))}</Text> : null })(),
          ] : null}
        </Box>
      ) : null,
    ]
    parti.push(err ? <Text key="errore-conteggio" color="red">{T.erroreConteggio(err)}</Text> : null)   // 0.9.8: posto fisso, anche vuoto
    if (!d) return <Box flexDirection="column" gap={1}>{parti}</Box>
    const scelto = str === 'tutti' && trovati.length ? 'tutti' : str !== 'claude' && alt?.fonti[str] ? str : 'claude'
    const dv: Dati = scelto === 'claude' ? d : scelto === 'tutti' ? unisci([d, ...trovati.map(k => alt!.fonti[k]!.dati)]) : alt!.fonti[scelto]!.dati
    // pulsanti per scegliere lo strumento: solo se sul PC c'è almeno un altro strumento oltre a Claude Code
    const sceltaStrumento = trovati.length ? (
      <Box flexDirection="column" gap={0}>
        <Text dimColor size="footnote">{X.strumento}</Text>
        <Box flexDirection="row" flexWrap="wrap" gap={1}>
          {[['claude', 'Claude'], ...trovati.map(k => [k, alt!.fonti[k]!.breve]), ['tutti', X.tutti]].map(([k, nome]) => (
            <Button key={`strumento-${k}`} label={nome} variant={k === scelto ? 'primary' : undefined} onPress={() => { void update($, strumento, () => k!) }} />
          ))}
        </Box>
      </Box>
    ) : null
    const nonTrovati = (alt?.cercati ?? []).filter(c => !c.trovato).map(c => c.nome)
    const erroriAltri = (alt?.cercati ?? []).filter(c => c.errore).map(c => <Text color="#f59e0b" size="caption">{X.errore(c.nome, c.errore)}</Text>)

    // sessioni e totali
    const conta = (st: string) => dv.sessioni.filter(x => x.stato === st).length
    const t = dv.totali
    parti.push(
      sceltaStrumento,
      sezione(T.sessioni,
        // accanto a «bloccate» una piccola ⓘ: la nota sugli altri strumenti compare solo passandoci sopra (key sul Box visibile, mai su quello nascosto)
        <Box key="sessioni-riga" position="relative" flexDirection="row" alignItems="flex-end" gap={1}>
          {/* 0.9.27: ogni numero nel suo riquadro, con la scritta sopra, centrata sul riquadro */}
          {([[T.alLavoro, conta('al lavoro'), BLU], [T.ferme, conta('ferma'), undefined], [T.bloccate, conta('bloccata'), '#ef4444']] as [string, number, string | undefined][]).map(([nome, num, colore], n) => (
            <Box key={`sessioni-casella-${n}`} flexDirection="column" alignItems="center" flexShrink={0}>
              <Text dimColor size="footnote">{nome.split(' ').join(String.fromCharCode(160))}</Text>
              <Box flexDirection="row" justifyContent="center" borderStyle="bold" borderColor="#a1a1aa" paddingX={1} paddingTop={0} paddingBottom={0.17}>
                {Client ? <Client key={`sessioni-cifra-${n}`} module="./pulsante.tsx" props={{ id: `sessioni-cifra-${n}`, testo: String(num), grassetto: true, ...(colore ? { colore } : {}) }} /> : <Text bold color={colore}>{String(num)}</Text>}
              </Box>
            </Box>
          ))}
          {/* la finestra si apre solo col clic sulla ⓘ (un altro clic la chiude), non passandoci sopra */}
          {Client ? <Client key="sessioni-info" module="./info-clic.tsx" props={{ id: 'sessioni', grande: true }} /> : <Text dimColor>ⓘ</Text>}
          <Box position="absolute" top={4} left={0} right={0} display="none" hover={Client ? undefined : { display: 'flex' }} flexDirection="column" gap={1} borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}>
            <Text size="caption" color="#e2e8f0">{T.notaStati}</Text>
            {!trovati.length && alt ? <Text size="caption" color="#e2e8f0">{X.nessuno(nonTrovati.join(', '))}</Text> : null}
          </Box>
        </Box>,
        <Text dimColor>{T.suTot(t.sessioni)}</Text>,
        // 0.9.27: la finestra della ⓘ si apre appena sotto «su N in tutto», sopra a quello che segue
        Client && infoAperta === 'sessioni' ? (
          <Box position="relative" height={0}>
            <Box position="absolute" top={0} left={0} right={0} flexDirection="column" gap={1} borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1}>
              <Text size="caption" color="#e2e8f0">{T.notaStati}</Text>
              {!trovati.length && alt ? <Text size="caption" color="#e2e8f0">{X.nessuno(nonTrovati.join(', '))}</Text> : null}
            </Box>
          </Box>
        ) : null,
        ...erroriAltri),
      sezione(T.totale,
        // la misura in cui mostrare i token: un pulsante, e solo quando lo premi compare l'elenco delle scelte.
        // L'elenco si apre SOPRA i box sottostanti: il blocco del pulsante è scritto dopo i riquadri e mostrato prima (column-reverse),
        // così è disegnato per ultimo e la finestra resta in primo piano
        <Box flexDirection="column-reverse" gap={1}>
        {riquadri(t, 'tot')}
        <Box position="relative" flexDirection="column">
        <Box flexDirection="row" alignItems="center" gap={1}>
          <Button key="scegli-misura" label={nomeMisura(m).nome} onPress={() => { void update($, menu, (x: string) => (x === 'misura' ? '' : 'misura')) }} />
          <Text>{T.ugualeToken}</Text>
        </Box>
        {menuAperto === 'misura' ? (
          <Box position="relative" height={0}><Box position="absolute" top={0} left={0} right={0} flexDirection="column" gap={1} borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" padding={1}>
            <Box flexDirection="column" alignItems="stretch" gap={1}>
              {Object.keys(MISURE).map(k => (
                <Button key={`misura-${k}`} label={nomeMisura(k).nome.replace(/^1 /, '')} variant={k === m ? 'primary' : undefined} onPress={() => { void update($, misura, () => k); void update($, menu, () => '') }} />
              ))}
            </Box>
            <Text dimColor size="caption">{nomeMisura(m).spiega}</Text>
          </Box></Box>
        ) : null}
        </Box>
        </Box>),
    )

    // grafico del mese
    if (s) {
      const anni = Array.from(new Set(Object.keys(dv.giorni).map(k => Number(k.slice(0, 4))).concat(new Date().getFullYear()))).sort()
      const cambia = (nuova: Partial<Scelta>) => update($, scelta, (v: Scelta | null) => {
        const x = { ...(v ?? s), ...nuova }
        return { ...x, giorno: Math.min(x.giorno, giorniNelMese(x.anno, x.mese)) }
      })
      const adesso = new Date()
      // griglia di scelta: immagine con le caselle (angoli smussati) e sopra, nella stessa disposizione,
      // una zona invisibile per ogni casella che riceve il clic (griglia-clic.tsx)
      const grigliaScelta = (chiave: string, voci: { v: number; nome: string; scelta: boolean; oggi?: boolean }[], colonne: number) => (
        <Box position="relative" flexDirection="column">
          {disegno(grigliaSvg(voci, colonne), chiave === 'giorno' ? T.giorno : chiave === 'mese' ? T.mese : T.anno)}
          {Client && !senzaClic
            ? <Box position="absolute" top={0} left={0} right={0} bottom={0} flexDirection="column">
                {Array.from({ length: Math.ceil(voci.length / colonne) }, (_, r) => (
                  <Box key={`riga-${chiave}-${r}`} flexDirection="row" flexGrow={1}>
                    {Array.from({ length: colonne }, (_, c) => {
                      const x = voci[r * colonne + c]
                      return (
                        <Box key={`zona-${chiave}-${r}-${c}`} width={`${Math.floor(100 / colonne)}%`} flexGrow={1}>
                          {x ? <Client key={`clic-${chiave}-${x.v}`} module="./griglia-clic.tsx" width="100%" height="100%" props={{ dati: { [chiave]: x.v } }} /> : null}
                        </Box>
                      )
                    })}
                  </Box>
                ))}
              </Box>
            : null}
        </Box>
      )
      const sposta = (passi: number) => { const m = s.mese + passi; void cambia({ anno: s.anno + Math.floor(m / 12), mese: ((m % 12) + 12) % 12 }) }
      const g = dv.giorni[chiave(s.anno, s.mese, s.giorno)]
      const mese: Cifre = { messaggi: 0, richieste: 0, token: 0, input: 0, output: 0, cacheScritta: 0, cacheLetta: 0, scritti: 0 }
      for (let i = 1; i <= giorniNelMese(s.anno, s.mese); i++) {
        const x = dv.giorni[chiave(s.anno, s.mese, i)]
        if (x) { mese.token += x.token; mese.messaggi += x.messaggi; mese.richieste += x.richieste ?? 0; mese.input += x.input ?? 0; mese.output += x.output ?? 0; mese.cacheScritta += x.cacheScritta ?? 0; mese.cacheLetta += x.cacheLetta ?? 0; mese.scritti = (mese.scritti ?? 0) + (x.scritti ?? 0) }
      }
      parti.push(sezione(T.perGiorno,
        // giorno, mese e anno al centro, ognuno con il titolo sopra la sua scelta; le frecce dei mesi ai lati
        // frecce dei mesi ai due lati; giorno, mese e anno interi in mezzo (nessuno si restringe, così il testo non si taglia)
        // distanze uguali tra tutti i pulsanti (space-between); ogni pulsante largo almeno quanto il suo titolo, testo al centro
        <Box position="relative" flexDirection="row" justifyContent="space-between" alignItems="flex-end" width="100%">
          <Box flexShrink={0}><Button key="mese-prima" label="◀" stretto onPress={() => sposta(-1)} /></Box>
          {([
            [T.giorno, 'giorno', String(s.giorno), Array.from({ length: giorniNelMese(s.anno, s.mese) }, (_, i) => ({ value: String(i + 1), label: String(i + 1) })), (v: string) => cambia({ giorno: Number(v) })],
            [T.mese, 'mese', String(s.mese), T.mesi.map((m, i) => ({ value: String(i), label: m })), (v: string) => cambia({ mese: Number(v) })],
            [T.anno, 'anno', String(s.anno), anni.map(a => ({ value: String(a), label: String(a) })), (v: string) => cambia({ anno: Number(v) })],
          ] as [string, string, string, { value: string; label: string }[], (v: string) => unknown][]).map(([nome, k, valore, opzioni, scegli]) => (
            <Box key={k} position="relative" flexDirection="column" alignItems="center" gap={0} flexShrink={0}>
              <Text dimColor size="footnote">{nome}</Text>
              {/* un pulsante senza frecce: toccandolo si apre sotto una finestra con le scelte una sotto l'altra */}
              <Box flexDirection="row" justifyContent="center" width="100%"><Button key={`scegli-${k}`} label={opzioni.find(o => o.value === valore)?.label ?? valore}
                stretto   /* 0.9.27: nessuna larghezza minima: ogni casella è stretta quanto la sua scritta */ onPress={() => { void update($, menu, (m: string) => (m === k ? '' : k)) }} /></Box>
              {k === 'anno' && menuAperto === 'anno' && anni.length === 1 ? (
                // senza larghezza fissa: la finestra prende la misura del suo contenuto, così l'anno si legge intero
                // a filo sotto la casella dell'anno, stretta quanto l'anno: l'ancora alta 0 sta subito dopo il pulsante
                <Box position="relative" height={0} width="100%"><Box position="absolute" top={0} right={0} width={10} flexDirection="row" justifyContent="center" borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" paddingX={1} paddingY={0.25}>
                  <Button key={`op-anno-${anni[0]}`} stretto label={String(anni[0])} variant="primary" onPress={() => { void cambia({ anno: anni[0] }); void update($, menu, () => '') }} />
                </Box></Box>
              ) : null}
            </Box>
          ))}
          <Box flexShrink={0}><Button key="mese-dopo" label="▶" stretto onPress={() => sposta(1)} /></Box>
          {/* mese e anno: finestra larga quanto tutto il riquadro, le voci una sotto l'altra, sopra il grafico */}
          {menuAperto === 'mese' || (menuAperto === 'anno' && anni.length > 1) ? (
            // griglia disegnata (angoli smussati) con sopra uno strato invisibile che riceve il clic (griglia-clic.tsx)
            <Box position="absolute" top={3} right={0} width={menuAperto === 'anno' && anni.length < 3 ? `${anni.length * 33}%` : '100%'} flexDirection="column" borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" padding={1}>
              {grigliaScelta(menuAperto, menuAperto === 'mese'
                ? T.mesi.map((nome, i) => ({ v: i, nome, scelta: i === s.mese, oggi: i === adesso.getMonth() && s.anno === adesso.getFullYear() }))
                : anni.map(a => ({ v: a, nome: String(a), scelta: a === s.anno, oggi: a === adesso.getFullYear() })), menuAperto === 'anno' ? Math.min(3, anni.length) : 3)}
            </Box>
          ) : null}
          {/* giorni: finestra larga quanto tutto il riquadro, numeri in colonne allineate (7 per riga), sopra il grafico */}
          {menuAperto === 'giorno' ? (
            <Box position="absolute" top={3} left={0} right={0} flexDirection="column" borderStyle="round" borderColor={BLU} backgroundColor="#1c1c1c" padding={1}>
              {grigliaScelta('giorno', Array.from({ length: giorniNelMese(s.anno, s.mese) }, (_, i) => ({
                v: i + 1, nome: String(i + 1), scelta: i + 1 === s.giorno,
                oggi: i + 1 === adesso.getDate() && s.mese === adesso.getMonth() && s.anno === adesso.getFullYear(),
              })), 7)}
            </Box>
          ) : null}
        </Box>,
        disegno(grafico(dv, s), T.tokenPerGiorno(T.mesi[s.mese], s.anno), undefined, 120, true),
        <Box flexDirection="column" alignItems="flex-start">
          <Text bold>{s.giorno} {T.mesi[s.mese]} {s.anno}</Text>
          <Text dimColor>{T.rigaGiorno(mis(g?.token ?? 0), g?.messaggi ?? 0)}</Text>
        </Box>,
      ), sezione(T.totaleDi(T.mesi[s.mese], s.anno), riquadri(mese, 'mese')))
    } else parti.push(null, null)   // 0.9.8: stessi posti anche senza giorno scelto

    // per chat
    // le chat del mese scelto raggruppate per giorno: i giorni più recenti in cima, e in ogni giorno le chat più recenti
    const km = s ? `${s.anno}-${due(s.mese + 1)}` : ''
    const delMese = dv.sessioni.filter(x => (x.mesi?.[km]?.[0] ?? 0) > 0 || (x.mesi?.[km]?.[1] ?? 0) > 0)
    const giorniMese = Array.from(new Set(delMese.flatMap(x => Object.keys(x.giorni ?? {}).filter(k => k.startsWith(km))))).sort().reverse()
    const elenco = mostraTutte ? giorniMese : giorniMese.slice(0, 7)
    const chat: any[] = []
    for (const g of elenco) {
      const [aa, mm, gg] = g.split('-').map(Number)
      const qui = delMese.map(x => { const v = x.giorni?.[g]; return v && (v[0] > 0 || v[1] > 0) ? { ...x, token: v[0], messaggi: v[1], richieste: v[2] } : null })
        .filter((x): x is NonNullable<typeof x> => !!x).sort((a, b) => b.ultimo - a.ultimo)
      chat.push(
        <Box key={g} flexDirection="column" gap={1}>
          <Text bold color={BLU}>{T.giorni[new Date(aa, mm - 1, gg).getDay()]} {gg} {T.mesi[mm - 1]}</Text>
          {qui.map(x => (
            <Box flexDirection="column" key={`${g}-${x.id}`}>
              <Text bold>{x.stato === 'al lavoro' ? '● ' : x.stato === 'bloccata' ? '■ ' : ''}{(x.titolo === 'Senza titolo' ? T.senzaTitolo : x.titolo).slice(0, 48)}</Text>
              <Text>{T.rigaChat(intero(x.messaggi), mis(x.token), mis(x.richieste ? x.token / x.richieste : 0))}</Text>
              <Text dimColor>{x.progetto} · {T.ultimaAttivita(fa(x.ultimo, Date.now()))}</Text>
            </Box>
          ))}
        </Box>,
      )
    }
    // le singole chat in un riquadro che si apre solo quando lo si vuole guardare
    parti.push(
      <Box flexDirection="column" borderStyle="bold" paddingX={1} gap={1}>
        <Box flexDirection="row" alignItems="center"><Button key="per-chat" label={`${elencoAperto ? '▾' : '▸'} ${T.perChat(s ? T.mesi[s.mese] + ' ' + s.anno : '', delMese.length)}`} onPress={() => { void update($, chatAperte, (v: boolean) => !v) }} /></Box>
        {elencoAperto ? chat : null}
        {elencoAperto && giorniMese.length > 7
          ? <Button key="tutte" label={mostraTutte ? T.mostraMeno : T.mostraTutti(giorniMese.length)} onPress={() => { void update($, tutte, (v: boolean) => !v) }} />
          : null}
      </Box>,
    )
    // firma centrata in fondo (la nota sugli stati sta nella ⓘ accanto a «bloccate»)
    // 0.9.27: testo che resta centrato anche quando va a capo (pannello stretto): ogni parola è un pezzo a sé in una riga
    // che va a capo e centra ogni sua riga; lo spazio dopo la parola è uno spazio che non si spezza
    const centrato = (testo: string, p: Record<string, unknown>) => (
      <Box flexDirection="row" flexWrap="wrap" justifyContent="center" width="100%">
        {String(testo).split(' ').filter(Boolean).map((parola, i, tutte) => <Text {...p}>{parola + (i < tutte.length - 1 ? ' ' : '')}</Text>)}
      </Box>
    )
    parti.push(
      <Box flexDirection="column" alignItems="center" width="100%" gap={1}>
        {centrato(T.creatoDa, { dimColor: true, size: 'footnote' })}
        {/* logo e QR in un solo disegno: un clic lo gira nel QR di youppyapps.com, un altro lo rigira (tutto in CSS dentro l'SVG) */}
        {Svg ? <Svg source={LOGO_QR_YOUPPY} alt="YouppyApps: logo e codice QR di youppyapps.com" width={72} height={72} isInteractive /> : null}
        {centrato(T.youppyGira, { dimColor: true, size: 'caption' })}
        <Box flexDirection="column" alignItems="center" width="100%" gap={0}>{centrato(T.youppyDescr.join(' '), { size: 'footnote', color: '#e2e8f0' })}</Box>   {/* un testo solo: va a capo dove serve, ogni riga piena e centrata */}
        <Text size="footnote"><Link href="https://youppyapps.com" label="youppyapps.com ↗" /></Text>
      </Box>,
    )   // firma dell'autore, logo che si gira nel QR, descrizione e link a YouppyApps

    // riga vuota larga quanto il pannello: misura la larghezza per le finestre (larghezza.tsx)
    if (Client) parti.push(<Client key="misura-larghezza" module="./larghezza.tsx" width="100%" height={1} props={{}} />)
    return <Box flexDirection="column-reverse" gap={1}>{[...parti].reverse()}</Box>
  })
}

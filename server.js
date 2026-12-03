// Jeu « Entreprise apprenante » : petit serveur temps réel sans dépendance.
// - /            : page des téléphones d'équipe (aucun compte nécessaire)
// - /ecran       : écran projeté (protégé par HOST_KEY si définie : /ecran?cle=VOTRE_CLE)
// - /events      : flux temps réel (Server-Sent Events)
// - POST /state  : l'écran publie l'état du jeu
// - POST /presence : un téléphone publie son équipe et sa réponse
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const HOST_KEY = process.env.HOST_KEY || "";
const PUB = path.join(__dirname, "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".mp3": "audio/mpeg", ".mp4": "video/mp4", ".webm": "video/webm", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".json": "application/json", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".svg": "image/svg+xml", ".ico": "image/x-icon" };

let lastState = null;            // dernier état publié par l'écran (texte JSON)
const hosts = new Set();         // flux SSE des écrans
const teams = new Set();         // flux SSE des téléphones
const presences = new Map();     // id téléphone -> { p, conn, timer }

function send(res, event, data) { try { res.write(`event: ${event}\ndata: ${data}\n\n`); } catch (e) {} }
function peersJSON() {
  const out = [];
  for (const [id, v] of presences) if (v.conn > 0 && v.p) out.push({ id, p: v.p });
  return JSON.stringify(out);
}
function broadcastPeers() { const d = peersJSON(); for (const h of hosts) send(h, "peers", d); }
function readBody(req, max = 8192) {
  return new Promise((ok, ko) => {
    let b = ""; req.on("data", c => { b += c; if (b.length > max) { ko(new Error("too big")); req.destroy(); } });
    req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch (e) { ko(e); } });
  });
}
const keyOk = k => !HOST_KEY || k === HOST_KEY;

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const p = url.pathname;

  if (p === "/events" && req.method === "GET") {
    const role = url.searchParams.get("role");
    const id = (url.searchParams.get("id") || "").slice(0, 40);
    if (role === "host" && !keyOk(url.searchParams.get("cle") || "")) { res.writeHead(403); return res.end("Clé invalide"); }
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "Connection": "keep-alive", "X-Accel-Buffering": "no" });
    res.write("retry: 2000\n\n");
    const ping = setInterval(() => { try { res.write(": ping\n\n"); } catch (e) {} }, 15000);
    if (role === "host") {
      hosts.add(res); send(res, "peers", peersJSON());
      req.on("close", () => { clearInterval(ping); hosts.delete(res); });
    } else {
      teams.add(res); if (lastState) send(res, "state", lastState);
      if (id) { const v = presences.get(id) || { p: null, conn: 0, timer: null }; clearTimeout(v.timer); v.conn++; presences.set(id, v); broadcastPeers(); }
      req.on("close", () => {
        clearInterval(ping); teams.delete(res);
        const v = id && presences.get(id);
        if (v) { v.conn--; if (v.conn <= 0) { v.timer = setTimeout(() => { if (v.conn <= 0) { presences.delete(id); broadcastPeers(); } }, 8000); } broadcastPeers(); }
      });
    }
    return;
  }

  if (p === "/state" && req.method === "POST") {
    if (!keyOk(req.headers["x-cle"] || "")) { res.writeHead(403); return res.end(); }
    try { const d = await readBody(req); const s = JSON.stringify(d); if (s !== lastState) { lastState = s; for (const t of teams) send(t, "state", s); } res.writeHead(204); res.end(); }
    catch (e) { res.writeHead(400); res.end(); }
    return;
  }

  if (p === "/presence" && req.method === "POST") {
    try {
      const d = await readBody(req, 2048);
      const id = String(d.id || "").slice(0, 40);
      if (!id || typeof d.p !== "object" || d.p === null) throw new Error("bad");
      const v = presences.get(id) || { p: null, conn: 0, timer: null };
      const tid = typeof d.p.tid === "string" && /^[a-z0-9]{4,20}$/.test(d.p.tid) ? d.p.tid : null;
      const tname = typeof d.p.tname === "string" ? d.p.tname.replace(/[\u0000-\u001f\u007f<>]/g, "").slice(0, 24) : null;
      v.p = { tid, tname, g: typeof d.p.g === "string" ? d.p.g.slice(0, 20) : null,
              ans: d.p.ans && Number.isInteger(d.p.ans.r) && Number.isInteger(d.p.ans.c) ? { r: d.p.ans.r, c: d.p.ans.c } : null };
      presences.set(id, v); broadcastPeers();
      res.writeHead(204); res.end();
    } catch (e) { res.writeHead(400); res.end(); }
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
  if (p === "/sante") { res.writeHead(200, { "Content-Type": "text/plain" }); return res.end("ok"); }
  let file = (p === "/" || p === "/ecran" || p === "/ecran/") ? "index.html" : decodeURIComponent(p).replace(/^\/+/, "");
  const full = path.normalize(path.join(PUB, file));
  if (!full.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(full, (err, stat) => {
    if (err || !stat.isFile()) { res.writeHead(404); return res.end("Introuvable"); }
    const type = TYPES[path.extname(full)] || "application/octet-stream";
    const cache = file === "index.html" ? "no-cache" : "public, max-age=86400";
    const range = req.headers.range;
    const m = range && /^bytes=(\d*)-(\d*)$/.exec(range);
    if (m && (m[1] !== "" || m[2] !== "")) {
      let start = m[1] === "" ? stat.size - Number(m[2]) : Number(m[1]);
      let end = m[1] === "" || m[2] === "" ? stat.size - 1 : Number(m[2]);
      if (start < 0) start = 0;
      if (end >= stat.size) end = stat.size - 1;
      if (start > end || start >= stat.size) { res.writeHead(416, { "Content-Range": `bytes */${stat.size}` }); return res.end(); }
      res.writeHead(206, { "Content-Type": type, "Content-Length": end - start + 1, "Content-Range": `bytes ${start}-${end}/${stat.size}`, "Accept-Ranges": "bytes", "Cache-Control": cache });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(full, { start, end }).pipe(res);
    }
    res.writeHead(200, { "Content-Type": type, "Content-Length": stat.size, "Accept-Ranges": "bytes", "Cache-Control": cache });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(full).pipe(res);
  });
});

server.listen(PORT, () => console.log(`Jeu prêt sur le port ${PORT}${HOST_KEY ? " (écran protégé par clé)" : ""}`));

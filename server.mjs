// Serves only built assets. Signaling is ephemeral and limited to two peers per room.
import { createServer } from "node:http";
import { createReadStream, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { WebSocketServer } from "ws";
const root = resolve("dist"),
  rooms = new Map();
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".gz": "application/octet-stream",
  ".txt": "text/plain",
};
const server = createServer((req, res) => {
  const path = req.url.split("?")[0];
  const file = resolve(root, "." + (path === "/" ? "/index.html" : path));
  const type = mime[extname(file)];
  if (
    !["GET", "HEAD"].includes(req.method) ||
    !file.startsWith(root + sep) ||
    !type ||
    !statSync(file, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, {
    "Content-Type": type,
    "Cache-Control": path === "/" ? "no-store" : "public, max-age=3600",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Permissions-Policy": "microphone=(self), camera=()",
    "X-Frame-Options": "DENY",
  });
  createReadStream(file)
    .on("error", () => res.destroy())
    .pipe(res);
});
const sockets = new WebSocketServer({
  server,
  path: "/signal",
  maxPayload: 48000,
});
sockets.on("connection", (ws, req) => {
  if (
    !URL.canParse(req.headers.origin) ||
    new URL(req.headers.origin).host !== req.headers.host ||
    sockets.clients.size > 32
  )
    return ws.close();
  let room,
    token,
    n = 0;
  const send = (data) => ws.readyState === 1 && ws.send(JSON.stringify(data));
  const timer = setInterval(() => {
    if (!room || ++n > 3) ws.terminate();
    else ws.ping();
  }, 20000);
  ws.on("pong", () => (n = 0));
  ws.on("error", () => ws.terminate());
  ws.on("close", () => {
    clearInterval(timer);
    if (room && rooms.get(token) === room) {
      rooms.delete(token);
      for (const peer of room) if (peer !== ws) peer.close();
    }
  });
  ws.on("message", (raw) => {
    try {
      const m = JSON.parse(raw);
      if (!room) {
        token = m.room;
        if (!/^[0-9a-f]{32}$/.test(token) || typeof token !== "string")
          return ws.close();
        if (m.host && !rooms.has(token)) rooms.set(token, []);
        const existing = rooms.get(token);
        if (!existing || existing.length !== (m.host ? 0 : 1))
          return ws.close();
        room = existing;
        room.push(ws);
        send({
          joined: true,
          ice: process.env.TURN_URL
            ? [
                {
                  urls: process.env.TURN_URL,
                  username: process.env.TURN_USER,
                  credential: process.env.TURN_PASSWORD,
                },
              ]
            : [],
        });
        if (room.length === 2) room[0].send('{"offer":true}');
      } else if (room.length === 2 && (m.sdp || m.candidate))
        room.find((p) => p !== ws)?.send(JSON.stringify(m));
    } catch {
      ws.close();
    }
  });
});
server.listen(
  Number(process.env.PORT || 4180),
  process.env.BIND || "127.0.0.1",
  () => console.log("Wizard Tower listening on " + server.address().port),
);


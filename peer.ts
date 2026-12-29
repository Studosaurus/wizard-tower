import { Peer, type DataConnection } from "peerjs";
import { outgoing, hear, start, muteOutput } from "./audio";
export const link = {
  all: false,
  best: false,
  active: false,
  host: false,
  ready: false,
  other: false,
  connected: false,
  status: "",
  url: "",
  mode: 0,
  muted: false,
  latency: 0,
  round: 0,
  invited: location.hash.slice(1),
  signal: "",
};
let pc: RTCPeerConnection | undefined,
  socket: WebSocket | CloudSignal | undefined,
  dc: RTCDataChannel | undefined,
  timer = 0;
export const hooks = {
  message: (_m: any) => {},
  refresh: () => {},
  begin: () => {},
  lost: () => {},
};
export function send(m: object, optional = false) {
  if (dc?.readyState === "open" && (!optional || dc.bufferedAmount < 64000))
    dc.send(JSON.stringify(m));
}
export function leave() {
  link.active = link.connected = link.ready = link.other = false;
  link.mode = 0;
  link.round = 0;
  link.all = link.best = false;
  muteOutput();
  clearInterval(timer);
  const conn = pc;
  pc = undefined;
  dc?.close();
  conn?.close();
  socket?.close();
  dc = undefined;
  socket = undefined;
}
function channel(ch: RTCDataChannel) {
  dc = ch;
  ch.onopen = () => {
    link.connected = true;
    link.status = "Connected · choose Ready";
    hooks.refresh();
    timer = window.setInterval(() => send({ ping: performance.now() }), 2200);
  };
  ch.onmessage = (e) => {
    try {
      const m = JSON.parse(e.data);
      if (m.ping) {
        send({ pong: m.ping });
        return;
      }
      if (m.pong) {
        link.latency = Math.round(performance.now() - m.pong);
        return;
      }
      if (m.ready) {
        link.other = true;
        hooks.refresh();
        launch();
        return;
      }
      if (m.launch && !link.host && link.ready) {
        link.all = !!m.all;
        link.best = !!m.best;
        begin();
        return;
      }
      if (link.active && m.round === link.round) hooks.message(m);
    } catch {
      console.warn("Discarded invalid duel message");
    }
  };
}
export function ready() {
  if (!link.connected) return;
  start();
  link.ready = true;
  send({ ready: true });
  hooks.refresh();
  launch();
}
function launch() {
  if (link.host && link.ready && link.other) {
    send({ launch: true, all: link.all, best: link.best });
    begin();
  }
}
function begin() {
  link.round++;
  link.active = true;
  link.ready = link.other = false;
  hooks.begin();
}
export function openRoom(room = "") {
  leave();
  start();
  link.host = !room;
  link.url = "";
  const token = room || crypto.randomUUID().replaceAll("-", "");
  const url = new URL("/signal", location.origin);
  url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
  const ws = (socket =
    location.hostname.endsWith(".github.io") ||
    location.hostname.endsWith(".vercel.app") ||
    import.meta.env.VITE_CLOUD === "true"
      ? new CloudSignal(token, !!room)
      : new WebSocket(url));
  link.status = "Opening room…";
  function fail(reason: string) {
    if (socket !== ws) return;
    leave();
    link.status = reason;
    hooks.lost();
  }
  ws.onerror = () =>
    fail("Invitation service unavailable. Open the multiplayer server link.");
  ws.onclose = () =>
    fail(
      link.connected
        ? "Rival disconnected. Create a new room."
        : "Invitation expired, occupied or unavailable.",
    );
  ws.onopen = () => ws.send(JSON.stringify({ room: token, host: !room }));
  ws.onmessage = async (e: {data:string}) => {
    if (socket !== ws) return;
    try {
      const m = JSON.parse(e.data);
      if (m.joined) {
        const conn = (pc = new RTCPeerConnection({
          iceServers: [{ urls: "stun:stun.l.google.com:19302" }, ...m.ice],
        }));
        link.status = room ? "Connecting to host…" : "Waiting for your friend";
        if (!room) link.url = location.origin + location.pathname + "#" + token;
        hooks.refresh();
        conn.onconnectionstatechange = () => {
          if (conn.connectionState === "failed")
            fail(
              "Direct connection blocked. Try another network or configure TURN.",
            );
        };
        conn.onicecandidate = (e) => {
          if (e.candidate && ws.readyState === 1)
            ws.send(JSON.stringify({ candidate: e.candidate }));
        };
        conn.ondatachannel = (e) => channel(e.channel);
        conn.ontrack = (e) => hear(e.track);
        conn.addTrack(outgoing());
        if (!room) channel(conn.createDataChannel("duel"));
        return;
      }
      const conn = pc!;
      if (m.offer) {
        await conn.setLocalDescription(await conn.createOffer());
        ws.send(JSON.stringify({ sdp: conn.localDescription }));
      }
      if (m.sdp) {
        await conn.setRemoteDescription(m.sdp);
        if (m.sdp.type === "offer") {
          await conn.setLocalDescription(await conn.createAnswer());
          ws.send(JSON.stringify({ sdp: conn.localDescription }));
        }
      }
      if (m.candidate) await conn.addIceCandidate(m.candidate);
    } catch (e) {
      console.warn(e);
      fail("Could not negotiate the duel. Try a fresh invitation.");
    }
  };
}
// Static hosts use a private PeerJS data link for offer/answer exchange.
// Game packets and audio use the same dedicated RTC connection as self-hosted rooms.
class CloudSignal {
  readyState = 0;
  onopen = () => {};
  onerror = () => {};
  onclose = () => {};
  onmessage = async (_e: { data: string }) => {};
  private peer: Peer;
  private remote?: DataConnection;
  constructor(token: string, joining: boolean) {
    const id = "wizard-" + token;
    const peer = (this.peer = joining ? new Peer() : new Peer(id));
    const receive = (data: string) => this.onmessage({ data });
    const attach = (c: DataConnection) => {
      if (this.remote || this.readyState === 3) {
        c.close();
        return;
      }
      this.remote = c;
      c.on("data", (data) => {
        if (typeof data === "string") receive(data);
      });
      c.on("close", () => this.onclose());
      c.on("error", () => this.onerror());
      c.on("open", () => {
        this.readyState = 1;
        if (joining) receive('{"joined":true,"ice":[]}');
        else receive('{"offer":true}');
      });
    };
    peer.on("connection", attach);
    peer.on("error", () => this.onerror());
    peer.on("open", () => {
      if (joining) attach(peer.connect(id, { reliable: true }));
      else receive('{"joined":true,"ice":[]}');
    });
  }
  send(data: string) {
    this.remote?.send(data);
  }
  close() {
    this.readyState = 3;
    this.peer.destroy();
  }
}


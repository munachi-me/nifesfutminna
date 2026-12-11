import tls from "node:tls";
const url = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL ?? "";
const host = /@([^/?]+)\//.exec(url)?.[1] ?? "";
console.log("host:", host);
const socket = tls.connect({ host, port: 5432, servername: host, rejectUnauthorized: false }, () => {
  console.log("TLS OK", socket.getProtocol(), "authorized:", socket.authorized);
  socket.end();
});
socket.on("error", (e) => console.log("TLS ERR:", e.code, e.message));
socket.setTimeout(8000, () => { console.log("TLS TIMEOUT"); socket.destroy(); });

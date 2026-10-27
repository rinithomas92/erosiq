// A TCP proxy that adds a fixed delay to every chunk in each direction, so a local Postgres behaves like one that is
// some milliseconds away. The round trip added is 2 x the delay. For scale: a function and a Neon database in the
// same region are about 2 to 5 ms apart; across regions it is 80 ms or more.
// Usage: node tools/perf/latency-proxy.mjs --listen 55432 --target 54329 --delay 3
import net from 'node:net';

const arg = (name, def) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : def;
};
const listen = arg('listen', 55432);
const target = arg('target', 54329);
const delay = arg('delay', 3);

const later = (fn) => (delay > 0 ? setTimeout(fn, delay) : fn());

net
  .createServer((client) => {
    const upstream = net.connect(target, '127.0.0.1');
    // Keep order: chunks are written in the order they arrived because the delay is the same for all of them.
    client.on('data', (d) => later(() => upstream.writable && upstream.write(d)));
    upstream.on('data', (d) => later(() => client.writable && client.write(d)));
    const close = () => {
      client.destroy();
      upstream.destroy();
    };
    client.on('error', close);
    upstream.on('error', close);
    client.on('close', close);
    upstream.on('close', close);
  })
  .listen(listen, '127.0.0.1', () => console.log(`latency proxy :${listen} -> :${target}, +${delay} ms each way (${delay * 2} ms round trip)`));

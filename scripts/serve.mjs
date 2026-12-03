import { parseArgs } from "node:util";
import { createServer, preview } from "vite";

// Use Vite's public API so local CLI instrumentation cannot inject scripts into the invitation.
const dev = process.argv[2] === "dev";
const { values } = parseArgs({ args: process.argv.slice(3), options: {
  host: { type: "string", default: "127.0.0.1" },
  port: { type: "string", default: dev ? "5173" : "4173" },
  outDir: { type: "string", default: "dist" },
  strictPort: { type: "boolean", default: true },
} });
const address = { host: values.host, port: Number(values.port), strictPort: values.strictPort };
const server = dev
  ? await (await createServer({ server: address })).listen()
  : await preview({ build: { outDir: values.outDir }, preview: address });
server.printUrls();

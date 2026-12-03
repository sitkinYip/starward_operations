import { parseArgs } from "node:util";
import { preview } from "vite";

// Use Vite's public API so local CLI instrumentation cannot inject scripts into the invitation.
const { values } = parseArgs({ options: {
  host: { type: "string", default: "127.0.0.1" },
  port: { type: "string", default: "4173" },
  outDir: { type: "string", default: "dist" },
  strictPort: { type: "boolean", default: true },
} });
const server = await preview({
  build: { outDir: values.outDir },
  preview: { host: values.host, port: Number(values.port), strictPort: values.strictPort },
});
server.printUrls();

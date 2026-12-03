import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import { Home, Invite, type StoreProps } from "./src/pages.tsx";

const root = fileURLToPath(new URL(".", import.meta.url));
const file = (path: string) => readFileSync(resolve(root, path), "utf8");
const inviteEntry = "nfc/invite/index.html";
const invitePaths = new Set(["/nfc/invite", "/nfc/invite/", "/" + inviteEntry]);

function appGalleryUrl(raw?: string) {
  if (!raw?.trim()) return "";
  const url = new URL(raw.trim());
  const stores = ["appgallery.huawei.com", "appgallery.cloud.huawei.com"];
  if (url.protocol !== "https:" || !stores.includes(url.hostname) || url.username || url.password || url.port || url.pathname === "/") {
    throw new Error("鸿蒙下载入口须使用华为应用市场的 HTTPS 详情或邀请测试分享地址");
  }
  return url.href;
}

function pages(store: StoreProps): Plugin {
  function renderInvite(template: string) {
    const mark = readFileSync(resolve(root, "src/invite-mark.webp")).toString("base64");
    const css = file("src/theme.css") + "\n" + file("src/invite.css");
    return template.replace("<!--invite-style-->", () => "<style>" + css + "</style>")
      .replace("<!--starward-invite-->", () => renderToStaticMarkup(createElement(Invite, {
        ...store, markData: "data:image/webp;base64," + mark,
      })));
  }

  // Serve the exact document before Vite can normalize a slash or inject its dev client.
  function serveInvite(html: () => string): Connect.NextHandleFunction {
    return (req, res, next) => {
      if (!invitePaths.has(req.url?.split("?", 1)[0] ?? "")) return next();
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.setHeader("Allow", "GET, HEAD");
        res.statusCode = 405;
        return res.end();
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(req.method === "HEAD" ? undefined : html());
    };
  }

  return {
    name: "starward-static-pages",
    transformIndexHtml: {
      order: "pre",
      handler(template, context) {
        if (context.filename === resolve(root, inviteEntry)) return renderInvite(template);
        return template.replace("<!--starward-home-->", () => renderToStaticMarkup(createElement(Home, store)));
      },
    },
    configureServer(server) {
      server.middlewares.use(serveInvite(() => renderInvite(file(inviteEntry))));
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveInvite(() => file(resolve(server.config.build.outDir, inviteEntry))));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "VITE_");
  const publicStore = appGalleryUrl(env.VITE_APPGALLERY_URL);
  const storeUrl = publicStore || appGalleryUrl(env.VITE_INVITE_TEST_URL);
  return {
    appType: "mpa",
    plugins: [pages({ storeUrl, isTestInvite: !publicStore && Boolean(storeUrl) })],
    build: {
      rolldownOptions: { input: { home: resolve(root, "index.html"), invite: resolve(root, inviteEntry) } },
    },
  };
});

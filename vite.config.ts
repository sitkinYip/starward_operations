import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defineConfig, loadEnv, type Connect, type Plugin } from "vite";
import { BrowserGuide } from "./src/cards/LaunchPanels.tsx";
import { Home, Invite, type StoreProps } from "./src/pages.tsx";

const root = fileURLToPath(new URL(".", import.meta.url));
const file = (path: string) => readFileSync(resolve(root, path), "utf8");
const inviteEntry = "nfc/invite/index.html";
const invitePaths = new Set(["/nfc/invite", "/nfc/invite/", "/" + inviteEntry]);
const cardEntry = "invite/index.html";
const cardPaths = new Set(["/invite", "/invite/", "/" + cardEntry]);

function appGalleryUrl(raw?: string) {
  if (!raw?.trim()) return "";
  const url = new URL(raw.trim());
  const stores = ["appgallery.huawei.com", "appgallery.cloud.huawei.com"];
  if (url.protocol !== "https:" || !stores.includes(url.hostname) || url.username || url.password || url.port || url.pathname === "/") {
    throw new Error("鸿蒙下载入口须使用华为应用市场的 HTTPS 详情或邀请测试分享地址");
  }
  return url.href;
}

function invitationApiOrigin(raw = "https://api.sitkin.top") {
  const error = "VITE_API_ORIGIN 必须是 CSP 支持的 HTTPS origin，例如 https://api.sitkin.top";
  const httpsOrigin = /^https:\/\/[^:/?#\\@\s\u0000-\u001f\u007f]+(?::[0-9]+)?\/?$/i;
  if (raw !== raw.trim() || !httpsOrigin.test(raw) || !URL.canParse(raw)) throw new Error(error);

  const url = new URL(raw);
  // Restrict the normalized host to the syntax Chromium accepts in an exact CSP source.
  if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.?$/.test(url.hostname)) throw new Error(error);
  return url.origin;
}

function pages(store: StoreProps, inviteStoreUrl: string, apiOrigin: string): Plugin {
  function renderInvite(template: string) {
    const mark = readFileSync(resolve(root, "src/invite-mark.webp")).toString("base64");
    const css = ["src/theme.css", "src/invite.css", "src/cards/launch.css"].map(file).join("\n");
    return template.replace("<!--invite-style-->", () => "<style>" + css + "</style>")
      .replace("<!--starward-invite-->", () => renderToStaticMarkup(createElement(Invite, {
        storeUrl: inviteStoreUrl, markData: "data:image/webp;base64," + mark,
      })));
  }

  // Serve the exact document before Vite can normalize a slash or inject its dev client.
  function serveInvite(paths: Set<string>, html: () => string | Promise<string>): Connect.NextHandleFunction {
    return async (req, res, next) => {
      if (!paths.has(req.url?.split("?", 1)[0] ?? "")) return next();
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.setHeader("Allow", "GET, HEAD");
        res.statusCode = 405;
        return res.end();
      }
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      try {
        res.end(req.method === "HEAD" ? undefined : await html());
      } catch (error) {
        next(error);
      }
    };
  }

  return {
    name: "starward-static-pages",
    transformIndexHtml: {
      order: "pre",
      handler(template, context) {
        if (context.filename === resolve(root, inviteEntry)) return renderInvite(template);
        if (context.filename === resolve(root, cardEntry)) {
          const connections = context.server ? "'self' " + apiOrigin : apiOrigin;
          const card = template.replace("connect-src 'none'", "connect-src " + connections)
            .replace("<!--browser-guide-->", () => renderToStaticMarkup(createElement(BrowserGuide)));
          // Vite injects CSS and connects to its HMR socket only in development.
          return context.server ? card.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'") : card;
        }
        if (context.filename === resolve(root, "index.html")) {
          return template.replace("<!--starward-home-->", () => renderToStaticMarkup(createElement(Home, store)));
        }
        return template;
      },
    },
    configureServer(server) {
      server.middlewares.use(serveInvite(invitePaths, () => renderInvite(file(inviteEntry))));
      server.middlewares.use(serveInvite(cardPaths, () => server.transformIndexHtml("/" + cardEntry, file(cardEntry))));
    },
    configurePreviewServer(server) {
      server.middlewares.use(serveInvite(invitePaths, () => file(resolve(server.config.build.outDir, inviteEntry))));
      server.middlewares.use(serveInvite(cardPaths, () => file(resolve(server.config.build.outDir, cardEntry))));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, root, "VITE_");
  const apiOrigin = invitationApiOrigin(env.VITE_API_ORIGIN);
  const publicStore = appGalleryUrl(env.VITE_APPGALLERY_URL);
  const storeUrl = publicStore || appGalleryUrl(env.VITE_INVITE_TEST_URL);
  const inviteStoreUrl = publicStore.split(/[?#]/, 1)[0];
  return {
    appType: "mpa",
    define: {
      __INVITE_DOWNLOAD_URL__: JSON.stringify(inviteStoreUrl),
      __INVITE_API_ORIGIN__: JSON.stringify(apiOrigin),
    },
    plugins: [pages({ storeUrl, isTestInvite: !publicStore && Boolean(storeUrl) }, inviteStoreUrl, apiOrigin)],
    build: {
      modulePreload: { polyfill: false },
      rolldownOptions: {
        input: { home: resolve(root, "index.html"), invite: resolve(root, inviteEntry), customInvite: resolve(root, cardEntry) },
      },
    },
  };
});

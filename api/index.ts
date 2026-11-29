import fs from "node:fs";
import path from "node:path";
import serverless from "serverless-http";
// Load the esbuild-bundled server (dist/server.cjs, produced by `npm run build`).
// Importing "../server" directly fails on Vercel: package.json is "type": "module",
// and native Node ESM cannot resolve extensionless imports (ERR_MODULE_NOT_FOUND).
// @ts-ignore - generated at build time
import serverBundle from "../dist/server.cjs";
const createApp: () => Promise<any> = (serverBundle as any).createApp;

let cachedApp: any = null;
let cachedLambdaHandler: ReturnType<typeof serverless> | null = null;

function resolveStaticHtmlFallback(rawUrl: string | undefined): string | null {
  try {
    const cleanUrl = String(rawUrl || "/").split("?")[0].split("#")[0];
    const segments = cleanUrl.split("/").filter((s) => s && s !== "." && s !== "..");
    const candidates: string[] = [];

    if (segments.length === 0) {
      candidates.push(path.resolve(process.cwd(), "dist", "index.html"));
    } else {
      candidates.push(path.resolve(process.cwd(), "dist", ...segments, "index.html"));
      candidates.push(path.resolve(process.cwd(), "dist", "index.html"));
    }

    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        return fs.readFileSync(candidate, "utf-8");
      }
    }
  } catch {}
  return null;
}

function sendEmergencyFallback(req: any, res: any, err: unknown) {
  console.error("[api/index] Unhandled invocation error, serving fallback:", err);
  if (!res || res.headersSent || res.writableEnded) {
    return;
  }

  const reqUrl = String(req?.url || "/");
  const isApi = reqUrl.startsWith("/api/") || reqUrl === "/api";
  const staticHtml = !isApi ? resolveStaticHtmlFallback(reqUrl) : null;

  if (staticHtml && typeof res.setHeader === "function" && typeof res.end === "function") {
    res.statusCode = 200;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=60, stale-while-revalidate=3600");
    res.end(staticHtml);
    return;
  }

  if (typeof res.setHeader === "function" && typeof res.end === "function") {
    res.statusCode = 503;
    res.setHeader("Retry-After", "30");
    if (isApi) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Service temporarily unavailable", retryAfter: 30 }));
    } else {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(
        "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><title>Temporarily Unavailable | Halal Ottawa</title></head><body><main style=\"font-family:system-ui,sans-serif;max-width:600px;margin:4rem auto;padding:1rem\"><h1>Service Temporarily Unavailable</h1><p>Please refresh in a few moments.</p></main></body></html>"
      );
    }
    return;
  }
}

export default async function handler(req: any, res: any) {
  try {
    if (!cachedApp) {
      cachedApp = await createApp();
    }

    // Vercel @vercel/node invokes handler(req, res) with Node IncomingMessage & ServerResponse
    if (res && typeof res.setHeader === "function" && typeof res.end === "function") {
      return await new Promise<void>((resolve) => {
        let settled = false;
        const done = () => {
          if (!settled) {
            settled = true;
            resolve();
          }
        };
        res.once("finish", done);
        res.once("close", done);
        (cachedApp as any)(req, res, (err: any) => {
          if (err && !settled) {
            sendEmergencyFallback(req, res, err);
          }
          done();
        });
      });
    }

    // Fallback for AWS Lambda / API Gateway (event, context) invocations
    if (!cachedLambdaHandler) {
      cachedLambdaHandler = serverless(cachedApp, {
        binary: ["image/*", "font/*", "application/octet-stream"],
      });
    }
    return await cachedLambdaHandler(req, res);
  } catch (err) {
    if (res && typeof res.setHeader === "function" && typeof res.end === "function") {
      sendEmergencyFallback(req, res, err);
      return;
    }
    return {
      statusCode: 503,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Retry-After": "30",
      },
      body: JSON.stringify({ error: "Service temporarily unavailable", retryAfter: 30 }),
    };
  }
}

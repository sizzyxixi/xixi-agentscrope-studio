import vinext from "vinext";
import { defineConfig } from "vite";
import { existsSync, readFileSync } from "node:fs";
import { sites } from "./build/sites-vite-plugin";

// Sites bindings are optional metadata for local and hosted builds.
const hostingConfigPath = new URL("./.openai/hosting.json", import.meta.url);
const hostingConfig: { d1: string | null; r2: string | null } = existsSync(hostingConfigPath)
  ? JSON.parse(readFileSync(hostingConfigPath, "utf8"))
  : { d1: null, r2: null };

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      port: 3000,
      strictPort: true,
      // Vite 8.0.13 can recursively reject console forwarding after HMR disconnects.
      // Keep browser errors local while preserving HMR and its error overlay.
      forwardConsole: false,
      ...(isCodexSeatbeltSandbox ? { watch: { useFsEvents: false, usePolling: true } } : {}),
    },
    plugins: [
      {
        name: "assistant-ui-react-shim-interop",
        enforce: "pre",
        transform(code: string, id: string) {
          if (!id.split("?")[0].endsWith("/@assistant-ui/tap/dist/react-shim/index.js")) return;
          // The worker module runner cannot infer React's CJS exports through
          // export *. Preserve the shim's hooks and name its remaining exports.
          return code.replace(
            'export * from "react";',
            'export { Activity, Component, Profiler, PureComponent, StrictMode, __CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, __COMPILER_RUNTIME, act, cache, cacheSignal, captureOwnerStack, createRef, startTransition, unstable_useCacheRefresh, useActionState, useOptimistic, useTransition, version } from "react";',
          );
        },
      },
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
    ],
  };
});

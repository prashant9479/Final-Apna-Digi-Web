import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/worker.js" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "apna-digi-web",
    entrypoint,
    compatibilityDate: "2026-12-31",
    observability: {
      enabled: true,
      traces: {
        enabled: true
      }
    },
    env: {
      ASSETS: bindings.assets()
    }
  }
});

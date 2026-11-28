import { Flagsmith } from "@flagsmith/nodejs";

const environmentKey = process.env.FLAGSMITH_ENVIRONMENT_KEY;
if (!environmentKey) {
  console.error("Set FLAGSMITH_ENVIRONMENT_KEY before starting the demo.");
  process.exitCode = 1;
} else {
  const flagsmith = new Flagsmith({
    environmentKey,
    apiUrl: process.env.FLAGSMITH_API_URL ?? "http://localhost:8000/api/v1/",
    enableLocalEvaluation: false,
  });
  const flags = await flagsmith.getEnvironmentFlags();
  const enabled = flags.isFeatureEnabled("checkout_v2_enabled");
  const checkout = enabled ? newCheckout() : legacyCheckout();
  console.log(JSON.stringify({ flag: "checkout_v2_enabled", enabled, activeCheckout: checkout }, null, 2));
}

function legacyCheckout() { return "legacy checkout"; }
function newCheckout() { return "new checkout"; }

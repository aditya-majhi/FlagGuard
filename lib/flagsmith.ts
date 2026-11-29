import { z } from "zod";
import { readCredential } from "@/lib/credentials";

const configSchema = z.object({
  apiUrl: z.string().url(),
  managementKey: z.string().min(1),
});
export type FlagsmithFeature = {
  id: number;
  name: string;
  description?: string | null;
  default_enabled?: boolean;
};
const featureSchema = z.object({
  id: z.number(),
  name: z.string(),
  description: z.string().nullable().optional(),
  default_enabled: z.boolean().optional(),
});
const featureCollectionSchema = z.union([z.array(featureSchema), z.object({ results: z.array(featureSchema) })]).transform(value => Array.isArray(value) ? value : value.results);

/** Server-only adapter. Management API credentials never enter client code. */
export async function flagsmithConfig() {
  const saved = await readCredential("flagsmith");
  const configuredUrl = saved?.baseUrl ?? process.env.FLAGSMITH_API_URL ?? "http://localhost:8000/api/v1";
  const normalizedUrl = configuredUrl.replace(/\/+$/, "").endsWith("/api/v1")
    ? configuredUrl.replace(/\/+$/, "")
    : `${configuredUrl.replace(/\/+$/, "")}/api/v1`;
  const parsed = configSchema.safeParse({
    apiUrl: normalizedUrl,
    managementKey: saved?.secret ?? process.env.FLAGSMITH_MANAGEMENT_API_KEY,
  });
  if (!parsed.success) throw new Error("Flagsmith Management API key is missing. Set FLAGSMITH_MANAGEMENT_API_KEY in the environment used by the running Next.js server.");
  return parsed.data;
}

export async function listFlagsmithFeatures(
  projectId: string
): Promise<FlagsmithFeature[]> {
  const config = await flagsmithConfig();
  const response = await fetch(
    `${config.apiUrl}/projects/${encodeURIComponent(projectId)}/features/`,
    {
      headers: { Authorization: `Api-Key ${config.managementKey}` },
      cache: "no-store",
    }
  );
  if (!response.ok) throw new Error(`Flagsmith feature listing failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) throw new Error("Flagsmith returned HTML instead of JSON while listing features. Check FLAGSMITH_API_URL.");
  return featureCollectionSchema.parse(await response.json());
}

export async function createDisabledFeature(operation: {
  projectId: string;
  name: string;
  description: string;
  initialValue: null;
  defaultEnabled: false;
  }) {
  const config = await flagsmithConfig();
  const existing = await listFlagsmithFeatures(operation.projectId);
  const conflict = existing.find(
    feature => feature.name.toLowerCase() === operation.name.toLowerCase()
  );
  if (conflict) return { feature: conflict, created: false };
  const response = await fetch(
    `${config.apiUrl}/projects/${encodeURIComponent(operation.projectId)}/features/`,
    {
      method: "POST",
      headers: {
        Authorization: `Api-Key ${config.managementKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: operation.name,
        description: operation.description,
        initial_value: null,
        default_enabled: false,
      }),
    }
  );
  if (!response.ok)
    throw new Error(
      `Flagsmith feature creation failed (${response.status}): ${await response.text()}`
    );
  const created = featureSchema.parse(await response.json());
  const verified = (await listFlagsmithFeatures(operation.projectId)).find(
    feature => feature.id === created.id || feature.name === operation.name
  );
  if (!verified)
    throw new Error(
      "Flagsmith feature creation could not be verified by read-back."
    );
  return { feature: verified, created: true };
}

import { z } from "zod";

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

/** Server-only adapter. Management API credentials never enter client code. */
export function flagsmithConfig() {
  return configSchema.parse({
    apiUrl: process.env.FLAGSMITH_API_URL,
    managementKey: process.env.FLAGSMITH_MANAGEMENT_API_KEY,
  });
}

export async function listFlagsmithFeatures(
  projectId: string
): Promise<FlagsmithFeature[]> {
  const config = flagsmithConfig();
  const response = await fetch(
    `${config.apiUrl}/projects/${encodeURIComponent(projectId)}/features/`,
    {
      headers: { Authorization: `Api-Key ${config.managementKey}` },
      cache: "no-store",
    }
  );
  if (!response.ok)
    throw new Error(`Flagsmith feature listing failed (${response.status})`);
  return z.array(featureSchema).parse(await response.json());
}

export async function createDisabledFeature(operation: {
  projectId: string;
  name: string;
  description: string;
  initialValue: null;
  defaultEnabled: false;
}) {
  const config = flagsmithConfig();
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

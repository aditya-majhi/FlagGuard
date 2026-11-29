import { z } from "zod";
import { flagsmithConfig } from "@/lib/flagsmith";

const namedSchema = z.object({ id: z.union([z.number(), z.string()]), name: z.string(), api_key: z.string().optional() });
const collectionSchema = z.union([z.array(namedSchema), z.object({ results: z.array(namedSchema) })]).transform(value => Array.isArray(value) ? value : value.results);
export type FlagsmithWorkspace = { organisations: { name: string }[]; projects: { name: string; environments: { name: string }[] }[] };

async function managementGet(path: string) {
  const config = await flagsmithConfig();
  const response = await fetch(`${config.apiUrl}${path}`, { headers: { Authorization: `Api-Key ${config.managementKey}` }, cache: "no-store" });
  if (!response.ok) throw new Error(`Flagsmith workspace lookup failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) throw new Error("Flagsmith returned HTML instead of JSON. Check FLAGSMITH_API_URL; use http://localhost:8000 or http://localhost:8000/api/v1.");
  return response.json();
}

export async function discoverFlagsmithWorkspace(): Promise<FlagsmithWorkspace> {
  const organisations = collectionSchema.parse(await managementGet("/organisations/"));
  const projectResults = await Promise.all(organisations.map(async organisation => {
    const projects = collectionSchema.parse(await managementGet(`/organisations/${encodeURIComponent(String(organisation.id))}/projects/`));
    return Promise.all(projects.map(async project => {
      const environments = collectionSchema.parse(await managementGet(`/projects/${encodeURIComponent(String(project.id))}/environments/`));
      return { project, environments };
    }));
  }));
  return { organisations: organisations.map(({ name }) => ({ name })), projects: projectResults.flat().map(({ project, environments }) => ({ name: project.name, environments: environments.map(({ name }) => ({ name })) })) };
}

export async function resolveFlagsmithTarget(projectName: string, environmentName?: string) {
  const organisations = collectionSchema.parse(await managementGet("/organisations/"));
  const matches: { projectId: string; projectName: string; environmentKey: string; environmentName: string }[] = [];
  for (const organisation of organisations) {
    const projects = collectionSchema.parse(await managementGet(`/organisations/${encodeURIComponent(String(organisation.id))}/projects/`));
    for (const project of projects.filter(item => item.name === projectName)) {
      const environments = collectionSchema.parse(await managementGet(`/projects/${encodeURIComponent(String(project.id))}/environments/`));
      for (const environment of environments.filter(item => !environmentName || item.name === environmentName)) matches.push({ projectId: String(project.id), projectName: project.name, environmentKey: environment.api_key ?? String(environment.id), environmentName: environment.name });
    }
  }
  if (matches.length === 0) throw new Error(`No accessible Flagsmith project/environment matched “${projectName}${environmentName ? ` / ${environmentName}` : ""}”.`);
  if (matches.length > 1) throw new Error(`Flagsmith target “${projectName}” is ambiguous. Select a specific environment.`);
  return matches[0];
}

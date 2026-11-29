import { Octokit } from "@octokit/rest";
import { z } from "zod";
import { readCredential } from "@/lib/credentials";

export const pullRequestUrlSchema = z
  .string()
  .url()
  .refine(value => {
    const url = new URL(value);
    return (
      url.hostname === "github.com" &&
      /^\/[^/]+\/[^/]+\/pull\/\d+\/?$/.test(url.pathname)
    );
  }, "Expected a GitHub pull request URL such as https://github.com/owner/repo/pull/123");

export type PullRequestRef = {
  owner: string;
  repo: string;
  number: number;
  url: string;
};
export type PullRequestFile = {
  filename: string;
  status: string;
  patch?: string;
  additions: number;
  deletions: number;
  sha: string;
  content?: string;
  baseContent?: string;
};

export function parsePullRequestUrl(value: string): PullRequestRef {
  const url = new URL(pullRequestUrlSchema.parse(value));
  const [, owner, repo, , number] = url.pathname.split("/");
  return { owner, repo, number: Number(number), url: url.toString() };
}

function githubClient(token?: string) {
  return new Octokit({
    auth: token || process.env.GITHUB_TOKEN || undefined,
    request: { timeout: 10_000 },
    userAgent: "flagguard-ai/0.1",
  });
}

export async function getPullRequestForAnalysis(value: string, token?: string) {
  const ref = parsePullRequestUrl(value);
  const octokit = githubClient(token);
  const [{ data: pull }, files] = await Promise.all([
    octokit.rest.pulls.get({
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.number,
    }),
    octokit.paginate(octokit.rest.pulls.listFiles, {
      owner: ref.owner,
      repo: ref.repo,
      pull_number: ref.number,
      per_page: 100,
    }),
  ]);
  const changedFiles: PullRequestFile[] = files
    .slice(0, 100)
    .map(file => ({
      filename: file.filename,
      status: file.status,
      patch: file.patch,
      additions: file.additions,
      deletions: file.deletions,
      sha: file.sha ?? "",
    }));
  const sourceFiles = changedFiles
    .filter(
      file => /\.(ts|tsx)$/.test(file.filename) && file.status !== "removed"
    )
    .slice(0, 12);
  await Promise.all(
    sourceFiles.map(async file => {
      try {
        const [headResult, baseResult] = await Promise.all([
          octokit.rest.repos.getContent({ owner: ref.owner, repo: ref.repo, path: file.filename, ref: pull.head.sha }),
          octokit.rest.repos.getContent({ owner: ref.owner, repo: ref.repo, path: file.filename, ref: pull.base.sha }),
        ]);
        if (!Array.isArray(headResult.data) && "content" in headResult.data)
          file.content = Buffer.from(headResult.data.content, "base64").toString("utf8");
        if (!Array.isArray(baseResult.data) && "content" in baseResult.data)
          file.baseContent = Buffer.from(baseResult.data.content, "base64").toString("utf8");
      } catch {
        /* A missing or binary file is evidence we cannot inspect, not a reason to guess. */
      }
    })
  );
  return {
    ref,
    pull: {
      title: pull.title,
      body: pull.body ?? "",
      state: pull.state,
      headSha: pull.head.sha,
      baseSha: pull.base.sha,
      htmlUrl: pull.html_url,
      additions: pull.additions,
      deletions: pull.deletions,
    },
    files: changedFiles,
  };
}

export async function getPullRequestHeadSha(value: string, token?: string) {
  const ref = parsePullRequestUrl(value);
  const { data } = await githubClient(token).rest.pulls.get({ owner: ref.owner, repo: ref.repo, pull_number: ref.number });
  return data.head.sha;
}

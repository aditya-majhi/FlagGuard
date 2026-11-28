import { describe, expect, it } from "vitest";
import { parsePullRequestUrl } from "@/lib/github";

describe("parsePullRequestUrl", () => {
  it("parses a canonical GitHub PR URL", () => expect(parsePullRequestUrl("https://github.com/acme/store/pull/42")).toEqual({ owner: "acme", repo: "store", number: 42, url: "https://github.com/acme/store/pull/42" }));
  it("rejects non-GitHub and non-PR URLs", () => expect(() => parsePullRequestUrl("https://example.com/acme/store/pull/42")).toThrow());
});

import { describe, expect, it } from "vitest";
import { cleanGithubUser, cleanLinkedinUrl, detailsLinks, githubUrl, hostOf, MAX_PROFILE_LINKS, readDetails, upsertLink, withGithubLink } from "@/lib/profile-links";

describe("GitHub usernames", () => {
  it("accepts a name, an @name and a github.com address", () => {
    expect(cleanGithubUser("aarav-m")).toBe("aarav-m");
    expect(cleanGithubUser(" @aarav-m ")).toBe("aarav-m");
    expect(cleanGithubUser("https://github.com/aarav-m")).toBe("aarav-m");
    expect(cleanGithubUser("github.com/aarav-m/some-repo")).toBe("aarav-m");
    expect(cleanGithubUser("https://www.github.com/aarav-m?tab=repositories")).toBe("aarav-m");
  });
  it("refuses anything that cannot be a username", () => {
    for (const bad of ["", "  ", "-leading", "has space", "a".repeat(40), "bad_underscore", "https://evil.example/aarav", "javascript:alert(1)", "<script>"]) {
      expect(cleanGithubUser(bad), bad).toBeNull();
    }
  });
});

describe("LinkedIn addresses", () => {
  it("accepts a profile address with or without https and www, and writes one clean form", () => {
    for (const s of ["https://www.linkedin.com/in/aarav-m/", "linkedin.com/in/aarav-m", "http://linkedin.com/in/aarav-m?trk=x", "www.linkedin.com/in/aarav-m"]) {
      expect(cleanLinkedinUrl(s), s).toBe("https://www.linkedin.com/in/aarav-m");
    }
  });
  it("refuses other sites, other paths and things that are not addresses", () => {
    for (const bad of ["", "https://example.com/in/aarav", "https://notlinkedin.com/in/x", "https://linkedin.com.evil.example/in/x", "https://linkedin.com/", "aarav", "javascript:alert(1)"]) {
      expect(cleanLinkedinUrl(bad), bad).toBeNull();
    }
  });
});

describe("profile link list", () => {
  it("adds the GitHub address after an import when the profile has none", () => {
    expect(withGithubLink([], "aarav-m")).toEqual([{ label: "GitHub", url: githubUrl("aarav-m") }]);
    expect(withGithubLink([{ label: "Site", url: "https://aarav.example" }], "@aarav-m")).toHaveLength(2);
  });
  it("leaves the list alone when a github.com link is already there, or the username is not valid", () => {
    const has = [{ label: "My code", url: "https://github.com/someone-else" }];
    expect(withGithubLink(has, "aarav-m")).toBe(has);
    expect(withGithubLink([], "not valid!")).toEqual([]);
  });
  it("replaces a link to the same site instead of adding a second one", () => {
    const list = [{ label: "LinkedIn", url: "https://www.linkedin.com/in/old" }, { label: "Site", url: "https://aarav.example" }];
    const next = upsertLink(list, "LinkedIn", "https://www.linkedin.com/in/new");
    expect(next).toHaveLength(2);
    expect(next[0]).toEqual({ label: "LinkedIn", url: "https://www.linkedin.com/in/new" });
  });
  it("never grows past the limit", () => {
    const full = Array.from({ length: MAX_PROFILE_LINKS }, (_, i) => ({ label: `L${i}`, url: `https://site${i}.example` }));
    expect(upsertLink(full, "GitHub", "https://github.com/x")).toBe(full);
    expect(withGithubLink(full, "x")).toBe(full);
  });
  it("reads the host without www", () => {
    expect(hostOf("https://www.GitHub.com/x")).toBe("github.com");
    expect(hostOf("not a url")).toBe("");
  });
});

describe("the Your details card", () => {
  it("returns clean values, and nulls for what was left empty", () => {
    expect(readDetails({ email: " aarav@example.com ", github: "https://github.com/aarav-m", linkedin: "linkedin.com/in/aarav-m" })).toEqual({ ok: true, email: "aarav@example.com", github: "aarav-m", linkedin: "https://www.linkedin.com/in/aarav-m" });
    expect(readDetails({ email: "", github: "aarav-m", linkedin: "" })).toEqual({ ok: true, email: "", github: "aarav-m", linkedin: null });
  });
  it("names the field that is wrong, and refuses an empty card", () => {
    const err = (i: { email: string; github: string; linkedin: string }) => { const r = readDetails(i); return r.ok ? "" : r.error; };
    expect(err({ email: "not-an-email", github: "", linkedin: "" })).toMatch(/email/);
    expect(err({ email: "", github: "bad name!", linkedin: "" })).toMatch(/GitHub/);
    expect(err({ email: "", github: "", linkedin: "https://evil.example/in/x" })).toMatch(/LinkedIn/);
    expect(err({ email: " ", github: " ", linkedin: " " })).toMatch(/at least one/);
  });
  it("adds both addresses, and replaces an older one for the same site", () => {
    const start = [{ label: "LinkedIn", url: "https://www.linkedin.com/in/old" }];
    const next = detailsLinks(start, { github: "aarav-m", linkedin: "https://www.linkedin.com/in/new" });
    expect(next).toEqual([{ label: "LinkedIn", url: "https://www.linkedin.com/in/new" }, { label: "GitHub", url: "https://github.com/aarav-m" }]);
    expect(detailsLinks(start, { github: null, linkedin: null })).toBe(start);
  });
});

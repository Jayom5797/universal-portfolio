import { describe, expect, it } from "vitest";
import { slugBase, slugCandidates, validateSlug } from "@/lib/slug";

describe("the first address of a new portfolio", () => {
  it("is made from a name, in lower case with hyphens", () => {
    expect(slugBase("Riya Sharma")).toBe("riya-sharma");
    expect(slugBase("  Aarav   M. Mehta ")).toBe("aarav-m-mehta");
    expect(slugBase("José Núñez")).toBe("jose-nunez");
  });
  it("always passes the same validation the server applies, whatever it is given", () => {
    const odd = ["", " ", "a", "ab", "x".repeat(200), "😀😀😀", "***", "api", "Admin", "dashboard", "a--b", "-a-", "ÅÄÖ", "名前", "123", "new", "settings", "e.mail+tag", "Aarav's page!"];
    for (const text of odd) {
      const v = validateSlug(slugBase(text));
      expect(v.ok, `${JSON.stringify(text)} -> ${slugBase(text)}`).toBe(true);
    }
  });
  it("never produces a reserved word", () => {
    for (const word of ["api", "admin", "signin", "signup", "editor", "examples", "templates"]) expect(slugBase(word)).not.toBe(word);
  });
  it("is cut to a length that leaves room for a random ending", () => {
    expect(slugBase("a".repeat(100)).length).toBeLessThanOrEqual(30);
  });
});

describe("addresses to try when the first is taken", () => {
  it("starts with the plain address, then adds a short random ending, and every one is valid", () => {
    let n = 0;
    const list = slugCandidates("Riya Sharma", () => (n++).toString(16).padStart(4, "0"), 4);
    expect(list).toEqual(["riya-sharma", "riya-sharma-0000", "riya-sharma-0001", "riya-sharma-0002"]);
    for (const s of slugCandidates("x".repeat(90), () => "abcd")) expect(validateSlug(s).ok, s).toBe(true);
  });
});

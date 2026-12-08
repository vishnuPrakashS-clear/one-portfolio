import { describe, expect, test } from "vitest";
import { syncStatus } from "@/lib/sync";
import { freshState } from "@/lib/core/abroad";
import type { Portfolio } from "@/types/portfolio";

describe("holdings sync reminder", () => {
  test("flags each used source older than a week, and only sources you use", () => {
    const S = freshState() as Portfolio;
    S.india = { src: { grSt: { asOf: "2026-11-14" }, grMF: { asOf: "2026-12-06" } } } as never;
    const r = syncStatus(S, "2026-12-08");
    expect(r.map((x) => x.id)).toEqual(["grSt", "grMF"]);
    expect(r[0]).toMatchObject({ days: 24, stale: true });
    expect(r[1]).toMatchObject({ days: 2, stale: false });
  });
});

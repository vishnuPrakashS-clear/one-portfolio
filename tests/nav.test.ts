import { describe, expect, test } from "vitest";
import { NAV_GROUPS, groupOf, tabOf } from "@/constants";

describe("five sections", () => {
  test("every page belongs to one section and its tab", () => {
    expect(NAV_GROUPS.map((g) => g.label)).toEqual(["Home", "Holdings", "Insights", "Plan", "Future"]);
    expect(groupOf("/")?.id).toBe("home");
    expect(groupOf("/one-portfolio/stocks/groww/")?.id).toBe("holdings");
    expect(tabOf("/stocks/zerodha")?.label).toBe("Stocks");
    expect(groupOf("/tax")?.id).toBe("insights");
    expect(groupOf("/ask/")?.id).toBe("insights");
    expect(groupOf("/checklist")?.id).toBe("plan");
    expect(groupOf("/goals")?.id).toBe("future");
    expect(groupOf("/upload")).toBeNull();
  });
});

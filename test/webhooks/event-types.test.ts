import { describe, expect, it } from "vitest";
import { EventTypes } from "../../src/webhooks/event-types";

describe("EventTypes constants", () => {
  it("exports a catch-all wildcard", () => {
    expect(EventTypes.all).toBe("*");
  });

  it("exports invoices event types", () => {
    expect(EventTypes.invoices.writeSuccessful).toBe("invoices.write.successful");
    expect(EventTypes.invoices.writeUnsuccessful).toBe("invoices.write.unsuccessful");
  });

  it("all leaf values are non-empty strings", () => {
    const collectLeaves = (obj: unknown): string[] => {
      if (typeof obj === "string") return [obj];
      if (typeof obj === "object" && obj !== null) {
        return Object.values(obj as Record<string, unknown>).flatMap(collectLeaves);
      }
      return [];
    };
    const leaves = collectLeaves(EventTypes);
    expect(leaves.length).toBeGreaterThan(5);
    for (const leaf of leaves) {
      expect(typeof leaf).toBe("string");
      expect(leaf.length).toBeGreaterThan(0);
    }
  });
});

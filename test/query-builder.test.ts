import { describe, expect, it } from "vitest";
import { QueryBuilder, OPERATORS, fromObject, where } from "../src/query-builder";

describe("QueryBuilder", () => {
  describe("where()", () => {
    it("creates a simple equality clause", () => {
      const q = new QueryBuilder().where("status", "=", "Open");
      expect(q.toString()).toBe("status=Open");
    });

    it("creates greater-than clause", () => {
      expect(new QueryBuilder().where("amountDue", ">", 100).toString()).toBe("amountDue>100");
    });

    it("creates less-than-or-equal clause", () => {
      expect(new QueryBuilder().where("amount", "<=", 500.5).toString()).toBe("amount<=500.5");
    });

    it("creates not-equal clause", () => {
      expect(new QueryBuilder().where("status", "!=", "Void").toString()).toBe("status!=Void");
    });

    it("creates contains (~) clause", () => {
      expect(new QueryBuilder().where("name", "~", "Acme").toString()).toBe("name~Acme");
    });

    it("encodes boolean true as 'true'", () => {
      expect(new QueryBuilder().where("active", "=", true).toString()).toBe("active=true");
    });

    it("encodes boolean false as 'false'", () => {
      expect(new QueryBuilder().where("active", "=", false).toString()).toBe("active=false");
    });

    it("encodes null as 'null'", () => {
      expect(new QueryBuilder().where("deletedDate", "=", null).toString()).toBe(
        "deletedDate=null",
      );
    });

    it("encodes Date as ISO string", () => {
      const d = new Date("2024-01-15T00:00:00.000Z");
      expect(new QueryBuilder().where("issueDate", "=", d).toString()).toBe(
        "issueDate=2024-01-15T00:00:00.000Z",
      );
    });
  });

  describe("and()", () => {
    it("appends an AND clause", () => {
      const q = new QueryBuilder().where("status", "=", "Open").and("amountDue", ">", 0);
      expect(q.toString()).toBe("status=Open&&amountDue>0");
    });

    it("chains multiple AND clauses", () => {
      const q = new QueryBuilder()
        .where("status", "=", "Open")
        .and("amountDue", ">", 0)
        .and("currency", "=", "GBP");
      expect(q.toString()).toBe("status=Open&&amountDue>0&&currency=GBP");
    });

    it("works as first clause (ignores combinator)", () => {
      const q = new QueryBuilder().and("status", "=", "Open");
      expect(q.toString()).toBe("status=Open");
    });
  });

  describe("or()", () => {
    it("appends an OR clause", () => {
      const q = new QueryBuilder().where("status", "=", "Open").or("status", "=", "Submitted");
      expect(q.toString()).toBe("status=Open||status=Submitted");
    });

    it("mixes AND and OR", () => {
      const q = new QueryBuilder()
        .where("status", "=", "Open")
        .and("currency", "=", "GBP")
        .or("status", "=", "PartiallyPaid");
      expect(q.toString()).toBe("status=Open&&currency=GBP||status=PartiallyPaid");
    });
  });

  describe("isEmpty", () => {
    it("is true for a new builder", () => {
      expect(new QueryBuilder().isEmpty).toBe(true);
    });

    it("is false after adding a clause", () => {
      expect(new QueryBuilder().where("status", "=", "Open").isEmpty).toBe(false);
    });
  });

  describe("toParam()", () => {
    it("returns undefined when empty", () => {
      expect(new QueryBuilder().toParam()).toBeUndefined();
    });

    it("returns string when not empty", () => {
      const q = new QueryBuilder().where("status", "=", "Open");
      expect(q.toParam()).toBe("status=Open");
    });
  });

  describe("clone()", () => {
    it("creates an independent copy", () => {
      const original = new QueryBuilder().where("status", "=", "Open");
      const clone = original.clone();
      clone.and("currency", "=", "GBP");

      expect(original.toString()).toBe("status=Open");
      expect(clone.toString()).toBe("status=Open&&currency=GBP");
    });
  });
});

describe("where() factory", () => {
  it("creates a builder starting with a where clause", () => {
    const q = where("status", "=", "Open").and("amountDue", ">", 0);
    expect(q.toString()).toBe("status=Open&&amountDue>0");
  });
});

describe("fromObject()", () => {
  it("converts an object to AND equality clauses", () => {
    const result = fromObject({ status: "Open", currency: "GBP" });
    expect(result).toBe("status=Open&&currency=GBP");
  });

  it("returns empty string for empty object", () => {
    expect(fromObject({})).toBe("");
  });
});

describe("OPERATORS", () => {
  it("contains all valid operators", () => {
    expect(OPERATORS).toContain("=");
    expect(OPERATORS).toContain("!=");
    expect(OPERATORS).toContain(">");
    expect(OPERATORS).toContain(">=");
    expect(OPERATORS).toContain("<");
    expect(OPERATORS).toContain("<=");
    expect(OPERATORS).toContain("~");
  });
});

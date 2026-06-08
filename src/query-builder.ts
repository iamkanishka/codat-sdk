/**
 * Fluent query builder for Codat's filter language.
 *
 * @example
 * ```ts
 * const query = new QueryBuilder()
 *   .where("status", "=", "Open")
 *   .and("amountDue", ">", 0)
 *   .and("customerRef.companyName", "~", "Acme")
 *   .toString();
 * // => "status=Open&&amountDue>0&&customerRef.companyName~Acme"
 * ```
 */

export type QueryOperator = "=" | "!=" | ">" | ">=" | "<" | "<=" | "~";
export type QueryCombinator = "&&" | "||";

interface Clause {
  combinator: QueryCombinator | null;
  field: string;
  operator: QueryOperator;
  value: string;
}

export class QueryBuilder {
  private readonly clauses: Clause[] = [];

  /** Adds the first (or a standalone) WHERE clause. */
  where(field: string, operator: QueryOperator, value: QueryValue): this {
    this.clauses.push({
      combinator: this.clauses.length === 0 ? null : "&&",
      field,
      operator,
      value: encodeValue(value),
    });
    return this;
  }

  /** Appends an AND clause. Alias for readability. */
  and(field: string, operator: QueryOperator, value: QueryValue): this {
    return this.appendCombinator("&&", field, operator, value);
  }

  /** Appends an OR clause. */
  or(field: string, operator: QueryOperator, value: QueryValue): this {
    return this.appendCombinator("||", field, operator, value);
  }

  private appendCombinator(
    combinator: QueryCombinator,
    field: string,
    operator: QueryOperator,
    value: QueryValue,
  ): this {
    if (this.clauses.length === 0) {
      // First clause — ignore combinator
      this.clauses.push({ combinator: null, field, operator, value: encodeValue(value) });
    } else {
      this.clauses.push({ combinator, field, operator, value: encodeValue(value) });
    }
    return this;
  }

  /** Returns true if no clauses have been added. */
  get isEmpty(): boolean {
    return this.clauses.length === 0;
  }

  /** Returns the Codat query string. */
  toString(): string {
    return this.clauses
      .map(({ combinator, field, operator, value }) => {
        const prefix = combinator ?? "";
        return `${prefix}${field}${operator}${value}`;
      })
      .join("");
  }

  /** Returns undefined if empty, the query string otherwise. */
  toParam(): string | undefined {
    return this.isEmpty ? undefined : this.toString();
  }

  /** Creates a copy of this builder. */
  clone(): QueryBuilder {
    const copy = new QueryBuilder();
    copy.clauses.push(...this.clauses.map((c) => ({ ...c })));
    return copy;
  }
}

// ---------------------------------------------------------------------------
// Value types and encoding
// ---------------------------------------------------------------------------

export type QueryValue = string | number | boolean | null | Date;

function encodeValue(value: QueryValue): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value.toString();
  if (typeof value === "number") return value.toString();
  if (value instanceof Date) return value.toISOString();
  return value;
}

// ---------------------------------------------------------------------------
// Static factory helpers
// ---------------------------------------------------------------------------

/** Creates a new QueryBuilder starting with a WHERE clause. */
export function where(field: string, operator: QueryOperator, value: QueryValue): QueryBuilder {
  return new QueryBuilder().where(field, operator, value);
}

/** Builds a query string from a plain object (all AND equality). */
export function fromObject(obj: Record<string, QueryValue>): string {
  const builder = new QueryBuilder();
  for (const [key, val] of Object.entries(obj)) {
    builder.and(key, "=", val);
  }
  return builder.toString();
}

/** All valid operator symbols. */
export const OPERATORS: QueryOperator[] = ["=", "!=", ">", ">=", "<", "<=", "~"];

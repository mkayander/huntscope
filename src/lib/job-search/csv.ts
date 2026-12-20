import { normalizeVacancy, previewBatch } from "./ingest";
import type { Vacancy } from "./workspace";

export const fields = [
  "title",
  "company",
  "url",
  "description",
  "region",
  "mode",
  "externalId",
  "amount",
  "currency",
  "period",
] as const;
export function parseCsv(input: string) {
  const rows: { line: number; cells: string[]; bad: boolean }[] = [];
  let line = 1,
    start = 1,
    quoted = false,
    closed = false,
    bad = false,
    cell = "",
    cells: string[] = [];
  const text = input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (quoted && i < text.length) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else {
        cell += c;
        if (c === "\n") line++;
      }
    } else if (c === "," || c === "\n") {
      cells.push(cell.trim());
      cell = "";
      closed = false;
      if (c === "\n") {
        if (cells.some(Boolean) || bad || quoted)
          rows.push({ line: start, cells, bad: bad || quoted });
        cells = [];
        start = ++line;
        bad = false;
      }
    } else if (c === '"' && !cell && !closed) quoted = true;
    else {
      if (closed || c === '"') bad = true;
      cell += c;
    }
  }
  const header = rows.shift();
  if (!header || header.bad || !rows.length)
    throw new Error("Choose a CSV with a header and data rows.");
  return { headers: header.cells, rows };
}
export function csvPreview(
  file: ReturnType<typeof parseCsv>,
  mapping: string[],
  existing: Vacancy[],
) {
  const errors: string[] = [],
    valid: Vacancy[] = [],
    lines: number[] = [];
  const now = new Date().toISOString();
  for (const { line, cells, bad } of file.rows) {
    if (bad || cells.length !== file.headers.length) {
      errors.push("Line " + line + " — check quotes and column count");
      continue;
    }
    const read = (key: string) => {
      const value = cells[mapping.indexOf(key)];
      return value === "" ? undefined : value;
    };
    const amount = read("amount");
    try {
      valid.push(
        normalizeVacancy({
          id: crypto.randomUUID(),
          source: "csv",
          discoveredAt: now,
          updatedAt: now,
          ...Object.fromEntries(
            fields.slice(0, 7).map((key) => [key, read(key)]),
          ),
          ...(amount
            ? {
                pay: {
                  amount: Number(amount),
                  currency: read("currency")?.toUpperCase(),
                  period: read("period"),
                },
              }
            : {}),
        } as Vacancy),
      );
      lines.push(line);
    } catch {
      errors.push(
        "Line " +
          line +
          " — check title, description, HTTP link, work mode and pay",
      );
    }
  }
  return {
    errors,
    rows: previewBatch(existing, valid).map((r, i) => ({
      ...r,
      line: lines[i],
    })),
  };
}

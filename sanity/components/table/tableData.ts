export type TableRow = { _key: string; _type: "row"; cells: string[] };
export const MAX_ROWS = 1000;
export const MAX_COLUMNS = 30;

// CSV/TSV parser supports quoted separators, escaped quotes and multiline cells.
export function parseDelimited(text: string): string[][] {
  text = text.replace(/^\uFEFF/, "");
  let inQuotes = false,
    tabs = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"') {
      if (inQuotes && text[i + 1] === '"') i++;
      else inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (text[i] === "\n" || text[i] === "\r") break;
      if (text[i] === "\t") tabs++;
    }
  }
  const delimiter = tabs ? "\t" : ",";
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"' && (quoted || cell === "")) {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted)
    throw new Error(
      "A quoted cell is unfinished. Check the pasted data or CSV file.",
    );
  row.push(cell);
  rows.push(row);
  return normaliseMatrix(rows);
}
export function normaliseMatrix(input: unknown[][]): string[][] {
  const rows = input.map((row) =>
    Array.from(row, (value) =>
      value == null
        ? ""
        : value instanceof Date
          ? value.toISOString().slice(0, 10)
          : String(value),
    ),
  );
  while (
    rows.length &&
    rows[rows.length - 1].every((value) => value.trim() === "")
  )
    rows.pop();
  if (!rows.length) throw new Error("No table data found.");
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (rows.length > MAX_ROWS + 1 || width > MAX_COLUMNS)
    throw new Error(
      `Import up to ${MAX_ROWS} data rows and ${MAX_COLUMNS} columns at a time.`,
    );
  return rows.map((row) =>
    Array.from({ length: width }, (_, index) => row[index] ?? ""),
  );
}
export function prepareImport(matrix: string[][], firstRowHeaders: boolean) {
  const width = matrix[0]?.length || 0;
  const headers = firstRowHeaders
    ? matrix[0].map((value, i) => value.trim() || `Column ${i + 1}`)
    : Array.from({ length: width }, (_, i) => `Column ${i + 1}`);
  const rows = firstRowHeaders ? matrix.slice(1) : matrix;
  if (!rows.length)
    throw new Error(
      "Include at least one data row below the headers, or turn off the header option.",
    );
  if (rows.length > MAX_ROWS)
    throw new Error(`Use no more than ${MAX_ROWS} data rows.`);
  return { headers, rows };
}

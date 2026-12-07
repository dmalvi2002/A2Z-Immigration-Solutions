import React, { useMemo, useRef, useState } from "react";
import { Button, Card, Flex, Stack, Text } from "@sanity/ui";
import {
  insert,
  PatchEvent,
  set,
  setIfMissing,
  unset,
  type ObjectInputProps,
  type FormPatch,
} from "sanity";
import {
  MAX_COLUMNS,
  MAX_ROWS,
  normaliseMatrix,
  parseDelimited,
  prepareImport,
  type TableRow,
} from "./table/tableData";

type TableValue = { headers?: string[]; rows?: TableRow[] };
const newRow = (cells: string[]): TableRow => ({
  _key: crypto.randomUUID().replaceAll("-", ""),
  _type: "row",
  cells,
});
const cellStyle: React.CSSProperties = {
  width: "100%",
  minWidth: 140,
  minHeight: 64,
  padding: 10,
  boxSizing: "border-box",
  font: "inherit",
  fontSize: 13,
  color: "inherit",
  background: "transparent",
  border: "1px solid #80808060",
  borderRadius: 4,
  resize: "vertical",
};

export function TableInput(props: ObjectInputProps) {
  const value = (props.value || {}) as TableValue;
  const headers = value.headers || [];
  const rows = value.rows || [];
  const width = rows.reduce(
    (max, row) => Math.max(max, row.cells?.length || 0),
    Math.max(headers.length, 1),
  );
  const readOnly = Boolean(props.readOnly);
  const [paste, setPaste] = useState("");
  const [matrix, setMatrix] = useState<string[][] | null>(null);
  const [hasHeaders, setHasHeaders] = useState(true);
  const [mode, setMode] = useState("replace");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sheets, setSheets] = useState<{ sheet: string; data: unknown[][] }[]>(
    [],
  );
  const [sheetIndex, setSheetIndex] = useState(0);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => {
    if (!matrix) return null;
    try {
      return { ...prepareImport(matrix, hasHeaders), error: "" };
    } catch (e) {
      return {
        headers: [] as string[],
        rows: [] as string[][],
        error: (e as Error).message,
      };
    }
  }, [matrix, hasHeaders]);
  const patch = (...patches: FormPatch[]) => {
    if (!readOnly) props.onChange(PatchEvent.from(patches));
  };
  function stage(data: string[][]) {
    setMatrix(data);
    setError("");
    setNotice("");
  }
  function previewPaste() {
    setMatrix(null);
    try {
      setSheets([]);
      stage(parseDelimited(paste));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function importFile(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    setMatrix(null);
    setSheets([]);
    try {
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Choose a file smaller than 5 MB.");
      if (/\.(csv|tsv|txt)$/i.test(file.name))
        stage(parseDelimited(await file.text()));
      else if (/\.xlsx$/i.test(file.name)) {
        const { default: readExcelFile } = await import(
          "read-excel-file/browser"
        );
        const workbook = await readExcelFile(file);
        if (!workbook.length)
          throw new Error("The workbook contains no worksheets.");
        const first = workbook.findIndex((sheet) =>
          sheet.data.some((row) =>
            row.some((value) => value != null && String(value).trim() !== ""),
          ),
        );
        if (first < 0) throw new Error("The workbook contains no table data.");
        setSheets(workbook);
        setSheetIndex(first);
        stage(normaliseMatrix(workbook[first].data));
      } else
        throw new Error(
          "Choose an .xlsx, .csv or .tsv file. Save older .xls files as .xlsx first.",
        );
    } catch (e) {
      setError("Could not import: " + (e as Error).message);
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  function applyImport() {
    if (!preview || preview.error) return;
    if (mode === "append" && rows.length && preview.headers.length !== width) {
      setError(
        "The imported column count must match the existing table to append rows.",
      );
      return;
    }
    if (
      (mode === "append" ? rows.length : 0) + preview.rows.length >
      MAX_ROWS
    ) {
      setError(`Keep the table within ${MAX_ROWS} rows.`);
      return;
    }
    const imported = preview.rows.map(newRow);
    if (mode === "append" && rows.length)
      patch(insert(imported, "after", ["rows", -1]));
    else patch(set(preview.headers, ["headers"]), set(imported, ["rows"]));
    setNotice(
      `${imported.length} data rows ${mode === "append" && rows.length ? "appended" : "imported"}. Review the table, then publish when ready.`,
    );
    setMatrix(null);
    setSheets([]);
    setPaste("");
    setError("");
  }
  function addColumn() {
    if (width >= MAX_COLUMNS) return;
    patch(
      set(
        [
          ...Array.from(
            { length: width },
            (_, i) => headers[i] || `Column ${i + 1}`,
          ),
          `Column ${width + 1}`,
        ],
        ["headers"],
      ),
      ...rows.map((row) =>
        set(
          [
            ...Array.from({ length: width }, (_, i) => row.cells?.[i] || ""),
            "",
          ],
          ["rows", { _key: row._key }, "cells"],
        ),
      ),
    );
  }
  function removeColumn(index: number) {
    if (
      width <= 1 ||
      !window.confirm(`Remove column ${index + 1} and all its cells?`)
    )
      return;
    patch(
      set(
        Array.from({ length: width }, (_, i) => headers[i] || "").filter(
          (_, i) => i !== index,
        ),
        ["headers"],
      ),
      ...rows.map((row) =>
        set(
          Array.from({ length: width }, (_, i) => row.cells?.[i] || "").filter(
            (_, i) => i !== index,
          ),
          ["rows", { _key: row._key }, "cells"],
        ),
      ),
    );
  }
  return (
    <Stack space={5}>
      {props.renderDefault(props)}
      <Card padding={4} radius={2} border>
        <Stack space={4}>
          <Text size={2} weight="semibold">
            Table editor
          </Text>
          <Text size={1} muted>
            Edit cells below, paste from Excel or Google Sheets, or import a
            file. A table with 23 jobs and one header row contains 23 data rows
            and 4 columns.
          </Text>
          <Flex gap={2} wrap="wrap">
            <Button
              text={busy ? "Reading file…" : "Import Excel / CSV"}
              mode="ghost"
              disabled={readOnly || busy}
              onClick={() => input.current?.click()}
            />
            <Button
              text="Add row"
              mode="ghost"
              disabled={readOnly || rows.length >= MAX_ROWS}
              onClick={() =>
                patch(
                  setIfMissing([], ["rows"]),
                  insert([newRow(Array(width).fill(""))], "after", [
                    "rows",
                    -1,
                  ]),
                  ...(headers.length ? [] : [set(["Column 1"], ["headers"])]),
                )
              }
            />
            <Button
              text="Add column"
              mode="ghost"
              disabled={readOnly || width >= MAX_COLUMNS}
              onClick={addColumn}
            />
          </Flex>
          <input
            ref={input}
            type="file"
            accept=".xlsx,.csv,.tsv,.txt"
            hidden
            disabled={readOnly || busy}
            onChange={(e) => void importFile(e.target.files?.[0])}
          />
          <label>
            <Text size={1} weight="semibold">
              Paste spreadsheet data
            </Text>
            <textarea
              aria-label="Paste spreadsheet data"
              value={paste}
              onChange={(e) => setPaste(e.target.value)}
              disabled={readOnly || busy}
              rows={4}
              placeholder="Copy the complete cell range in Excel or Sheets and paste here, including the header row if available."
              style={{ ...cellStyle, marginTop: 10 }}
            />
          </label>
          <Flex>
            <Button
              text="Preview pasted data"
              disabled={readOnly || busy || !paste.trim()}
              onClick={previewPaste}
            />
          </Flex>
          {error && (
            <Card tone="critical" padding={3} radius={2}>
              <div role="alert">{error}</div>
            </Card>
          )}
          {notice && (
            <Card tone="positive" padding={3} radius={2}>
              <div role="status">{notice}</div>
            </Card>
          )}
          {sheets.length > 1 && (
            <label>
              Worksheet{" "}
              <select
                value={sheetIndex}
                disabled={readOnly}
                onChange={(e) => {
                  const i = Number(e.target.value);
                  setSheetIndex(i);
                  try {
                    stage(normaliseMatrix(sheets[i].data));
                  } catch (err) {
                    setError((err as Error).message);
                    setMatrix(null);
                  }
                }}
                style={cellStyle}
              >
                {sheets.map((sheet, i) => (
                  <option key={i} value={i}>
                    {sheet.sheet}
                  </option>
                ))}
              </select>
            </label>
          )}
          {matrix && preview && (
            <Card border padding={3} radius={2} tone="transparent">
              <Stack space={4}>
                <Text weight="semibold">Import preview</Text>

                <label>
                  <input
                    type="checkbox"
                    checked={hasHeaders}
                    disabled={readOnly}
                    onChange={(e) => setHasHeaders(e.target.checked)}
                  />{" "}
                  First row contains column headers
                </label>
                <label>
                  Import action{" "}
                  <select
                    value={mode}
                    disabled={readOnly}
                    onChange={(e) => setMode(e.target.value)}
                    style={cellStyle}
                  >
                    <option value="replace">
                      Replace existing headers and rows
                    </option>
                    <option value="append">
                      Append data rows (keep existing headers)
                    </option>
                  </select>
                </label>
                {preview.error ? (
                  <div role="alert">{preview.error}</div>
                ) : (
                  <>
                    <Text size={1}>
                      {preview.rows.length} data rows · {preview.headers.length}{" "}
                      columns
                      {mode === "replace" && rows.length
                        ? ` · Replaces ${rows.length} existing rows`
                        : ""}
                    </Text>
                    <div style={{ overflowX: "auto", maxHeight: 280 }}>
                      <table
                        style={{
                          borderCollapse: "collapse",
                          width: "100%",
                          fontSize: 13,
                        }}
                      >
                        <thead>
                          <tr>
                            {preview.headers.map((header, i) => (
                              <th
                                key={i}
                                style={{
                                  border: "1px solid #80808060",
                                  padding: 8,
                                  textAlign: "left",
                                }}
                              >
                                {header}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {preview.rows.slice(0, 10).map((row, i) => (
                            <tr key={i}>
                              {row.map((cell, c) => (
                                <td
                                  key={c}
                                  style={{
                                    border: "1px solid #80808060",
                                    padding: 8,
                                    whiteSpace: "pre-wrap",
                                  }}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {preview.rows.length > 10 && (
                      <Text size={1} muted>
                        Showing the first 10 rows. All {preview.rows.length}{" "}
                        rows will be imported.
                      </Text>
                    )}
                  </>
                )}
                <Flex gap={2} wrap="wrap">
                  <Button
                    text={
                      mode === "replace"
                        ? "Replace table with preview"
                        : "Append preview rows"
                    }
                    tone="primary"
                    disabled={readOnly || !!preview.error || busy}
                    onClick={applyImport}
                  />
                  <Button
                    text="Cancel import"
                    mode="ghost"
                    onClick={() => {
                      setMatrix(null);
                      setSheets([]);
                      setError("");
                    }}
                  />
                </Flex>
              </Stack>
            </Card>
          )}
          <Text size={1} muted>
            {rows.length} data rows · {width} columns. Excel imports use cell
            values; review dates, currency and leading zeros in the preview. No
            changes are published automatically.
          </Text>
          <div style={{ overflowX: "auto", maxHeight: 640 }}>
            <table style={{ width: "100%", borderSpacing: 8 }}>
              <thead>
                <tr>
                  <th scope="col">Row</th>
                  {Array.from({ length: width }, (_, c) => (
                    <th key={c} scope="col" style={{ minWidth: 160 }}>
                      <textarea
                        aria-label={`Column ${c + 1} header`}
                        disabled={readOnly}
                        value={headers[c] || ""}
                        placeholder={`Column ${c + 1}`}
                        style={{ ...cellStyle, fontWeight: 600 }}
                        onChange={(e) =>
                          patch(
                            set(
                              Array.from({ length: width }, (_, i) =>
                                i === c ? e.target.value : headers[i] || "",
                              ),
                              ["headers"],
                            ),
                          )
                        }
                      />
                      <Button
                        text={`Remove column ${c + 1}`}
                        fontSize={0}
                        mode="bleed"
                        tone="critical"
                        disabled={readOnly || width <= 1}
                        onClick={() => removeColumn(c)}
                      />
                    </th>
                  ))}
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row, r) => (
                  <tr key={row._key}>
                    <th scope="row">{r + 1}</th>
                    {Array.from({ length: width }, (_, c) => (
                      <td key={c}>
                        <textarea
                          aria-label={`Row ${r + 1}, ${headers[c] || `column ${c + 1}`}`}
                          disabled={readOnly}
                          value={row.cells?.[c] || ""}
                          style={cellStyle}
                          onChange={(e) =>
                            patch(
                              set(
                                Array.from({ length: width }, (_, i) =>
                                  i === c
                                    ? e.target.value
                                    : row.cells?.[i] || "",
                                ),
                                ["rows", { _key: row._key }, "cells"],
                              ),
                            )
                          }
                        />
                      </td>
                    ))}
                    <td>
                      <Button
                        text={`Remove row ${r + 1}`}
                        mode="bleed"
                        tone="critical"
                        disabled={readOnly}
                        onClick={() =>
                          patch(unset(["rows", { _key: row._key }]))
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!rows.length && (
              <Text size={1} muted>
                No data rows yet. Add a row or import your spreadsheet above.
              </Text>
            )}
          </div>
        </Stack>
      </Card>
    </Stack>
  );
}

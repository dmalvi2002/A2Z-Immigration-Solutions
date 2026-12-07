const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const ts = require("typescript");
const m = { exports: {} };
new Function(
  "module",
  "exports",
  ts.transpileModule(
    fs.readFileSync("sanity/components/table/tableData.ts", "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS } },
  ).outputText,
)(m, m.exports);
const { parseDelimited, normaliseMatrix, prepareImport } = m.exports;

test("Excel paste produces 4 headers and 23 data rows, preserving text SOC codes", () => {
  const text =
    [
      "SOC\tOccupation\tNations\tISL minimum",
      ...Array.from(
        { length: 23 },
        (_, i) => `0${121 + i}\tJob ${i + 1}\tAll four\t£33,400`,
      ),
    ].join("\r\n") + "\r\n";
  const result = prepareImport(parseDelimited(text), true);
  assert.equal(result.headers.length, 4);
  assert.equal(result.rows.length, 23);
  assert.equal(result.rows[0][0], "0121");
  assert.equal(result.rows[0][3], "£33,400");
});
test("CSV handles BOM, currency commas, escaped quotes and multiline text", () => {
  assert.deepEqual(
    parseDelimited(
      '\uFEFFSOC,Title,Salary\r\n1234,"A ""quoted"" role\ncontinued","£33,400"',
    ),
    [
      ["SOC", "Title", "Salary"],
      ["1234", 'A "quoted" role\ncontinued', "£33,400"],
    ],
  );
});
test("TSV delimiter detection survives a quoted multiline first cell", () => {
  assert.deepEqual(parseDelimited('"Job\ntitle"\tSalary\nEngineer\t£40,000'), [
    ["Job\ntitle", "Salary"],
    ["Engineer", "£40,000"],
  ]);
});
test("ragged rows and blank cells are padded without dropping internal blank rows", () => {
  assert.deepEqual(
    normaliseMatrix([["A", "B"], ["one"], ["", ""], ["two", null], ["", ""]]),
    [
      ["A", "B"],
      ["one", ""],
      ["", ""],
      ["two", ""],
    ],
  );
});
test("headerless import generates headers and keeps first data row", () => {
  const matrix = [["1234", "Engineer"]];
  const result = prepareImport(matrix, false);
  assert.deepEqual(result.headers, ["Column 1", "Column 2"]);
  assert.deepEqual(result.rows, matrix);
  assert.throws(() => prepareImport(matrix, true), /at least one data row/);
});
test("empty, incomplete quoted and oversized imports fail instead of silently changing content", () => {
  assert.throws(() => parseDelimited("\n\n"), /No table data/);
  assert.throws(() => parseDelimited('"unfinished'), /unfinished/);
  assert.throws(() => normaliseMatrix([Array(31).fill("x")]), /30 columns/);
  assert.throws(
    () => normaliseMatrix(Array.from({ length: 1002 }, () => ["x"])),
    /1000/,
  );
});
test("xlsx reader loads a real workbook and preserves blank and text cells", async () => {
  const { zipSync, strToU8 } = require("fflate");
  const xml = {
    "[Content_Types].xml":
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    "_rels/.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Jobs" sheetId="1" r:id="rId1"/></sheets></workbook>',
    "xl/_rels/workbook.xml.rels":
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    "xl/worksheets/sheet1.xml":
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>SOC</t></is></c><c r="B1" t="inlineStr"><is><t>Title</t></is></c><c r="C1" t="inlineStr"><is><t>Salary</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>0123</t></is></c><c r="C2"><v>33400</v></c></row></sheetData></worksheet>',
  };
  const bytes = zipSync(
    Object.fromEntries(Object.entries(xml).map(([k, v]) => [k, strToU8(v)])),
  );
  const read = (await import("read-excel-file/node")).default;
  const result = await read(Buffer.from(bytes));
  assert.equal(result[0].sheet, "Jobs");
  assert.deepEqual(prepareImport(normaliseMatrix(result[0].data), true), {
    headers: ["SOC", "Title", "Salary"],
    rows: [["0123", "", "33400"]],
  });
});

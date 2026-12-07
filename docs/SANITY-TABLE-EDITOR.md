# Sanity table editor

After deploying the website, refresh /studio and open a Table document (including tables referenced inside a blog post). The Table editor replaces the old nested headers/rows controls while leaving the stored headers and rows[].cells shape intact. Existing published content needs no migration.

## Import your 23 jobs

1. Copy the 24-by-4 cell range in Excel or Google Sheets, including the header row.
2. Paste into **Paste spreadsheet data**, then select **Preview pasted data**. Alternatively choose **Import Excel / CSV** and select an .xlsx, .csv or .tsv file. Older .xls files must be saved as .xlsx first.
3. Keep **First row contains column headers** enabled. The preview should report **23 data rows · 4 columns**.
4. Choose whether to replace the existing table or append data rows. Appending keeps existing headers, discards the imported header row when enabled, and requires the same column count. Check column order before appending.
5. Apply the preview, edit any cells in the grid, then use Sanity's normal Publish button when ready.

You can add/remove rows and columns in the grid. Column removal asks for confirmation. Read-only documents disable editing. File reads happen locally in the browser; only applying the preview writes a Sanity draft. Imports do not publish anything automatically.

Multi-sheet Excel files provide a worksheet selector; the first non-empty sheet is selected initially. Imports support up to 1,000 data rows, 30 columns and 5 MB per file. Review Excel numeric formatting: values are imported as text, so currency symbols or leading zeros must already be text in Excel or be corrected in the previewed grid. CSV/TSV and copied text preserve literal currency symbols and leading zeros. Formulas are not executed by this editor; import their saved values or paste values from Excel.

Verification: TypeScript, production build, parser tests (including a real .xlsx workbook), and local browser checks for 23-row paste/preview/apply, cell edits, add-row and add-column. The local browser check uses in-memory test data; no live Sanity documents were modified. Production Studio persistence should be checked after deployment.

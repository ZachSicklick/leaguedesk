"use client";
import { useState } from "react";
import { Download, FileUp } from "lucide-react";
import { csvToObjects, requireColumns, templateCsv, TEMPLATES } from "@/lib/csv";
import { Button, Notice } from "../ui";

/**
 * Spreadsheet import: download the template, upload a CSV, see the problems
 * row by row, then import. `importRows` returns a message (or throws).
 */
export default function CsvImport({
  kind,
  importRows,
}: {
  kind: keyof typeof TEMPLATES;
  importRows: (rows: Record<string, string>[]) => Promise<string>;
}) {
  const t = TEMPLATES[kind];
  const [rows, setRows] = useState<Record<string, string>[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function download() {
    const blob = new Blob([templateCsv(kind)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = t.filename;
    a.click();
  }

  async function read(file: File) {
    setResult(null);
    const objs = csvToObjects(await file.text());
    const p = requireColumns(objs, t.header.filter((h) => !["email", "birth_year", "court", "venue"].includes(h)));
    setProblem(p);
    setRows(p ? null : objs);
  }

  async function run() {
    if (!rows) return;
    setBusy(true);
    try {
      setResult({ tone: "success", text: await importRows(rows) });
      setRows(null);
    } catch (e: any) {
      setResult({ tone: "error", text: e.message });
    }
    setBusy(false);
  }

  return (
    <div className="space-y-3 text-sm">
      <p className="text-slate-600">{t.help}</p>
      <p className="font-mono text-xs text-slate-500">Columns: {t.header.join(", ")}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={download}><Download className="h-4 w-4" /> Download template</Button>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 font-medium hover:bg-slate-50">
          <FileUp className="h-4 w-4" /> Choose CSV file
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} />
        </label>
      </div>
      {problem && <Notice tone="error">{problem}</Notice>}
      {rows && (
        <div className="space-y-2">
          <Notice tone="info">{rows.length} rows ready to import.</Notice>
          <div className="max-h-48 overflow-auto rounded border">
            <table className="stat-table">
              <thead><tr>{Object.keys(rows[0]).map((k) => <th key={k}>{k}</th>)}</tr></thead>
              <tbody>
                {rows.slice(0, 20).map((r, i) => <tr key={i}>{Object.values(r).map((v, j) => <td key={j}>{v}</td>)}</tr>)}
              </tbody>
            </table>
          </div>
          <Button onClick={run} disabled={busy}>{busy ? "Importing…" : `Import ${rows.length} rows`}</Button>
        </div>
      )}
      {result && <Notice tone={result.tone}><span className="whitespace-pre-line">{result.text}</span></Notice>}
    </div>
  );
}

import { useState } from "react";
import { useRouter } from "next/navigation";
import { parseCsv, fields, csvPreview } from "~/lib/job-search/csv";
import { useWorkspace } from "./shell";
export function CsvImport() {
  const { w, base, save } = useWorkspace();
  const router = useRouter();
  const [file, setFile] = useState<ReturnType<typeof parseCsv>>();
  const [mapping, map] = useState<string[]>([]);
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  const [preview, set] = useState<ReturnType<typeof csvPreview>>();
  const [include, select] = useState<string[]>([]);
  const accepted =
    preview?.rows
      .filter((r) => r.kind === "new" || include.includes(r.vacancy.id))
      .map((r) => r.vacancy) ?? [];
  return (
    <article>
      <label>
        Choose a UTF-8 CSV with a header row
        <input
          type="file"
          accept=".csv,text/csv"
          disabled={busy}
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            e.target.value = "";
            lock(true);
            set(undefined);
            setFile(undefined);
            warn("");
            void f
              .text()
              .then((text) => {
                const data = parseCsv(text);
                setFile(data);
                map(
                  data.headers.map(
                    (h) =>
                      fields.find((k) => k.toLowerCase() === h.toLowerCase()) ??
                      "",
                  ),
                );
              })
              .catch(() =>
                warn("Check the header and include at least one data row."),
              )
              .finally(() => lock(false));
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      {file && (
        <>
          <p>
            Map a title, description or link for each posting. Work modes are
            remote, hybrid or onsite. Pay needs a currency and period.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {file.headers.map((h, i) => (
              <label key={i}>
                {h || "Column " + (i + 1)}
                <select
                  value={mapping[i]}
                  onChange={(e) => {
                    set(undefined);
                    map(mapping.map((m, j) => (i === j ? e.target.value : m)));
                  }}
                >
                  <option value="">Ignore</option>
                  {fields.map((k) => (
                    <option
                      disabled={mapping.includes(k) && mapping[i] !== k}
                      key={k}
                    >
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            onClick={() => {
              select([]);
              set(csvPreview(file, mapping, w.vacancies));
            }}
          >
            Preview rows
          </button>
        </>
      )}
      {preview && (
        <>
          <p role="status">
            {accepted.length} selected · {preview.errors.length} invalid ·{" "}
            {preview.rows.filter((r) => r.kind === "duplicate").length}{" "}
            duplicates
          </p>
          <div className="max-h-80 space-y-3 overflow-auto">
            {preview.errors.map((e) => (
              <p key={e}>{e}</p>
            ))}
            {preview.rows.map(({ line, vacancy: v, kind }) => (
              <p key={v.id}>
                Line {line} · {kind} · {v.title ?? v.url ?? v.description}{" "}
                {v.company}{" "}
                {kind === "possible" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={include.includes(v.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...include, v.id]
                            : include.filter((id) => id !== v.id),
                        )
                      }
                    />{" "}
                    Keep separately
                  </label>
                )}
              </p>
            ))}
          </div>
          <button
            disabled={!accepted.length}
            onClick={() => {
              void save({
                ...w,
                vacancies: [...accepted, ...w.vacancies],
              }).then((ok) => {
                if (ok) router.push(base + "/review");
              });
            }}
          >
            Import {accepted.length} vacancies
          </button>
          <button onClick={() => set(undefined)}>Cancel</button>
        </>
      )}
    </article>
  );
}

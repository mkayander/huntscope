import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { previewBatch } from "~/lib/job-search/ingest";
import { vacancySchema } from "~/lib/job-search/workspace";
import { useWorkspace } from "./shell";
export function ImportForm() {
  return (
    <Suspense fallback="Loading…">
      <Editor />
    </Suspense>
  );
}
function Editor() {
  const query = useSearchParams();
  const { w } = useWorkspace();
  // Provider IDs may include employer names. Only send an opaque snapshot position.
  const position = query.get("edit");
  const parts = position?.match(/^(\d+)-(\d+)$/);
  const editId =
    parts && Number(parts[1]) === w.revision
      ? (w.vacancies[Number(parts[2])]?.id ?? null)
      : null;
  if (position !== null && !editId)
    return (
      <p role="alert">
        This edit link has expired. Open the vacancy again from Review.
      </p>
    );
  return <VacancyForm key={JSON.stringify(editId)} editId={editId} />;
}
function VacancyForm({ editId }: { editId: string | null }) {
  const { w, base, save } = useWorkspace();
  const router = useRouter();
  const old = w.vacancies.find((v) => v.id === editId);
  const [row, set] = useState<ReturnType<typeof previewBatch>[number]>();
  const [error, warn] = useState("");
  return (
    <form
      key={old?.id ?? "add"}
      onChange={() => {
        set(undefined);
        warn("");
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const value = (key: string) =>
          ((data.get(key) as string | null) ?? "").trim() || undefined;
        const now = new Date().toISOString();
        try {
          const item = vacancySchema.parse({
            ...old,
            id: old?.id ?? crypto.randomUUID(),
            source: old?.source ?? "manual",
            discoveredAt: old?.discoveredAt ?? now,
            updatedAt: now,
            ...Object.fromEntries(
              ["url", "title", "company", "description", "region", "mode"].map(
                (k) => [k, value(k)],
              ),
            ),
            pay: value("amount")
              ? {
                  amount: Number(value("amount")),
                  currency: value("currency")?.toUpperCase(),
                  period: value("period"),
                }
              : undefined,
          });
          set(
            previewBatch(
              w.vacancies.filter((v) => v.id !== old?.id),
              [item],
            )[0],
          );
        } catch {
          warn(
            "Provide a title, description or valid HTTP(S) link. Check pay and currency.",
          );
        }
      }}
    >
      <p>Links are saved locally. Paste the description to match keywords.</p>
      <label>
        Job link
        <input type="url" name="url" defaultValue={old?.url} />
      </label>
      <label>
        Description
        <textarea rows={4} name="description" defaultValue={old?.description} />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Title
          <input name="title" defaultValue={old?.title} />
        </label>
        <label>
          Company
          <input name="company" defaultValue={old?.company} />
        </label>
        <label>
          Region
          <input name="region" defaultValue={old?.region} />
        </label>
        <label>
          Work mode
          <select name="mode" defaultValue={old?.mode ?? ""}>
            <option value="">Unknown</option>
            <option>remote</option>
            <option>hybrid</option>
            <option>onsite</option>
          </select>
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Pay
          <input
            name="amount"
            type="number"
            step="any"
            min="0"
            defaultValue={old?.pay?.amount}
          />
        </label>
        <label>
          Currency
          <input name="currency" defaultValue={old?.pay?.currency} />
        </label>
        <label>
          Per
          <select name="period" defaultValue={old?.pay?.period ?? "year"}>
            {["hour", "day", "week", "month", "year"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit">Preview vacancy</button>
      {row && (
        <article aria-live="polite">
          <strong>
            {row.vacancy.title ?? row.vacancy.url ?? row.vacancy.description}
          </strong>
          {row.kind === "duplicate" ? (
            "Already saved."
          ) : (
            <>
              <p>
                {row.kind === "possible"
                  ? "Possible duplicate. Save separately?"
                  : !row.vacancy.description && !row.vacancy.title
                    ? "Pending details"
                    : old
                      ? "Update existing vacancy"
                      : "New vacancy"}
              </p>
              <button
                type="button"
                onClick={() => {
                  void save({
                    ...w,
                    vacancies: old
                      ? w.vacancies.map((v) =>
                          v.id === old.id ? row.vacancy : v,
                        )
                      : [row.vacancy, ...w.vacancies],
                  }).then((ok) => {
                    if (ok) router.push(base + "/review");
                  });
                }}
              >
                Confirm save
              </button>
            </>
          )}
          <button type="button" onClick={() => set(undefined)}>
            Cancel
          </button>
        </article>
      )}
    </form>
  );
}

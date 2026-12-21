import { Board } from "./board";
import { Discover } from "./discover";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "./shell";
import { workspaceSchema, type Workspace } from "~/lib/job-search/workspace";
import { Review, Today } from "./review";
import { CsvImport } from "./csv-import";
import { ImportForm } from "./import-form";

export const features = [
  { slug: "profile", name: "Profile", View: Profile },
  { slug: "discover", name: "Discover", View: Discover },
  { slug: "import", name: "Add vacancy", View: ImportForm },
  { slug: "csv", name: "CSV import", View: CsvImport },
  { slug: "review", name: "Review", View: Review },
  { slug: "board", name: "Board", View: Board },
  { slug: "today", name: "Today", View: Today },
  { slug: "settings", name: "Backup", View: Settings },
];
function Profile() {
  const { w } = useWorkspace();
  return <ProfileEditor key={w.revision} />;
}
function ProfileEditor() {
  const { w, base, save } = useWorkspace();
  const router = useRouter();
  const [adding, add] = useState(false);
  const p = adding ? undefined : w.profiles[0];
  const [error, warn] = useState("");
  return (
    <>
      {w.profiles.length > 0 && (
        <button className="mb-5" onClick={() => add(!adding)}>
          {adding ? "Cancel new profile" : "New profile"}
        </button>
      )}
      <form
        key={adding ? "new" : "current"}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const value = (key: string) =>
            ((data.get(key) as string | null) ?? "").trim();
          const list = (key: string) =>
            value(key)
              .split(",")
              .map((x) => x.trim())
              .filter(Boolean);
          const parsed = workspaceSchema.safeParse({
            ...w,
            profiles: [
              {
                id: p?.id ?? crypto.randomUUID(),
                name: value("name") || undefined,
                excluded: list("excluded"),
                blocked: list("blocked"),
                roles: list("roles"),
                region: value("region") || undefined,
                modes: data.getAll("mode"),
                required: list("required"),
                preferred: list("preferred"),
                minimumPay: value("amount")
                  ? {
                      amount: Number(value("amount")),
                      currency: value("currency").toUpperCase(),
                      period: value("period"),
                    }
                  : undefined,
              },
              ...w.profiles.filter((x) => x.id !== p?.id),
            ],
          });
          if (!parsed.success)
            return warn(
              "Enter a role and check the salary and three-letter currency code.",
            );
          void save(parsed.data).then((ok) => {
            if (ok)
              router.push(base + (w.vacancies.length ? "/review" : "/import"));
          });
        }}
      >
        <label>
          Roles and aliases, separated by commas
          <input
            required
            name="roles"
            placeholder="Accountant, Bookkeeper"
            defaultValue={p?.roles.join(", ")}
          />
        </label>
        <label>
          Region
          <input name="region" defaultValue={p?.region} />
        </label>
        <label>
          Profile name (optional)
          <input name="name" defaultValue={p?.name} />
        </label>
        <fieldset>
          <legend>Work mode · leave blank for any</legend>
          {["remote", "hybrid", "onsite"].map((m) => (
            <label key={m} className="mr-5 inline-block py-2">
              <input
                type="checkbox"
                name="mode"
                value={m}
                defaultChecked={p?.modes.some((x) => x === m)}
              />{" "}
              {m}
            </label>
          ))}
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            Minimum pay
            <input
              name="amount"
              type="number"
              min="0"
              step="any"
              defaultValue={p?.minimumPay?.amount}
            />
          </label>
          <label>
            Currency
            <input
              name="currency"
              placeholder="USD"
              defaultValue={p?.minimumPay?.currency}
            />
          </label>
          <label>
            Per
            <select
              name="period"
              defaultValue={p?.minimumPay?.period ?? "year"}
            >
              {["hour", "day", "week", "month", "year"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Required keywords
          <input
            name="required"
            placeholder="Excel, payroll"
            defaultValue={p?.required.join(", ")}
          />
        </label>
        <label>
          Preferred keywords
          <input name="preferred" defaultValue={p?.preferred.join(", ")} />
        </label>
        <label>
          Excluded keywords
          <input
            name="excluded"
            placeholder="Unpaid, internship"
            defaultValue={p?.excluded?.join(", ")}
          />
        </label>
        <label>
          Blocked companies
          <input
            name="blocked"
            placeholder="Exact names separated by commas"
            defaultValue={p?.blocked?.join(", ")}
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit">
          Save and {w.vacancies.length ? "review" : "add a vacancy"} →
        </button>
      </form>
    </>
  );
}
function Settings() {
  const { w, save } = useWorkspace();
  const [preview, set] = useState<Workspace>();
  const [message, tell] = useState("");
  const [reading, read] = useState(false);
  return (
    <article>
      <p>
        Clearing site data removes this search. Keep a private copy of your
        backup.
      </p>
      <button
        onClick={() => {
          const a = document.createElement("a");
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify(w)], { type: "application/json" }),
          );
          a.download = "huntscope.json";
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        }}
      >
        Download JSON
      </button>
      <label>
        Restore backup
        <input
          type="file"
          accept=".json"
          disabled={reading}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            set(undefined);
            tell("");
            if (!file) return;
            read(true);
            void file
              .text()
              .then((text) => set(workspaceSchema.parse(JSON.parse(text))))
              .catch(() =>
                tell("Invalid or unsupported backup. Nothing changed."),
              )
              .finally(() => read(false));
          }}
        />
      </label>
      {preview && (
        <>
          <p>
            {preview.profiles.length} profiles · {preview.vacancies.length}{" "}
            vacancies · {preview.decisions.length} decisions ·{" "}
            {preview.applications.length} applications ·{" "}
            {preview.followUps.length} reminders
          </p>
          <button
            onClick={() => {
              if (confirm("Replace all current search data?"))
                void save(preview).then((ok) => {
                  if (ok) {
                    set(undefined);
                    tell("Restored");
                  }
                });
            }}
          >
            Replace workspace
          </button>
          <button onClick={() => set(undefined)}>Cancel</button>
        </>
      )}
      <button
        className="text-red-300"
        onClick={() => {
          if (confirm("Remove all data in this search?"))
            void save(null).then((ok) => {
              if (ok) {
                set(undefined);
                tell("Search reset");
              }
            });
        }}
      >
        Reset search
      </button>
      <p role="status">{message}</p>
    </article>
  );
}

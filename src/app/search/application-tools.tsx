import { useState } from "react";
import type { FollowUp } from "~/lib/job-search/workspace";
import { calendarEvent, makeDraft } from "~/lib/job-search/tools";

function download(text: string, name: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
export function Calendar({ item }: { item: FollowUp }) {
  return (
    <button
      type="button"
      onClick={() =>
        download(
          calendarEvent(item, new Date()),
          "follow-up.ics",
          "text/calendar;charset=utf-8",
        )
      }
    >
      Export saved date (.ics)
    </button>
  );
}
export function Draft({ title }: { title?: string }) {
  const [draft, set] = useState<string>();
  const [error, warn] = useState("");
  const [confirmed, confirm] = useState(false);
  return (
    <details>
      <summary className="cursor-pointer">Draft a cover letter</summary>
      <p className="my-3">
        Free local template. Nothing is sent or saved. Download your edits
        before leaving.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const read = (k: string) => (form.get(k) as string).trim();
          void makeDraft(
            {
              role: read("role"),
              experience: read("experience"),
              interest: read("interest"),
            },
            confirmed,
          )
            .then(set)
            .catch(() => warn("Check all three fields and try again."));
        }}
      >
        <fieldset
          className="grid gap-3"
          onChange={() => {
            confirm(false);
            warn("");
            set(undefined);
          }}
        >
          <label>
            Role
            <input required name="role" defaultValue={title} />
          </label>
          <label>
            Why this role?
            <textarea
              required
              name="interest"
              placeholder="Write a sentence about your motivation."
            />
          </label>
          <label>
            Relevant experience
            <textarea
              required
              name="experience"
              placeholder="Describe one real example and its outcome."
            />
          </label>
        </fieldset>
        <label>
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => confirm(e.target.checked)}
          />{" "}
          I confirm these facts are accurate
        </label>
        <button type="submit" disabled={!confirmed}>
          Create local draft
        </button>
        {error && <p role="alert">{error}</p>}
      </form>
      {draft !== undefined && (
        <>
          <label>
            Review and edit
            <textarea
              rows={10}
              value={draft}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <button
            type="button"
            onClick={() =>
              download(draft, "cover-letter.txt", "text/plain;charset=utf-8")
            }
          >
            Download draft
          </button>
        </>
      )}
    </details>
  );
}

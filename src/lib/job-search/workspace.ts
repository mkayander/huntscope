import { z } from "zod";

const text = z.string().trim().min(1);
const instant = z.iso.datetime();
const mode = z.enum(["remote", "hybrid", "onsite"]);
const pay = z.strictObject({
  amount: z.number().nonnegative(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  period: z.enum(["hour", "day", "week", "month", "year"]),
});
const profile = z.strictObject({
  id: text,
  name: text.optional(),
  excluded: z.array(text).optional(),
  blocked: z.array(text).optional(),
  roles: z.array(text).min(1),
  region: text.optional(),
  modes: z.array(mode),
  minimumPay: pay.optional(),
  required: z.array(text),
  preferred: z.array(text),
});
export const vacancySchema = z
  .strictObject({
    id: text,
    source: text,
    externalId: text.optional(),
    url: z.url({ protocol: /^https?$/ }).optional(),
    title: text.optional(),
    company: text.optional(),
    description: text.optional(),
    region: text.optional(),
    mode: mode.optional(),
    pay: pay.optional(),
    label: z.string().trim().min(1).max(100).optional(),
    notes: z.string().optional(),
    publishedAt: instant.optional(),
    discoveredAt: instant,
    updatedAt: instant,
  })
  .refine(
    (v) => Boolean(v.url ?? v.title ?? v.description),
    "Provide a link, title or description",
  );
const decision = z.strictObject({
  profileId: text,
  vacancyId: text,
  action: z.enum(["save", "dismiss"]),
  reason: text.optional(),
  decidedAt: instant,
});
const application = z.strictObject({
  vacancyId: text,
  history: z.array(z.strictObject({ status: text, at: instant })).min(1),
});
const followUp = z.strictObject({
  id: text,
  vacancyId: text,
  due: z.iso.date(),
  completedAt: instant.optional(),
});

export type SearchProfile = z.infer<typeof profile>;
export type Vacancy = z.infer<typeof vacancySchema>;
export type Decision = z.infer<typeof decision>;
export type Application = z.infer<typeof application>;
export type FollowUp = z.infer<typeof followUp>;

export const workspaceSchema = z
  .strictObject({
    version: z.literal(1),
    id: text,
    revision: z.int().nonnegative(),
    profiles: z.array(profile),
    vacancies: z.array(vacancySchema),
    decisions: z.array(decision),
    applications: z.array(application),
    followUps: z.array(followUp),
  })
  .superRefine((w, ctx) => {
    function unique(path: string, keys: string[]) {
      const seen = new Set<string>();
      keys.forEach((key, i) => {
        if (seen.has(key))
          ctx.addIssue({
            code: "custom",
            path: [path, i],
            message: "Duplicate identity",
          });
        seen.add(key);
      });
      return seen;
    }
    const profiles = unique(
      "profiles",
      w.profiles.map((p) => p.id),
    );
    const vacancies = unique(
      "vacancies",
      w.vacancies.map((v) => v.id),
    );
    unique(
      "decisions",
      w.decisions.map((d) => JSON.stringify([d.profileId, d.vacancyId])),
    );
    unique(
      "applications",
      w.applications.map((a) => a.vacancyId),
    );
    unique(
      "followUps",
      w.followUps.map((f) => f.id),
    );
    w.decisions.forEach((d, i) => {
      if (!profiles.has(d.profileId))
        ctx.addIssue({
          code: "custom",
          path: ["decisions", i, "profileId"],
          message: "Unknown profile",
        });
    });
    for (const key of ["applications", "decisions", "followUps"] as const) {
      w[key].forEach((row, i) => {
        if (!vacancies.has(row.vacancyId))
          ctx.addIssue({
            code: "custom",
            path: [key, i, "vacancyId"],
            message: "Unknown vacancy",
          });
      });
    }
  });
export type Workspace = z.infer<typeof workspaceSchema>;
export class RevisionConflict extends Error {}
export interface WorkspaceStore {
  load(id: string): Promise<Workspace | null>;
  /** Revision zero creates a new record. Atomically compare revisions and return the incremented snapshot or throw RevisionConflict. */
  save(snapshot: Workspace): Promise<Workspace>;
  /** Delete only the matching revision, otherwise throw RevisionConflict. */
  reset(id: string, revision: number): Promise<void>;
}

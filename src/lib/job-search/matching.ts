import type { SearchProfile, Vacancy } from "./workspace";
type Result = "Match" | "Review" | "Exclude";
type Reason = { rule: string; evidence: string; result: Result | "Neutral" };
function contains(value: string, term: string) {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(
    "(?<![\\p{L}\\p{N}])" + escaped + "(?![\\p{L}\\p{N}])",
    "iu",
  ).test(value);
}
export function matchVacancy(p: SearchProfile, v: Vacancy) {
  const reasons: Reason[] = [];
  function compare(rule: string, value: string | undefined, passes: boolean) {
    reasons.push({
      rule,
      evidence: value ?? "Unknown",
      result: value ? (passes ? "Match" : "Exclude") : "Review",
    });
  }
  compare(
    "Role",
    v.title,
    p.roles.some((role) => contains(v.title ?? "", role)),
  );
  if (
    p.region &&
    (v.source === "remotive" || v.source === "arbeitnow") &&
    v.region?.toLowerCase() !== p.region.toLowerCase()
  ) {
    reasons.push({
      rule: "Regional eligibility",
      evidence: v.region ?? "Unknown",
      result:
        v.mode === "remote" && v.region?.toLowerCase() === "worldwide"
          ? "Match"
          : "Review",
    });
  } else if (p.region)
    compare(
      "Region",
      v.region,
      p.region.toLowerCase() === v.region?.toLowerCase(),
    );
  if (p.modes.length)
    compare("Work mode", v.mode, !!v.mode && p.modes.includes(v.mode));
  const min = p.minimumPay;
  if (min) {
    const pay = v.pay;
    const comparable =
      pay?.currency === min.currency && pay.period === min.period;
    reasons.push({
      rule: `Minimum ${min.amount} ${min.currency}/${min.period}`,
      evidence: pay ? `${pay.amount} ${pay.currency}/${pay.period}` : "Unknown",
      result: !comparable
        ? "Review"
        : pay.amount < min.amount
          ? "Exclude"
          : "Match",
    });
  }
  for (const [label, terms] of [
    ["Required", p.required],
    ["Preferred", p.preferred],
  ] as const) {
    for (const term of terms) {
      const evidence = [v.title, ...(v.description ?? "").split("\n")].find(
        (line) => line && contains(line, term),
      );
      reasons.push({
        rule: label + " " + term,
        evidence: evidence ?? "No evidence",
        result: evidence
          ? "Match"
          : label === "Preferred"
            ? "Neutral"
            : "Review",
      });
    }
  }
  const company = v.company?.trim().toLowerCase();
  if (company && p.blocked?.some((name) => name.toLowerCase() === company)) {
    reasons.push({
      rule: "Blocked company",
      evidence: v.company!,
      result: "Exclude",
    });
  }
  for (const term of p.excluded ?? []) {
    if (contains(v.title ?? "", term) || contains(v.description ?? "", term))
      reasons.push({
        rule: "Excluded keyword",
        evidence: term,
        result: "Exclude",
      });
  }
  const result: Result = reasons.some((r) => r.result === "Exclude")
    ? "Exclude"
    : reasons.some((r) => r.result === "Review")
      ? "Review"
      : "Match";
  const matched = reasons.filter((r) => r.result === "Match").length;
  const score =
    result === "Exclude" ? 0 : Math.round((100 * matched) / reasons.length);
  return { result, reasons, score, matched };
}

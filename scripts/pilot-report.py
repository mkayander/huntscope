"""Read anonymized paired observations from stdin. No data leaves this process."""
import csv
import json
import statistics
import sys

states = ("active", "hired", "withdrew", "unknown")
counts = ("decisions", "posts", "repeats", "checked", "missed")


def report(rows):
    if not rows:
        raise ValueError("No observations")
    weeks = [dict.fromkeys([*states, "deciders", *counts], 0) for _ in range(2)]
    continuing = recurring = 0
    savings = []
    for line, row in enumerate(rows, 2):
        if None in row or None in row.values():
            raise ValueError("Inconsistent column count")
        decisions = []
        for n, week in enumerate(weeks, 1):
            status = row[f"week{n}"]
            if status not in states:
                raise ValueError("Unknown search status")
            week[status] += 1
            metrics = {k: int(row[k + str(n)]) for k in counts}
            if min(metrics.values()) < 0 or metrics["repeats"] > metrics["posts"] or metrics["missed"] > metrics["checked"]:
                raise ValueError("Invalid counts")
            if metrics["checked"] > metrics["posts"] or metrics["decisions"] > metrics["posts"]:
                raise ValueError(f"Line {line}: check counts against total posts seen")
            if status != "active":
                if any(metrics.values()):
                    raise ValueError("Only active seekers contribute weekly measurements")
                continue
            decisions.append(metrics["decisions"])
            week["deciders"] += int(metrics["decisions"] > 0)
            for k, value in metrics.items():
                week[k] += value
        if len(decisions) == 2:
            continuing += 1
            recurring += int(all(decisions))
            if row["manual"] or row["assisted"]:
                manual, assisted = int(row["manual"]), int(row["assisted"])
                if min(manual, assisted) <= 0:
                    raise ValueError("Use positive paired times")
                savings.append(100 * (manual - assisted) / manual)
    median = statistics.median(savings) if savings else None
    outcome = "pending"
    for week in weeks:
        for name, numerator, denominator in (
            ("decision_percent", "deciders", "active"),
            ("duplicate_percent", "repeats", "posts"),
            ("missed_percent", "missed", "checked"),
        ):
            week[name] = (round(100 * week[numerator] / week[denominator], 2)
                          if week[denominator] else None)
    if continuing >= 10 and len(savings) == continuing:
        outcome = "targets met" if recurring / continuing >= .6 and median >= 30 else "review"
    return dict(weeks=weeks, participants=len(rows), continuing=continuing, both_weeks=recurring,
                recurring_percent=round(100 * recurring / continuing, 2) if continuing else None,
                missing_pairs=continuing - len(savings),
                pairs=len(savings), median_percent_saved=median, numeric_targets=outcome,
                review_misses=any(w["missed"] for w in weeks))


if __name__ == "__main__":
    print(json.dumps(report(list(csv.DictReader(sys.stdin))), indent=2))

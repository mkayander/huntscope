import { it, expect } from "vitest";
import { reviewShortcut } from "./shortcuts";
it("accepts only unmodified, non-repeating review commands", () => {
  const e = {
    key: "s",
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
  };
  expect(
    ["s", "d", "j", "k", "a"].map((key) => reviewShortcut({ ...e, key })),
  ).toEqual(["save", "dismiss", "next", "previous", undefined]);
  for (const flag of ["ctrlKey", "metaKey", "shiftKey", "altKey", "repeat"])
    expect(reviewShortcut({ ...e, [flag]: true })).toBeUndefined();
});

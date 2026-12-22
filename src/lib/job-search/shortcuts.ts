export function reviewShortcut(
  e: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "shiftKey" | "metaKey" | "altKey" | "repeat"
  >,
) {
  if (e.ctrlKey || e.shiftKey || e.metaKey || e.altKey || e.repeat) return;
  switch (e.key.toLowerCase()) {
    case "j":
      return "next";
    case "k":
      return "previous";
    case "s":
      return "save";
    case "d":
      return "dismiss";
  }
}

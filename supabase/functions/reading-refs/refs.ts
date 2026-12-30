export function parseRefs(html: string) {
  const groups: Record<string, string>[] = [];
  let group: Record<string, string> = {};
  for (const m of html.matchAll(
    /data-clicksmap="dzien-PanelCzytania(?:Element|Ewangelia)-Desktop"[^>]*>([\s\S]*?)<\/a>/g,
  )) {
    const label = m[1]
      .match(/<span[^>]*>([^<]+)<\/span>/)?.[1]
      ?.trim()
      .replace(/^Ewangelia.*$/, "Ewangelia");
    const ref = m[1]
      .split(/<br\s*\/?>/i)
      .at(-1)
      ?.split("</p>")[0]
      .replace(/<[^>]*>/g, "")
      .replace(/&nbsp;|&#160;/g, " ")
      .replace(/&ndash;|&#8211;/g, "–")
      .replace(/\s+/g, " ")
      .trim();
    if (!label || !ref || ref.length > 140 || !/[0-9]/.test(ref)) continue;
    if (label === "1. czytanie" && group["Ewangelia"]) {
      groups.push(group);
      group = {};
    }
    if (
      [
        "1. czytanie",
        "2. czytanie",
        "Psalm",
        "Aklamacja",
        "Ewangelia",
      ].includes(label)
    )
      group[label] ??= ref;
  }
  if (group.Ewangelia) groups.push(group);
  return groups;
}

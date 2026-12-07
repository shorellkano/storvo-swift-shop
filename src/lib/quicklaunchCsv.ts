export type ImportKind = "products" | "services";
export type DraftRow = { name: string; description: string; price: string; pricing_type: string };

export function parseCSV(input: string): string[][] {
  if (input.length > 200000) throw new Error("CSV is too large (maximum 200 KB).");
  const lines: string[][] = [];
  let row: string[] = [], cell = "", quoted = false, closed = false;
  const pushCell = () => { row.push(cell); cell = ""; closed = false; };
  const pushRow = () => { pushCell(); if (row.some(v => v.trim())) lines.push(row); row = []; };
  const source = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else cell += c;
    } else if (c === ",") pushCell();
    else if (c === "\n" || c === "\r") { if (c === "\r" && source[i + 1] === "\n") i++; pushRow(); }
    else if (closed) throw new Error("Unexpected text after a quoted CSV field.");
    else if (c === '"') { if (cell) throw new Error("Unexpected quotation mark in CSV."); quoted = true; }
    else cell += c;
  }
  if (quoted) throw new Error("A quoted CSV field is not closed.");
  if (row.length || cell || closed) pushRow();
  return lines;
}

export function readDrafts(input: string, kind: ImportKind): DraftRow[] {
  const [head, ...data] = parseCSV(input);
  if (!head) throw new Error("Add a CSV with a header row.");
  const headers = head.map(x => x.trim().toLowerCase());
  const allowed = kind === "products" ? ["name", "description", "price"] : ["name", "description", "price", "pricing_type"];
  if (new Set(headers).size !== headers.length || headers.some(x => !allowed.includes(x)) || !headers.includes("name") || !headers.includes("price") || (kind === "services" && !headers.includes("pricing_type"))) {
    throw new Error("Use the supplied CSV header: " + allowed.join(", "));
  }
  if (!data.length || data.length > (kind === "products" ? 20 : 10)) throw new Error("Import 1–" + (kind === "products" ? 20 : 10) + " rows at a time.");
  return data.map((r, i) => {
    if (r.length !== headers.length) throw new Error("CSV row " + (i + 2) + " has the wrong number of columns.");
    const value = (key: string) => (r[headers.indexOf(key)] ?? "").trim();
    return { name: value("name"), description: value("description"), price: value("price"), pricing_type: kind === "services" ? value("pricing_type").toLowerCase() : "fixed" };
  });
}

export function validateDrafts(rows: DraftRow[], kind: ImportKind): string[] {
  const seen = new Set<string>();
  return rows.map((row) => {
    const name = row.name.trim().toLowerCase();
    let error = "";
    if (!name || row.name.trim().length > 120) error = "Name must be 1–120 characters.";
    else if (seen.has(name)) error = "Duplicate name in this batch.";
    else if (row.description.length > 4000) error = "Description exceeds 4,000 characters.";
    else if (kind === "services" && !["fixed", "from", "quote"].includes(row.pricing_type)) error = "Pricing must be fixed, from or quote.";
    else if (kind === "services" && row.pricing_type === "quote") { if (row.price.trim()) error = "Leave quote price blank."; }
    else if (!/^\d{1,8}(\.\d{1,2})?$/.test(row.price.trim()) || Number(row.price) <= 0) error = "Enter a positive NGN price (no currency signs or commas).";
    seen.add(name);
    return error;
  });
}

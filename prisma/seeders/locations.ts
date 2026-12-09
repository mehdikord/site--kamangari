// Provinces and cities, read from the SQL dumps in data/provinces.sql and data/cities.sql.
// Rows keep their original ids, so addresses that point at them stay valid after a re-seed.
import { readFileSync } from "node:fs";
import path from "node:path";
import { db } from "@/server/db";

type SqlValue = string | number | null;

/** Splits the values of one `INSERT INTO t VALUES (...)` statement, honouring quotes and backslash escapes. */
function parseTuple(source: string): SqlValue[] {
  const values: SqlValue[] = [];
  let i = 0;
  while (i < source.length) {
    while (source[i] === " " || source[i] === ",") i++;
    if (i >= source.length) break;
    if (source[i] === "'") {
      let out = "";
      i++;
      while (i < source.length && source[i] !== "'") {
        if (source[i] === "\\") {
          const next = source[i + 1];
          out += next === "n" ? "\n" : next === "r" ? "\r" : next === "t" ? "\t" : next;
          i += 2;
        } else if (source[i] === "'" && source[i + 1] === "'") {
          out += "'";
          i += 2;
        } else {
          out += source[i++];
        }
      }
      i++;
      values.push(out);
    } else {
      let token = "";
      while (i < source.length && source[i] !== ",") token += source[i++];
      token = token.trim();
      values.push(token.toUpperCase() === "NULL" ? null : Number(token));
    }
  }
  return values;
}

function readInserts(file: string, table: string) {
  const sql = readFileSync(path.join(process.cwd(), "data", file), "utf8");
  const pattern = new RegExp(`^INSERT INTO \`${table}\` VALUES \\((.*)\\);\\s*$`, "gm");
  return [...sql.matchAll(pattern)].map((match) => parseTuple(match[1]));
}

/** Trims the stray line breaks in the dump and unifies Arabic letters with their Persian forms. */
const cleanName = (value: SqlValue) =>
  String(value ?? "")
    .replace(/ي|ى/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/\s+/g, " ")
    .trim();

export async function seedLocations() {
  // columns: id, name, deleted_at, created_at, updated_at
  const provinces = readInserts("provinces.sql", "provinces")
    .filter((row) => row[2] === null && cleanName(row[1]))
    .map((row) => ({ id: BigInt(row[0] as number), name: cleanName(row[1]) }));

  // columns: id, province_id, name, deleted_at, created_at, updated_at
  const provinceIds = new Set(provinces.map((p) => p.id));
  const cities = readInserts("cities.sql", "cities")
    .filter((row) => row[3] === null && row[1] !== null && cleanName(row[2]) && provinceIds.has(BigInt(row[1] as number)))
    .map((row) => ({ id: BigInt(row[0] as number), provinceId: BigInt(row[1] as number), name: cleanName(row[2]) }));

  if (!provinces.length || !cities.length) throw new Error("No provinces or cities found in data/*.sql");

  // insert what is missing, then fix names that were seeded from an older dump
  await db.province.createMany({ data: provinces, skipDuplicates: true });
  await db.city.createMany({ data: cities, skipDuplicates: true });
  const existing = await db.city.findMany({ select: { id: true, name: true, provinceId: true } });
  const byId = new Map(existing.map((c) => [c.id, c]));
  let fixed = 0;
  for (const city of cities) {
    const row = byId.get(city.id);
    if (row && (row.name !== city.name || row.provinceId !== city.provinceId)) {
      await db.city.update({ where: { id: city.id }, data: { name: city.name, provinceId: city.provinceId } });
      fixed++;
    }
  }
  for (const province of provinces) await db.province.updateMany({ where: { id: province.id, NOT: { name: province.name } }, data: { name: province.name } });

  console.log(`  • ${provinces.length} provinces, ${cities.length} cities${fixed ? ` (${fixed} renamed)` : ""}`);
}

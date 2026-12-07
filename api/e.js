// POST /api/e : stores one anonymous game event. No cookies, no IP, no personal data.
import { db, ensureSchema } from "./_db.js";

const TYPES = new Set(["visit", "guess", "end", "share", "lang", "help", "stats"]);
const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : null);
const bool = (v) => (typeof v === "boolean" ? v : null);

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  let b = req.body;
  if (typeof b === "string") { try { b = JSON.parse(b); } catch { b = null; } }
  if (!b || !TYPES.has(b.t) || !/^[a-z0-9]{4,16}$/.test(b.aid || "")) return res.status(400).end();

  // Keep only known, small fields.
  const props = {};
  for (const k of ["ok", "won", "returning", "done"]) if (bool(b[k]) !== null) props[k] = b[k];
  for (const [k, hi] of [["n", 10], ["tries", 10], ["secs", 86400]]) if (int(b[k], 0, hi) !== null) props[k] = b[k];
  if (typeof b.ref === "string" && /^[a-z0-9.-]{1,80}$/i.test(b.ref)) props.ref = b.ref.toLowerCase().replace(/^www\./, "");

  const country = /^[A-Z]{2}$/.test(req.headers["x-vercel-ip-country"] || "") ? req.headers["x-vercel-ip-country"] : null;
  try {
    await ensureSchema();
    await db()`insert into events (type, aid, day, chart, lang, practice, mobile, country, props)
      values (${b.t}, ${b.aid}, ${int(b.day, 1, 100000)}, ${int(b.chart, 1, 999)},
              ${b.lang === "en" ? "en" : "es"}, ${b.practice === true}, ${bool(b.mobile)}, ${country}, ${JSON.stringify(props)}::jsonb)`;
    res.status(204).end();
  } catch (e) {
    console.error(e);
    res.status(500).end();
  }
}

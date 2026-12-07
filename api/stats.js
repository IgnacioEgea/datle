// GET /api/stats?days=30 : KPIs for the private panel. Needs header x-panel-key = PANEL_KEY.
import { timingSafeEqual } from "node:crypto";
import { db, ensureSchema } from "./_db.js";

const TZ = "Europe/Madrid";
function allowed(key) {
  const real = process.env.PANEL_KEY || "";
  const a = Buffer.from(String(key || "")), b = Buffer.from(real);
  return real.length >= 8 && a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!allowed(req.headers["x-panel-key"])) return res.status(401).json({ error: "Clave incorrecta" });
  const days = [7, 30, 90, 365].includes(+req.query.days) ? +req.query.days : 30;
  try {
    await ensureSchema();
    const q = db();
    const since = new Date(Date.now() - days * 864e5).toISOString();
    // Real games only (practice mode via #dN is counted apart).
    const [daily, totals, charts, features, retention, refs, countries] = await Promise.all([
      q`select to_char((ts at time zone ${TZ})::date, 'YYYY-MM-DD') as date,
          count(distinct aid) filter (where type = 'visit') as visitors,
          count(distinct aid) filter (where type = 'guess') as players,
          count(distinct aid) filter (where type = 'end') as finishers
        from events where ts >= ${since}::timestamptz and not practice group by 1 order by 1`,
      q`select
          count(distinct aid) filter (where type = 'visit') as visitors,
          count(*) filter (where type = 'visit') as visits,
          count(distinct aid) filter (where type = 'guess') as players,
          count(*) filter (where type = 'end') as games,
          count(*) filter (where type = 'end' and (props->>'won')::boolean) as wins,
          round(avg((props->>'tries')::int) filter (where type = 'end'), 2) as avg_tries,
          round(percentile_cont(0.5) within group (order by (props->>'secs')::int) filter (where type = 'end')) as median_secs,
          count(distinct aid) filter (where type = 'share') as sharers,
          count(distinct aid) filter (where type = 'visit' and (props->>'returning')::boolean) as returning,
          count(distinct aid) filter (where type = 'visit' and mobile) as mobile,
          count(distinct aid) filter (where type = 'visit' and lang = 'en') as english,
          count(*) filter (where practice) as practice_events
        from events where ts >= ${since}::timestamptz`,
      q`select chart, count(*) as games,
          count(*) filter (where (props->>'won')::boolean) as wins,
          round(avg((props->>'tries')::int), 2) as avg_tries
        from events where type = 'end' and not practice and ts >= ${since}::timestamptz group by chart order by chart`,
      q`select type, count(*) as n, count(distinct aid) as people
        from events where type in ('share','lang','help','stats') and ts >= ${since}::timestamptz group by type`,
      // Day-1 retention: of people first seen on day D, how many came back on D+1.
      q`with v as (select distinct aid, (ts at time zone ${TZ})::date as d from events where type = 'visit' and not practice),
          f as (select aid, min(d) as d0 from v group by aid)
        select count(*) as cohort,
          count(*) filter (where exists (select 1 from v where v.aid = f.aid and v.d = f.d0 + 1)) as back_d1,
          count(*) filter (where exists (select 1 from v where v.aid = f.aid and v.d > f.d0)) as back_any
        from f where f.d0 >= (now() at time zone ${TZ})::date - ${days}::int and f.d0 < (now() at time zone ${TZ})::date`,
      q`select coalesce(nullif(props->>'ref', ''), '(directo)') as name, count(distinct aid) as n
        from events where type = 'visit' and ts >= ${since}::timestamptz group by 1 order by 2 desc limit 8`,
      q`select coalesce(country, '??') as name, count(distinct aid) as n
        from events where type = 'visit' and ts >= ${since}::timestamptz group by 1 order by 2 desc limit 8`,
    ]);
    const num = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v !== null && v !== "" && !isNaN(v) && k !== "date" && k !== "name" ? Number(v) : v])));
    res.json({ days, generated: new Date().toISOString(), daily: num(daily), totals: num(totals)[0], charts: num(charts),
      features: num(features), retention: num(retention)[0], refs: num(refs), countries: num(countries) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
}

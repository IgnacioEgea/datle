import json,sys,os
import pathlib
ROOT=pathlib.Path(__file__).resolve().parent.parent
P=str(ROOT/"data"); S=str(ROOT/"src"); OUT=str(ROOT)
meta=json.load(open(P+"/graficas.json"))["charts"]
keep="id ans_es ans_en source url unit_es unit_en years reg_es reg_en cat_es cat_en hint_es hint_en distractors".split()
charts=[]
for r in meta:
    c={k:r[k] for k in keep}; c["series"]=json.load(open(f"{P}/series/{r['id']:02d}.json")); charts.append(c)
data="window.DATLE_CHARTS = "+json.dumps(charts,ensure_ascii=False,separators=(",",":"))+";\n"
open(OUT+"/data.js","w").write(data)
css=open(S+"/style.css").read(); js=open(S+"/app.js").read(); body=open(S+"/body.html").read()
FONTS='<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=IBM+Plex+Mono:wght@400;600&family=IBM+Plex+Sans:wght@400;600;700&display=swap">'
DESC="Datle: cada día una gráfica real sin título. Adivina qué muestra."
open(OUT+"/index.html","w").write(f'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Datle</title>
<meta name="description" content="{DESC}">
<meta property="og:title" content="Datle"><meta property="og:description" content="{DESC}">
{FONTS}
<link rel="stylesheet" href="style.css">
</head>
<body>
{body}
<script src="data.js"></script>
<script src="app.js"></script>
</body>
</html>
''')
open(OUT+"/style.css","w").write(css); open(OUT+"/app.js","w").write(js)
print("ok", len(data))

# Datle

Un juego diario tipo Wordle con datos reales: cada día aparece una gráfica sin título ni etiquetas y hay que adivinar qué muestra. Cada fallo le devuelve una etiqueta: la unidad del eje Y, los años, la región, la categoría y una pista final.

*A daily guessing game with real open data: one unlabeled chart a day, each wrong guess gives a label back.*

## Cómo está hecho

- Web estática en HTML, CSS y JavaScript, sin frameworks ni dependencias. La gráfica se dibuja en SVG.
- 30 series de datos abiertos de [Our World in Data](https://ourworldindata.org), [INE](https://www.ine.es), [Eurostat](https://ec.europa.eu/eurostat) y otras fuentes oficiales, descargadas con sus API y normalizadas a pares (año, valor). La fuente de cada gráfica se muestra al terminar la partida.
- La gráfica del día se elige por la fecha, sin backend. Partidas y estadísticas se guardan en el navegador.
- Español e inglés.

## Estructura

- `src/`: código fuente (`app.js`, `style.css`, `body.html`).
- `data/graficas.json`: las 30 gráficas con respuesta, fuente, pistas y distractores en los dos idiomas.
- `data/series/`: una serie por gráfica.
- `scripts/build.py`: genera `index.html`, `style.css`, `app.js` y `data.js` en la raíz.

```
python3 scripts/build.py
```

Para probar otro día, añade `#d5` a la URL.

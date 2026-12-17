# Datos de la estación

## Elevaciones

Modelo digital del terreno MDT05 © Instituto Geográfico Nacional de España, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Servicio WCS del IGN](https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&REQUEST=GetCapabilities). Cobertura Elevacion4258_5. Se recortó, interpoló y suavizó el relieve antes de convertirlo a una cuadrícula local de 5 m. No representa espesores de nieve ni cotas operativas.

## Pistas y remontes

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). La base derivada de trazados y distancias se distribuye bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). La descarga original procede del [área de Candanchú](https://api.openstreetmap.org/api/0.6/map?bbox=-0.57,42.74,-0.505,42.79). El paquete incluye los datos derivados en formato legible en src/03x_candanchu.js. También se incluyen en trazados.geojson con coordenadas geográficas. El inventario depende de OpenStreetMap y puede variar respecto al plano comercial. No indica que los remontes estén abiertos.

Se han usado 62 vías con piste:type=downhill, incluidas 57 con nombre, dos de ellas freeride, y cinco sin nombre. Hay 24 vías de remonte dentro del dominio. Se excluyó el enlace a Astún. Se han orientado por altura. Anchuras, tratamiento de la nieve, velocidad de los remontes y balizamiento son aproximaciones para el juego.

## Edificios y postes

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), también bajo [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) y de la misma área. Se descargó el 17 de diciembre de 2026. `tools/candanchu-obra.js` genera `src/03xb_candanchu_obra.js` y `edificios.geojson` a partir de esa descarga.

Se incluyen los edificios a menos de 700 m de una pista o un remonte, salvo ruinas y abandonados. Se guardan el nombre, la planta, las alturas y el identificador de vía. Si no constan las alturas, se estiman por el tipo y la superficie. De cada remonte se guardan las plazas, la capacidad por hora y qué puntos de su trazado son postes.

## Formato de los datos

La referencia local es longitud −0,5564651 y latitud 42,7716. X crece hacia el este, Z hacia el sur. X = (lon + 0,5564651) × 81835. Z = (42,7716 − lat) × 111090 − 14. Las alturas del motor son relativas a 2240 m. La cuadrícula global tiene 1401 × 1301 nodos. Las celdas miden 5 m. El origen está en (−1700, −3020).

Al cargar los datos, el juego gira la estación un cuarto de vuelta, (x, z) → (z, −x), para que el sol quede casi de frente en la primera bajada (`src/03y_resort.js`). Los archivos de datos conservan la orientación real. Dentro del juego el norte queda hacia −x.

El campo dem almacena alturas en decímetros, fila a fila y en base64. De cada una se guarda solo la diferencia con lo que apuntan sus vecinas (izquierda + arriba − arriba a la izquierda), que casi siempre cabe en un byte: 0, −1, 1, −2, 2… se escriben 0, 1, 2, 3, 4…, y un 255 avisa de que el valor viene en los dos bytes siguientes, primero el bajo. No se pierde nada, y la página pesa la mitad que con las alturas enteras. Lo deshace `heights` en `src/03y_resort.js`. El campo edge almacena la distancia firmada aproximada a la zona pisada como bytes en base64, con desplazamiento de 64 m y saturación. Los campos runs y lifts contienen el nombre, la dificultad o el tipo de remonte, las coordenadas locales y el identificador de vía de OpenStreetMap.

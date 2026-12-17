# Candanchú para Cold Smoke

Esta extensión web añade terreno continuo al inicio de Cold Smoke. Usa una copia limpia de [huiskylabs/cold-smoke, revisión 1922bb2](https://github.com/huiskylabs/cold-smoke/tree/1922bb2eb0f00df6ed637e1859d02686875d6096). No se necesita el parche anterior de pistas individuales.

## Jugar con el lanzador

Abre Candanchu-Abierta.html en Chrome o Edge de escritorio actualizado. Descarga el archivo ZIP de GitHub que enlaza la página. Selecciónalo sin descomprimir. El lanzador comprueba las fuentes, monta la versión web en memoria y abre el juego. Pulsa Intro cuando la portada esté lista. Para volver a jugar tras recargar, selecciona el mismo ZIP. El lanzador se entrega por separado.

## Integrar en una copia del repositorio

Copia los tres archivos de src a la carpeta src del repositorio. Conserva los demás archivos y sus nombres. Desde la raíz de la copia, con Node.js 18 o posterior, ejecuta:

```sh
node build.js
node tools/serve.js
```

Abre http://localhost:8080/ y usa la montaña inicial. El juego incluye otras montañas que siguen usando el generador original. Para quitar la extensión, retira los tres archivos añadidos y vuelve a compilar. El código de Cold Smoke pertenece a Huisky y se distribuye bajo la licencia MIT del repositorio. Este paquete aporta solo la extensión y sus datos.

## Esquiar

- La salida está en Rey Juan Carlos, en el sector de Tuca Blanca. Usa las flechas izquierda y derecha o A y D. Espacio salta y Mayús te permite agacharte.
- La pista que aparece arriba es la línea más cercana a menos de 25 m. Las balizas son orientativas. No hay barreras entre pistas. Si no giras, la pendiente puede llevarte fuera del trazado.
- Pulsa B o toca el indicador para parar y abrir el plano. El triángulo naranja indica tu posición y orientación. Las líneas discontinuas son remontes. El plano se centra en el dominio esquiable y limita el indicador a sus bordes si te alejas.
- A 45 m o menos de la base, pulsa E o el botón de subida para tomar el remonte más próximo. La subida acelerada sigue su eje en primera persona. Pulsa E de nuevo para ir directamente a la llegada.
- Si acabas en un llano o en otro valle, abre el mapa y usa el traslado a la base o llegada de cualquier remonte. También puedes volver al punto inicial.
- La interfaz general conserva los idiomas del original. El mapa y las indicaciones nuevas están en español.

## Alcance

Los edificios, cables, torres y sillas no están modelados individualmente. El ascenso usa una cámara en movimiento sobre el trazado. El fondo lejano, las nubes, la vegetación y la iluminación son los del juego. No se ha añadido un motor nuevo de iluminación global. La simulación se ha probado en escritorio con WebGL2 en solitario. El modo multijugador, las aplicaciones nativas, XR y los desafíos del juego original quedan fuera de las pruebas. No se ha recorrido manualmente cada descenso.

Consulta DATOS.md para las fuentes y el tratamiento del relieve. Este juego no sirve de guía de montaña.

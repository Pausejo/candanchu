# Candanchú para Cold Smoke

Esta extensión web añade terreno continuo al inicio de Cold Smoke. Usa una copia limpia de [huiskylabs/cold-smoke, revisión 1922bb2](https://github.com/huiskylabs/cold-smoke/tree/1922bb2eb0f00df6ed637e1859d02686875d6096). No se necesita el parche anterior de pistas individuales.

## Jugar con el lanzador

Abre Candanchu-Abierta.html en Chrome o Edge de escritorio actualizado. Descarga el archivo ZIP de GitHub que enlaza la página. Selecciónalo sin descomprimir. El lanzador comprueba las fuentes, monta la versión web en memoria y abre el juego. Pulsa Intro cuando la portada esté lista. Para volver a jugar tras recargar, selecciona el mismo ZIP. El lanzador se entrega por separado.

## Integrar en una copia del repositorio

Copia los archivos de src con «candanchu» o «resort» en el nombre a la carpeta src del repositorio. Conserva los demás archivos y sus nombres. Desde la raíz de la copia, con Node.js 18 o posterior, ejecuta:

```sh
node build.js
node tools/serve.js
```

Abre http://localhost:8080/ y usa la montaña inicial. El juego incluye otras montañas que siguen usando el generador original. Para quitar la extensión, retira esos archivos y vuelve a compilar. El código de Cold Smoke pertenece a Huisky y se distribuye bajo la licencia MIT del repositorio. Este paquete aporta solo la extensión y sus datos.

## Esquiar

- La salida está en Rey Juan Carlos, en el sector de Tuca Blanca. Gira con las flechas izquierda y derecha o A y D, también parado. Con arriba o W avanzas remando, incluso cuesta arriba, y a velocidad te agachas. Con abajo o S frenas y, si sigues pulsando ya parado, vas hacia atrás. Espacio salta. Mayús te agacha y, en un giro, clava los cantos.
- La vista va con el ratón, independiente de los esquís. Esc lo suelta y abre el menú, y C coloca la vista detrás del esquiador.
- La pista que aparece arriba es la línea más cercana a menos de 25 m. Las balizas son orientativas. No hay barreras entre pistas. Si no giras, la pendiente puede llevarte fuera del trazado.
- Pulsa B o toca el indicador para parar y abrir el plano, con el sur arriba como el de la estación. El triángulo naranja indica tu posición y orientación. Las líneas discontinuas son remontes. Haz clic en cualquier punto para aparecer ahí al momento; si hay una pista cerca, en ella. Al pasar el ratón se ve el nombre, el color y las cotas de cada pista. El plano se centra en el dominio esquiable y limita el indicador a sus bordes si te alejas.
- Abajo a la izquierda hay un minimapa que gira con la cámara: pistas, remontes (triángulos), edificios, el norte y el destino marcado. En el móvil va arriba, debajo de la velocidad. Al pulsarlo se abre el plano.
- A 45 m o menos de la base, pulsa E o el botón de subida para tomar el remonte más próximo: en la silla, con la percha o sobre la cinta. La línea entera va acelerada mientras subes. Pulsa E de nuevo para ir directamente a la llegada. Te deja al principio de una de las pistas que salen de allí.
- Pulsa G para volar desde cualquier sitio. Sales disparado hasta los 2600 m, caes y planeas hasta la pista que quieras. Flechas izquierda y derecha para girar, arriba para picar, abajo para frenar y Espacio para abrir o cerrar el ala, que se abre sola a 90 m de la nieve. Con el botón derecho en el plano (o manteniendo pulsado) marcas un destino, que se ve desde el aire como una columna de luz.
- Los edificios, los postes y las casetas son sólidos.
- Si acabas en un llano o en otro valle, abre el mapa y usa el traslado a la base o llegada de cualquier remonte. También puedes volver al punto inicial.
- La interfaz general conserva los idiomas del original. El mapa y las indicaciones nuevas están en español.

## Alcance

La posición de los 179 postes y la planta de los 102 edificios son las de OpenStreetMap, y la separación entre sillas sale de la capacidad de cada remonte. El aspecto, los colores y la altura de los postes son aproximados, y también la altura de los edificios que no la tienen en OpenStreetMap. No se ha modelado el telecabina proyectado con Astún. El fondo lejano, las nubes, la vegetación y la iluminación son los del juego. No se ha añadido un motor nuevo de iluminación global. La simulación se ha probado en escritorio con WebGL2 en solitario. En las aplicaciones de iOS y visionOS no hay vuelo, edificios ni remontes visibles. El modo multijugador, las aplicaciones nativas, XR y los desafíos del juego original quedan fuera de las pruebas. No se ha recorrido manualmente cada descenso.

Consulta DATOS.md para las fuentes y el tratamiento del relieve. Este juego no sirve de guía de montaña.

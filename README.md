# Planificador de carpetas

Página para dibujar una estructura de carpetas, explicar qué va en cada una y decidir en qué etapa del proyecto aparece.
Todo ocurre en el navegador: no hay servidor y nada de lo que se escribe sale de él hasta que se exporta.

- `index.html`, `styles.css`, `app.js`: la interfaz.
- `model.js`: la estructura de partida (`baseline()`), las reglas de las etapas y el formato XML.
- `test.js`: pruebas de las reglas. Se ejecutan con `node test.js`.
- `icons.js`: iconos de [Lucide](https://lucide.dev), licencia ISC.

## El XML

- `etapas`: en orden, con su color y descripción.
- `nivel id="drive"` y `nivel id="project"`: los dos árboles, con `carpeta`, `archivo` y `pestana` (de una hoja de cálculo) anidados.
  - `desde`: etapa en la que aparece. Sigue existiendo en todas las siguientes.
  - `proyectos-en-etapa`: esa carpeta del Drive guarda los proyectos de esas etapas.
  - `origen`: `original` o `nueva`.
- `nombres`: las piezas (`{CÓDIGO}`, `{TÍTULO}`…) con su ejemplo, también por etapa, y las reglas generales. Un nombre con piezas lleva además `ejemplo`.
- `propuesta` y `hoy`: el sitio es una propuesta (`pendiente` o `confirmada`) y dónde está hoy.
- `cambios`: lista de lo añadido, eliminado, renombrado, movido o cambiado de etapa respecto a la estructura de partida.

El mismo archivo se puede volver a abrir desde el menú ··· → Abrir un XML.

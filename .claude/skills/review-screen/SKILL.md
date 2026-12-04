---
name: review-screen
description: Review one screen of komerza-mobile-v2 and its feature against the legacy app (komerza-mobile) for parity of rules and validations, plus correctness, AGENTS.md anti-patterns, performance and React Compiler memoization. Use when the user asks to review a screen from docs/REFACTOR_REVIEW.md, e.g. "/review-screen 4.3 Detalle de crédito".
disable-model-invocation: true
---

Pantalla a revisar: $ARGUMENTS

## Objetivo

Revisa a fondo esta pantalla de komerza-mobile-v2 (y su funcionalidad: queries, repositorio, lógica, formulario, traducciones) en tres frentes:

1. **Paridad con v1**: que aplique las mismas reglas, validaciones, condiciones de visibilidad y textos que la versión anterior.
2. **Corrección**: que no haya bugs, comportamientos que confundan ni antipatrones según AGENTS.md.
3. **Rendimiento**: que sea óptimo y que el React Compiler la memoice bien.

## Fuentes

- v1 (legacy): `/home/kevin/projects/komerza/komerza-mobile`. La ruta equivalente está en `docs/REFACTOR_REVIEW.md` §4 (formato "ruta v1 → ruta v2").
- Specs legacy: `git show c06126c^:docs/features/<archivo>.md`
- Decisiones ya tomadas: `docs/DESIGN_GAPS.md` (no las vuelvas a discutir) y `docs/REFACTOR_REVIEW.md` §1 y §3.
- Reglas del proyecto: `AGENTS.md`.
- **No consultes Figma ni uses el MCP de Figma.** El aspecto visual ya está como en Figma y no hay que verificarlo. La comparación es solo funcional, contra v1.

## Regla principal: pregunta antes de cambiar funcionalidad

**No agregues, quites ni cambies ninguna funcionalidad sin preguntarme antes** con AskUserQuestion. Esto incluye:

- un campo, un botón, una validación, una condición de visibilidad o un permiso
- un estado (vacío, error, sin conexión)
- un texto visible o una navegación

Cada pregunta debe decir qué hace v1 (archivo:línea), qué hace v2 (archivo:línea) y qué recomiendas. Agrupa las preguntas relacionadas, hasta 4 por llamada.

Puedes arreglar sin preguntar lo que no cambia lo que el usuario puede hacer: bugs claros, antipatrones, rendimiento y legibilidad. Si dudas, pregunta.

## Proceso

1. **Inventario de v1**: lee la pantalla de v1 y todo lo que usa (hooks, servicios, validaciones, componentes). Haz una lista de reglas: qué se muestra y cuándo, validaciones con sus mensajes, permisos, cálculos y redondeos, navegación al guardar o cancelar, estados de carga, vacío, error y offline.
2. **Inventario de v2**: lee la pantalla, `<feature>.queries.ts`, el repositorio o servicio, `*.logic.ts`, el schema valibot y las traducciones.
3. **Comparación**: tabla regla por regla con estado ✅ igual · 🟡 cambio ya documentado · ❌ falta o difiere · ⚠️ dudoso. Cita archivo:línea en ambos lados.
4. **Repositorio y datos**: revisa todo lo que usa la pantalla en `<feature>.repository.ts` / `.service.ts` y en `*.logic.ts`, función por función, contra lo que hacía v1 (servicios, consultas, endpoints).
   - **Reglas**: filtros (estado, caja, unidad, borrados), orden, cálculos (saldos, cuotas, mora, intereses, redondeo), permisos y límites, qué se escribe en cada tabla, estados con los que se guarda, qué se manda a sincronizar. Cada diferencia con v1, por pequeña que sea, va a la tabla del paso 3 como ❌ o ⚠️, y la decido yo: no la cambies por tu cuenta.
   - **Eficiencia**: consultas N+1 o en bucle; leer filas o columnas que no se usan; filtrar, ordenar o paginar en JS lo que podría hacer SQL; joins o subconsultas repetidas; columnas filtradas sin índice en el schema; escrituras de varias tablas fuera de una transacción; `meta.tables` con tablas de más (invalida de más) o de menos (datos viejos).
   - **Límites de capa**: el mapeo de filas al tipo de `<feature>.types.ts` se hace aquí (camelCase, códigos, fechas ISO); la pantalla nunca ve filas crudas.
   - **Tests del repositorio**: revisa `<feature>.repository.test.ts`. Si no existe o no cubre las funciones que usa la pantalla, anótalo para el paso 8.
5. **Revisión de código** de la pantalla contra AGENTS.md. Busca en especial:
   - `useEffect` que no sincronizan con un sistema externo (estado derivado, reset, eventos, cadenas de efectos); `useMemo`/`useCallback`/`memo` sin justificar.
   - Estado más arriba de lo necesario. Por ejemplo, el estado de "expandido" de una fila va en la fila, no en el padre.
   - `LegendList` usado como contenedor de toda la pantalla. Úsalo solo para la parte larga (historial, listados); el resto va fijo o en un `ScrollView`. Al revés también: un `.map()` sobre datos largos.
   - Cabeceras metidas en `ListHeaderComponent` cuando podrían ir fijas fuera de la lista.
   - `router.push`, `<Redirect>` o navegación en efectos; `Link asChild` con estilos en array.
   - Capas: la pantalla no toca el repositorio, la DB ni `fetch`; `meta.tables`; `networkMode`; `subscribed: useIsFocused()`.
   - Formularios: `form.formState.*`, `watch()` o `getValues()` en render.
   - Colores, tamaños o espaciados hardcodeados; estilos inline; `Text` de RN; `Intl.*`; texto traducido a nivel de módulo; frases concatenadas.
   - Haptics que faltan o están de más; `withLockSuspended` alrededor de cámara, pickers, share y similares.
   - Casos borde: dato `null`, lista vacía, montos negativos o mayores a 100 %, sin conexión, sin permiso.
6. **React Compiler**: compila los archivos tocados con `babel-plugin-react-compiler` (está en `node_modules/.pnpm/babel-plugin-react-compiler@*`, junto con `@babel/core` y `@babel/preset-typescript`). Usa `panicThreshold: "none"` y un `logger` que imprima los eventos. Guarda el script en el scratchpad, no en el repo. Reporta por componente si fue `CompileSuccess` o un error o bailout, y los slots de memo. Confirma que lo caro (listas, `renderItem`, cuerpos de tabs) depende solo de lo necesario. Arregla los bailouts que tengas a tu alcance sin contorsionar el código.
7. **Preguntas**: haz las preguntas de funcionalidad (pasos 3, 4 y 5) antes de tocar nada de eso.
8. **Cambios**: aplica lo aprobado y los arreglos que no cambian funcionalidad. Código simple, sin abstracciones nuevas, siguiendo el estilo del archivo.
   - **Tests del repositorio**: crea o completa `<feature>.repository.test.ts` (junto al repositorio) con la SQLite en memoria de `src/shared/testing/test-db.ts`, como `collections.repository.test.ts`: `jest.mock("@/shared/db/database", …testDb)` y `jest.mock("@powersync/drizzle-driver", …)`, más `resetTestDb()` en `beforeEach`. Un test por regla del paso 4: filtros, orden, cálculos y redondeo, mapeo a tipos, lo que se escribe en cada tabla y con qué estado, errores (`LocalWriteError` con su `code`) y que una escritura rechazada no deje nada a medias. Cita la regla del spec en el nombre del test (`CUST-31`). Comprueba que fallan rompiendo a propósito la regla un momento y luego restáurala.
9. **Verificación**: `pnpm exec tsc --noEmit`, `pnpm expo lint`, `pnpm test` y `pnpm i18n:check` si tocaste traducciones. No hay prettier en el proyecto, no lo uses. Si un test cubre lógica que cambiaste, actualízalo o añade uno. Los tests del repositorio del paso 8 deben pasar.
10. **Documentación**:

- Marca en `docs/REFACTOR_REVIEW.md` solo lo verificado en código, aclarando que falta probarlo en dispositivo.
- Registra cada diferencia aceptada con v1 en `docs/DESIGN_GAPS.md`.
- No hagas commit.

## Reporte final (en español)

- Tabla de paridad v1 ↔ v2 (pantalla y repositorio) con lo que quedó pendiente.
- Hallazgos de eficiencia del repositorio y qué se arregló.
- Tests de repositorio añadidos o actualizados: qué reglas cubren y la prueba de que fallan al romper la regla.
- Lista de cambios hechos, cada uno con su motivo.
- Tabla del compilador por componente.
- Resultados de tsc, lint y tests.
- Qué hay que probar a mano en el dispositivo.

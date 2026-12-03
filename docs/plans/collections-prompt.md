# Prompt: Recaudos (cobros, pagos y no pagos)

Trabaja en el módulo de **Recaudos** de `komerza-mobile-v2`: la pestaña de cobros, pagar un crédito, registrar un no pago y cerrar el flujo de créditos con pagos. Respeta `AGENTS.md` en todo. **No hagas commit.** Pregúntame antes de construir lo que sea decisión mía.

## Empieza por leer, en este orden

1. `docs/features/collections.md`: especificación del legacy (COLL-01…, pantallas 3.1 a 3.3, flujos 4.1 a 4.5, preguntas abiertas en la sección 9).
2. `docs/STATUS.md`, sección "Collections (next)": lista de lo que Créditos le dejó a Recaudos.
3. `docs/DESIGN_GAPS.md`: cómo se documentan las diferencias con Figma, que debes mantener al día.
4. `docs/LEGACY_ISSUES.md`: en especial LI-065, LI-066 y LI-067, que tocan la tarjeta de crédito y el semáforo.
5. Los archivos reales del legacy en `/home/kevin/projects/komerza/komerza-mobile` (`(tabs)/collections.tsx`, `(collection)/pay.tsx`, `(collection)/unpay.tsx`, `lib/queries/sales.ts`). No te fíes solo de la spec.
6. Figma "Komerza New" (carga el skill `figma-screen`): página Recaudos `576:54370`, sección "Pagar venta" (`5381:33872`, 8 frames).

## Qué hay ya hecho y debes reutilizar

- `src/features/sales/`: repositorio, queries, `SaleCard`, `sale-look.ts`, `sales.logic.ts` (semáforo, estado, historial).
  - La lista de créditos pagina de 30 en 30 con filtros en SQL. Mira `sales.repository.ts` (`listSales`, `countSales`) como patrón.
- `src/features/geolocation/`: ya preparado para `useOperationLocation("payment" | "unpayment")`, `insertGeoEvent` y `geoCoordinates`.
- `collections/pay` es hoy un placeholder. Lo abren "Pagar" de la tarjeta (solo crédito "Activo") y "Pagar crédito" del detalle (siempre).
- Componentes de `src/components/ui/` (`Alert`, `SearchInput`, `Chip`, `SellCard`, `Tag`, `ActionBar`…) y `confirm()`, `showToast()`, `haptics`, `withLockSuspended`.
- Escribir un pago actualiza el crédito (`paid_amount`, `finished_at`, `is_active`, `status`, SALE-97); borrarlo lo revierte (SALE-98). El API v2 lo permite como `sales` PATCH.

## Qué se hizo bien en la sesión anterior (repítelo)

- Antes de construir, comparar con el legacy y con el Figma, y reportar las diferencias en tablas.
- Mantener el estado de búsqueda local con retardo (`SearchInput`) para no volver a pintar toda la pantalla al teclear.
- Revalidar reglas de negocio en el repositorio, no solo desactivar botones.
- Documentar cada decisión de producto en `DESIGN_GAPS.md` y cada pendiente en `STATUS.md`.

## Pendientes que dependen de esto

- Tarjeta con saldo sin límite inferior y estado "Activo" si hay sobrepago (LI-066): igual que el legacy, sin decisión.
- Etiqueta "Con pago" en inglés: el glosario dice "Paid today". Revisar cuando existan pagos.
- Verificación de identidad (SALE-39) y notificaciones push hacia un crédito: fuera de alcance hasta que se construyan.

## Cómo quiero que trabajes

1. Lee todo lo anterior y **revisa el legacy completo de Recaudos antes de proponer nada** (incluido "No programadas").
2. Mira todos los frames del Figma de Recaudos y "Pagar venta", y dime qué no cubre el diseño: llave de aprobación (COLL-36, "Solicitar llave"), "Otro valor", errores, vacíos.
3. Antes de construir, hazme las preguntas de producto con opciones y una recomendación: alcance de "No programadas", permisos y llaves de aprobación sin servidor, "Pagar" con pago parcial, límites de pago (SALE-75).
4. Plan corto por etapas: lista de recaudos, pantalla de pago, no pago, borrar pago, y recién después integración con Créditos.
5. Al terminar cada etapa, reporta qué probaste de verdad y qué no. No digas "listo" sobre algo que solo compila.

¡IMPORTANTE!
en esta nueva versión, no se estan sincronizando la tabla installments, considera eso

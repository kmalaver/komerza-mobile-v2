# Revisión del refactor: komerza-mobile (v1) vs komerza-mobile-v2

Sólo reporte, sin cambios de código. Base: rutas y features de `../komerza-mobile/src` comparadas con `komerza-mobile-v2/src`, más `docs/DESIGN_GAPS.md` (decisiones ya tomadas) y el `TODO` de v2.

Leyenda: ✅ equivalente · 🟡 cambio deliberado (documentado en DESIGN_GAPS) · ❌ falta · ⚠️ revisar a mano

## 1. Faltantes reales

| # | Qué falta | v1 | v2 | Impacto |
| --- | --- | --- | --- | --- |
| F1 | ~~**Verificación de identidad (Didit)**~~ ✅ en código (falta probar en dispositivo): gate al crear crédito, gate tras crear cliente, paso 0 "documento primero", tarjeta de identidad verificada, campos bloqueados al editar | `features/identity-verification/*`, `new_client.tsx`, `create_sale.tsx`, `edit_customer.tsx` | `src/features/identity/` (experimento aislado, ver DESIGN_GAPS "Identity verification"). Requiere dev build nuevo (SDK nativo) | Alto, si alguna organización lo tiene activo |
| F2 | ~~Cliente existente por documento~~ ✅ en código (falta probar en dispositivo): el paso 0 ofrece "Ir al crédito / Ver cliente" | `DocumentStep.tsx` | `features/identity/document-step.tsx` | Medio |
| F3 | Pantallas de confirmación de pago/no pago (Figma: "Pago exitoso", error con barra de saldo, "Re-intentar") | v1 no las tenía, pero Figma sí | Toast + volver. Marcado "Needs decision" | Bajo, decisión de producto |
| F6 | Espera de la cola de subida al cerrar caja (v1 espera hasta 20 s con progreso: `close.sync.*`) | `close_cash.tsx` | Rechaza con "Hay cambios sin subir…" | Medio. El usuario debe reintentar a mano |

## 2. Pendientes del `TODO` de v2 que tocan paridad con v1

- [ ] Validar que la caja se sincronizó al menos una vez y que el progreso se ve bien.
- [ ] Cerrar sesión cuando la caja se cierra desde la web (⚠️ el mid-shift se maneja en el guard, verificar a mano).
- [ ] Cerrar al desvincular el dispositivo sin borrar datos locales (⚠️ ya hay código en `sync-provider.tsx`, verificar).
- [ ] Redondeo a 2 decimales en todos los floats mostrados.
- [ ] Rendimiento de Recaudo → Pagar / No pagar.

## 3. Cambios deliberados que conviene volver a confirmar

- Operaciones: filtros con chips multi-selección y contadores → tabs de una sola selección sin contadores.
- Créditos: cada grupo de chips admite sólo uno (en v1 se combinaban).
- Campos País / Departamento / Ciudad de cliente: sin catálogo de ciudades.
- "Inicio del pago" no se muestra; se envía siempre mañana.
- Pago que reemplaza en silencio el pago anterior de la misma caja (igual que v1, pero riesgoso).
- Aprobación de pago sin llave válida: ya no se puede guardar con código local.
- Acciones de crédito: dos botones directos en vez del diálogo "Acciones disponibles".
- "Días en mora" → "Cuotas en mora".
- Contraseña a exactamente 4 dígitos (v1: 4 caracteres).
- Editar movimiento: el tipo es de sólo lectura.

## 4. Lista de pantallas y flujos para revisar

Ruta v1 → ruta v2. Marca cada caso al probarlo en un dispositivo.

### 4.1 Entrada y acceso

- [ ] **Vinculación** `(pair)/index` → `/sync`
  - [ ] Registro automático del dispositivo, mostrar PIN del dispositivo
  - [ ] Error de registro y "Reintentar registro"
  - [ ] "Validar vinculación": no aprobado todavía / fallo / sin conexión
  - [ ] Cambio de idioma, versión, enlace de contacto (🟡 URL de contacto es placeholder)
- [ ] **Primera descarga** (🟡 nueva): barra de progreso y estado
- [ ] **Acceso / Login** `(main)/index` → `/unlock`
  - [ ] Tarjeta de unidad (unidad, número de caja, límites de crédito y gasto, PIN del dispositivo)
  - [ ] Contraseña correcta / incorrecta
  - [ ] Caja cerrada, la unidad no puede abrirla → diálogo "Lo sentimos"
  - [ ] Caja cerrada, la unidad puede abrirla → "Abrir caja" (con conexión) y progreso de descarga
  - [ ] Sin conexión y error de API al abrir caja
  - [ ] Falla la verificación de caja (`cashCheckFailed`)
  - [ ] Desvincular (en v1 estaba oculto; en v2 sólo builds de desarrollo)
  - [ ] Pull-to-refresh recarga unidad y caja
- [ ] **Bloqueo suave** (🟡 nuevo): volver de segundo plano pasada la gracia
- [ ] **Desvinculación desde la web**: vuelve a `/sync` sin borrar datos locales
- [ ] **Caja cerrada a mitad de turno** (desde web o cierre local)

### 4.2 Inicio `(tabs)/home` → `(tabs)/index`

Revisada en código contra v1 el 2026-12-03 (pantalla, `home.repository.ts`, `cash.repository.ts`); falta probar en dispositivo.

- [ ] Saludo, etiqueta de unidad, tarjeta de caja (montos ocultos/visibles, progreso, hora = cálculo de los montos)
- [ ] Atajos: Clientes, Recaudo, Pendientes por aprobar (con badge)
- [ ] Actividad reciente (últimos 5)
- [ ] Botón "Cerrar caja" (v1: botón en la tarjeta; v2: enlace en `cash-summary-card`)
- [ ] Campana de notificaciones y avatar al perfil

### 4.3 Créditos (ventas) `(tabs)/sales` → `(tabs)/sales`

Revisada en código contra v1 el 2026-12-03 (lista, selector de cliente, nuevo/editar, detalle, solicitud y `sales.repository.test.ts`); falta probar en dispositivo.

- [ ] Lista: búsqueda, chips Creados hoy / Cancelados / Con pago / Sin pago, contadores, paginación de 30, cabecera fija
- [ ] Tarjeta: estado, semáforo, Editar (sólo editable), Pagar (sólo activo)
- [ ] Vacío, sin resultados, error + Reintentar
- [ ] **Seleccionar cliente** `registered_client` → `sales/select-customer`
  - [ ] Búsqueda por nombre, alias, documento, ID
  - [ ] Cliente con crédito activo
  - [ ] "Registrar nuevo cliente" y "Ver información"
- [ ] **Nuevo crédito** `create_sale` → `sales/new?customerId=`
  - [ ] Por frecuencia (diaria, semanal, quincenal, mensual) y su interés/cuotas por defecto
  - [ ] Día de pago, cuotas (stepper), interés, valor de cuota y total
  - [ ] Crédito directo vs "Enviar a estudio"
  - [ ] Cliente con crédito activo / solicitud pendiente
  - [ ] Sin fotos, fotos (máx. 5)
  - [ ] Chip de ubicación (obligatoria / opcional / bloqueada)
  - [ ] Gate de verificación de identidad (F1) — ✅ en código, falta probar en dispositivo
  - [ ] Después de guardar: crédito → detalle sobre la tab; solicitud → tab
- [ ] **Detalle de crédito** `sale_details` → `sales/[id]`
  - [ ] Tarjeta de cliente, Detalles / Historial
  - [ ] Progreso, cuotas en mora, historial de pagos y no pagos (expandibles)
  - [ ] Pagar, Editar (sin pagos y no proveniente de solicitud), Renovar (inactivo)
  - [ ] Crédito inexistente
- [ ] **Editar crédito** `edit_sale` → `sales/[id]/edit`
  - [ ] Con pagos (bloqueado), fuera de política, fotos nuevas
  - [ ] Borrar foto guardada de la caja abierta (F5); las de cajas anteriores quedan de sólo lectura
- [ ] **Detalle de solicitud** `presale_details` → `presales/[id]` (estado, motivo de rechazo, "Ver crédito")

### 4.4 Clientes

- [ ] **Nuevo cliente** `new_client` → `customers/new`
  - [ ] Paso 0 documento + cliente existente (F1/F2) — ✅ en código, falta probar en dispositivo
  - [ ] Paso personal, paso referencia (opcional), volver conserva datos, salir pide confirmación
  - [ ] Documento duplicado
  - [ ] Termina en nuevo crédito
  - [ ] Gate de identidad tras crear (F1) — ✅ en código, falta probar en dispositivo
- [ ] **Detalle de cliente** `customer_details` → `customers/[id]` (Detalles / Referencias / Historial)
  - [ ] Editar (permiso `can_edit_customer`), Agregar referencia, Nuevo crédito sólo sin crédito activo
  - [ ] Cliente inexistente
- [ ] **Editar cliente** `edit_customer` → `customers/[id]/edit`
  - [ ] Campos bloqueados por identidad verificada y tarjeta de identidad (F1) — ✅ en código, falta probar en dispositivo
- [ ] **Referencias** `create_reference` / `edit_reference` → `customers/[id]/references/new` y `[referenceId]`
  - [ ] Crear, editar, eliminar (con confirmación)
  - [ ] Sin permiso de edición

### 4.5 Recaudo `(tabs)/collections` → `(tabs)/collections`

Revisada en código contra v1 el 2026-12-03 (lista, contadores, Pagar, No pago); falta probar en dispositivo.

- [ ] Lista: búsqueda, chips (estado, frecuencia, "No programados"), contadores (con y sin "No programados"), cabecera fija
- [ ] Tarjeta: semáforo, pagado hoy / no pago / pagado completo, Renovar
- [ ] **Pagar** `(collection)/pay` → `collections/pay?saleId=`
  - [ ] Modos Cuota / Otro valor / Total, cuotas a pagar
  - [ ] Efectivo / Transferencia
  - [ ] Monto mayor al saldo, sin cuotas por pagar, ya cancelado
  - [ ] Solicitar llave de aprobación → llega por sync → autocompleta (🟡 flujo nuevo)
  - [ ] Monto sobre `max_payment_limit` con y sin llave aprobada
  - [ ] Crédito bloqueado (renovado o con solicitud)
  - [ ] Fotos (máx. 5), ubicación
  - [ ] Pago que reemplaza el anterior de la misma caja
- [ ] **No pago** `(collection)/unpay` → `collections/unpay?saleId=`
  - [ ] Motivo (sólo activos, sin motivos), comentarios, ubicación
  - [ ] Reemplaza el pago del día
- [ ] Rendimiento de Pagar / No pagar (pendiente en `TODO`)

### 4.6 Operaciones `(tabs)/operations` → `(tabs)/operations`

- [ ] Lista: tabs Todos / Ingresos / Retiros / Gastos, búsqueda sin acentos, vacío, error (revisada en código contra v1 el 2026-12-03; falta probar en dispositivo)
- [ ] **Nuevo movimiento** `(operations)/create` → `operations/new?category=`
  - [ ] Ingreso, retiro y gasto; tipos por país
  - [ ] Límites de gasto (aviso rojo, guardar bloqueado, "Enviar a estudio" activo)
  - [ ] Sin fotos, fotos (máx. 5), ubicación no aplica
  - [ ] Pre-egreso enviado a estudio
- [ ] **Detalle** `operations/[id]`: fotos, visor, eliminar con confirmación, no editable para categorías no manuales, movimiento inexistente
- [ ] **Editar** `(operations)/edit/[id]` → `operations/[id]/edit`: tipo de sólo lectura, límites

### 4.7 Más y ajustes `(tabs)/more` → `(tabs)/more`

Revisada en código contra v1 el 2026-12-03 (menú, perfil, contraseña, preferencias, ayuda, acerca de, cerrar caja, pendientes de aprobación, notificaciones); falta probar en dispositivo.

- [ ] Menú: Mi perfil, Cerrar caja, Pendientes de aprobación, Preferencias, Ayuda, Acerca de, Cerrar sesión
- [ ] **Pendientes de aprobación** `pre_discharges` + `pre_sales` → `approvals` (tabs Pre ventas / Pre egresos)
  - [ ] Abre en Pre ventas; sin título "Actividad reciente"
  - [ ] Hoja de detalle de pre-egreso, motivo de rechazo
  - [ ] ❌ Cancelar solicitud (F4)
- [ ] **Cerrar caja** `close_cash` → `cash/close`
  - [ ] Resumen: caja actual/inicial, recaudo, créditos nuevos/renovados, ingresos/egresos
  - [ ] Bloqueos (no visitados, pre-egresos y solicitudes pendientes)
  - [ ] Cambios sin subir: aviso antes de la confirmación
  - [ ] Confirmación, éxito (toast "Caja cerrada correctamente"), sin internet
  - [ ] Error al cargar el resumen + Reintentar
  - [ ] ❌ Espera de cola de subida con progreso (F6)
- [ ] **Perfil** `profile` / `edit_profile` → `settings/profile`
- [ ] **Cambiar contraseña** `change_pin` → `settings/change-pin` (actual incorrecta, igual a la actual, sin conexión, éxito)
- [ ] **Preferencias** `configuration` + `language` → `settings/preferences` (idioma es/en/pt-BR, vibración)
- [ ] **Ayuda** `help` → `settings/help` (❌ FAQ, F8)
- [ ] **Acerca de** `about` → `settings/about` (❌ última versión, F9)
- [ ] **Notificaciones** `notifications` → `notifications`
  - [ ] Sin leer / anteriores, icono por tipo, navegación al tocar
  - [ ] Push con app cerrada y con app bloqueada (`pendingHref`)
  - [ ] Push tocado con la caja cerrada: se descarta, no salta a la bandeja después
  - [ ] Punto de la campana al volver de segundo plano; la bandeja se refresca al volver a ella
  - [ ] ❌ iOS (F7)

### 4.8 Transversales

Revisada en código contra v1 el 2026-12-03 (todo menos sincronización: geolocalización, moneda, redondeo, idiomas, fotos y subida, tab bar y splash); falta probar en dispositivo.

- [ ] Sincronización PowerSync: carga inicial, offline, reconexión, cola de subida
- [ ] Geolocalización: política en caché, permisos denegados, ubicación simulada
- [ ] Moneda y formato por país de la unidad (`setMoneyCountry` en v1)
- [ ] Redondeo a 2 decimales en todo monto
- [ ] Idiomas es / en / pt-BR sin claves faltantes (`pnpm i18n:check`)
- [ ] Cámara, galería, compresión de fotos y subida de archivos
- [ ] Tab bar, splash y estado de carga inicial

# Revisión del refactor: komerza-mobile (v1) vs komerza-mobile-v2

Sólo reporte, sin cambios de código. Base: rutas y features de `komerza-mobile/src` comparadas con `komerza-mobile-v2/src`, más `docs/DESIGN_GAPS.md` (decisiones ya tomadas) y el `TODO` de v2.

Leyenda: ✅ equivalente · 🟡 cambio deliberado (documentado en DESIGN_GAPS) · ❌ falta · ⚠️ revisar a mano

## 1. Faltantes reales

| # | Qué falta | v1 | v2 | Impacto |
| --- | --- | --- | --- | --- |
| F1 | **Verificación de identidad (Didit)**: gate al crear crédito (`ensureIdentity`), gate tras crear cliente (`customer_created`), paso 0 "documento primero" (busca cliente existente en el teléfono y el servidor, evita cobrar dos veces), tarjeta `VerifiedIdentityCard`, campos bloqueados al editar cliente (`identity_locked_fields`) | `features/identity-verification/*`, `new_client.tsx`, `create_sale.tsx`, `edit_customer.tsx` | No existe. `edit-customer-screen.tsx` lo dice en un comentario; la columna sólo está en el schema. Documentado como "fuera de alcance" | Alto, si alguna organización lo tiene activo (es configurable por organización) |
| F2 | Cliente existente por documento: en v1 el paso 0 ofrece "ir al crédito / ir al cliente" si ya existe | `DocumentStep.tsx` | Sólo se valida duplicado al final, en el paso de referencia | Medio. Va junto con F1 |
| F3 | Pantallas de confirmación de pago/no pago (Figma: "Pago exitoso", error con barra de saldo, "Re-intentar") | v1 no las tenía, pero Figma sí | Toast + volver. Marcado "Needs decision" | Bajo, decisión de producto |
| F4 | Cancelar solicitud de pre-egreso | Figma | Sin endpoint (API sólo inserta en `pre_movements`) | Bajo, necesita API |
| F5 | ~~Borrar fotos guardadas de un crédito al editar~~ | Figma / SALE-94 | Resuelto: la API acepta `DELETE` en `sale_files` y el formulario permite quitar las fotos de la caja abierta. Requiere desplegar la API primero | — |
| F6 | Espera de la cola de subida al cerrar caja (v1 espera hasta 20 s con progreso: `close.sync.*`) | `close_cash.tsx` | Rechaza con "Hay cambios sin subir…" | Medio. El usuario debe reintentar a mano |
| F7 | Push en iOS | v1 tiene carpeta `ios/` y OneSignal | v2 sólo Android (sin NSE / app group) y no hay carpeta `ios/` | Alto si se publica en iOS |
| F8 | Ayuda → "Preguntas frecuentes" | `help.tsx` (título sin contenido) | Omitido | Bajo |
| F9 | Acerca de: "última versión" y contactos de soporte | `about.tsx` | Sólo versión, build, unidad y PIN | Bajo (decisión de producto) |
| F10 | Editar perfil / foto | `edit_profile.tsx` (inalcanzable en v1) | Sólo lectura | Ninguno |
| F11 | Zoom con pellizco en el visor de fotos | Visor a pantalla completa | Se desliza entre fotos, sin zoom | Bajo |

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

- [ ] Saludo, etiqueta de unidad, tarjeta de caja (montos ocultos/visibles, progreso)
- [ ] Atajos: Clientes, Recaudo, Pendientes por aprobar (con badge)
- [ ] Actividad reciente (últimos 5)
- [ ] Botón "Cerrar caja" (v1: botón en la tarjeta; v2: enlace en `cash-summary-card`)
- [ ] Campana de notificaciones y avatar al perfil

### 4.3 Créditos (ventas) `(tabs)/sales` → `(tabs)/sales`

- [ ] Lista: búsqueda, chips Creados hoy / Cancelados / Con pago / Sin pago, contadores, paginación de 30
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
  - [ ] ❌ Gate de verificación de identidad (F1)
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
  - [ ] ❌ Paso 0 documento + cliente existente (F1/F2)
  - [ ] Paso personal, paso referencia (opcional), volver conserva datos, salir pide confirmación
  - [ ] Documento duplicado
  - [ ] Termina en nuevo crédito
  - [ ] ❌ Gate de identidad tras crear (F1)
- [ ] **Detalle de cliente** `customer_details` → `customers/[id]` (Detalles / Referencias / Historial)
  - [ ] Editar (permiso `can_edit_customer`), Agregar referencia, Nuevo crédito sólo sin crédito activo
  - [ ] Cliente inexistente
- [ ] **Editar cliente** `edit_customer` → `customers/[id]/edit`
  - [ ] ❌ Campos bloqueados por identidad verificada y `VerifiedIdentityCard` (F1)
- [ ] **Referencias** `create_reference` / `edit_reference` → `customers/[id]/references/new` y `[referenceId]`
  - [ ] Crear, editar, eliminar (con confirmación)
  - [ ] Sin permiso de edición

### 4.5 Recaudo `(tabs)/collections` → `(tabs)/collections`

- [ ] Lista: búsqueda, hoja de filtros (estado, frecuencia, "No programados"), contadores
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

- [ ] Lista: tabs Todos / Ingresos / Retiros / Gastos, búsqueda sin acentos, vacío, error
- [ ] **Nuevo movimiento** `(operations)/create` → `operations/new?category=`
  - [ ] Ingreso, retiro y gasto; tipos por país
  - [ ] Límites de gasto (aviso rojo, guardar bloqueado, "Enviar a estudio" activo)
  - [ ] Sin fotos, fotos (máx. 5), ubicación no aplica
  - [ ] Pre-egreso enviado a estudio
- [ ] **Detalle** `operations/[id]`: fotos, visor, eliminar con confirmación, no editable para categorías no manuales, movimiento inexistente
- [ ] **Editar** `(operations)/edit/[id]` → `operations/[id]/edit`: tipo de sólo lectura, límites

### 4.7 Más y ajustes `(tabs)/more` → `(tabs)/more`

- [ ] Menú: Mi perfil, Cerrar caja, Pendientes de aprobación, Preferencias, Ayuda, Acerca de, Cerrar sesión
- [ ] **Pendientes de aprobación** `pre_discharges` + `pre_sales` → `approvals` (tabs Pre ventas / Pre egresos)
  - [ ] Hoja de detalle de pre-egreso, motivo de rechazo
  - [ ] ❌ Cancelar solicitud (F4)
- [ ] **Cerrar caja** `close_cash` → `cash/close`
  - [ ] Resumen: caja actual/inicial, recaudo, créditos nuevos/renovados, ingresos/egresos
  - [ ] Bloqueos (no visitados, pre-egresos y solicitudes pendientes)
  - [ ] Confirmación, éxito, sin internet
  - [ ] ❌ Espera de cola de subida con progreso (F6)
- [ ] **Perfil** `profile` / `edit_profile` → `settings/profile`
- [ ] **Cambiar contraseña** `change_pin` → `settings/change-pin` (actual incorrecta, igual a la actual, sin conexión, éxito)
- [ ] **Preferencias** `configuration` + `language` → `settings/preferences` (idioma es/en/pt-BR, vibración)
- [ ] **Ayuda** `help` → `settings/help` (❌ FAQ, F8)
- [ ] **Acerca de** `about` → `settings/about` (❌ última versión, F9)
- [ ] **Notificaciones** `notifications` → `notifications`
  - [ ] Sin leer / anteriores, icono por tipo, navegación al tocar
  - [ ] Push con app cerrada y con app bloqueada (`pendingHref`)
  - [ ] ❌ iOS (F7)

### 4.8 Transversales

- [ ] Sincronización PowerSync: carga inicial, offline, reconexión, cola de subida
- [ ] Geolocalización: política en caché, permisos denegados, ubicación simulada
- [ ] Moneda y formato por país de la unidad (`setMoneyCountry` en v1)
- [ ] Redondeo a 2 decimales en todo monto
- [ ] Idiomas es / en / pt-BR sin claves faltantes (`pnpm i18n:check`)
- [ ] Cámara, galería, compresión de fotos y subida de archivos
- [ ] Tab bar, splash y estado de carga inicial

# Glosario Komerza — es / en / pt-BR

Fuente de verdad para todas las traducciones de Komerza (web, móvil, API, WhatsApp, correos, reportes).
El mismo archivo vive en `komerza-front/docs/i18n`, `komerza-mobile/docs/i18n` y `komerza-api/docs/i18n`: si cambias uno, cambia los tres.

Komerza es un software de **microcrédito y cobranza en ruta**. Un asesor sale con un celular a cobrar cuotas
de créditos a clientes; la oficina aprueba solicitudes, controla la caja diaria y ve reportes.

## Reglas de producto

1. **"Venta" ya no existe para el usuario.** Todo lo que el cliente ve dice **Crédito** (es) / **Loan** (en) /
   **Empréstimo** (pt-BR). En código, API y base de datos sigue siendo `sale` — no se renombra.
   - Ojo con la concordancia: *la venta* → **el crédito** ("Venta cancelada" → "Crédito cancelado",
     "Nueva venta" → "Nuevo crédito", "Ventas nuevas" → "Créditos nuevos").
2. **"Preventa" → "Solicitud de crédito".** (en: *Loan application*, pt-BR: *Solicitação de empréstimo*).
3. **La Unidad nunca es una "ruta".** es: Unidad, en: **Unit**, pt-BR: **Unidade**. Prohibido "ruta/route/rota".
   - **Única excepción: georreferenciación.** Ahí "ruta" es el recorrido real del asesor, no la Unidad:
     *Ruta del asesor* / *Loan officer route* / *Rota do agente* y *Ruta de cobro* / *Collection route* /
     *Rota de cobrança*. El selector sigue diciendo **Unidad**. En el front solo se permite en el namespace
     `geo` y en `nav:geo` (lo valida `scripts/i18n-check.mjs`).
4. Portugués = **portugués de Brasil** (pt-BR). Usar "você", vocabulario brasileño.
5. Moneda: la de la organización (normalmente COP). El formato de números sigue el idioma.
6. Lo que escribe el usuario (comentarios, nombres de tipos de movimiento, motivos de no pago, nombres de
   unidades, motivos de rechazo) **no se traduce**: es dato del cliente.

## Términos

| Español | English | Português (BR) | Contexto / trampa |
|---|---|---|---|
| Crédito (antes "Venta") | Loan | Empréstimo | En pt "crédito" suena a línea de crédito/tarjeta. |
| Créditos | Loans | Empréstimos | Menú principal. |
| Nuevo crédito | New loan | Novo empréstimo | Tipo de crédito, opuesto a Renovación. |
| Renovación / Renovar crédito | Renewal / Renew loan | Renovação / Renovar empréstimo | Nuevo crédito que reemplaza uno vigente del mismo cliente. |
| Solicitud de crédito (antes "Preventa") | Loan application | Solicitação de empréstimo | La crea el asesor cuando no puede dar crédito directo; la oficina la aprueba. |
| Enviar a estudio | Submit for review | Enviar para análise | Convierte el crédito en solicitud. "Estudio" = análisis de crédito, no un lugar. |
| Crédito directo | Direct loan | Empréstimo direto | Se desembolsa sin aprobación. |
| Desembolso | Disbursement | Desembolso | Salida de caja al entregar el crédito. |
| Valor / Monto del crédito | Loan amount | Valor do empréstimo | |
| Capital | Principal | Valor principal | |
| Interés | Interest | Juros | pt siempre plural: "juros". |
| Total con interés | Total with interest | Total com juros | |
| Saldo (pendiente) | (Outstanding) balance | Saldo (devedor) | |
| Cartera | Portfolio | Carteira | Suma de saldos de créditos en curso. |
| Cuota | Installment | Parcela | |
| Frecuencia de pago | Payment frequency | Frequência de pagamento | |
| Diario / Diaria | Daily | Diária | |
| Semanal | Weekly | Semanal | |
| Quincenal | **Semi-monthly** | Quinzenal | Dos veces al mes. **No** usar "Biweekly" (= cada 2 semanas). |
| Quincena fija (15 y 30) | Fixed semi-monthly (15th and 30th) | Quinzena fixa (dias 15 e 30) | |
| Mensual | Monthly | Mensal | |
| Pago / Pagar | Payment / Pay | Pagamento / Pagar | |
| Abono | Partial payment | Pagamento parcial | |
| No pago | Missed payment | Não pagamento | Visita de cobro **sin** pago, con motivo. No es "impago" contable. |
| Razones / Motivos de no pago | Missed-payment reasons | Motivos de não pagamento | |
| Recaudo | Collections | Cobrança | Dinero cobrado de cuotas. |
| Recaudo pretendido / esperado | Expected collections | Cobrança prevista | |
| Recaudo actual / real | Actual collections | Cobrança realizada | |
| Efectividad | Collection rate | Taxa de cobrança | recaudo / esperado. |
| Cliente | Client | Cliente | Quien recibe el crédito. |
| Referencia (del cliente) | Reference | Referência | Persona de referencia personal/familiar. |
| Asesor | Loan officer | Agente de crédito | Cobra en campo con el celular. **No** "seller/vendedor". |
| Tipo de asesor | Loan officer type | Tipo de agente | |
| Unidad | Unit | Unidade | **Nunca** "route/rota". Tiene un asesor, un dispositivo y su caja. |
| Dispositivo | Device | Dispositivo | El celular vinculado a la unidad. |
| Vincular dispositivo | Pair device | Vincular dispositivo | |
| Caja | Cash box | Caixa | Sesión diaria de la unidad (apertura → cierre). |
| Abrir / Cerrar caja | Open / Close cash box | Abrir / Fechar caixa | |
| Movimiento (de caja) | Transaction | Movimentação | |
| Tipo de movimiento | Transaction type | Tipo de movimentação | |
| Ingreso | Income | Entrada | |
| Egreso | Expense | Saída | Menú "Egresos" = Expenses / Saídas. |
| Gasto | Expense | Despesa | |
| Retiro | Withdrawal | Retirada | |
| Pre-egreso / Pre-gasto | Expense request | Solicitação de saída | Egreso que el asesor pide y la oficina aprueba. |
| Pre-ingreso | Income request | Solicitação de entrada | |
| Llave (de pago) | Approval code | Código de aprovação | Código que la oficina da para autorizar un pago especial. En pt **no** "chave" (se confunde con PIX). |
| Aprobaciones | Approvals | Aprovações | |
| Aprobar / Rechazar | Approve / Reject | Aprovar / Rejeitar | |
| Motivo de rechazo | Rejection reason | Motivo da rejeição | |
| Pendiente | Pending | Pendente | |
| Grupo de supervisión | Supervision group | Grupo de supervisão | |
| Líder (de grupo) | (Group) leader | Líder (do grupo) | Aprueba solicitudes por WhatsApp. |
| Oficina / Secretaria | Office | Escritório | Quien aprueba en la web. |
| Transferencia de créditos | Loan transfer | Transferência de empréstimos | Mover créditos entre unidades. |
| Resumen operativo | Operations summary | Resumo operacional | |
| Comprobante | Receipt | Comprovante | |
| Liquidación | Settlement | Liquidação | |
| Condonado | Written off | Perdoado | Saldo que se perdona al cerrar un crédito. |
| Refinanciado | Refinanced | Refinanciado | |
| Organización | Organization | Organização | |
| Log de acciones | Activity log | Registro de atividades | |
| Efectivo | Cash | Dinheiro | Método de pago. |
| Electrónico / Transferencia | Electronic / Transfer | Eletrônico / Transferência | Nequi, Daviplata: nombres propios, no se traducen. |
| Cédula / Documento | ID number / ID document | Número do documento / Documento | Tipos de documento se traducen por su `code` (CC, CE, PP, TI, RC). |

## Estados

### Crédito — web (`sales.status`)
| Código | Español | English | Português (BR) | Significado |
|---|---|---|---|---|
| `in_progress` | Activo | Active | Ativo | En curso. |
| `completed` | Completado | Completed | Concluído | Pagado en su totalidad. |
| `cancelled` | Cancelado | Cancelled | Cancelado | Cerrado por la oficina; el saldo pendiente queda condonado. |

### Crédito — móvil (tarjeta de crédito)
| Código | Español | English | Português (BR) | Significado |
|---|---|---|---|---|
| `active` | Activo | Active | Ativo | |
| `active_with_payment` | Con pago | Paid today | Com pagamento | Activo y con pago registrado. |
| `paid_off` | Cancelado | **Paid off** | **Quitado** | En campo "cancelado" = pagado por completo. |
| `void` | Anulado | Voided | Anulado | Anulado sin pagar. |

### Cuota en la ruta de cobro (móvil)
| Código | Español | English | Português (BR) |
|---|---|---|---|
| `pending` | Por pagar | Due | A pagar |
| `paid` | Pagada | Paid | Paga |
| `unpaid` | Sin pagar | Unpaid | Não paga |
| `cancelled` | Cancelada | **Paid off** | **Quitada** |

### Semáforo de mora
| Código | Español | English | Português (BR) |
|---|---|---|---|
| `advanced` | Adelantado | Ahead | Adiantado |
| `on_time` | Al día | On time | Em dia |
| `near_late` | Entrando en mora | Falling behind | Entrando em atraso |
| `late` | En mora | Overdue | Em atraso |

### Solicitudes / pre-egresos / llaves
| Código | Español | English | Português (BR) |
|---|---|---|---|
| `pending` | Pendiente | Pending | Pendente |
| `approved` | Aprobada | Approved | Aprovada |
| `rejected` | Rechazada | Rejected | Rejeitada |

## Estilo

- **es**: español neutro de Colombia, tuteo ("Ingresa", "Selecciona"). Mayúscula solo al inicio de frase.
- **en**: inglés de EE. UU., *sentence case* en botones y títulos ("Create loan", no "Create Loan").
- **pt-BR**: "você", *sentence case*. "Salvar", "Cancelar", "Excluir" (no "Eliminar"), "Editar", "Buscar".
- Botones de acción: verbo en infinitivo/imperativo corto. es "Guardar" · en "Save" · pt "Salvar".
- Mensajes de error: decir qué pasó y qué hacer, sin culpar al usuario.

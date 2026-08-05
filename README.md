# Central de Reservas — Frontend

Ficha de solicitud de reservas (salas, vehículos, equipos, espacios) que envía los datos directamente al Webhook de n8n del workflow "Reservas de Espacios y Recursos".

## Estructura

```
reservas-app/
├── index.html      → estructura de la página
├── css/style.css   → estilos (sin nada inline)
└── js/script.js    → lógica del formulario y conexión al webhook
```

La página tiene **dos fichas independientes**:

1. **Ficha de reserva** — crea una solicitud nueva. Envía al webhook del nodo `Webhook` (workflow principal / cascada de Switches).
2. **Actualizar estado** — cambia el estado de una reserva existente (confirmada / cancelada / finalizada). Envía al webhook del nodo `Webhook1` (el flujo corto: Webhook1 → Edit Fields → Update row in sheet).

## Cómo conectarlo a n8n

1. Abre `js/script.js` y cambia estas dos líneas por las URLs reales de tus webhooks (Production URL, no Test URL):

```js
const DEFAULT_WEBHOOK_URL = "https://TU-INSTANCIA-N8N.com/webhook/reserva-solicitud";
const DEFAULT_UPDATE_WEBHOOK_URL = "https://TU-INSTANCIA-N8N.com/webhook/reserva-actualizacion";
```

2. Alternativa sin tocar código: abre `index.html` en el navegador, haz clic en **"⚙ Configurar webhooks"** al final de la página, pega ambas URLs y guarda. Quedan almacenadas en `localStorage` de ese navegador.

## Datos que envía cada ficha (JSON vía POST)

**Ficha de reserva** → webhook de solicitud:

```json
{
  "tipo_recurso": "sala",
  "recurso_id": 3,
  "solicitante": "Juan Pérez",
  "solicitante_email": "juan.perez@tuempresa.com",
  "motivo": "Reunión de planeación trimestral",
  "hora_inicio": "2026-08-05T10:00",
  "hora_fin": "2026-08-05T11:00",
  "prioridad": "alta",
  "canal_notificacion": "email"
}
```

Coincide exactamente con los campos que espera el nodo "preparar reserva" del workflow (`body.tipo_recurso`, `body.recurso_id`, etc.).

**Ficha de actualización** → webhook de actualización:

```json
{
  "id": 128,
  "estado": "cancelada"
}
```

Coincide con lo que espera el nodo "Edit Fields" del flujo corto (`body.id`, `body.estado`).

## Cómo probarlo

- Ábrelo directamente haciendo doble clic en `index.html`, o sírvelo con cualquier servidor estático (por ejemplo `npx serve` dentro de la carpeta).
- Si tu instancia de n8n está en otro dominio, asegúrate de que el nodo Webhook permita CORS, o coloca este frontend detrás del mismo dominio/proxy.

## Notas de diseño

- El formulario está pensado como una "ficha de despacho": franja perforada arriba, numeración de secciones (01–05), etiquetas en monoespaciada como un ledger físico.
- Al enviar con éxito aparece un sello de tinta "ENVIADO" (o "ERROR" si falla la petición).
- Respeta `prefers-reduced-motion` y tiene foco visible por teclado en todos los controles.

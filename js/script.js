/**
 * Central de Reservas — lógica de la ficha de solicitud.
 * Conecta el formulario con el Webhook de n8n (Workflow "Reservas de Espacios y Recursos").
 *
 * Cambia esta URL por defecto por la de tu instancia de n8n,
 * o configúrala en tiempo de ejecución con el botón "Configurar webhook"
 * (se guarda en localStorage, solo en este navegador).
 */
const DEFAULT_WEBHOOK_URL = "https://dnavas07.app.n8n.cloud/webhook/reserva-solicitud";
const DEFAULT_UPDATE_WEBHOOK_URL = "https://dnavas07.app.n8n.cloud/webhook/reserva-actualizacion";
const STORAGE_KEY = "reservas_webhook_url";
const UPDATE_STORAGE_KEY = "reservas_update_webhook_url";

const state = {
  tipo_recurso: null,
  prioridad: null,
  canal_notificacion: null,
  estado: null,
};

document.addEventListener("DOMContentLoaded", () => {
  generateTicketNumber("ticketNumber");
  generateTicketNumber("updateTicketNumber");
  setupChipGroups();
  setupSettingsPanel();
  setupFormSubmit();
  setupUpdateFormSubmit();
});

/* =========================================================
   Número de ficha (decorativo, identifica cada envío)
   ========================================================= */
function generateTicketNumber(targetId) {
  const el = document.getElementById(targetId);
  if (!el) return;
  const now = new Date();
  const stamp = now
    .toISOString()
    .slice(0, 16)
    .replace(/[-:T]/g, "")
    .slice(2);
  const suffix = Math.random().toString(36).slice(2, 4).toUpperCase();
  el.textContent = `N.º ${stamp}-${suffix}`;
}

/* =========================================================
   Grupos de chips (selección única por grupo)
   ========================================================= */
function setupChipGroups() {
  const groups = document.querySelectorAll(".chip-row");

  groups.forEach((group) => {
    const fieldName = group.dataset.field;
    const chips = group.querySelectorAll(".chip");

    chips.forEach((chip) => {
      chip.setAttribute("aria-pressed", "false");

      chip.addEventListener("click", () => {
        chips.forEach((c) => c.setAttribute("aria-pressed", "false"));
        chip.setAttribute("aria-pressed", "true");
        state[fieldName] = chip.dataset.value;
        clearStatus();
      });
    });
  });
}

/* =========================================================
   Panel de configuración del webhook
   ========================================================= */
function getWebhookUrl() {
  return localStorage.getItem(STORAGE_KEY) || DEFAULT_WEBHOOK_URL;
}

function getUpdateWebhookUrl() {
  return localStorage.getItem(UPDATE_STORAGE_KEY) || DEFAULT_UPDATE_WEBHOOK_URL;
}

function setupSettingsPanel() {
  const toggle = document.getElementById("settingsToggle");
  const panel = document.getElementById("settingsPanel");
  const input = document.getElementById("webhookUrlInput");
  const updateInput = document.getElementById("updateWebhookUrlInput");
  const saveBtn = document.getElementById("settingsSave");

  input.value = getWebhookUrl();
  updateInput.value = getUpdateWebhookUrl();

  toggle.addEventListener("click", () => {
    const isHidden = panel.hasAttribute("hidden");
    if (isHidden) {
      panel.removeAttribute("hidden");
      toggle.setAttribute("aria-expanded", "true");
    } else {
      panel.setAttribute("hidden", "");
      toggle.setAttribute("aria-expanded", "false");
    }
  });

  saveBtn.addEventListener("click", () => {
    const value = input.value.trim();
    const updateValue = updateInput.value.trim();
    if (value) localStorage.setItem(STORAGE_KEY, value);
    if (updateValue) localStorage.setItem(UPDATE_STORAGE_KEY, updateValue);
    panel.setAttribute("hidden", "");
    toggle.setAttribute("aria-expanded", "false");
    showStatus("Webhooks guardados.", "ok");
  });
}

/* =========================================================
   Envío del formulario
   ========================================================= */
function setupFormSubmit() {
  const form = document.getElementById("reservationForm");
  const submitBtn = document.getElementById("submitBtn");
  const submitBtnText = document.getElementById("submitBtnText");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus();

    const payload = buildPayload(form);
    const validationError = validatePayload(payload);

    if (validationError) {
      showStatus(validationError, "error");
      return;
    }

    setLoading(true, submitBtn, submitBtnText);

    try {
      const response = await fetch(getWebhookUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`El servidor respondió con estado ${response.status}`);
      }

      showStamp("ok", "ENVIADO");
      showStatus("Solicitud enviada. Te llegará la confirmación por el canal elegido.", "ok");
      resetForm(form);
    } catch (error) {
      showStamp("error", "ERROR");
      showStatus(
        `No se pudo enviar la solicitud (${error.message}). Verifica la URL del webhook y vuelve a intentar.`,
        "error"
      );
    } finally {
      setLoading(false, submitBtn, submitBtnText);
    }
  });
}

function buildPayload(form) {
  const formData = new FormData(form);
  return {
    tipo_recurso: state.tipo_recurso,
    recurso_id: formData.get("recurso_id") ? Number(formData.get("recurso_id")) : null,
    solicitante: formData.get("solicitante")?.trim() || "",
    solicitante_email: formData.get("solicitante_email")?.trim() || "",
    motivo: formData.get("motivo")?.trim() || "",
    hora_inicio: formData.get("hora_inicio") || "",
    hora_fin: formData.get("hora_fin") || "",
    prioridad: state.prioridad,
    canal_notificacion: state.canal_notificacion,
  };
}

function validatePayload(payload) {
  if (!payload.tipo_recurso) return "Selecciona qué necesitas reservar.";
  if (!payload.recurso_id) return "Indica el ID del recurso.";
  if (!payload.solicitante) return "Indica quién solicita la reserva.";
  if (!payload.solicitante_email) return "Indica un correo de contacto.";
  if (!payload.hora_inicio || !payload.hora_fin) return "Completa la fecha y hora de inicio y fin.";
  if (new Date(payload.hora_fin) <= new Date(payload.hora_inicio)) {
    return "La hora de fin debe ser posterior a la hora de inicio.";
  }
  if (!payload.motivo) return "Indica el motivo de la reserva.";
  if (!payload.prioridad) return "Selecciona la prioridad.";
  if (!payload.canal_notificacion) return "Selecciona cómo te avisamos.";
  return null;
}

/* =========================================================
   Envío del formulario de actualización de estado
   ========================================================= */
function setupUpdateFormSubmit() {
  const form = document.getElementById("updateForm");
  const submitBtn = document.getElementById("updateSubmitBtn");
  const submitBtnText = document.getElementById("updateSubmitBtnText");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearStatus("updateStatus");

    const formData = new FormData(form);
    const payload = {
      id: formData.get("id") ? Number(formData.get("id")) : null,
      estado: state.estado,
    };

    if (!payload.id) {
      showStatus("Indica el ID de la reserva.", "error", "updateStatus");
      return;
    }
    if (!payload.estado) {
      showStatus("Selecciona el nuevo estado.", "error", "updateStatus");
      return;
    }

    setLoading(true, submitBtn, submitBtnText, "Actualizar estado");

    try {
      const response = await fetch(getUpdateWebhookUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`El servidor respondió con estado ${response.status}`);
      }

      showStamp("ok", "ACTUALIZADO", "updateStamp");
      showStatus("Estado actualizado en la hoja de cálculo.", "ok", "updateStatus");
      form.reset();
      state.estado = null;
      form.querySelectorAll(".chip").forEach((chip) => chip.setAttribute("aria-pressed", "false"));
      generateTicketNumber("updateTicketNumber");
    } catch (error) {
      showStamp("error", "ERROR", "updateStamp");
      showStatus(
        `No se pudo actualizar (${error.message}). Verifica la URL del webhook y vuelve a intentar.`,
        "error",
        "updateStatus"
      );
    } finally {
      setLoading(false, submitBtn, submitBtnText, "Actualizar estado");
    }
  });
}

/* =========================================================
   UI helpers
   ========================================================= */
function setLoading(isLoading, submitBtn, submitBtnText, idleText = "Enviar solicitud") {
  submitBtn.disabled = isLoading;
  submitBtnText.textContent = isLoading ? "Enviando…" : idleText;
}

function showStatus(message, tone, elementId = "formStatus") {
  const el = document.getElementById(elementId);
  el.textContent = message;
  el.dataset.tone = tone === "ok" ? "ok" : "error";
}

function clearStatus(elementId = "formStatus") {
  const el = document.getElementById(elementId);
  el.textContent = "";
  el.removeAttribute("data-tone");
}

function showStamp(tone, text, stampId = "stamp") {
  const stamp = document.getElementById(stampId);
  stamp.textContent = text;
  stamp.classList.remove("stamp--ok", "stamp--visible");
  void stamp.offsetWidth; // reinicia la animación si se envía más de una vez
  if (tone === "ok") stamp.classList.add("stamp--ok");
  stamp.classList.add("stamp--visible");

  window.setTimeout(() => {
    stamp.classList.remove("stamp--visible");
  }, 2600);
}

function resetForm(form) {
  form.reset();
  state.tipo_recurso = null;
  state.prioridad = null;
  state.canal_notificacion = null;
  form.querySelectorAll(".chip").forEach((chip) => chip.setAttribute("aria-pressed", "false"));
  generateTicketNumber("ticketNumber");
}

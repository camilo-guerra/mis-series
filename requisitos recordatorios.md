# Requisitos: Recordatorios de Estrenos con Google Calendar

## 📋 Descripción General
El objetivo es integrar la aplicación "Mis Series" con **Google Calendar** para crear automáticamente recordatorios recurrentes de los estrenos de series. La funcionalidad debe ser "Set & Forget": el usuario activa el recordatorio una vez y recibe notificaciones semanales hasta que decida detenerlas.

## ☁️ Configuración en Google Cloud Console (Lado de Google)
Antes de tocar el código, es necesario realizar estos ajustes en el proyecto de Google Cloud asociado:

1.  **Habilitar la API de Calendar:**
    - Ir a [Google Cloud Console](https://console.cloud.google.com/).
    - Seleccionar el proyecto que estamos usando.
    - Ir a **"APIs & Services" > "Library"**.
    - Buscar **"Google Calendar API"**.
    - Hacer clic en **"Enable"** (Habilitar).

2.  **Pantalla de Consentimiento OAuth (Solo si es necesario):**
    - Si la aplicación está en modo "Testing", agregar tu correo a la lista de "Test Users" (si no está ya).
    - Los scopes sensibles (como modificar calendario) no requieren verificación de Google mientras la app esté en modo Testing.

---

## 🔐 Seguridad y Permisos
- **Scope Requerido:** `https://www.googleapis.com/auth/calendar.events`
- Se debe solicitar este permiso la próxima vez que el usuario inicie sesión.
- El token de acceso actual (`gapi.auth.getToken().access_token`) se usará para las peticiones a la API de Calendar.

---

## 🛠️ Funcionalidades Principales

### 1. Creación de Eventos Recurrentes
Cuando el usuario guarda un item con:
- Estado: `Viendo`
- En Emisión: `Sí`
- Checkbox "Recordatorio": `Activado`
- Fecha de Inicio: `[Fecha Válida]`

El sistema debe crear un evento en Google Calendar con las siguientes características:
- **Título:** `📺 Estreno: {Nombre de la Serie}`.
- **Descripción:**
    - Si hay mensaje personalizado: `{Mensaje Personalizado} \n\n`.
    - Texto base: `Episodio de {Nombre}. Ver en: {Link}`.
- **Fecha:** Todo el día (All-day event) en la fecha seleccionada.
- **Recurrencia:** Semanal (`RRULE:FREQ=WEEKLY;BYDAY=XX`), calculada automáticamente según el día de la semana de la fecha de inicio.
- **Invitados:** Si el usuario ingresó un email adicional, agregarlo a `attendees`. Google enviará la invitación automáticamente.
- **Recordatorios:**
    - Email: Configurable por usuario (default: `minutes: 1440` / 24 horas).
    - Popup: Configurable por usuario (default: `minutes: 30`).

### 2. Actualización Inteligente
Si el usuario edita un item que ya tiene evento (`calendarEventId` existe):
- Si cambia la fache de inicio: **Reprogramar** (Borrar anterior + Crear nuevo).
- Si cambia recordatorios: **Actualizar** (PATCH del evento).
- Si cambia el título o mensaje: **Actualizar** (PATCH del evento).
- Si agrega/quita invitado: **Actualizar** la lista de asistentes.

### 3. Limpieza Automática (Anti-Spam)
El evento recurrente (y todas sus instancias futuras) debe **eliminarse** automáticamente de Google Calendar si:
- El usuario **desmarca** el checkbox de recordatorio.
- El usuario cambia el estado a algo distinto de `Viendo` (ej: `Visto`, `En Espera`, `Sin Ver`).
- El usuario desmarca la opción `En Emisión`.
- El usuario **elimina** el item de la lista.

---

## 💻 Cambios Técnicos Requeridos

### A. Modelo de Datos (`database.json`)
Nuevos campos en el objeto `item`:
```json
{
  "calendarEventId": "string (ID del evento en Google Calendar)",
  "nextEpisodeDate": "string (ISO Date)",
  "reminderEnabled": "boolean",
  "emailGuest": "string (Opcional)",
  "customMessage": "string (Opcional)",
  "emailReminderMinutes": "number (Default: 1440)",
  "popupReminderMinutes": "number (Default: 30)"
}
```

### B. Servicio `src/services/calendar.js`
Debe implementar:
1.  `createRecurringEvent(item, startDate, emailGuest, customMessage, emailMinutes, popupMinutes)` -> Retorna `eventId`.
2.  `deleteEvent(eventId)` -> Retorna `void` (o éxito/fallo).
3.  Calculadora de `BYDAY` basada en la fecha (Lunes=MO, Martes=TU, etc.).

### C. Interfaz de Usuario (`AddModal.jsx`)
Nuevos controles visibles **solo si** `isAiring === true`:
1.  **Fecha Próximo Episodio:** Input `type="date"`.
2.  **Recordatorio:** Checkbox `✅ Activar recordatorio semanal`.
3.  **Configuración de Tiempos:**
    - "Enviar correo:": Select (10 min, 1 hora, 12 horas, 24 horas antes).
    - "Notificación celular:": Select (10 min, 30 min, 1 hora antes).
4.  **Invitado:** Input `type="email"` (Placeholder: "Invitar amigo...").
5.  **Mensaje:** Textarea (Placeholder: "Mensaje para el evento...").

### D. Lógica de Negocio (`App.jsx`)
- En `handleSaveItem`:
    - Detectar cambios en estado/checkbox.
    - Llamar a `createRecurringEvent` o `deleteEvent` según corresponda.
    - Guardar el `calendarEventId` retornado en el item.
- En `handleDeleteItem`:
    - Si el item tiene `calendarEventId`, llamar a `deleteEvent` antes de borrar el item de la BD local.

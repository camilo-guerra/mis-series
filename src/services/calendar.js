/* eslint-disable no-undef */

/**
 * Servicio para interactuar con la API de Google Calendar
 */

/**
 * Mapeo de días de la semana para RRULE
 */
const DAY_MAP = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/**
 * Crea una serie de eventos recurrentes en Google Calendar
 * 
 * @param {Object} item - El objeto de la serie/película
 * @param {string} startDate - Fecha de inicio en formato 'YYYY-MM-DD'
 * @param {string} [startTime] - Hora de inicio en formato 'HH:mm' (24h). Si no se da, es todo el día.
 * @param {string} [emailGuest] - Email opcional para invitar
 * @param {string} [customMessage] - Mensaje personalizado para la descripción
 * @param {number} [emailMinutes=1440] - Minutos antes para el recordatorio por email (Default 24h)
 * @param {number} [popupMinutes=30] - Minutos antes para el popup (Default 30m)
 * @returns {Promise<string>} - ID del evento creado
 */
export async function createRecurringEvent(item, startDate, startTime, emailGuest, customMessage, emailMinutes = 1440, popupMinutes = 30) {
    try {
        // Asegurar que gapi.client.calendar está cargado
        if (!gapi.client.calendar) {
            await gapi.client.load('calendar', 'v3');
        }

        const start = new Date(startDate);
        const dayOfWeek = DAY_MAP[start.getUTCDay()]; // 0=Domingo -> SU
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

        const event = {
            summary: `📺 Estreno: ${item.title}`,
            description: `${customMessage ? customMessage + '\n\n' : ''}Episodio de ${item.title}.\nVer en: ${item.ver || 'No especificado'}\n\nGestinado por MisSeries App.`,
            recurrence: [
                `RRULE:FREQ=WEEKLY;BYDAY=${dayOfWeek}`
            ],
            reminders: {
                useDefault: false,
                overrides: [
                    { method: 'email', minutes: parseInt(emailMinutes) },
                    { method: 'popup', minutes: parseInt(popupMinutes) }
                ]
            }
        };

        if (startTime) {
            // Evento con hora específica
            // Combinar fecha y hora: YYYY-MM-DDTHH:mm:00
            const startDateTime = `${startDate}T${startTime}:00`;
            const startDateObj = new Date(startDateTime);

            // Asumimos duración de 30 min por defecto para el evento
            const endDateObj = new Date(startDateObj.getTime() + 30 * 60000);
            // Formato ISO local para que Google lo entienda con el timeZone
            // Nota: Google prefiere ISO string. Pero si mandamos 'dateTime' y 'timeZone', 
            // dateTime puede ser 'YYYY-MM-DDTHH:mm:ss' (local time)

            event.start = {
                dateTime: startDateTime,
                timeZone: timeZone
            };
            event.end = {
                dateTime: endDateObj.toISOString().slice(0, 19), // Remove milliseconds and 'Z' if needed, but ISO often safer
                // Simple hack: construcción manual para mantener la hora local
                // Mejor: usar string directo
                dateTime: `${startDate}T${endDateObj.getHours().toString().padStart(2, '0')}:${endDateObj.getMinutes().toString().padStart(2, '0')}:00`,
                timeZone: timeZone
            };
        } else {
            // Evento de todo el día
            event.start = {
                date: startDate,
                timeZone: timeZone
            };
            event.end = {
                date: startDate,
                timeZone: timeZone
            };
        }

        // Agregar invitado si existe
        if (emailGuest && emailGuest.trim() !== '') {
            event.attendees = [{ email: emailGuest.trim() }];
        }

        const response = await gapi.client.calendar.events.insert({
            calendarId: 'primary',
            resource: event,
            sendUpdates: 'all' // Enviar notificaciones a invitados
        });

        console.log('Evento creado en Calendar:', response.result);
        return response.result.id;

    } catch (error) {
        console.error('Error creando evento en Calendar:', error);
        throw error;
    }
}

/**
 * Elimina un evento (y sus recurrencias) de Google Calendar
 * 
 * @param {string} eventId - ID del evento a eliminar
 */
export async function deleteEvent(eventId) {
    if (!eventId) return;

    try {
        if (!gapi.client.calendar) {
            await gapi.client.load('calendar', 'v3');
        }

        await gapi.client.calendar.events.delete({
            calendarId: 'primary',
            eventId: eventId,
            sendUpdates: 'all' // Notificar cancelación a invitados
        });

        console.log(`Evento ${eventId} eliminado de Calendar.`);
    } catch (error) {
        console.error(`Error eliminando evento ${eventId}:`, error);
        // Si el evento ya no existe (404/410), lo ignoramos
        if (error.status === 404 || error.status === 410) {
            console.warn('El evento ya no existía en Calendar.');
            return;
        }
        throw error;
    }
}

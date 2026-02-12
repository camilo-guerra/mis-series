/* eslint-disable no-undef */
// src/services/drive.js

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;
// Scopes: 
// drive.file: Acceso a archivos creados por la app (más seguro/limpio).
// drive.appdata: Carpeta oculta de la app (opcional, pero database.json es mejor visible).
const SCOPES = 'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.profile https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/calendar.events';
const DISCOVERY_DOCS = ['https://www.googleapis.com/discovery/v1/apis/drive/v3/rest'];
const DB_FILENAME = 'database.json';
const FOLDER_NAME = 'MisSeries';

/**
 * Busca o crea la carpeta de la app.
 */
async function getOrCreateFolder() {
    const q = `mimeType = 'application/vnd.google-apps.folder' and name = '${FOLDER_NAME}' and trashed = false`;
    const response = await gapi.client.drive.files.list({ q, fields: 'files(id)' });

    if (response.result.files.length > 0) {
        return response.result.files[0].id;
    }

    // Crear carpeta si no existe
    const metadata = {
        name: FOLDER_NAME,
        mimeType: 'application/vnd.google-apps.folder',
    };

    const accessToken = gapi.auth.getToken().access_token;
    const res = await fetch('https://www.googleapis.com/drive/v3/files', {
        method: 'POST',
        headers: {
            'Authorization': 'Bearer ' + accessToken,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(metadata),
    });

    const json = await res.json();
    return json.id;
}

let tokenClient;
let gapiInited = false;
let gisInited = false;

/**
 * Inicializa los clientes de Google (GAPI y GIS).
 * Debe llamarse al montar la app.
 */
export async function initGoogleClients() {
    return new Promise((resolve, reject) => {
        // 1. Cargar GAPI (para llamadas a API)
        const checkGapi = setInterval(() => {
            if (typeof gapi !== 'undefined') {
                clearInterval(checkGapi);
                gapi.load('client', async () => {
                    try {
                        await gapi.client.init({
                            discoveryDocs: DISCOVERY_DOCS,
                        });
                        gapiInited = true;
                        if (gisInited) resolve();
                    } catch (err) {
                        reject(err);
                    }
                });
            }
        }, 100);

        // 2. Cargar GIS (para Auth/Login)
        const checkGis = setInterval(() => {
            if (typeof google !== 'undefined' && google.accounts) {
                clearInterval(checkGis);
                tokenClient = google.accounts.oauth2.initTokenClient({
                    client_id: CLIENT_ID,
                    scope: SCOPES,
                    callback: '', // Se define al solicitar token
                });
                gisInited = true;
                if (gapiInited) resolve();
            }
        }, 100);
    });
}

/**
 * Inicia sesión con Google.
 * Retorna el Token Response.
 */
export function login() {
    return new Promise((resolve, reject) => {
        if (!tokenClient) return reject('Google Client not initialized');

        tokenClient.callback = (resp) => {
            if (resp.error) {
                reject(resp);
            }
            // IMPORTANTE: Asignar token a GAPI para poder hacer peticiones
            if (gapi.client) gapi.client.setToken(resp);
            resolve(resp);
        };

        tokenClient.requestAccessToken({ prompt: 'consent' });
    });
}

/**
 * Busca el archivo database.json en Drive.
 * Si no existe, lo crea con un array vacío [].
 * Retorna el ID del archivo y su contenido.
 */
export async function getDatabase() {
    try {
        const folderId = await getOrCreateFolder();

        // 1. Buscar archivo DENTRO de la carpeta
        // IMPORTANTE: 'parents' query para filtrar por carpeta
        const response = await gapi.client.drive.files.list({
            q: `name = '${DB_FILENAME}' and '${folderId}' in parents and trashed = false`,
            fields: 'files(id, name)',
            spaces: 'drive',
        });

        const files = response.result.files;

        if (files && files.length > 0) {
            // 2. Si existe, leer contenido
            const fileId = files[0].id;
            const content = await downloadFile(fileId);
            return { fileId, data: content };
        } else {
            // 3. Si no existe, crear dentro de la carpeta
            const fileId = await createDatabaseFile(folderId);
            return { fileId, data: [] }; // Base de datos nueva vacía
        }
    } catch (err) {
        console.error('Error getting database:', err);
        throw err;
    }
}

async function downloadFile(fileId) {
    const response = await gapi.client.drive.files.get({
        fileId: fileId,
        alt: 'media',
    });
    return response.result || []; // gapi parsea JSON automáticamente suele ser result
}

async function createDatabaseFile(folderId) {
    const metadata = {
        name: DB_FILENAME,
        mimeType: 'application/json',
        parents: [folderId] // Guardar explícitamente en la carpeta
    };
    const content = JSON.stringify([]);

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', new Blob([content], { type: 'application/json' }));

    const accessToken = gapi.auth.getToken().access_token;

    const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: new Headers({ 'Authorization': 'Bearer ' + accessToken }),
        body: form,
    });

    const json = await res.json();
    return json.id;
}



/**
 * Crea un Backup ZIP del database.json
 */
export async function createBackup(data) {
    try {
        const JSZip = (await import('jszip')).default;
        const zip = new JSZip();

        // Agregar database.json al zip
        zip.file("database.json", JSON.stringify(data, null, 2));

        // Generar Blob del ZIP
        const content = await zip.generateAsync({ type: "blob" });

        // Nombre del archivo: backup-YYYY-MM-DD-HHmm.zip
        const date = new Date();
        const timestamp = date.toISOString().replace(/[:.]/g, '-').slice(0, 16);
        const filename = `backup-${timestamp}.zip`;

        const folderId = await getOrCreateFolder();

        // Subir a Drive
        const metadata = {
            name: filename,
            mimeType: 'application/zip',
            parents: [folderId]
        };

        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', content);

        const accessToken = gapi.auth.getToken().access_token;

        await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: new Headers({ 'Authorization': 'Bearer ' + accessToken }),
            body: form,
        });

        return true;
    } catch (error) {
        console.error("Backup failed:", error);
        throw error;
    }
}

/**
 * Lista los backups disponibles
 */
export async function listBackups() {
    try {
        const folderId = await getOrCreateFolder();
        const response = await gapi.client.drive.files.list({
            q: `name contains 'backup-' and mimeType = 'application/zip' and '${folderId}' in parents and trashed = false`,
            fields: 'files(id, name, createdTime, size)',
            orderBy: 'createdTime desc'
        });
        return response.result.files;
    } catch (error) {
        console.error("List backups failed:", error);
        return [];
    }
}

/**
 * Restaura desde un Backup ZIP
 */
export async function restoreBackup(fileId) {
    try {
        // 1. Descargar ZIP
        const response = await gapi.client.drive.files.get({
            fileId: fileId,
            alt: 'media'
        }, { responseType: 'arraybuffer' }); // Importante: arraybuffer para binarios

        // Nota: gapi.client.drive.files.get con alt=media retorna el body en .body o .result dependiendo del cliente.
        // Pero gapi client estándar a veces trata de parsear JSON.
        // Una alternativa segura es fetch si tenemos el token.

        const accessToken = gapi.auth.getToken().access_token;
        const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
            headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        const arrayBuffer = await res.arrayBuffer();

        // 2. Descomprimir
        const JSZip = (await import('jszip')).default;
        const zip = await JSZip.loadAsync(arrayBuffer);

        if (!zip.file("database.json")) {
            throw new Error("El archivo ZIP no contiene database.json");
        }

        const jsonContent = await zip.file("database.json").async("string");
        const data = JSON.parse(jsonContent);

        // 3. Guardar como base de datos actual (Sobre-escribir database.json en Drive)
        // Primero necesitamos el ID del database.json actual
        const { fileId: dbFileId } = await getDatabase();
        await saveDatabase(dbFileId, data);

        return data; // Devolver los nuevos datos para actualizar el estado local
    } catch (error) {
        console.error("Restore failed:", error);
        throw error;
    }
}
export async function uploadImage(imageSource) {
    try {
        const folderId = await getOrCreateFolder();
        let blob;
        let filename = 'image-' + Date.now();

        // 1. Obtener Blob (ya sea de URL o de File)
        if (typeof imageSource === 'string') {
            // Es una URL, descargarla
            const response = await fetch(imageSource);
            blob = await response.blob();
            // Intentar adivinar extensión del blob
            const ext = blob.type.split('/')[1] || 'jpg';
            filename += '.' + ext;
        } else {
            // Es un objeto File
            blob = imageSource;
            filename = imageSource.name;
        }

        // 2. Subir a Drive
        const metadata = {
            name: filename,
            mimeType: blob.type,
            parents: [folderId],
        };

        const form = new FormData();
        form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
        form.append('file', blob);

        const accessToken = gapi.auth.getToken().access_token;

        const res = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
            method: 'POST',
            headers: new Headers({ 'Authorization': 'Bearer ' + accessToken }),
            body: form,
        });

        const json = await res.json();
        return json.id;

    } catch (err) {
        console.error('Error uploading image:', err);
        throw err;
    }
}

/**
 * Genera una URL temporal para ver la imagen (thumbnailLink o webContentLink).
 * Nota: Para imágenes privadas, se necesita el token de sesión.
 * Una estrategia mejor para img src es usar la API de Drive con alt=media y el token.
 */
export async function getImageUrl(fileId) {
    if (!fileId) return null;

    // Si ya es una URL completa (ej: externa), retornarla directamente
    if (fileId.startsWith('http://') || fileId.startsWith('https://')) {
        return fileId;
    }

    try {
        const response = await gapi.client.drive.files.get({
            fileId: fileId,
            fields: 'thumbnailLink, webContentLink',
        });
        // thumbnailLink suele ser accesible si se está logueado en el navegador.
        // Por defecto viene con =s220, lo reemplazamos por =s0 para obtener el tamaño original (máxima calidad).
        return response.result.thumbnailLink ? response.result.thumbnailLink.replace(/=s\d+$/, '=s0') : null;
    } catch (err) {
        console.error('Error getting image URL:', err);
        return null;
    }
}

export async function saveDatabase(fileId, data) {
    const metadata = {
        mimeType: 'application/json',
    };
    const content = JSON.stringify(data);

    const form = new FormData();
    form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
    form.append('file', new Blob([content], { type: 'application/json' }));

    const accessToken = gapi.auth.getToken().access_token;

    await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`, {
        method: 'PATCH',
        headers: new Headers({ 'Authorization': 'Bearer ' + accessToken }),
        body: form,
    });
}

/**
 * Elimina un archivo de Drive dado su ID.
 */
export async function deleteFile(fileId) {
    if (!fileId) return;

    // Si es una URL externa, no hacemos nada en Drive
    if (fileId.startsWith('http')) return;

    try {
        await gapi.client.drive.files.delete({
            fileId: fileId
        });
        console.log(`Archivo ${fileId} eliminado de Drive.`);
    } catch (err) {
        console.error(`Error eliminando archivo ${fileId} de Drive:`, err);
        // No lanzamos error para no interrumpir el flujo de borrado del item en la DB
    }
}

import { useState, useEffect } from 'react';
import { initGoogleClients, login, getDatabase, saveDatabase } from '../services/drive';

export function useDriveData() {
    const [user, setUser] = useState(null);
    const [data, setData] = useState(null); // Contenido del JSON
    const [fileId, setFileId] = useState(null); // ID del archivo en Drive
    const [loading, setLoading] = useState(true);
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState(null);
    const [isInitialized, setIsInitialized] = useState(false);

    // 1. Inicializar scripts al montar
    useEffect(() => {
        initGoogleClients()
            .then(() => {
                setIsInitialized(true);
                setLoading(false);
            })
            .catch((err) => {
                console.error('Error init:', err);
                setError('Error inicializando servicios de Google');
                setLoading(false);
            });
    }, []);

    // 2. Función de login expuesta
    const handleLogin = async () => {
        setLoading(true);
        try {
            const tokenResp = await login();
            if (tokenResp && tokenResp.access_token) {
                // Obtener datos del usuario
                try {
                    const userInfoResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                        headers: { Authorization: `Bearer ${tokenResp.access_token}` },
                    });
                    const userInfo = await userInfoResp.json();
                    setUser({
                        token: tokenResp.access_token,
                        name: userInfo.name || 'Usuario',
                        email: userInfo.email,
                        picture: userInfo.picture
                    });
                } catch (userErr) {
                    console.warn('Error fetching user info:', userErr);
                    setUser({ token: tokenResp.access_token, name: 'Usuario' });
                }

                await loadData();
            }
        } catch (err) {
            console.error('Login error:', err);
            setError('Error al iniciar sesión');
        } finally {
            setLoading(false);
        }
    };

    // 3. Cargar datos
    const loadData = async () => {
        try {
            const { fileId, data } = await getDatabase();
            setFileId(fileId);
            setData(data);
        } catch (err) {
            console.error('Load data error:', err);
            setError('Error cargando datos de Drive');
        }
    };

    // 4. Guardar datos
    const saveData = async (newData) => {
        if (!fileId) return;
        setIsProcessing(true);
        try {
            // Optimistic update
            setData(newData);
            await saveDatabase(fileId, newData);
        } catch (err) {
            console.error('Save error:', err);
            setError('Error guardando datos');
            // Revertir optimistic update si es crítico, o mostrar alerta
        } finally {
            setIsProcessing(false);
        }
    };

    // 5. Funciones de Backup/Restore
    const createBackupZip = async () => {
        try {
            setIsProcessing(true);
            const { createBackup } = await import('../services/drive');
            await createBackup(data);
            alert('Backup creado exitosamente en Google Drive');
        } catch (err) {
            console.error(err);
            alert('Error creando backup');
        } finally {
            setLoading(false);
        }
    };

    const fetchBackups = async () => {
        const { listBackups } = await import('../services/drive');
        return await listBackups();
    };

    const restoreFromBackup = async (fileId) => {
        try {
            setIsProcessing(true);
            const { restoreBackup } = await import('../services/drive');
            const restoredData = await restoreBackup(fileId);
            setData(restoredData);
            alert('Restauración completada');
            return true;
        } catch (err) {
            console.error(err);
            alert('Error al restaurar');
            return false;
        } finally {
            setLoading(false);
        }
    };

    const deleteFileFromDrive = async (fileId) => {
        setIsProcessing(true);
        try {
            const { deleteFile } = await import('../services/drive');
            await deleteFile(fileId);
        } catch (err) {
            console.error("Error deleting file:", err);
        } finally {
            setIsProcessing(false);
        }
    };

    return {
        user,
        data,
        loading,
        isProcessing,
        error,
        isInitialized,
        login: handleLogin,
        saveData,
        createBackupZip,
        fetchBackups,
        restoreFromBackup,
        deleteFileFromDrive
    };
}

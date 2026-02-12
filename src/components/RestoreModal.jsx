import { useState, useEffect } from 'react';
import { useDriveData } from '../hooks/useDriveData';
import { Button } from './ui';

export function RestoreModal({ isOpen, onClose }) {
    const { fetchBackups, restoreFromBackup } = useDriveData();
    const [backups, setBackups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [restoringId, setRestoringId] = useState(null);

    useEffect(() => {
        if (isOpen) {
            loadBackups();
        }
    }, [isOpen]);

    const loadBackups = async () => {
        setLoading(true);
        try {
            const files = await fetchBackups();
            setBackups(files || []);
        } catch (error) {
            console.error("Error loading backups", error);
        } finally {
            setLoading(false);
        }
    };

    const handleRestore = async (fileId) => {
        if (!window.confirm("¿Estás seguro? Esto reemplazará tu lista actual con la del backup.")) return;

        setRestoringId(fileId);
        try {
            const success = await restoreFromBackup(fileId);
            if (success) onClose();
        } finally {
            setRestoringId(null);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>

            <div className="relative bg-[#0f172a] border border-white/10 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]">
                <div className="p-6 border-b border-white/10 bg-gradient-to-r from-blue-900/20 to-purple-900/20">
                    <h2 className="text-xl font-bold text-white">Restaurar Backup</h2>
                    <p className="text-gray-400 text-sm">Elige una versión anterior</p>
                </div>

                <div className="p-4 overflow-y-auto custom-scrollbar flex-1 space-y-3">
                    {loading ? (
                        <div className="text-center py-8 text-gray-400">Cargando backups...</div>
                    ) : backups.length === 0 ? (
                        <div className="text-center py-8 text-gray-500">No hay backups disponibles</div>
                    ) : (
                        backups.map(file => (
                            <div key={file.id} className="p-4 rounded-xl bg-white/5 border border-white/5 hover:bg-white/10 transition-all flex justify-between items-center group">
                                <div>
                                    <p className="text-white font-medium text-sm">{file.name}</p>
                                    <p className="text-xs text-gray-400">
                                        {new Date(file.createdTime).toLocaleString()}
                                    </p>
                                </div>
                                <Button
                                    onClick={() => handleRestore(file.id)}
                                    disabled={restoringId !== null}
                                    className="text-xs bg-blue-600/20 text-blue-400 hover:bg-blue-600 hover:text-white border border-blue-500/30"
                                >
                                    {restoringId === file.id ? 'Restaurando...' : 'Restaurar'}
                                </Button>
                            </div>
                        ))
                    )}
                </div>

                <div className="p-4 border-t border-white/10">
                    <Button onClick={onClose} className="w-full bg-transparent hover:bg-white/5 text-gray-400 border border-white/10">
                        Cerrar
                    </Button>
                </div>
            </div>
        </div>
    );
}

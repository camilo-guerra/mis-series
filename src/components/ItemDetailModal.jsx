import { useEffect, useState } from 'react';
import { getImageUrl } from '../services/drive';
import { Button } from './ui';

export function ItemDetailModal({ item, isOpen, onClose, onEdit, onDelete }) {
    const [imageUrl, setImageUrl] = useState(null);

    useEffect(() => {
        if (item?.imageId) {
            getImageUrl(item.imageId).then(setImageUrl);
        } else if (item?.imageUrl) {
            // Fallback for direct URLs
            setImageUrl(item.imageUrl);
        } else {
            setImageUrl(null);
        }
    }, [item]);

    if (!isOpen || !item) return null;

    // Status mapping for badge colors/labels
    const statusConfig = {
        'sin_ver': { label: 'Sin Ver', color: 'bg-gray-500', icon: '⚪' },
        'viendo': { label: 'Viendo', color: 'bg-blue-500', icon: '🔵' },
        'en_espera': { label: 'En Espera', color: 'bg-yellow-500', icon: '🟡' },
        'visto': { label: 'Visto', color: 'bg-green-500', icon: '🟢' }
    };

    const statusInfo = statusConfig[item.status] || statusConfig['sin_ver'];

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={onClose}></div>

            <div className="relative bg-[#0f172a] border border-white/10 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row max-h-[90vh]">

                {/* Close Button (Mobile) */}
                <button
                    onClick={onClose}
                    className="absolute top-4 right-4 z-20 md:hidden bg-black/50 text-white rounded-full p-2"
                >
                    ✕
                </button>

                {/* Left Side: Image */}
                <div className="w-full md:w-2/5 relative h-64 md:h-auto bg-gray-900">
                    {imageUrl ? (
                        <img
                            src={imageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-700 text-6xl">
                            🎬
                        </div>
                    )}
                    {/* Gradient Overlay */}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0f172a] via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-[#0f172a]" />
                </div>

                {/* Right Side: Content */}
                <div className="w-full md:w-3/5 p-6 md:p-10 overflow-y-auto custom-scrollbar flex flex-col">

                    <div className="flex-1">
                        {/* Header */}
                        <div className="mb-6">
                            <div className="flex flex-wrap gap-2 mb-3">
                                {item.categories?.map(cat => (
                                    <span key={cat} className="text-xs font-bold uppercase tracking-wider bg-white/10 px-2 py-1 rounded text-gray-300 border border-white/5">
                                        {cat}
                                    </span>
                                ))}
                            </div>

                            <h2 className="text-3xl md:text-5xl font-bold text-white mb-2 leading-tight">
                                {item.title}
                            </h2>

                            <div className="flex items-center gap-4 text-sm text-gray-400">
                                <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 ${statusInfo.color.replace('bg-', 'text-')}`}>
                                    {statusInfo.icon} {statusInfo.label}
                                </span>
                                {item.isAiring && (
                                    <span className="text-pink-400 font-medium">
                                        Estrena: {item.airingDay}
                                    </span>
                                )}
                            </div>
                        </div>

                        {/* Description */}
                        {item.description && (
                            <div className="mb-8">
                                <p className="text-gray-300 leading-relaxed text-lg">
                                    {item.description}
                                </p>
                            </div>
                        )}

                        {/* Comentarios */}
                        {item.comentarios && (
                            <div className="mb-8 bg-black/20 p-4 rounded-xl border border-white/5">
                                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-2">Notas Personales</h3>
                                <p className="text-gray-300 italic">
                                    "{item.comentarios}"
                                </p>
                            </div>
                        )}

                        {/* Historial */}
                        {item.history && item.history.length > 0 && (
                            <div className="mb-8">
                                <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-3">Historial</h3>
                                <div className="space-y-2">
                                    {item.history.slice().reverse().map((entry, index) => (
                                        <div key={index} className="flex items-center gap-3 text-sm text-gray-400 bg-white/5 p-2 rounded-lg">
                                            <span className="text-xs font-mono opacity-50">
                                                {new Date(entry.date).toLocaleDateString()}
                                            </span>
                                            <span className={`w-2 h-2 rounded-full ${statusConfig[entry.status]?.color || 'bg-gray-500'}`}></span>
                                            <span>
                                                {entry.action === 'created' ? 'Añadido a la lista' : `Cambió a ${statusConfig[entry.status]?.label}`}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Links Actions */}
                        <div className="flex flex-wrap gap-3 mt-auto pt-6 border-t border-white/10">
                            {item.ver && (
                                <a
                                    href={item.ver}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex-1 text-center bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-6 rounded-xl transition-all shadow-[0_0_20px_rgba(37,99,235,0.3)] hover:scale-105 active:scale-95"
                                >
                                    ▶ Ver Ahora
                                </a>
                            )}

                            {item.guia && (
                                <a
                                    href={item.guia}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-6 py-3 rounded-xl border border-white/20 hover:bg-white/5 text-white font-medium transition-all"
                                >
                                    📘 Guía
                                </a>
                            )}

                            {/* Acciones de Edición */}
                            <div className="flex gap-2 ml-auto">
                                <Button
                                    onClick={onEdit}
                                    className="px-4 py-3 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/20 rounded-xl"
                                    title="Editar"
                                >
                                    ✏️
                                </Button>
                                <Button
                                    onClick={onDelete}
                                    className="px-4 py-3 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-xl"
                                    title="Eliminar"
                                >
                                    🗑️
                                </Button>
                            </div>
                        </div>
                    </div>

                    {/* Desktop Close */}
                    <button
                        onClick={onClose}
                        className="hidden md:block absolute top-6 right-6 text-gray-500 hover:text-white transition-colors"
                    >
                        <span className="text-2xl">✕</span>
                    </button>
                </div>
            </div>
        </div>
    );
}

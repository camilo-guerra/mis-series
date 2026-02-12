import { useEffect, useState } from 'react';
import { getImageUrl } from '../services/drive';

export function ItemCard({ item, onClick, className }) {
    const [imageUrl, setImageUrl] = useState(null);

    useEffect(() => {
        if (item.imageId) {
            getImageUrl(item.imageId).then(setImageUrl);
        }
    }, [item.imageId]);

    // Colores neón según el tipo
    const glowStyles = {
        serie: 'group-hover:neon-glow-blue border-blue-500/30',
        pelicula: 'group-hover:neon-glow-pink border-pink-500/30',
        libro: 'group-hover:neon-glow-purple border-purple-500/30',
    };

    const getGlowClass = (type) => glowStyles[type] || 'group-hover:neon-glow-blue border-blue-500/30';

    return (
        <div
            onClick={onClick}
            className={`relative group rounded-xl overflow-hidden transition-all duration-300 card-hover-effect border border-transparent ${getGlowClass(item.type)} bg-gray-900/40 aspect-[2/3] cursor-pointer ${className || ''}`}
        >
            {/* Background Image */}
            {imageUrl ? (
                <img
                    src={imageUrl}
                    alt={item.title}
                    className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                />
            ) : (
                <div className="absolute inset-0 w-full h-full bg-gray-800/50 flex items-center justify-center text-gray-500">
                    <span className="text-4xl text-gray-700">🎬</span>
                </div>
            )}

            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent opacity-80 group-hover:opacity-60 transition-opacity" />

            {/* Content */}
            <div className="absolute bottom-0 left-0 right-0 p-4 transform translate-y-2 group-hover:translate-y-0 transition-transform">
                <h3 className="text-white text-lg font-bold truncate mb-1 leading-tight drop-shadow-md">{item.title}</h3>
                <div className="flex flex-wrap gap-1 mb-2 opacity-0 group-hover:opacity-100 transition-opacity delay-75">
                    {(item.categories || [item.type]).slice(0, 3).map((cat, idx) => (
                        <span key={idx} className="text-[10px] uppercase font-bold tracking-wider bg-white/20 px-1.5 py-0.5 rounded text-white">
                            {cat}
                        </span>
                    ))}
                </div>
                <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity delay-100">
                    {item.ver && <a href={item.ver} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 text-xs" title="Ver opción">▶ Ver</a>}
                    {item.guia && <a href={item.guia} target="_blank" rel="noopener noreferrer" className="text-yellow-400 hover:text-yellow-300 text-xs" title="Ver guía">📘 Guía</a>}
                    {item.comentarios && <span className="text-gray-400 text-xs" title="Tiene comentarios">💬</span>}
                </div>
            </div>

            {/* Airing Day Badge */}
            {item.status === 'viendo' && item.isAiring && (
                <div className="absolute top-3 left-3 bg-pink-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-[0_0_10px_rgba(236,72,153,0.6)] backdrop-blur-sm z-10 border border-pink-500/30">
                    Estrena: {item.airingDay}
                </div>
            )}

            {/* Status Dot for 'viendo' */}
            {item.status === 'viendo' && (
                <div className="absolute top-3 right-3 w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.8)]"></div>
            )}

            {/* Visto Date Badge */}
            {item.status === 'visto' && (
                <div className="absolute top-3 right-3 bg-green-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-lg backdrop-blur-sm z-10 border border-green-500/30">
                    {(() => {
                        if (item.history && item.history.length > 0) {
                            const vistoEntries = item.history.filter(h => h.status === 'visto');
                            if (vistoEntries.length > 0) {
                                return new Date(vistoEntries[vistoEntries.length - 1].date).toLocaleDateString();
                            }
                        }
                        return new Date(item.createdAt).toLocaleDateString();
                    })()}
                </div>
            )}
        </div>
    );
}

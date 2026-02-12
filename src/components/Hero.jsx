import { useState, useEffect } from 'react';
import { getImageUrl } from '../services/drive';
import { Button, Badge } from './ui';

export function Hero({ item, onPlay }) {
    const [imageUrl, setImageUrl] = useState(null);

    useEffect(() => {
        if (item?.imageId) {
            getImageUrl(item.imageId).then(setImageUrl);
        }
    }, [item]);

    if (!item) return (
        <div className="relative h-[50vh] md:h-[70vh] w-full bg-gray-900 flex items-center justify-center overflow-hidden">
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent z-10" />
            <div className="text-center z-20 px-4">
                <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 tracking-tight">
                    Tu colección personal
                </h1>
                <p className="text-lg text-gray-300 max-w-2xl mx-auto">
                    Agrega tu primera serie, película o libro para verla aquí destacada.
                </p>
            </div>
        </div>
    );

    return (
        <div className="relative h-[50vh] md:h-[70vh] w-full bg-gray-900 overflow-hidden">
            {/* Background Image */}
            {imageUrl ? (
                <img
                    src={imageUrl}
                    alt={item.title}
                    className="absolute inset-0 w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                />
            ) : (
                <div className="absolute inset-0 bg-gray-800" />
            )}

            {/* Gradient Overlay (Netflix Style) */}
            <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent z-10" />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent z-10" />

            {/* Content */}
            <div className="absolute bottom-0 left-0 w-full z-20 p-6 md:p-12 lg:p-16 flex flex-col justify-end h-full">
                <div className="max-w-2xl animate-fade-in-up">
                    <div className="flex items-center gap-2 mb-4">
                        <Badge status={item.status} />
                        <span className="text-gray-300 uppercase text-sm tracking-widest font-semibold ml-2">
                            {item.type}
                        </span>
                    </div>

                    <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold text-white mb-4 leading-tight shadow-lg">
                        {item.title}
                    </h1>

                    <div className="flex items-center gap-2 mb-6">
                        {item.rating > 0 && (
                            <div className="flex text-yellow-400 text-lg">
                                {'★'.repeat(item.rating)}
                                {'☆'.repeat(5 - item.rating)}
                            </div>
                        )}
                    </div>

                    <div className="flex gap-4">
                        <Button
                            onClick={onPlay}
                            className="bg-white text-black hover:bg-gray-200 border-none px-8 py-3 text-lg font-bold flex items-center gap-2"
                        >
                            <span>▶</span> Ver Detalles
                        </Button>
                        <Button
                            variant="secondary"
                            className="bg-gray-600/70 text-white hover:bg-gray-600/90 border-none px-8 py-3 text-lg font-semibold backdrop-blur-sm flex items-center gap-2"
                        >
                            <span>ℹ️</span> Más Info
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    );
}

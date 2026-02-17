import { useState, useEffect } from 'react';
import { Button } from './ui';

export function AddModal({ isOpen, onClose, onSave, itemToEdit }) {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        title: '',
        description: '',
        categories: [],
        status: 'sin_ver',
        isAiring: false,
        airingDay: 'Lunes',
        guia: '',
        comentarios: '',
        ver: '',
        imageFile: null,
        imageUrl: '', // ID of drive file or URL
        // Reminder fields
        nextEpisodeDate: '',
        nextEpisodeTime: '',
        reminderEnabled: false,
        emailGuest: '',
        customMessage: '',
        emailMinutes: 1440,
        popupMinutes: 30
    });

    useEffect(() => {
        if (isOpen) {
            if (itemToEdit) {
                setFormData({
                    title: itemToEdit.title || '',
                    description: itemToEdit.description || '',
                    categories: itemToEdit.categories || [],
                    status: itemToEdit.status || 'sin_ver',
                    isAiring: itemToEdit.isAiring || false,
                    airingDay: itemToEdit.airingDay || 'Lunes',
                    guia: itemToEdit.guia || '',
                    comentarios: itemToEdit.comentarios || '',
                    ver: itemToEdit.ver || '',
                    imageFile: null,
                    imageUrl: itemToEdit.imageId || '', // We act as if imageId is the URL for the field
                    // Load reminder data
                    nextEpisodeDate: itemToEdit.nextEpisodeDate || '',
                    nextEpisodeTime: itemToEdit.nextEpisodeTime || '',
                    reminderEnabled: itemToEdit.reminderEnabled || false,
                    emailGuest: itemToEdit.emailGuest || '',
                    customMessage: itemToEdit.customMessage || '',
                    emailMinutes: itemToEdit.emailMinutes || 1440,
                    popupMinutes: itemToEdit.popupMinutes || 30
                });
            } else {
                setFormData({
                    title: '',
                    description: '',
                    categories: [],
                    status: 'sin_ver',
                    isAiring: false,
                    airingDay: 'Lunes',
                    guia: '',
                    comentarios: '',
                    ver: '',
                    imageFile: null,
                    imageUrl: '', // ID of drive file or URL
                    nextEpisodeDate: '',
                    nextEpisodeTime: '',
                    reminderEnabled: false,
                    emailGuest: '',
                    customMessage: '',
                    emailMinutes: 1440,
                    popupMinutes: 30
                });
            }
        }
    }, [isOpen, itemToEdit]);

    if (!isOpen) return null;

    const AVAILABLE_CATEGORIES = ['Serie', 'Película', 'Libro', 'Anime', 'OVA', 'Documental', 'Corto', 'Manga', 'Actividad', 'Restaurante', 'Otra'];

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const toggleCategory = (cat) => {
        setFormData(prev => {
            if (prev.categories.includes(cat)) {
                return { ...prev, categories: prev.categories.filter(c => c !== cat) };
            } else {
                return { ...prev, categories: [...prev.categories, cat] };
            }
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!formData.title) return alert('El título es obligatorio');

        setLoading(true);

        try {
            let imageId = formData.imageUrl; // Default to existing or whatever is in the field

            // Only upload if it looks like a NEW url (e.g. valid URL and different from what we had?)
            // Actually, simply: if it's a URL and NOT a drive ID (drive IDs usually don't have http)
            // But user might be pasting a new URL.
            // If itemToEdit && formData.imageUrl === itemToEdit.imageId, we didn't change it.
            // If it changed, we try to upload.

            const isNewImage = !itemToEdit || formData.imageUrl !== itemToEdit.imageId;

            if (formData.imageUrl && isNewImage && (formData.imageUrl.startsWith('http'))) {
                try {
                    const { uploadImage } = await import('../services/drive');
                    imageId = await uploadImage(formData.imageUrl);
                } catch (err) {
                    console.error("Error subiendo imagen a Drive:", err);
                    alert("No se pudo guardar la imagen en Drive. Se usará la URL directa.");
                    imageId = formData.imageUrl;
                }
            }

            // History Logic
            const now = new Date().toISOString();
            let history = itemToEdit ? (itemToEdit.history || []) : [];

            // If creating new
            if (!itemToEdit) {
                history = [{ date: now, status: formData.status, action: 'created' }];
            }
            // If editing and status changed
            else if (itemToEdit.status !== formData.status) {
                history = [...history, { date: now, status: formData.status, action: 'status_change' }];
            }

            let airingDay = formData.airingDay;
            if (formData.reminderEnabled && formData.nextEpisodeDate) {
                const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
                const dateParts = formData.nextEpisodeDate.split('-'); // YYYY-MM-DD
                const date = new Date(dateParts[0], dateParts[1] - 1, dateParts[2]);
                airingDay = days[date.getDay()];
            }

            const newItem = {
                id: itemToEdit ? itemToEdit.id : Date.now(), // Preserve ID if edit
                title: formData.title,
                description: formData.description,
                categories: formData.categories,
                status: formData.status,
                isAiring: formData.isAiring,
                airingDay: airingDay,
                guia: formData.guia,
                comentarios: formData.comentarios,
                ver: formData.ver,
                imageId: imageId,
                history: history,
                createdAt: itemToEdit ? itemToEdit.createdAt : now,
                order: itemToEdit ? itemToEdit.order : Date.now(),
                // Save reminder fields
                nextEpisodeDate: formData.nextEpisodeDate,
                nextEpisodeTime: formData.nextEpisodeTime,
                reminderEnabled: formData.reminderEnabled,
                emailGuest: formData.emailGuest,
                customMessage: formData.customMessage,
                emailMinutes: formData.emailMinutes,
                popupMinutes: formData.popupMinutes,
                calendarEventId: itemToEdit ? itemToEdit.calendarEventId : null // Preserve event ID if exists
            };

            await onSave(newItem);
            onClose();
        } catch (error) {
            console.error(error);
            alert('Error al guardar');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose}></div>

            <div className="relative bg-[#0f172a] border border-white/10 w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

                {/* Header */}
                <div className="p-6 border-b border-white/10 bg-gradient-to-r from-blue-900/20 to-purple-900/20 backdrop-blur-md">
                    <h2 className="text-2xl font-bold text-white">Agregar Nuevo</h2>
                    <p className="text-gray-400 text-sm">Añade contenido a tu colección</p>
                </div>

                {/* Form Scrollable */}
                <div className="p-6 overflow-y-auto custom-scrollbar flex-1">
                    <form onSubmit={handleSubmit} className="space-y-6">

                        {/* Título */}
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">Título</label>
                            <input
                                type="text"
                                name="title"
                                placeholder="Ej: Breaking Bad, One Piece..."
                                className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-medium text-lg placeholder:text-gray-600"
                                value={formData.title}
                                onChange={handleChange}
                            />
                        </div>

                        {/* Descripción */}
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">Descripción / Sinopsis</label>
                            <textarea
                                name="description"
                                rows="3"
                                placeholder="De qué trata..."
                                className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-blue-500 transition-all font-medium resize-none text-sm placeholder:text-gray-700"
                                value={formData.description}
                                onChange={handleChange}
                            />
                        </div>

                        {/* Categorías */}
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">Categorías</label>
                            <div className="flex flex-wrap gap-2">
                                {AVAILABLE_CATEGORIES.map(cat => (
                                    <button
                                        key={cat}
                                        type="button"
                                        onClick={() => toggleCategory(cat)}
                                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all duration-200 ${formData.categories.includes(cat)
                                            ? 'bg-blue-600 border-blue-500 text-white shadow-[0_0_10px_rgba(37,99,235,0.4)]'
                                            : 'bg-white/5 border-white/5 text-gray-400 hover:bg-white/10 hover:text-white'
                                            }`}
                                    >
                                        {cat}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Grid: Estado + Links */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {/* Columna 1: Estado */}
                            <div>
                                <label className="block text-sm font-medium text-gray-400 mb-2">Estado</label>
                                <select
                                    name="status"
                                    className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-blue-500"
                                    value={formData.status}
                                    onChange={handleChange}
                                >
                                    <option value="sin_ver">⚪ Sin ver</option>
                                    <option value="viendo">🔵 Viendo</option>
                                    <option value="en_espera">🟡 En espera</option>
                                    <option value="visto">🟢 Visto</option>
                                </select>

                                {formData.status === 'viendo' && (
                                    <div className="mt-4 bg-blue-500/10 border border-blue-500/20 rounded-xl p-3">
                                        <label className="flex items-center gap-3 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                className="w-4 h-4 rounded border-gray-600 text-blue-500 focus:ring-blue-500 bg-gray-700"
                                                checked={formData.isAiring || false}
                                                onChange={(e) => setFormData({ ...formData, isAiring: e.target.checked })}
                                            />
                                            <span className="text-sm font-medium text-blue-200">¿En emisión?</span>
                                        </label>

                                        {formData.isAiring && (<>
                                            {!formData.reminderEnabled && (
                                                <div className="mt-3">
                                                    <label className="block text-xs font-medium text-blue-300 mb-1">Día de Estreno</label>
                                                    <select
                                                        className="w-full bg-black/40 border border-blue-500/30 rounded-lg p-2 text-white text-sm outline-none focus:border-blue-400"
                                                        value={formData.airingDay || 'Lunes'}
                                                        onChange={(e) => setFormData({ ...formData, airingDay: e.target.value })}
                                                    >
                                                        {['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'].map(day => (
                                                            <option key={day} value={day}>{day}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}

                                            {/* Calendar Reminder Section */}
                                            <div className="mt-4 pt-4 border-t border-blue-500/30">
                                                <label className="flex items-center gap-3 cursor-pointer mb-3">
                                                    <input
                                                        type="checkbox"
                                                        className="w-4 h-4 rounded border-gray-600 text-green-500 focus:ring-green-500 bg-gray-700"
                                                        checked={formData.reminderEnabled || false}
                                                        onChange={(e) => setFormData({ ...formData, reminderEnabled: e.target.checked })}
                                                    />
                                                    <span className="text-sm font-bold text-green-300">📅 Activar Recordatorio Semanal</span>
                                                </label>

                                                {formData.reminderEnabled && (
                                                    <div className="space-y-3 pl-2 border-l-2 border-green-500/30 bg-black/20 p-3 rounded-r-lg animate-fadeIn">

                                                        {/* Fecha y Hora Próximo Episodio */}
                                                        <div className="flex gap-2">
                                                            <div className="flex-1">
                                                                <label className="block text-xs font-medium text-gray-400 mb-1">Fecha de Primero / Próximo Episodio</label>
                                                                <input
                                                                    type="date"
                                                                    className="w-full bg-black/40 border border-green-500/30 rounded-lg p-2 text-white text-sm outline-none focus:border-green-400"
                                                                    value={formData.nextEpisodeDate}
                                                                    onChange={(e) => setFormData({ ...formData, nextEpisodeDate: e.target.value })}
                                                                />
                                                            </div>
                                                            <div className="w-1/3">
                                                                <label className="block text-xs font-medium text-gray-400 mb-1">Hora (Opcional)</label>
                                                                <input
                                                                    type="time"
                                                                    className="w-full bg-black/40 border border-green-500/30 rounded-lg p-2 text-white text-sm outline-none focus:border-green-400"
                                                                    value={formData.nextEpisodeTime}
                                                                    onChange={(e) => setFormData({ ...formData, nextEpisodeTime: e.target.value })}
                                                                />
                                                            </div>
                                                        </div>

                                                        {/* Configuración de Tiempos */}
                                                        <div className="grid grid-cols-2 gap-3">
                                                            <div>
                                                                <label className="block text-xs font-medium text-gray-400 mb-1">⏰ Correo antes:</label>
                                                                <select
                                                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-xs outline-none focus:border-green-400"
                                                                    value={formData.emailMinutes}
                                                                    onChange={(e) => setFormData({ ...formData, emailMinutes: Number(e.target.value) })}
                                                                >
                                                                    <option value={10}>10 minutos</option>
                                                                    <option value={60}>1 hora</option>
                                                                    <option value={720}>12 horas</option>
                                                                    <option value={1440}>24 horas</option>
                                                                </select>
                                                            </div>
                                                            <div>
                                                                <label className="block text-xs font-medium text-gray-400 mb-1">📲 Notificación antes:</label>
                                                                <select
                                                                    className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-xs outline-none focus:border-green-400"
                                                                    value={formData.popupMinutes}
                                                                    onChange={(e) => setFormData({ ...formData, popupMinutes: Number(e.target.value) })}
                                                                >
                                                                    <option value={10}>10 minutos</option>
                                                                    <option value={30}>30 minutos</option>
                                                                    <option value={60}>1 hora</option>
                                                                </select>
                                                            </div>
                                                        </div>

                                                        {/* Invitado */}
                                                        <div>
                                                            <label className="block text-xs font-medium text-gray-400 mb-1">Invitar amigo (Email opcional)</label>
                                                            <input
                                                                type="email"
                                                                placeholder="amigo@gmail.com"
                                                                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-sm outline-none focus:border-green-400 placeholder:text-gray-600"
                                                                value={formData.emailGuest}
                                                                onChange={(e) => setFormData({ ...formData, emailGuest: e.target.value })}
                                                            />
                                                        </div>

                                                        {/* Mensaje Personalizado */}
                                                        <div>
                                                            <label className="block text-xs font-medium text-gray-400 mb-1">Mensaje Personalizado</label>
                                                            <textarea
                                                                rows="2"
                                                                placeholder="¡No olvidar las palomitas! 🍿"
                                                                className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-white text-sm outline-none focus:border-green-400 resize-none placeholder:text-gray-600"
                                                                value={formData.customMessage}
                                                                onChange={(e) => setFormData({ ...formData, customMessage: e.target.value })}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </>)}
                                    </div>
                                )}
                            </div>

                            {/* Columna 2: Links y Info */}
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">Link para Ver</label>
                                    <input
                                        type="url"
                                        name="ver"
                                        placeholder="https://..."
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-blue-500 transition-all font-medium text-sm placeholder:text-gray-700"
                                        value={formData.ver}
                                        onChange={handleChange}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-400 mb-2">Link Guía</label>
                                    <input
                                        type="url"
                                        name="guia"
                                        placeholder="https://..."
                                        className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-blue-500 transition-all font-medium text-sm placeholder:text-gray-700"
                                        value={formData.guia}
                                        onChange={handleChange}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Comentarios (Full Width) */}
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">Comentarios</label>
                            <textarea
                                name="comentarios"
                                rows="2"
                                placeholder="Notas personales..."
                                className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-white outline-none focus:border-blue-500 transition-all font-medium resize-none text-sm placeholder:text-gray-700"
                                value={formData.comentarios}
                                onChange={handleChange}
                            />
                        </div>

                        {/* Imagen URL */}
                        <div>
                            <label className="block text-sm font-medium text-gray-400 mb-2">Imagen de Portada (URL)</label>
                            <div className="p-4 border border-dashed border-white/10 rounded-xl bg-white/5 hover:bg-white/10 transition-colors text-center">
                                <input
                                    type="text"
                                    name="imageUrl"
                                    placeholder="https://ejemplo.com/imagen.jpg"
                                    className="w-full bg-transparent border-b border-gray-600 text-center text-white text-sm focus:border-blue-500 outline-none py-2 placeholder:text-gray-600"
                                    value={formData.imageUrl}
                                    onChange={handleChange}
                                />
                                <p className="text-xs text-gray-500 mt-2">Pega la URL de la imagen</p>
                            </div>
                        </div>

                        {/* Footer Buttons */}
                        <div className="flex gap-4 pt-4 border-t border-white/10">
                            <Button type="button" variant="secondary" onClick={onClose} disabled={loading} className="flex-1 bg-white/5 hover:bg-white/10 text-gray-300 py-3 border border-white/10 rounded-xl">
                                Cancelar
                            </Button>
                            <Button type="submit" disabled={loading} className="flex-1 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white font-bold py-3 shadow-[0_0_15px_rgba(37,99,235,0.4)] rounded-xl border-none">
                                {loading ? 'Guardando...' : 'Guardar Item'}
                            </Button>
                        </div>

                    </form>
                </div>
            </div>
        </div>
    );
}

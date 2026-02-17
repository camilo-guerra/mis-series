import { useState, useMemo } from 'react';
import { useDriveData } from './hooks/useDriveData';
import { ItemCard } from './components/ItemCard';
import { AddModal } from './components/AddModal';
import { ItemDetailModal } from './components/ItemDetailModal';
import { RestoreModal } from './components/RestoreModal';
import { Button, NavItem } from './components/ui';

function App() {
    const { user, data, loading, isProcessing, error, login, saveData, isInitialized, createBackupZip, deleteFileFromDrive } = useDriveData();
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isRestoreModalOpen, setIsRestoreModalOpen] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [statusFilter, setStatusFilter] = useState('todos'); // todos, viendo, en_espera, visto, sin_ver
    const [categoryFilter, setCategoryFilter] = useState('todos'); // Todas, Serie, Pelicula...
    const [search, setSearch] = useState('');
    const [itemToEdit, setItemToEdit] = useState(null);
    const [localProcessing, setLocalProcessing] = useState(false);

    const isBusy = isProcessing || localProcessing;

    const AVAILABLE_CATEGORIES = ['Serie', 'Película', 'Libro', 'Anime', 'OVA', 'Documental', 'Corto', 'Manga', 'Actividad', 'Restaurante', 'Otra'];

    // Filtrado y Ordenamiento Complejo
    const filteredData = useMemo(() => {
        if (!data) return [];

        let result = data.filter(item => {
            // 1. Filtro por Estado (Sidebar)
            const matchesStatus = statusFilter === 'todos' || item.status === statusFilter;

            // 2. Filtro por Categoría (Chips)
            const itemCategories = item.categories || (item.type ? [item.type] : []);
            const matchesCategory = categoryFilter.toLowerCase() === 'todos' ||
                itemCategories.some(cat => cat.toLowerCase() === categoryFilter.toLowerCase()) ||
                (item.type && item.type.toLowerCase() === categoryFilter.toLowerCase());

            // 3. Búsqueda
            const matchesSearch = item.title.toLowerCase().includes(search.toLowerCase());

            return matchesStatus && matchesCategory && matchesSearch;
        });

        // Ordenamiento Especial para "Viendo" (En emisión primero, ordenados por día)
        if (statusFilter === 'viendo') {
            const daysMap = { 'Domingo': 0, 'Lunes': 1, 'Martes': 2, 'Miércoles': 3, 'Jueves': 4, 'Viernes': 5, 'Sábado': 6 };
            const today = new Date().getDay(); // 0 (Domingo) - 6 (Sábado)

            result.sort((a, b) => {
                // Prioridad 1: En Emisión vs No
                if (a.isAiring && !b.isAiring) return -1;
                if (!a.isAiring && b.isAiring) return 1;

                // Prioridad 2: Si ambos están en emisión, ordenar por proximidad del día
                if (a.isAiring && b.isAiring) {
                    const dayA = daysMap[a.airingDay] ?? 7;
                    const dayB = daysMap[b.airingDay] ?? 7;

                    // Calcular días faltantes desde hoy (0 = hoy, 1 = mañana... 6 = ayer)
                    const diffA = (dayA - today + 7) % 7;
                    const diffB = (dayB - today + 7) % 7;

                    return diffA - diffB;
                }

                // Prioridad 3: Orden Manual (campo 'order')
                // Si no tienen orden, usar ID invertido como fallback
                const orderA = a.order !== undefined ? a.order : (Number.MAX_SAFE_INTEGER - a.id);
                const orderB = b.order !== undefined ? b.order : (Number.MAX_SAFE_INTEGER - b.id);

                return orderA - orderB;
            });
        } else if (statusFilter === 'visto') {
            // Ordenar por fecha de finalización (la última vez que se puso en 'visto')
            result.sort((a, b) => {
                const getLastVistoDate = (item) => {
                    if (item.history && item.history.length > 0) {
                        // Buscar la entrada más reciente con status 'visto'
                        const vistoEntries = item.history.filter(h => h.status === 'visto');
                        if (vistoEntries.length > 0) {
                            return new Date(vistoEntries[vistoEntries.length - 1].date).getTime();
                        }
                    }
                    // Fallback: usar createdAt o ID
                    return new Date(item.createdAt || 0).getTime();
                };

                const dateA = getLastVistoDate(a);
                const dateB = getLastVistoDate(b);

                return dateB - dateA; // Más reciente primero
            });
        } else {
            // Para otras vistas, orden por defecto (más recientes primero por ID/creación)
            result.sort((a, b) => b.id - a.id);
        }

        return result;
    }, [data, statusFilter, categoryFilter, search]);

    // Drag & Drop State
    const [draggedItem, setDraggedItem] = useState(null);

    const handleDragStart = (e, item) => {
        setDraggedItem(item);
        e.dataTransfer.effectAllowed = 'move';
        // Hacer semi-transparente la imagen fantasma si se pudiera, pero aquí solo seteamos state
    };

    const handleDragOver = (e) => {
        e.preventDefault(); // Necesario para permitir el drop
        e.dataTransfer.dropEffect = 'move';
    };

    const handleDrop = (e, targetItem) => {
        e.preventDefault();

        // Validaciones:
        // 1. Debe haber un item arrastrado
        // 2. No soltar sobre sí mismo
        // 3. Solo permitir reordenar en vista "Viendo" (donde está habilitado el Drag)
        // 4. No permitir reordenar items "En Emisión" (tienen orden fijo por fecha)
        if (!draggedItem || draggedItem.id === targetItem.id || statusFilter !== 'viendo') return;
        if (draggedItem.isAiring || targetItem.isAiring) return; // Bloquear si involucra items en emisión

        // Obtener la lista actual de items NO en emisión (que son los reordenables)
        // Usamos filteredData porque es lo que ve el usuario, pero necesitamos filtrar solo los "no airing"
        const nonAiringItems = filteredData.filter(i => !i.isAiring);

        const oldIndex = nonAiringItems.findIndex(i => i.id === draggedItem.id);
        const newIndex = nonAiringItems.findIndex(i => i.id === targetItem.id);

        if (oldIndex === -1 || newIndex === -1) return;

        // Crear nueva copia del array reordenado
        const newOrderList = [...nonAiringItems];
        newOrderList.splice(oldIndex, 1);
        newOrderList.splice(newIndex, 0, draggedItem);

        // Asignar nuevos índices 'order'
        const updates = {};
        newOrderList.forEach((item, index) => {
            updates[item.id] = index;
        });

        // Actualizar el estado global 'data'
        const newData = data.map(item => {
            if (updates[item.id] !== undefined) {
                return { ...item, order: updates[item.id] };
            }
            return item;
        });

        // Guardar
        saveData(newData);
        setDraggedItem(null);
    };

    const handleSaveItem = async (newItem) => {
        setLocalProcessing(true);
        try {
            // --- Google Calendar Integration ---
            // Condiciones para borrar evento existente:
            // 1. Tiene ID de evento Y
            // 2. (Ya no lo está viendo O ya no está en emisión O desactivó recordatorio)
            if (newItem.calendarEventId) {
                const shouldDelete = newItem.status !== 'viendo' || !newItem.isAiring || !newItem.reminderEnabled;

                if (shouldDelete) {
                    console.log("Eliminando evento de calendario (Condiciones de limpieza)...");
                    const { deleteEvent } = await import('./services/calendar');
                    await deleteEvent(newItem.calendarEventId);
                    newItem.calendarEventId = null; // Limpiar ID del item
                }
            }

            // Condiciones para crear/actualizar evento:
            // 1. Está viendo Y En Emisión Y Recordatorio Activo Y Tiene fecha próxima
            const shouldCreate = newItem.status === 'viendo' && newItem.isAiring && newItem.reminderEnabled && newItem.nextEpisodeDate;

            if (shouldCreate) {
                const { createRecurringEvent, deleteEvent } = await import('./services/calendar');

                // Si ya tiene ID (y no fue borrado arriba), significa que es una EDIT y debemos actualizar.
                // Estrategia: Borrar y Re-crear para manejar cambios complejos (recurrencia, horas, etc.)
                if (newItem.calendarEventId) {
                    console.log("Actualizando evento de calendario...");
                    await deleteEvent(newItem.calendarEventId);
                }

                console.log("Creando nuevo evento recurrente...");
                const eventId = await createRecurringEvent(
                    newItem,
                    newItem.nextEpisodeDate,
                    newItem.nextEpisodeTime,
                    newItem.emailGuest,
                    newItem.customMessage,
                    newItem.emailMinutes,
                    newItem.popupMinutes
                );
                newItem.calendarEventId = eventId;
            }
            // -----------------------------------

        } catch (error) {
            console.error("Calendar sync error:", error);
            alert("Hubo un problema con Google Calendar, pero guardaremos los cambios localmente.");
        }

        try {
            let newData;
            if (itemToEdit) {
                // Update existing
                newData = data.map(item => item.id === newItem.id ? newItem : item);
                if (selectedItem && selectedItem.id === newItem.id) {
                    setSelectedItem(newItem);
                }
            } else {
                // Create new
                newData = [newItem, ...(data || [])];
            }
            await saveData(newData);
            setIsModalOpen(false);
            setItemToEdit(null);
        } catch (err) {
            console.error("Error saving data:", err);
            alert("Error al guardar los datos en Drive.");
        } finally {
            setLocalProcessing(false);
        }
    };

    const handleDeleteItem = async (item) => {
        if (window.confirm(`¿Estás seguro de eliminar "${item.title}"?`)) {
            setLocalProcessing(true);
            try {
                // 1. Eliminar evento de calendario si existe
                if (item.calendarEventId) {
                    try {
                        const { deleteEvent } = await import('./services/calendar');
                        await deleteEvent(item.calendarEventId);
                    } catch (err) {
                        console.error("Error deleting calendar event:", err);
                    }
                }

                // 2. Optimistic update local data
                const newData = data.filter(i => i.id !== item.id);
                setSelectedItem(null);
                await saveData(newData);

                // 3. Background delete image if applicable
                if (item.imageId && !item.imageId.startsWith('http')) {
                    deleteFileFromDrive(item.imageId).catch(err => console.error("Error deleting image:", err));
                }
            } catch (err) {
                console.error("Delete operation failed:", err);
            } finally {
                setLocalProcessing(false);
            }
        }
    };

    const handleEditItem = (item) => {
        setItemToEdit(item);
        setIsModalOpen(true);
    };

    const handleLogout = () => {
        window.location.reload();
    };

    if (loading && !isInitialized) {
        return (
            <div className="min-h-screen bg-[#050510] flex items-center justify-center">
                <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="min-h-screen bg-[#050510] relative overflow-hidden flex items-center justify-center p-4">
                {/* Background Blobs */}
                <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-purple-600/20 rounded-full blur-[120px]"></div>
                <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-blue-600/20 rounded-full blur-[120px]"></div>

                <div className="relative z-10 text-center glass-panel p-12 rounded-2xl max-w-2xl w-full border border-white/10 shadow-2xl">
                    <h1 className="text-5xl md:text-7xl font-bold mb-6 tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
                        Mis Series
                    </h1>
                    <p className="text-xl text-gray-300 mb-10 leading-relaxed">
                        Tu universo de entretenimiento, sincronizado.<br />
                        <span className="text-sm text-gray-500 mt-2 block">Powered by Google Drive</span>
                    </p>
                    <Button onClick={login} className="text-xl py-4 px-12 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white w-full md:w-auto shadow-[0_0_30px_rgba(37,99,235,0.5)] transition-all hover:scale-105 font-bold rounded-xl whitespace-nowrap">
                        Entrar con Google
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen font-['Outfit'] text-white selection:bg-purple-500/30">

            {/* Sidebar */}
            <aside className="fixed left-0 top-0 bottom-0 w-20 md:w-64 bg-black/40 backdrop-blur-xl border-r border-white/5 z-50 flex flex-col items-center md:items-start py-8 transition-all duration-300">
                <div className="mb-10 px-0 md:px-8 w-full flex justify-center md:justify-start">
                    <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-purple-500 bg-clip-text text-transparent hidden md:block">
                        Mis Series
                    </h1>
                    <span className="text-3xl md:hidden">📺</span>
                </div>

                <nav className="w-full flex-1 space-y-2 px-2 md:px-4">
                    <NavItem active={statusFilter === 'todos'} icon="🏠" label="Explorar" onClick={() => setStatusFilter('todos')} />
                    <NavItem active={statusFilter === 'viendo'} icon="🔥" label="Viendo" onClick={() => setStatusFilter('viendo')} />
                    <NavItem active={statusFilter === 'en_espera'} icon="⏳" label="En espera" onClick={() => setStatusFilter('en_espera')} />
                    <NavItem active={statusFilter === 'sin_ver'} icon="🆕" label="Sin ver" onClick={() => setStatusFilter('sin_ver')} />
                    <NavItem active={statusFilter === 'visto'} icon="✅" label="Visto" onClick={() => setStatusFilter('visto')} />
                </nav>

                <div className="px-4 w-full mb-4">
                    <Button
                        onClick={handleLogout}
                        className="w-full justify-center bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/30 backdrop-blur-sm"
                    >
                        <span className="md:hidden">🚪</span>
                        <span className="hidden md:inline">Salir</span>
                    </Button>
                </div>

                {/* User Profile & Backup */}
                <div className="p-4 w-full mt-auto space-y-3">
                    <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 w-full justify-center md:justify-start">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-xs font-bold text-white shadow-lg shrink-0">
                            {user.name ? user.name.charAt(0) : 'U'}
                        </div>
                        <div className="hidden md:block overflow-hidden">
                            <p className="text-sm font-medium truncate w-24">{user.name || 'Usuario'}</p>
                            <p className="text-xs text-green-400">Conectado</p>
                        </div>
                    </div>

                    <div className="flex flex-col gap-2">
                        <Button
                            onClick={createBackupZip}
                            className="w-full justify-center text-xs bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/20"
                            title="Crear Backup"
                        >
                            <span className="md:hidden">💾</span>
                            <span className="hidden md:inline">Backup</span>
                        </Button>
                        <Button
                            onClick={() => setIsRestoreModalOpen(true)}
                            className="w-full justify-center text-xs bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 border border-purple-500/20"
                            title="Restaurar Backup"
                        >
                            <span className="md:hidden">♻️</span>
                            <span className="hidden md:inline">Restaurar</span>
                        </Button>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="pl-20 md:pl-64 min-h-screen relative transition-colors duration-300 pt-8 pb-12">

                <div className="p-6 md:p-12 relative z-10">

                    {/* Top Bar (Filters + Add Button) */}
                    <div className="sticky top-4 z-40 bg-[#0a0a0a]/60 backdrop-blur-xl p-4 rounded-2xl border border-white/5 shadow-2xl mb-8 flex flex-col md:flex-row gap-4 justify-between items-center transition-all duration-300 hover:bg-[#0a0a0a]/80">
                        <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 w-full md:w-auto scrollbar-hide">
                            {['Todos', ...AVAILABLE_CATEGORIES].map(cat => (
                                <button
                                    key={cat}
                                    onClick={() => setCategoryFilter(cat)}
                                    className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap border ${categoryFilter === cat
                                        ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.3)]'
                                        : 'bg-white/5 text-gray-400 border-transparent hover:bg-white/10 hover:text-white'
                                        }`}
                                >
                                    {cat}
                                </button>
                            ))}
                        </div>

                        <div className="flex items-center gap-4 w-full md:w-auto">
                            <div className="relative w-full md:w-64">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
                                <input
                                    type="text"
                                    placeholder="Buscar..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    className="w-full bg-black/40 border border-white/10 rounded-full py-2 pl-10 pr-4 text-sm text-white focus:border-blue-500/50 focus:bg-black/60 focus:ring-1 focus:ring-blue-500/50 outline-none transition-all placeholder:text-gray-600"
                                />
                            </div>

                            <Button
                                onClick={() => setIsModalOpen(true)}
                                className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-500 hover:to-purple-500 text-white rounded-xl p-2 md:px-6 md:py-2 flex items-center gap-2 shadow-[0_0_20px_rgba(59,130,246,0.5)] transition-all hover:scale-105 active:scale-95 border border-white/10"
                            >
                                <span className="text-xl font-bold leading-none">+</span>
                                <span className="hidden md:inline font-medium">Agregar</span>
                            </Button>
                        </div>
                    </div>

                    {/* Grid */}
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                        {filteredData.map((item) => (
                            <div
                                key={item.id}
                                draggable={statusFilter === 'viendo' && !item.isAiring}
                                onDragStart={(e) => handleDragStart(e, item)}
                                onDragOver={handleDragOver}
                                onDrop={(e) => handleDrop(e, item)}
                                className={`transition-all duration-300 ${draggedItem?.id === item.id ? 'opacity-50 scale-95' : ''
                                    }`}
                            >
                                <ItemCard
                                    item={item}
                                    onClick={() => setSelectedItem(item)}
                                    className={statusFilter === 'viendo' && !item.isAiring ? 'cursor-grab active:cursor-grabbing' : ''}
                                />
                            </div>
                        ))}
                    </div>

                    {filteredData.length === 0 && (
                        <div className="text-center py-20 text-gray-500">
                            <p className="text-xl mb-2">No hay resultados</p>
                            <p className="text-sm">Intenta ajustar los filtros o agrega nuevo contenido</p>
                        </div>
                    )}
                </div>
            </main>

            <AddModal
                isOpen={isModalOpen}
                onClose={() => {
                    setIsModalOpen(false);
                    setItemToEdit(null);
                }}
                onSave={handleSaveItem}
                itemToEdit={itemToEdit}
            />

            <RestoreModal
                isOpen={isRestoreModalOpen}
                onClose={() => setIsRestoreModalOpen(false)}
            />

            <ItemDetailModal
                item={selectedItem}
                isOpen={!!selectedItem}
                onClose={() => setSelectedItem(null)}
                onEdit={() => handleEditItem(selectedItem)}
                onDelete={() => handleDeleteItem(selectedItem)}
            />

            {/* Global Processing Loader */}
            {isBusy && (
                <div className="fixed inset-0 z-[200] flex flex-col items-center justify-center bg-black/60 backdrop-blur-md">
                    <div className="animate-spin rounded-full h-16 w-16 border-t-2 border-b-2 border-blue-500 mb-4"></div>
                    <p className="text-white font-medium animate-pulse text-lg">Procesando cambios...</p>
                </div>
            )}
        </div>
    );
}

export default App;

export function Badge({ status }) {
    const styles = {
        sin_ver: 'bg-gray-100 text-gray-800',
        viendo: 'bg-blue-100 text-blue-800',
        en_espera: 'bg-yellow-100 text-yellow-800',
        visto: 'bg-green-100 text-green-800',
    };

    const labels = {
        sin_ver: 'Sin ver',
        viendo: 'Viendo',
        en_espera: 'En espera',
        visto: 'Visto',
    };

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${styles[status] || styles.sin_ver}`}>
            {labels[status] || status}
        </span>
    );
}

export function Button({ children, onClick, variant = 'primary', className = '', ...props }) {
    const base = "inline-flex justify-center items-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 transition-colors duration-200";
    const variants = {
        primary: "text-white bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-500",
        secondary: "text-indigo-700 bg-indigo-100 hover:bg-indigo-200 focus:ring-indigo-500",
        danger: "text-white bg-red-600 hover:bg-red-700 focus:ring-red-500",
    };

    return (
        <button
            onClick={onClick}
            className={`${base} ${variants[variant]} ${className}`}
            {...props}
        >
            {children}
        </button>
    );
}

export function NavItem({ active, icon, label, onClick }) {
    return (
        <button
            onClick={onClick}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-300 relative group ${active
                    ? 'bg-gradient-to-r from-blue-600/20 to-purple-600/20 text-white border-l-4 border-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.3)]'
                    : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`}
        >
            <span className={`text-xl transition-transform duration-300 ${active ? 'scale-110 drop-shadow-[0_0_8px_rgba(59,130,246,0.8)]' : ''}`}>
                {icon}
            </span>
            <span className={`font-medium hidden md:block transition-all duration-300 ${active ? 'tracking-wider text-blue-200' : ''}`}>
                {label}
            </span>
            {active && (
                <div className="absolute inset-0 bg-blue-500/5 rounded-xl animate-pulse pointer-events-none"></div>
            )}
        </button>
    );
}

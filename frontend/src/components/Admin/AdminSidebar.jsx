import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, Video, LogOut, Settings, ShieldAlert, LifeBuoy, Mail, HardDrive, Sun, Moon, Share2, Award, Flag, MessagesSquare, FileCheck2, CreditCard } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useModal } from '../../context/ModalContext';

const AdminSidebar = ({ onClose }) => {
    const { logout } = useAuth();
    const { confirm } = useModal();
    const navigate = useNavigate();
    const [isDarkMode, setIsDarkMode] = useState(false);

    // Initialize dark mode from localStorage or system preference
    useEffect(() => {
        const isDark = localStorage.getItem('theme') === 'dark';
        setIsDarkMode(isDark);
        if (isDark) {
            document.documentElement.classList.add('dark');
        } else {
            document.documentElement.classList.remove('dark');
        }
    }, []);

    const toggleTheme = () => {
        if (isDarkMode) {
            document.documentElement.classList.remove('dark');
            localStorage.setItem('theme', 'light');
            setIsDarkMode(false);
        } else {
            document.documentElement.classList.add('dark');
            localStorage.setItem('theme', 'dark');
            setIsDarkMode(true);
        }
    };

    const handleLogout = async () => {
        const confirmed = await confirm({
            title: "Sign Out",
            message: "Are you sure you want to sign out of the Admin Portal?",
            confirmText: "Sign Out",
            type: "danger"
        });

        if (confirmed) {
            logout();
            navigate('/');
        }
    };

    const navItems = [
        { path: '/admin/dashboard', icon: <LayoutDashboard size={20} />, label: 'Overview' },
        { path: '/admin/billing', icon: <CreditCard size={20} className="text-amber-500" />, label: 'Paid Users & Coupons' },
        { path: '/admin/exams', icon: <FileCheck2 size={20} className="text-emerald-500" />, label: 'Exams & Questions' },
        { path: '/admin/reports', icon: <Flag size={20} className="text-red-500" />, label: 'Moderation & Reports' },
        { path: '/admin/groups', icon: <MessagesSquare size={20} className="text-indigo-500" />, label: 'Groups & Communities' },
        { path: '/admin/certificates', icon: <Award size={20} />, label: 'Certificates' },
        { path: '/admin/referrals', icon: <Share2 size={20} />, label: 'Referrals & Ambassadors' },
        { path: '/admin/users', icon: <Users size={20} />, label: 'Manage Users' },
        { path: '/admin/content', icon: <Video size={20} />, label: 'Content Audit' },
        { path: '/admin/support', icon: <LifeBuoy size={20} />, label: 'Support Tickets' },
        { path: '/admin/inbox', icon: <Mail size={20} />, label: 'Communication Center' },
        { path: '/admin/apps', icon: <HardDrive size={20} />, label: 'App Releases' },
    ];

    return (
        <div className="flex flex-col h-full bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300">
            {/* Logo Area */}
            <div className="p-6 border-b border-orange-100 dark:border-gray-700 flex items-center justify-between">
                <div className="flex items-center gap-3 text-gray-900 dark:text-white font-bold text-xl tracking-tight">
                    <div className="w-8 h-8 rounded-lg bg-orange-500 flex items-center justify-center shadow-lg shadow-orange-500/20">
                        <ShieldAlert size={18} className="text-white" />
                    </div>
                    <span>System Admin</span>
                </div>
                {/* Mobile Close Button */}
                <button onClick={onClose} className="lg:hidden p-2 text-gray-500 hover:text-orange-500 dark:text-gray-400 dark:hover:text-orange-400 rounded-lg hover:bg-orange-500/5 dark:hover:bg-orange-500/10 transition-colors">
                    &times;
                </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 py-6 px-4 space-y-2 overflow-y-auto">
                <div className="text-xs font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-4 px-3">Management</div>
                {navItems.map((item) => (
                    <NavLink
                        key={item.path}
                        to={item.path}
                        onClick={onClose}
                        className={({ isActive }) => `flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 font-medium ${isActive
                            ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 font-semibold'
                            : 'text-gray-700 dark:text-gray-300 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-orange-500/5 dark:hover:bg-orange-500/10'
                            }`}
                    >
                        {item.icon}
                        <span>{item.label}</span>
                    </NavLink>
                ))}
            </nav>

            {/* Footer Actions */}
            <div className="p-4 border-t border-orange-100 dark:border-gray-700 space-y-2">
                <button
                    onClick={toggleTheme}
                    className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 dark:text-gray-300 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-orange-500/5 dark:hover:bg-orange-500/10 rounded-xl transition-colors font-medium"
                >
                    {isDarkMode ? <Sun size={20} className="text-amber-500" /> : <Moon size={20} className="text-indigo-600" />}
                    <span>{isDarkMode ? 'Light Mode' : 'Dark Mode'}</span>
                </button>
                <button
                    onClick={() => navigate('/dashboard')}
                    className="w-full flex items-center gap-3 px-4 py-3 text-gray-700 dark:text-gray-300 hover:text-orange-500 dark:hover:text-orange-400 hover:bg-orange-500/5 dark:hover:bg-orange-500/10 rounded-xl transition-colors font-medium"
                >
                    <Settings size={20} />
                    <span>User Portal</span>
                </button>
                <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-3 text-red-600 hover:text-white hover:bg-red-500/10 rounded-xl transition-colors font-medium"
                >
                    <LogOut size={20} />
                    <span>Sign Out</span>
                </button>
            </div>
        </div>
    );
};

export default AdminSidebar;

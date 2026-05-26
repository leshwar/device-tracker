import { Plus, Menu, Cpu, Moon, Sun, MessageSquare } from 'lucide-react';

export default function Header({ onAddDevice, onToggleSidebar, dark, onToggleDark, onOpenChat }) {
  return (
    <header className="bg-white dark:bg-[#1a1d2e] border-b border-gray-200 dark:border-gray-700/50 px-3 md:px-5 lg:px-6 py-2.5 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-2">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
        >
          <Menu size={18} className="text-gray-600 dark:text-gray-300" />
        </button>
        <div className="flex items-center gap-1.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
            <Cpu size={15} className="text-white" />
          </div>
          <h1 className="text-base md:text-lg font-bold text-gray-900 dark:text-white">
            Device<span className="gradient-text">Tracker</span>
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          onClick={onOpenChat}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors relative group"
          title="Ask AI about your devices"
        >
          <MessageSquare size={16} className="text-primary-500" />
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-400 rounded-full border-2 border-white dark:border-[#1a1d2e]" />
        </button>

        <button
          onClick={onToggleDark}
          className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
          title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {dark ? (
            <Sun size={16} className="text-amber-400" />
          ) : (
            <Moon size={16} className="text-gray-500" />
          )}
        </button>

        <button
          onClick={onAddDevice}
          className="flex items-center gap-1.5 bg-gradient-to-r from-primary-600 to-primary-700 text-white
                     px-3 py-2 rounded-lg text-xs font-semibold hover:from-primary-700 hover:to-primary-800
                     transition-all shadow-sm shadow-primary-200 dark:shadow-primary-900/30
                     active:scale-[0.98]"
        >
          <Plus size={15} />
          <span className="hidden sm:inline">Add Device</span>
        </button>
      </div>
    </header>
  );
}

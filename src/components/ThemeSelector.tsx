import React from 'react';
import { Eye, Moon, Sun } from 'lucide-react';
import { useInventory } from '../context/InventoryContext';
import { ThemeMode } from '../types/inventory';

interface ThemeSelectorProps {
  compact?: boolean;
}

export const ThemeSelector: React.FC<ThemeSelectorProps> = ({ compact = false }) => {
  const { themeMode, setThemeMode } = useInventory();

  const themes: Array<{
    id: ThemeMode;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    title: string;
  }> = [
    {
      id: 'dark',
      label: 'Oscuro',
      shortLabel: 'Oscuro',
      icon: <Moon className="w-3.5 h-3.5" />,
      title: 'Modo Oscuro: Contraste clásico nocturno (Slate)',
    },
    {
      id: 'soft',
      label: 'Suave',
      shortLabel: 'Suave',
      icon: <Eye className="w-3.5 h-3.5" />,
      title: 'Pantalla Suave: Tono cálido anti-fatiga, ideal para jornadas largas',
    },
    {
      id: 'light',
      label: 'Blanco',
      shortLabel: 'Blanco',
      icon: <Sun className="w-3.5 h-3.5" />,
      title: 'Modo Blanco: Luminoso, limpio y con máxima claridad',
    },
  ];

  if (compact) {
    return (
      <div className="inline-flex items-center p-1 bg-slate-950/80 border border-slate-800 rounded-xl shadow-inner gap-1">
        {themes.map((t) => {
          const isActive = themeMode === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setThemeMode(t.id)}
              title={t.title}
              className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              {t.icon}
              <span className="hidden sm:inline">{t.shortLabel}</span>
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="flex items-center p-1 bg-slate-950 border border-slate-800 rounded-xl gap-1">
      {themes.map((t) => {
        const isActive = themeMode === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => setThemeMode(t.id)}
            title={t.title}
            className={`flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-medium transition-all cursor-pointer flex-1 ${
              isActive
                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/40 shadow-xs font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
};

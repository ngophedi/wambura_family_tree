import { useState, useRef, useEffect } from 'react';
import {
  Search,
  Plus,
  X,
  GitBranch,
  Users,
  Layers,
  Sun,
  Moon,
  LogIn,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type { Person, Theme, UserRole } from '../types';

interface HeaderProps {
  people: Person[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  searchResults: Person[];
  onSearchResultClick: (id: string) => void;
  onAddPerson: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  userEmail: string | null;
  userRole: UserRole | null;
  canEdit: boolean;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export default function Header(props: HeaderProps) {
  const {
    people,
    searchQuery,
    onSearchChange,
    searchResults,
    onSearchResultClick,
    onAddPerson,
    theme,
    onToggleTheme,
    userEmail,
    userRole,
    canEdit,
    onOpenAuth,
    onSignOut,
  } = props;

  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const generations = (() => {
    if (people.length === 0) return 0;
    const levels = new Map<string, number>();
    const getP = (id: string) => people.find((p) => p.id === id);

    const computeLevel = (id: string, visited: Set<string>): number => {
      if (levels.has(id)) return levels.get(id)!;
      if (visited.has(id)) return 0;
      visited.add(id);
      const p = getP(id);
      if (!p || !p.parents || p.parents.length === 0) {
        levels.set(id, 0);
        return 0;
      }
      const maxParent = Math.max(...p.parents.map((pid) => computeLevel(pid, visited)));
      const lvl = maxParent + 1;
      levels.set(id, lvl);
      return lvl;
    };

    people.forEach((p) => computeLevel(p.id, new Set()));
    return Math.max(...Array.from(levels.values())) + 1;
  })();

  return (
    <header className="absolute top-0 left-0 right-0 z-30 glass-panel border-b border-slate-200/80 dark:border-slate-700/50 transition-colors duration-200">
      <div className="flex items-center justify-between px-4 py-3 gap-4">
        {/* Logo */}
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-sky-500/30">
            <GitBranch className="w-5 h-5 text-white" strokeWidth={2.5} />
          </div>
          <div className="hidden sm:block">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              Wambura Family Tree
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Heritage &amp; Lineage</p>
          </div>
        </div>

        {/* Search */}
        <div ref={searchRef} className="relative flex-1 max-w-md">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="family-search"
              name="family-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              placeholder="Search family members..."
              className="w-full pl-10 pr-4 py-2 bg-slate-100/80 dark:bg-slate-800/60 text-sm text-slate-900 dark:text-white rounded-lg border border-slate-200 dark:border-slate-700/50 focus:border-sky-500/50 focus:ring-1 focus:ring-sky-500/30 outline-none transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {searchFocused && searchResults.length > 0 && (
            <div className="absolute top-full mt-2 left-0 right-0 glass-panel-light rounded-lg shadow-2xl overflow-hidden max-h-72 overflow-y-auto animate-fade-in">
              {searchResults.map((p) => (
                <button
                  key={p.id}
                  onClick={() => {
                    onSearchResultClick(p.id);
                    setSearchFocused(false);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors text-left"
                >
                  {p.avatarUrl ? (
                    <img
                      src={p.avatarUrl}
                      alt={`${p.firstName} ${p.lastName}`}
                      className="w-8 h-8 rounded-full object-cover flex-shrink-0 border border-slate-200 dark:border-slate-700"
                    />
                  ) : (
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                      style={{ background: p.gender === 'female' ? '#ec4899' : p.gender === 'male' ? '#0ea5e9' : '#a855f7' }}
                    >
                      {p.firstName[0]}
                      {p.lastName[0]}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm text-slate-900 dark:text-white font-medium truncate">
                      {p.firstName} {p.lastName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{p.birthDate || 'Unknown birth'}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Stats */}
        <div className="hidden md:flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Users className="w-4 h-4 text-sky-500 dark:text-sky-400" />
            <span className="font-semibold text-slate-900 dark:text-white">{people.length}</span>
            <span className="text-slate-500">members</span>
          </div>
          <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <Layers className="w-4 h-4 text-cyan-500 dark:text-cyan-400" />
            <span className="font-semibold text-slate-900 dark:text-white">{generations}</span>
            <span className="text-slate-500">generations</span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-9 h-9 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-700/70 border border-slate-200 dark:border-slate-700/50 text-slate-700 dark:text-amber-400 flex items-center justify-center transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {canEdit && (
            <button
              onClick={onAddPerson}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gradient-to-r from-sky-500 to-cyan-400 text-white text-sm font-semibold hover:shadow-lg hover:shadow-sky-500/30 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add Person</span>
            </button>
          )}

          {userEmail ? (
            <div className="flex items-center gap-1.5">
              <div
                className="hidden lg:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/50 text-xs text-slate-700 dark:text-slate-300"
                title={`${userEmail} (${userRole ?? 'viewer'})`}
              >
                {canEdit && <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />}
                <span className="max-w-[140px] truncate">{userEmail}</span>
                {userRole && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 capitalize font-medium">
                    {userRole}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-700/70 border border-slate-200 dark:border-slate-700/50 text-slate-700 dark:text-slate-300 text-sm font-medium transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700/50 text-white text-sm font-medium transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span className="hidden sm:inline">Sign In</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

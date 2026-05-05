'use client';
export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  LayoutDashboard, Calendar as CalendarIcon, CheckSquare, FileText, Target, Timer,
  BarChart3, Settings as SettingsIcon, Plus, X, Check, Trash2, Edit2, ChevronLeft,
  ChevronRight, Search, Clock, Flag, Menu, Moon, Sun, Copy, RefreshCw, Play, Pause,
  SkipForward, TrendingUp, Zap, Flame, AlertCircle, Download, Upload, Key, Info,
  Circle, CheckCircle2, ArrowRight, Coffee, Sparkles, Activity, ListTodo, Tag as TagIcon
} from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

// ============================================================================
// SUPABASE — lazy singleton, never created during server-side build
// ============================================================================
let _supabase = null;
function getSupabase() {
  if (_supabase) return _supabase;
  if (typeof window === 'undefined') return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  _supabase = createClient(url, key);
  return _supabase;
}

// ============================================================================
// FONTS — loaded once into document head. Avoids the Inter/Roboto default.
// ============================================================================
const FONT_LINK_ID = 'dashboard-fonts-link';
function ensureFonts() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(FONT_LINK_ID)) return;
  const preconnect1 = document.createElement('link');
  preconnect1.rel = 'preconnect';
  preconnect1.href = 'https://fonts.googleapis.com';
  document.head.appendChild(preconnect1);
  const preconnect2 = document.createElement('link');
  preconnect2.rel = 'preconnect';
  preconnect2.href = 'https://fonts.gstatic.com';
  preconnect2.crossOrigin = 'anonymous';
  document.head.appendChild(preconnect2);
  const link = document.createElement('link');
  link.id = FONT_LINK_ID;
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..700;1,9..144,300..500&family=Geist:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap';
  document.head.appendChild(link);
}

// ============================================================================
// UTILITIES
// ============================================================================
const uuid = () => {
  // RFC4122-ish v4; works without crypto.randomUUID fallback
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const pad = n => String(n).padStart(2, '0');
const toDateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromDateKey = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

const isSameDay = (a, b) => toDateKey(a) === toDateKey(b);
const isToday = d => isSameDay(d, new Date());

const formatTime = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const formatDateLong = d => d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const formatDateShort = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
const formatRelative = iso => {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const diffMs = d - now;
  const diffDays = Math.round(diffMs / 86400000);
  if (isSameDay(d, now)) return 'Today';
  if (diffDays === 1) return 'Tomorrow';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays > 1 && diffDays <= 7) return `In ${diffDays} days`;
  if (diffDays < -1 && diffDays >= -7) return `${-diffDays} days ago`;
  return formatDateShort(d);
};

const startOfWeek = (d, weekStart = 1) => {
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const day = x.getDay();
  const diff = (day - weekStart + 7) % 7;
  x.setDate(x.getDate() - diff);
  return x;
};
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

const minutesToHMS = s => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${pad(m)}:${pad(sec)}`;
};

// ============================================================================
// STORAGE LAYER — routes shared keys (u:{syncKey}:{bucket}) to Supabase,
// everything else to localStorage.
// ============================================================================
const parseSharedKey = (key) => {
  const m = key.match(/^u:([^:]+):(.+)$/);
  return m ? { syncKey: m[1], bucket: m[2] } : null;
};

const storage = {
  async get(key, shared = false) {
    if (!shared) {
      if (typeof localStorage === 'undefined') return null;
      const v = localStorage.getItem(key);
      return v !== null ? { key, value: v, shared: false } : null;
    }
    const parsed = parseSharedKey(key);
    if (!parsed) return null;
    const sb = getSupabase();
    if (!sb) return null;
    const { data, error } = await sb
      .from('kv')
      .select('value')
      .eq('sync_key', parsed.syncKey)
      .eq('bucket', parsed.bucket)
      .maybeSingle();
    if (error || !data) return null;
    return { key, value: data.value, shared: true };
  },

  async set(key, value, shared = false) {
    if (!shared) {
      if (typeof localStorage === 'undefined') return null;
      localStorage.setItem(key, value);
      return { key, value, shared: false };
    }
    const parsed = parseSharedKey(key);
    if (!parsed) return null;
    const sb = getSupabase();
    if (!sb) return null;
    const { error } = await sb
      .from('kv')
      .upsert({
        sync_key: parsed.syncKey,
        bucket: parsed.bucket,
        value,
        updated_at: new Date().toISOString(),
      });
    if (error) { console.error('storage.set error', error); return null; }
    return { key, value, shared: true };
  },

  async delete(key, shared = false) {
    if (!shared) {
      if (typeof localStorage === 'undefined') return null;
      localStorage.removeItem(key);
      return { key, deleted: true, shared: false };
    }
    const parsed = parseSharedKey(key);
    if (!parsed) return null;
    const sb = getSupabase();
    if (!sb) return null;
    const { error } = await sb
      .from('kv')
      .delete()
      .eq('sync_key', parsed.syncKey)
      .eq('bucket', parsed.bucket);
    return { key, deleted: !error, shared: true };
  },

  async list(prefix = '', shared = false) {
    if (!shared) {
      if (typeof localStorage === 'undefined') return { keys: [], prefix, shared: false };
      const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix));
      return { keys, prefix, shared: false };
    }
    const m = prefix.match(/^u:([^:]+):$/);
    if (!m) return { keys: [], prefix, shared: true };
    const syncKey = m[1];
    const sb = getSupabase();
    if (!sb) return { keys: [], prefix, shared: true };
    const { data, error } = await sb
      .from('kv')
      .select('bucket')
      .eq('sync_key', syncKey);
    if (error || !data) return { keys: [], prefix, shared: true };
    return {
      keys: data.map(row => `u:${syncKey}:${row.bucket}`),
      prefix,
      shared: true,
    };
  },
};

const safeGet = async (key, shared) => { try { return await storage.get(key, shared); } catch { return null; } };
const loadJSON = async (key, shared, fallback) => {
  const r = await safeGet(key, shared);
  if (!r || !r.value) return fallback;
  try { return JSON.parse(r.value); } catch { return fallback; }
};
const saveJSON = (key, shared, val) => storage.set(key, JSON.stringify(val), shared);

// ============================================================================
// SYNC KEY HOOK — single source of anonymous identity
// ============================================================================
const SYNC_KEY_LOCAL = 'dashboard:active_sync_key';

function useSyncKey() {
  const [syncKey, setSyncKey] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const existing = await safeGet(SYNC_KEY_LOCAL, false);
      if (existing && existing.value) {
        setSyncKey(existing.value);
      } else {
        const fresh = uuid();
        await storage.set(SYNC_KEY_LOCAL, fresh, false);
        setSyncKey(fresh);
      }
      setReady(true);
    })();
  }, []);

  const changeSyncKey = useCallback(async (newKey) => {
    const cleaned = String(newKey || '').trim();
    if (!cleaned) return;
    await storage.set(SYNC_KEY_LOCAL, cleaned, false);
    setSyncKey(cleaned);
  }, []);

  return { syncKey, ready, changeSyncKey };
}

// ============================================================================
// usePersistentState — state that auto-persists to shared storage under sync key
// ============================================================================
function usePersistentState(dataKey, defaultValue, syncKey) {
  const [value, setValue] = useState(defaultValue);
  const [loaded, setLoaded] = useState(false);
  const saveTimerRef = useRef(null);
  const skippedInitialSaveRef = useRef(false);

  // Load whenever syncKey changes
  useEffect(() => {
    if (!syncKey) return;
    let active = true;
    setLoaded(false);
    skippedInitialSaveRef.current = false;
    (async () => {
      const loadedVal = await loadJSON(`u:${syncKey}:${dataKey}`, true, defaultValue);
      if (!active) return;
      setValue(loadedVal);
      setLoaded(true);
    })();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncKey, dataKey]);

  // Debounced save — don't save on the first post-load render
  useEffect(() => {
    if (!syncKey || !loaded) return;
    if (!skippedInitialSaveRef.current) { skippedInitialSaveRef.current = true; return; }
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveJSON(`u:${syncKey}:${dataKey}`, true, value).catch(() => {});
    }, 400);
    return () => { if (saveTimerRef.current) clearTimeout(saveTimerRef.current); };
  }, [value, syncKey, dataKey, loaded]);

  return [value, setValue, loaded];
}

// ============================================================================
// THEME
// ============================================================================
const THEMES = {
  dark: {
    name: 'dark',
    bg: 'bg-stone-950',
    bgElev: 'bg-stone-900',
    bgElev2: 'bg-stone-800',
    border: 'border-stone-800',
    borderStrong: 'border-stone-700',
    text: 'text-stone-100',
    textMuted: 'text-stone-400',
    textDim: 'text-stone-500',
    accent: 'text-amber-400',
    accentBg: 'bg-amber-500',
    accentBgHover: 'hover:bg-amber-400',
    accentText: 'text-stone-950',
    accentSoft: 'bg-amber-500/10',
    success: 'text-emerald-400',
    successBg: 'bg-emerald-500/10',
    danger: 'text-rose-400',
    dangerBg: 'bg-rose-500/10',
    warning: 'text-amber-400',
    input: 'bg-stone-950 border-stone-800 focus:border-amber-500',
    ring: 'focus:ring-amber-500/30',
    placeholder: 'placeholder:text-stone-500',
  },
  light: {
    name: 'light',
    bg: 'bg-stone-50',
    bgElev: 'bg-white',
    bgElev2: 'bg-stone-100',
    border: 'border-stone-200',
    borderStrong: 'border-stone-300',
    text: 'text-stone-900',
    textMuted: 'text-stone-600',
    textDim: 'text-stone-400',
    accent: 'text-amber-700',
    accentBg: 'bg-amber-600',
    accentBgHover: 'hover:bg-amber-500',
    accentText: 'text-white',
    accentSoft: 'bg-amber-500/10',
    success: 'text-emerald-700',
    successBg: 'bg-emerald-500/10',
    danger: 'text-rose-700',
    dangerBg: 'bg-rose-500/10',
    warning: 'text-amber-700',
    input: 'bg-white border-stone-200 focus:border-amber-600',
    ring: 'focus:ring-amber-500/30',
    placeholder: 'placeholder:text-stone-400',
  },
};

// ============================================================================
// DEFAULT SETTINGS
// ============================================================================
const DEFAULT_SETTINGS = {
  theme: 'dark',
  pomodoroWork: 25,
  pomodoroShort: 5,
  pomodoroLong: 15,
  pomodoroSessionsBeforeLong: 4,
  weekStart: 1, // Monday
};

const EVENT_COLORS = [
  { name: 'Amber', hex: '#d4a14a' },
  { name: 'Sage', hex: '#7fb069' },
  { name: 'Clay', hex: '#d87a6a' },
  { name: 'Slate', hex: '#8896a6' },
  { name: 'Violet', hex: '#a689c2' },
  { name: 'Teal', hex: '#6bb3a9' },
];

const PRIORITY_META = {
  high: { label: 'High', color: '#d87a6a' },
  medium: { label: 'Medium', color: '#d4a14a' },
  low: { label: 'Low', color: '#8896a6' },
};

// ============================================================================
// SMALL UI PRIMITIVES
// ============================================================================
function Button({ children, onClick, variant = 'ghost', size = 'md', className = '', theme, type = 'button', disabled, title }) {
  const sizes = { sm: 'px-2.5 py-1 text-xs', md: 'px-3.5 py-2 text-sm', lg: 'px-5 py-2.5 text-base' };
  const variants = {
    primary: `${theme.accentBg} ${theme.accentText} font-medium ${theme.accentBgHover}`,
    ghost: `${theme.text} ${theme.bgElev2} hover:${theme.bgElev2} border ${theme.border} hover:${theme.borderStrong}`,
    subtle: `${theme.textMuted} hover:${theme.text}`,
    danger: `${theme.danger} ${theme.dangerBg} hover:opacity-80`,
  };
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1.5 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${sizes[size]} ${variants[variant]} ${className}`}
    >
      {children}
    </button>
  );
}

function Input({ value, onChange, placeholder, theme, className = '', type = 'text', autoFocus, onKeyDown }) {
  return (
    <input
      type={type}
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      autoFocus={autoFocus}
      className={`w-full rounded-md border px-3 py-2 text-sm outline-none transition-colors focus:ring-2 ${theme.input} ${theme.text} ${theme.ring} placeholder:${theme.textDim.replace('text-', 'text-')} ${className}`}
    />
  );
}

function Textarea({ value, onChange, placeholder, theme, className = '', rows = 4, autoFocus }) {
  return (
    <textarea
      value={value ?? ''}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      autoFocus={autoFocus}
      className={`w-full rounded-md border px-3 py-2 text-sm outline-none transition-colors focus:ring-2 ${theme.input} ${theme.text} ${theme.ring} resize-none ${className}`}
    />
  );
}

function Modal({ open, onClose, children, theme, title, widthClass = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return;
    const onEsc = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className={`relative w-full ${widthClass} rounded-xl border ${theme.border} ${theme.bgElev} shadow-2xl`}>
        <div className={`flex items-center justify-between border-b ${theme.border} px-5 py-3.5`}>
          <h3 className={`${theme.text} font-serif text-lg`}>{title}</h3>
          <button onClick={onClose} className={`${theme.textMuted} hover:${theme.text} rounded p-1`}>
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, action, theme }) {
  return (
    <div className={`flex flex-col items-center justify-center py-16 px-6 text-center ${theme.textMuted}`}>
      <div className={`mb-4 rounded-full border ${theme.border} ${theme.bgElev2} p-4`}>
        <Icon size={28} className={theme.textDim} />
      </div>
      <h3 className={`${theme.text} font-serif text-lg mb-1.5`}>{title}</h3>
      <p className="text-sm max-w-xs mb-5">{description}</p>
      {action}
    </div>
  );
}

function Toast({ toast, theme }) {
  if (!toast) return null;
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] animate-[fadein_0.15s_ease-out]">
      <div className={`${theme.bgElev2} ${theme.text} border ${theme.borderStrong} rounded-lg shadow-lg px-4 py-2.5 text-sm flex items-center gap-2`}>
        {toast.type === 'success' && <Check size={16} className={theme.success} />}
        {toast.type === 'error' && <AlertCircle size={16} className={theme.danger} />}
        {toast.type === 'info' && <Info size={16} className={theme.accent} />}
        {toast.message}
      </div>
    </div>
  );
}

// ============================================================================
// NAVIGATION
// ============================================================================
const NAV_ITEMS = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
  { id: 'calendar', label: 'Calendar', icon: CalendarIcon },
  { id: 'tasks', label: 'Tasks', icon: CheckSquare },
  { id: 'notes', label: 'Notes', icon: FileText },
  { id: 'habits', label: 'Habits', icon: Target },
  { id: 'focus', label: 'Focus', icon: Timer },
  { id: 'insights', label: 'Insights', icon: BarChart3 },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

function Sidebar({ active, setActive, theme, onToggleTheme }) {
  return (
    <aside className={`hidden md:flex flex-col w-60 shrink-0 border-r ${theme.border} ${theme.bg}`}>
      <div className={`px-5 py-6 border-b ${theme.border}`}>
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-md ${theme.accentBg} flex items-center justify-center`}>
            <Sparkles size={16} className={theme.accentText} />
          </div>
          <div>
            <div className={`${theme.text} font-serif text-lg leading-none`}>Atelier</div>
            <div className={`${theme.textDim} text-[10px] tracking-widest uppercase mt-0.5`}>Daily Instrument</div>
          </div>
        </div>
      </div>
      <nav className="flex-1 p-3">
        {NAV_ITEMS.map(item => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors mb-0.5 ${
                isActive
                  ? `${theme.accentSoft} ${theme.accent} font-medium`
                  : `${theme.textMuted} hover:${theme.text} hover:${theme.bgElev2}`
              }`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      <div className={`p-3 border-t ${theme.border}`}>
        <button
          onClick={onToggleTheme}
          className={`w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm ${theme.textMuted} hover:${theme.text} hover:${theme.bgElev2} transition-colors`}
        >
          {theme.name === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          <span>{theme.name === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </button>
      </div>
    </aside>
  );
}

function BottomNav({ active, setActive, theme }) {
  const shown = NAV_ITEMS.slice(0, 5);
  return (
    <nav className={`md:hidden fixed bottom-0 inset-x-0 z-40 border-t ${theme.border} ${theme.bg}`}>
      <div className="grid grid-cols-5">
        {shown.map(item => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              className={`flex flex-col items-center gap-0.5 py-2.5 ${
                isActive ? theme.accent : theme.textMuted
              }`}
            >
              <Icon size={18} />
              <span className="text-[10px]">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

function MobileTopbar({ active, theme, onOpenMenu }) {
  const item = NAV_ITEMS.find(n => n.id === active);
  return (
    <header className={`md:hidden flex items-center justify-between border-b ${theme.border} ${theme.bg} px-4 py-3 sticky top-0 z-30`}>
      <div className="flex items-center gap-2">
        <div className={`w-7 h-7 rounded-md ${theme.accentBg} flex items-center justify-center`}>
          <Sparkles size={14} className={theme.accentText} />
        </div>
        <span className={`font-serif ${theme.text} text-lg`}>{item?.label ?? 'Atelier'}</span>
      </div>
      <button onClick={onOpenMenu} className={`${theme.textMuted} p-2`}>
        <Menu size={18} />
      </button>
    </header>
  );
}

function MobileMenu({ open, onClose, active, setActive, theme, onToggleTheme }) {
  if (!open) return null;
  return (
    <div className="md:hidden fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={`absolute right-0 top-0 bottom-0 w-64 ${theme.bg} border-l ${theme.border} p-4`}>
        <div className="flex items-center justify-between mb-6">
          <span className={`font-serif ${theme.text} text-lg`}>Menu</span>
          <button onClick={onClose} className={theme.textMuted}><X size={18} /></button>
        </div>
        {NAV_ITEMS.map(item => {
          const Icon = item.icon;
          const isActive = active === item.id;
          return (
            <button
              key={item.id}
              onClick={() => { setActive(item.id); onClose(); }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm mb-1 ${
                isActive ? `${theme.accentSoft} ${theme.accent}` : `${theme.textMuted} hover:${theme.bgElev2}`
              }`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
        <div className={`mt-4 pt-4 border-t ${theme.border}`}>
          <button
            onClick={onToggleTheme}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm ${theme.textMuted}`}
          >
            {theme.name === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            <span>{theme.name === 'dark' ? 'Light mode' : 'Dark mode'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// DASHBOARD OVERVIEW
// ============================================================================
function DashboardView({ tasks, events, habits, focusSessions, setActive, theme }) {
  const today = new Date();
  const todayKey = toDateKey(today);

  const todaysTasks = useMemo(
    () => tasks.filter(t => !t.completed && t.dueDate && isSameDay(new Date(t.dueDate), today))
      .sort((a, b) => (b.priority === 'high') - (a.priority === 'high')),
    [tasks]
  );
  const overdueTasks = useMemo(
    () => tasks.filter(t => !t.completed && t.dueDate && new Date(t.dueDate) < today && !isSameDay(new Date(t.dueDate), today)),
    [tasks]
  );
  const upcomingTasks = useMemo(
    () => tasks.filter(t => !t.completed && t.dueDate && new Date(t.dueDate) > today && !isSameDay(new Date(t.dueDate), today))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 3),
    [tasks]
  );

  const todaysEvents = useMemo(
    () => events.filter(e => isSameDay(new Date(e.startTime), today))
      .sort((a, b) => new Date(a.startTime) - new Date(b.startTime)),
    [events]
  );

  const habitProgress = useMemo(() => {
    if (!habits.length) return { done: 0, total: 0 };
    const done = habits.filter(h => h.completions?.[todayKey]).length;
    return { done, total: habits.length };
  }, [habits, todayKey]);

  const todaysFocusMin = useMemo(
    () => focusSessions
      .filter(s => s.type === 'work' && s.completedAt && isSameDay(new Date(s.completedAt), today))
      .reduce((a, s) => a + s.durationMin, 0),
    [focusSessions]
  );

  const completedToday = tasks.filter(t => t.completed && t.completedAt && isSameDay(new Date(t.completedAt), today)).length;

  const greeting = (() => {
    const h = today.getHours();
    if (h < 5) return 'Burning the midnight oil';
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    if (h < 21) return 'Good evening';
    return 'Good night';
  })();

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-8">
        <div className={`${theme.textDim} text-xs tracking-[0.2em] uppercase mb-2`}>{formatDateLong(today)}</div>
        <h1 className={`font-serif text-3xl md:text-4xl ${theme.text} leading-tight`}>{greeting}.</h1>
        <p className={`${theme.textMuted} mt-2 text-sm`}>
          {todaysTasks.length === 0 && todaysEvents.length === 0
            ? 'A clear day. Shape it deliberately.'
            : `${todaysTasks.length} ${todaysTasks.length === 1 ? 'task' : 'tasks'} and ${todaysEvents.length} ${todaysEvents.length === 1 ? 'event' : 'events'} on your plate.`}
        </p>
      </div>

      {/* Stat strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <StatCard theme={theme} label="Habits today" value={`${habitProgress.done}/${habitProgress.total}`} icon={Target} onClick={() => setActive('habits')} />
        <StatCard theme={theme} label="Focus minutes" value={todaysFocusMin} mono icon={Timer} onClick={() => setActive('focus')} />
        <StatCard theme={theme} label="Completed" value={completedToday} mono icon={CheckCircle2} onClick={() => setActive('tasks')} />
        <StatCard theme={theme} label="Overdue" value={overdueTasks.length} mono icon={AlertCircle}
          emphasisClass={overdueTasks.length > 0 ? theme.danger : theme.text} onClick={() => setActive('tasks')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Today's tasks */}
        <Panel theme={theme} title="Today's tasks" action={
          <button onClick={() => setActive('tasks')} className={`${theme.textMuted} hover:${theme.text} text-xs flex items-center gap-1`}>
            All tasks <ArrowRight size={12} />
          </button>
        }>
          {todaysTasks.length === 0 && overdueTasks.length === 0 ? (
            <div className={`py-6 text-center text-sm ${theme.textDim}`}>Nothing due today. Nice.</div>
          ) : (
            <div className="space-y-1.5">
              {overdueTasks.slice(0, 2).map(t => (
                <DashboardTaskRow key={t.id} task={t} theme={theme} overdue />
              ))}
              {todaysTasks.slice(0, 5).map(t => (
                <DashboardTaskRow key={t.id} task={t} theme={theme} />
              ))}
              {upcomingTasks.length > 0 && (
                <div className={`pt-2 mt-2 border-t ${theme.border}`}>
                  <div className={`text-[10px] tracking-widest uppercase ${theme.textDim} mb-1.5`}>Coming up</div>
                  {upcomingTasks.map(t => (
                    <DashboardTaskRow key={t.id} task={t} theme={theme} showDate />
                  ))}
                </div>
              )}
            </div>
          )}
        </Panel>

        {/* Today's events */}
        <Panel theme={theme} title="Today's schedule" action={
          <button onClick={() => setActive('calendar')} className={`${theme.textMuted} hover:${theme.text} text-xs flex items-center gap-1`}>
            Calendar <ArrowRight size={12} />
          </button>
        }>
          {todaysEvents.length === 0 ? (
            <div className={`py-6 text-center text-sm ${theme.textDim}`}>No events scheduled.</div>
          ) : (
            <div className="space-y-2">
              {todaysEvents.map(e => (
                <div key={e.id} className={`flex items-start gap-3 p-2.5 rounded-md ${theme.bgElev2} border ${theme.border}`}>
                  <div className="w-1 self-stretch rounded-full" style={{ background: e.color || '#d4a14a' }} />
                  <div className="flex-1 min-w-0">
                    <div className={`${theme.text} text-sm font-medium truncate`}>{e.title}</div>
                    <div className={`${theme.textMuted} text-xs font-mono mt-0.5`}>
                      {formatTime(e.startTime)} – {formatTime(e.endTime)}
                      {e.location && <span className={`${theme.textDim} ml-2`}>· {e.location}</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>

        {/* Habits strip */}
        <Panel theme={theme} title="Habits" action={
          <button onClick={() => setActive('habits')} className={`${theme.textMuted} hover:${theme.text} text-xs flex items-center gap-1`}>
            All habits <ArrowRight size={12} />
          </button>
        }>
          {habits.length === 0 ? (
            <div className={`py-6 text-center text-sm ${theme.textDim}`}>No habits tracked yet.</div>
          ) : (
            <div className="space-y-2">
              {habits.slice(0, 5).map(h => {
                const done = h.completions?.[todayKey];
                const streak = calcStreak(h);
                return (
                  <div key={h.id} className="flex items-center gap-3">
                    <div className={`w-4 h-4 rounded-full border ${done ? '' : theme.borderStrong}`}
                      style={done ? { background: h.color || '#d4a14a', borderColor: h.color || '#d4a14a' } : {}} />
                    <span className={`flex-1 text-sm ${done ? theme.textMuted + ' line-through' : theme.text}`}>{h.name}</span>
                    {streak > 0 && (
                      <span className={`text-xs font-mono flex items-center gap-1 ${theme.accent}`}>
                        <Flame size={12} /> {streak}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Panel>

        {/* Focus summary */}
        <Panel theme={theme} title="Focus" action={
          <button onClick={() => setActive('focus')} className={`${theme.textMuted} hover:${theme.text} text-xs flex items-center gap-1`}>
            Start a session <ArrowRight size={12} />
          </button>
        }>
          <div className="flex items-center justify-between py-2">
            <div>
              <div className={`font-mono text-3xl ${theme.text}`}>{todaysFocusMin}<span className={`text-sm ${theme.textMuted} ml-1`}>min</span></div>
              <div className={`${theme.textDim} text-xs tracking-widest uppercase mt-1`}>Focused today</div>
            </div>
            <button onClick={() => setActive('focus')} className={`${theme.accentBg} ${theme.accentBgHover} ${theme.accentText} rounded-full w-12 h-12 flex items-center justify-center`}>
              <Play size={18} />
            </button>
          </div>
        </Panel>
      </div>
    </div>
  );
}

function StatCard({ label, value, icon: Icon, onClick, theme, mono, emphasisClass }) {
  return (
    <button onClick={onClick} className={`text-left p-4 rounded-lg border ${theme.border} ${theme.bgElev} hover:${theme.borderStrong} transition-colors`}>
      <div className="flex items-center justify-between mb-2">
        <Icon size={14} className={theme.textDim} />
      </div>
      <div className={`${mono ? 'font-mono' : ''} text-2xl ${emphasisClass ?? theme.text}`}>{value}</div>
      <div className={`${theme.textDim} text-[10px] tracking-widest uppercase mt-1`}>{label}</div>
    </button>
  );
}

function Panel({ title, children, action, theme, className = '' }) {
  return (
    <div className={`rounded-lg border ${theme.border} ${theme.bgElev} ${className}`}>
      <div className={`flex items-center justify-between px-4 py-3 border-b ${theme.border}`}>
        <h2 className={`font-serif ${theme.text} text-base`}>{title}</h2>
        {action}
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function DashboardTaskRow({ task, theme, overdue, showDate }) {
  const priorityColor = PRIORITY_META[task.priority]?.color || '#8896a6';
  return (
    <div className={`flex items-center gap-2.5 py-1.5`}>
      <div className="w-1 h-1 rounded-full" style={{ background: priorityColor }} />
      <span className={`flex-1 text-sm truncate ${theme.text}`}>{task.title}</span>
      {overdue && <span className={`text-[10px] uppercase tracking-widest ${theme.danger}`}>Overdue</span>}
      {showDate && task.dueDate && (
        <span className={`text-xs font-mono ${theme.textDim}`}>{formatRelative(task.dueDate)}</span>
      )}
    </div>
  );
}

// ============================================================================
// CALENDAR
// ============================================================================
function CalendarView({ events, setEvents, theme, settings }) {
  const [cursor, setCursor] = useState(() => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); return d; });
  const [selected, setSelected] = useState(new Date());
  const [editing, setEditing] = useState(null);

  const monthDays = useMemo(() => {
    const first = new Date(cursor);
    const last = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0);
    const start = startOfWeek(first, settings.weekStart);
    const end = addDays(startOfWeek(last, settings.weekStart), 41);
    const days = [];
    for (let d = new Date(start); d <= end; d = addDays(d, 1)) days.push(new Date(d));
    return days;
  }, [cursor, settings.weekStart]);

  const eventsByDay = useMemo(() => {
    const map = {};
    events.forEach(e => {
      const k = toDateKey(new Date(e.startTime));
      if (!map[k]) map[k] = [];
      map[k].push(e);
    });
    return map;
  }, [events]);

  const dayEvents = (eventsByDay[toDateKey(selected)] || []).sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

  const saveEvent = (evt) => {
    if (evt.id && events.find(e => e.id === evt.id)) {
      setEvents(events.map(e => e.id === evt.id ? evt : e));
    } else {
      setEvents([...events, { ...evt, id: evt.id || uuid(), createdAt: new Date().toISOString() }]);
    }
    setEditing(null);
  };
  const deleteEvent = (id) => {
    setEvents(events.filter(e => e.id !== id));
    setEditing(null);
  };

  const weekdayLabels = settings.weekStart === 1
    ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
    : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>
            {cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </h1>
          <p className={`${theme.textMuted} text-sm mt-1`}>Click a day to view or add events.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button theme={theme} variant="ghost" size="sm" onClick={() => setCursor(addMonths(cursor, -1))}><ChevronLeft size={14}/></Button>
          <Button theme={theme} variant="ghost" size="sm" onClick={() => { const d = new Date(); d.setDate(1); d.setHours(0,0,0,0); setCursor(d); setSelected(new Date()); }}>Today</Button>
          <Button theme={theme} variant="ghost" size="sm" onClick={() => setCursor(addMonths(cursor, 1))}><ChevronRight size={14}/></Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`lg:col-span-2 rounded-lg border ${theme.border} ${theme.bgElev} overflow-hidden`}>
          <div className={`grid grid-cols-7 border-b ${theme.border}`}>
            {weekdayLabels.map(w => (
              <div key={w} className={`px-2 py-2 text-[10px] uppercase tracking-widest ${theme.textDim} text-center`}>{w}</div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((d, idx) => {
              const inMonth = d.getMonth() === cursor.getMonth();
              const isSel = isSameDay(d, selected);
              const dayKey = toDateKey(d);
              const dayEvts = eventsByDay[dayKey] || [];
              return (
                <button
                  key={idx}
                  onClick={() => setSelected(new Date(d))}
                  className={`relative text-left min-h-[70px] md:min-h-[90px] p-1.5 border-t border-r ${theme.border} transition-colors ${
                    isSel ? theme.accentSoft : `hover:${theme.bgElev2}`
                  } ${(idx + 1) % 7 === 0 ? 'border-r-0' : ''}`}
                >
                  <div className={`flex items-center gap-1 mb-1`}>
                    <span className={`font-mono text-xs ${
                      isToday(d) ? `${theme.accentBg} ${theme.accentText} rounded-full w-5 h-5 flex items-center justify-center` :
                      inMonth ? theme.text : theme.textDim
                    }`}>{d.getDate()}</span>
                  </div>
                  <div className="space-y-0.5">
                    {dayEvts.slice(0, 3).map(e => (
                      <div key={e.id} className="flex items-center gap-1 min-w-0">
                        <div className="w-1 h-1 rounded-full shrink-0" style={{ background: e.color || '#d4a14a' }} />
                        <span className={`text-[10px] truncate ${inMonth ? theme.textMuted : theme.textDim}`}>{e.title}</span>
                      </div>
                    ))}
                    {dayEvts.length > 3 && (
                      <div className={`text-[10px] ${theme.textDim}`}>+{dayEvts.length - 3} more</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected day panel */}
        <div className={`rounded-lg border ${theme.border} ${theme.bgElev}`}>
          <div className={`flex items-center justify-between px-4 py-3 border-b ${theme.border}`}>
            <div>
              <div className={`font-serif ${theme.text}`}>{formatDateLong(selected)}</div>
              <div className={`text-xs ${theme.textDim}`}>{dayEvents.length} {dayEvents.length === 1 ? 'event' : 'events'}</div>
            </div>
            <Button theme={theme} variant="primary" size="sm" onClick={() => {
              const d = new Date(selected);
              d.setHours(9, 0, 0, 0);
              const e = new Date(d); e.setHours(10, 0, 0, 0);
              setEditing({ id: null, title: '', description: '', startTime: d.toISOString(), endTime: e.toISOString(), color: EVENT_COLORS[0].hex, location: '' });
            }}>
              <Plus size={14} /> Add
            </Button>
          </div>
          <div className="p-4 space-y-2 max-h-[500px] overflow-y-auto">
            {dayEvents.length === 0 ? (
              <div className={`text-center py-8 text-sm ${theme.textDim}`}>Nothing scheduled.</div>
            ) : dayEvents.map(e => (
              <button key={e.id} onClick={() => setEditing(e)} className={`w-full text-left p-3 rounded-md border ${theme.border} ${theme.bgElev2} hover:${theme.borderStrong} transition-colors`}>
                <div className="flex items-start gap-2.5">
                  <div className="w-1 self-stretch rounded-full" style={{ background: e.color || '#d4a14a' }} />
                  <div className="flex-1 min-w-0">
                    <div className={`${theme.text} text-sm font-medium truncate`}>{e.title}</div>
                    <div className={`${theme.textMuted} text-xs font-mono mt-0.5`}>{formatTime(e.startTime)} – {formatTime(e.endTime)}</div>
                    {e.location && <div className={`${theme.textDim} text-xs mt-0.5 truncate`}>{e.location}</div>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {editing && (
        <EventModal event={editing} onSave={saveEvent} onClose={() => setEditing(null)} onDelete={deleteEvent} theme={theme} />
      )}
    </div>
  );
}

function EventModal({ event, onSave, onClose, onDelete, theme }) {
  const [draft, setDraft] = useState(event);
  const isNew = !event.id;

  const toInputDT = iso => {
    const d = new Date(iso); const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  };
  const fromInputDT = s => new Date(s).toISOString();

  return (
    <Modal open onClose={onClose} title={isNew ? 'New event' : 'Edit event'} theme={theme} widthClass="max-w-md">
      <div className="space-y-3">
        <Input value={draft.title} onChange={v => setDraft({ ...draft, title: v })} placeholder="Event title" theme={theme} autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1`}>Starts</label>
            <input type="datetime-local" value={toInputDT(draft.startTime)}
              onChange={e => setDraft({ ...draft, startTime: fromInputDT(e.target.value) })}
              className={`w-full rounded-md border px-3 py-2 text-sm outline-none ${theme.input} ${theme.text}`} />
          </div>
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1`}>Ends</label>
            <input type="datetime-local" value={toInputDT(draft.endTime)}
              onChange={e => setDraft({ ...draft, endTime: fromInputDT(e.target.value) })}
              className={`w-full rounded-md border px-3 py-2 text-sm outline-none ${theme.input} ${theme.text}`} />
          </div>
        </div>
        <Input value={draft.location} onChange={v => setDraft({ ...draft, location: v })} placeholder="Location (optional)" theme={theme} />
        <Textarea value={draft.description} onChange={v => setDraft({ ...draft, description: v })} placeholder="Notes (optional)" theme={theme} rows={3} />
        <div>
          <label className={`text-xs ${theme.textMuted} block mb-2`}>Color</label>
          <div className="flex gap-2">
            {EVENT_COLORS.map(c => (
              <button key={c.hex} onClick={() => setDraft({ ...draft, color: c.hex })}
                className={`w-7 h-7 rounded-full transition-transform ${draft.color === c.hex ? 'scale-110 ring-2 ring-offset-2 ring-offset-transparent' : ''}`}
                style={{ background: c.hex, boxShadow: draft.color === c.hex ? `0 0 0 2px ${c.hex}` : 'none' }} title={c.name} />
            ))}
          </div>
        </div>
      </div>
      <div className={`flex items-center justify-between mt-6 pt-4 border-t ${theme.border}`}>
        <div>
          {!isNew && <Button theme={theme} variant="danger" size="sm" onClick={() => onDelete(draft.id)}><Trash2 size={14}/>Delete</Button>}
        </div>
        <div className="flex gap-2">
          <Button theme={theme} variant="ghost" onClick={onClose}>Cancel</Button>
          <Button theme={theme} variant="primary" onClick={() => draft.title.trim() && onSave(draft)} disabled={!draft.title.trim()}>Save</Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// TASKS
// ============================================================================
function TasksView({ tasks, setTasks, theme }) {
  const [filter, setFilter] = useState('active'); // active | all | completed | today | overdue
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null);
  const [quickTitle, setQuickTitle] = useState('');

  const allTags = useMemo(() => {
    const s = new Set();
    tasks.forEach(t => (t.tags || []).forEach(tag => s.add(tag)));
    return Array.from(s).sort();
  }, [tasks]);

  const filtered = useMemo(() => {
    const now = new Date();
    return tasks.filter(t => {
      if (filter === 'active' && t.completed) return false;
      if (filter === 'completed' && !t.completed) return false;
      if (filter === 'today') {
        if (t.completed) return false;
        if (!t.dueDate) return false;
        if (!isSameDay(new Date(t.dueDate), now)) return false;
      }
      if (filter === 'overdue') {
        if (t.completed) return false;
        if (!t.dueDate) return false;
        const d = new Date(t.dueDate);
        if (d >= now || isSameDay(d, now)) return false;
      }
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (tagFilter !== 'all' && !(t.tags || []).includes(tagFilter)) return false;
      if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    }).sort((a, b) => {
      // completed last; then priority; then due date
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const pri = { high: 0, medium: 1, low: 2 };
      const pa = pri[a.priority] ?? 3, pb = pri[b.priority] ?? 3;
      if (pa !== pb) return pa - pb;
      if (a.dueDate && b.dueDate) return new Date(a.dueDate) - new Date(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }, [tasks, filter, priorityFilter, tagFilter, search]);

  const quickAdd = () => {
    const title = quickTitle.trim();
    if (!title) return;
    const newTask = {
      id: uuid(), title, description: '', priority: 'medium',
      tags: [], dueDate: null, completed: false, completedAt: null,
      createdAt: new Date().toISOString(),
    };
    setTasks([newTask, ...tasks]);
    setQuickTitle('');
  };
  const toggleComplete = (id) => {
    setTasks(tasks.map(t => t.id === id ? {
      ...t, completed: !t.completed, completedAt: !t.completed ? new Date().toISOString() : null
    } : t));
  };
  const saveTask = (task) => {
    if (task.id && tasks.find(t => t.id === task.id)) setTasks(tasks.map(t => t.id === task.id ? task : t));
    else setTasks([{ ...task, id: task.id || uuid(), createdAt: new Date().toISOString() }, ...tasks]);
    setEditing(null);
  };
  const deleteTask = (id) => {
    setTasks(tasks.filter(t => t.id !== id));
    setEditing(null);
  };

  const filterChips = [
    { id: 'active', label: 'Active' },
    { id: 'today', label: 'Today' },
    { id: 'overdue', label: 'Overdue' },
    { id: 'completed', label: 'Done' },
    { id: 'all', label: 'All' },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-6">
        <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>Tasks</h1>
        <p className={`${theme.textMuted} text-sm mt-1`}>
          {tasks.filter(t => !t.completed).length} active, {tasks.filter(t => t.completed).length} completed
        </p>
      </div>

      {/* Quick add */}
      <div className={`flex items-center gap-2 mb-4 p-2 rounded-lg border ${theme.border} ${theme.bgElev} focus-within:${theme.borderStrong}`}>
        <Plus size={16} className={theme.textDim} />
        <input
          value={quickTitle}
          onChange={e => setQuickTitle(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter') quickAdd(); }}
          placeholder="Add a task and press Enter…"
          className={`flex-1 bg-transparent outline-none text-sm ${theme.text} placeholder:${theme.textDim.replace('text-','text-')}`}
        />
        <button onClick={() => setEditing({ id: null, title: '', description: '', priority: 'medium', tags: [], dueDate: null, completed: false })}
          className={`text-xs ${theme.textMuted} hover:${theme.text} px-2`} title="Advanced">
          Details
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {filterChips.map(c => (
          <button key={c.id} onClick={() => setFilter(c.id)}
            className={`px-3 py-1 rounded-full text-xs transition-colors ${
              filter === c.id ? `${theme.accentBg} ${theme.accentText}` : `${theme.bgElev2} ${theme.textMuted} border ${theme.border} hover:${theme.text}`
            }`}>{c.label}</button>
        ))}
        <div className="flex-1 min-w-[140px]">
          <div className="relative">
            <Search size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${theme.textDim}`}/>
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search…"
              className={`w-full pl-8 pr-2 py-1.5 text-xs rounded-md border ${theme.input} ${theme.text} outline-none`} />
          </div>
        </div>
        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}
          className={`text-xs rounded-md border px-2 py-1.5 ${theme.input} ${theme.text} outline-none`}>
          <option value="all">All priority</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        {allTags.length > 0 && (
          <select value={tagFilter} onChange={e => setTagFilter(e.target.value)}
            className={`text-xs rounded-md border px-2 py-1.5 ${theme.input} ${theme.text} outline-none`}>
            <option value="all">All tags</option>
            {allTags.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        )}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <EmptyState icon={ListTodo} theme={theme}
          title={filter === 'completed' ? 'No completed tasks' : 'Nothing here'}
          description={filter === 'active' ? 'Add a task above to get started.' : 'Adjust the filters or add a new task.'}
          action={filter !== 'completed' && <Button theme={theme} variant="primary" onClick={() => setEditing({ id: null, title: '', description: '', priority: 'medium', tags: [], dueDate: null, completed: false })}><Plus size={14}/>New task</Button>}
        />
      ) : (
        <div className={`rounded-lg border ${theme.border} ${theme.bgElev} overflow-hidden`}>
          {filtered.map((t, i) => (
            <div key={t.id} className={`flex items-start gap-3 p-3 ${i !== 0 ? `border-t ${theme.border}` : ''} hover:${theme.bgElev2} transition-colors`}>
              <button onClick={() => toggleComplete(t.id)} className="mt-0.5 shrink-0">
                {t.completed ? <CheckCircle2 size={18} className={theme.success}/> : <Circle size={18} className={theme.textDim}/>}
              </button>
              <button onClick={() => setEditing(t)} className="flex-1 text-left min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`text-sm ${t.completed ? `${theme.textDim} line-through` : theme.text}`}>{t.title}</span>
                  {t.priority && (
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-widest" style={{ color: PRIORITY_META[t.priority].color }}>
                      <Flag size={10} /> {PRIORITY_META[t.priority].label}
                    </span>
                  )}
                  {(t.tags || []).map(tag => (
                    <span key={tag} className={`text-[10px] ${theme.textMuted} ${theme.bgElev2} border ${theme.border} rounded-full px-2 py-0.5`}>{tag}</span>
                  ))}
                </div>
                {(t.description || t.dueDate) && (
                  <div className="flex items-center gap-3 mt-1">
                    {t.description && <span className={`text-xs ${theme.textMuted} truncate`}>{t.description}</span>}
                    {t.dueDate && (
                      <span className={`text-xs font-mono ${new Date(t.dueDate) < new Date() && !isSameDay(new Date(t.dueDate), new Date()) && !t.completed ? theme.danger : theme.textDim}`}>
                        {formatRelative(t.dueDate)}
                      </span>
                    )}
                  </div>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {editing && <TaskModal task={editing} onSave={saveTask} onClose={() => setEditing(null)} onDelete={deleteTask} theme={theme} />}
    </div>
  );
}

function TaskModal({ task, onSave, onClose, onDelete, theme }) {
  const [draft, setDraft] = useState({ ...task, tags: task.tags || [] });
  const [tagInput, setTagInput] = useState('');
  const isNew = !task.id;

  const addTag = () => {
    const v = tagInput.trim();
    if (!v) return;
    if (!draft.tags.includes(v)) setDraft({ ...draft, tags: [...draft.tags, v] });
    setTagInput('');
  };

  const toInputDT = iso => {
    if (!iso) return '';
    const d = new Date(iso); const off = d.getTimezoneOffset();
    return new Date(d.getTime() - off * 60000).toISOString().slice(0, 16);
  };

  return (
    <Modal open onClose={onClose} title={isNew ? 'New task' : 'Edit task'} theme={theme}>
      <div className="space-y-3">
        <Input value={draft.title} onChange={v => setDraft({ ...draft, title: v })} placeholder="What needs to be done?" theme={theme} autoFocus />
        <Textarea value={draft.description} onChange={v => setDraft({ ...draft, description: v })} placeholder="Details (optional)" theme={theme} rows={3} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1`}>Priority</label>
            <select value={draft.priority} onChange={e => setDraft({ ...draft, priority: e.target.value })}
              className={`w-full rounded-md border px-3 py-2 text-sm outline-none ${theme.input} ${theme.text}`}>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
          <div>
            <label className={`text-xs ${theme.textMuted} block mb-1`}>Due</label>
            <input type="datetime-local" value={toInputDT(draft.dueDate)}
              onChange={e => setDraft({ ...draft, dueDate: e.target.value ? new Date(e.target.value).toISOString() : null })}
              className={`w-full rounded-md border px-3 py-2 text-sm outline-none ${theme.input} ${theme.text}`} />
          </div>
        </div>
        <div>
          <label className={`text-xs ${theme.textMuted} block mb-1`}>Tags</label>
          <div className="flex items-center gap-2 flex-wrap mb-2">
            {draft.tags.map(t => (
              <span key={t} className={`inline-flex items-center gap-1 text-xs ${theme.bgElev2} ${theme.text} border ${theme.border} rounded-full px-2 py-0.5`}>
                {t}
                <button onClick={() => setDraft({ ...draft, tags: draft.tags.filter(x => x !== t) })} className={theme.textMuted}><X size={10}/></button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={tagInput} onChange={setTagInput} placeholder="Add tag…" theme={theme}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }} />
            <Button theme={theme} variant="ghost" onClick={addTag}>Add</Button>
          </div>
        </div>
      </div>
      <div className={`flex items-center justify-between mt-6 pt-4 border-t ${theme.border}`}>
        <div>
          {!isNew && <Button theme={theme} variant="danger" size="sm" onClick={() => onDelete(draft.id)}><Trash2 size={14}/>Delete</Button>}
        </div>
        <div className="flex gap-2">
          <Button theme={theme} variant="ghost" onClick={onClose}>Cancel</Button>
          <Button theme={theme} variant="primary" onClick={() => draft.title.trim() && onSave(draft)} disabled={!draft.title.trim()}>Save</Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// NOTES
// ============================================================================
function NotesView({ notes, setNotes, theme }) {
  const [selectedId, setSelectedId] = useState(notes[0]?.id || null);
  const [search, setSearch] = useState('');
  const selected = notes.find(n => n.id === selectedId);

  useEffect(() => {
    if (!selectedId && notes.length > 0) setSelectedId(notes[0].id);
  }, [notes, selectedId]);

  const filtered = useMemo(() => {
    const s = search.toLowerCase();
    return [...notes].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .filter(n => !s || (n.title || '').toLowerCase().includes(s) || (n.content || '').toLowerCase().includes(s));
  }, [notes, search]);

  const createNote = () => {
    const n = { id: uuid(), title: 'Untitled note', content: '', tags: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    setNotes([n, ...notes]);
    setSelectedId(n.id);
  };
  const updateSelected = (patch) => {
    if (!selected) return;
    const updated = { ...selected, ...patch, updatedAt: new Date().toISOString() };
    setNotes(notes.map(n => n.id === selected.id ? updated : n));
  };
  const deleteSelected = () => {
    if (!selected) return;
    const idx = notes.findIndex(n => n.id === selected.id);
    const next = notes.filter(n => n.id !== selected.id);
    setNotes(next);
    setSelectedId(next[idx] ? next[idx].id : next[0]?.id || null);
  };

  return (
    <div className="max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>Notes</h1>
          <p className={`${theme.textMuted} text-sm mt-1`}>{notes.length} {notes.length === 1 ? 'note' : 'notes'}. Saved automatically.</p>
        </div>
        <Button theme={theme} variant="primary" onClick={createNote}><Plus size={14}/>New note</Button>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-[280px_1fr] gap-0 rounded-lg border ${theme.border} ${theme.bgElev} overflow-hidden`} style={{ minHeight: 480 }}>
        {/* List */}
        <div className={`border-b md:border-b-0 md:border-r ${theme.border}`}>
          <div className={`p-2 border-b ${theme.border}`}>
            <div className="relative">
              <Search size={13} className={`absolute left-2.5 top-1/2 -translate-y-1/2 ${theme.textDim}`}/>
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes…"
                className={`w-full pl-8 pr-2 py-1.5 text-xs rounded-md border ${theme.input} ${theme.text} outline-none`} />
            </div>
          </div>
          <div className="max-h-[80vh] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className={`text-center py-10 text-sm ${theme.textDim}`}>
                {notes.length === 0 ? 'No notes yet.' : 'No matches.'}
              </div>
            ) : filtered.map(n => (
              <button key={n.id} onClick={() => setSelectedId(n.id)}
                className={`w-full text-left p-3 border-b ${theme.border} transition-colors ${
                  selectedId === n.id ? theme.accentSoft : `hover:${theme.bgElev2}`
                }`}>
                <div className={`text-sm font-medium truncate ${theme.text}`}>{n.title || 'Untitled'}</div>
                <div className={`text-xs ${theme.textMuted} truncate mt-0.5`}>{(n.content || '').slice(0, 80) || 'Empty'}</div>
                <div className={`text-[10px] ${theme.textDim} font-mono mt-1`}>{formatRelative(n.updatedAt)}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Editor */}
        <div className="flex flex-col">
          {selected ? (
            <>
              <div className={`flex items-center gap-2 p-3 border-b ${theme.border}`}>
                <input value={selected.title} onChange={e => updateSelected({ title: e.target.value })}
                  placeholder="Untitled"
                  className={`flex-1 bg-transparent font-serif text-lg outline-none ${theme.text}`} />
                <span className={`text-[10px] font-mono ${theme.textDim}`}>saved {formatRelative(selected.updatedAt)}</span>
                <button onClick={deleteSelected} className={`${theme.textMuted} hover:${theme.danger} p-1.5`} title="Delete note">
                  <Trash2 size={14}/>
                </button>
              </div>
              <textarea
                value={selected.content}
                onChange={e => updateSelected({ content: e.target.value })}
                placeholder="Start writing…"
                className={`flex-1 bg-transparent p-4 text-sm ${theme.text} outline-none resize-none leading-relaxed`}
                style={{ fontFamily: 'Geist, system-ui, sans-serif', minHeight: 400 }}
              />
            </>
          ) : (
            <EmptyState icon={FileText} theme={theme}
              title="No note selected" description="Create a new note to start writing."
              action={<Button theme={theme} variant="primary" onClick={createNote}><Plus size={14}/>New note</Button>} />
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// HABITS
// ============================================================================
function calcStreak(habit) {
  if (!habit.completions) return 0;
  let streak = 0;
  const today = new Date();
  // Allow today to be missing — count from yesterday if needed, but only count today if done.
  for (let i = 0; ; i++) {
    const d = addDays(today, -i);
    const k = toDateKey(d);
    if (habit.completions[k]) {
      streak++;
    } else {
      // If today not done but yesterday is, streak is still active from yesterday
      if (i === 0) continue;
      break;
    }
    if (i > 400) break;
  }
  return streak;
}

function HabitsView({ habits, setHabits, theme }) {
  const [editing, setEditing] = useState(null);
  const today = new Date();
  const todayKey = toDateKey(today);

  const toggle = (habit, dateKey) => {
    const completions = { ...(habit.completions || {}) };
    if (completions[dateKey]) delete completions[dateKey]; else completions[dateKey] = true;
    setHabits(habits.map(h => h.id === habit.id ? { ...h, completions } : h));
  };

  const saveHabit = (h) => {
    if (h.id && habits.find(x => x.id === h.id)) setHabits(habits.map(x => x.id === h.id ? h : x));
    else setHabits([...habits, { ...h, id: h.id || uuid(), createdAt: new Date().toISOString(), completions: h.completions || {} }]);
    setEditing(null);
  };
  const deleteHabit = (id) => { setHabits(habits.filter(h => h.id !== id)); setEditing(null); };

  const last7 = Array.from({ length: 7 }).map((_, i) => addDays(today, i - 6));

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>Habits</h1>
          <p className={`${theme.textMuted} text-sm mt-1`}>
            {habits.length === 0 ? 'Build the routines that compound.' :
              `${habits.filter(h => h.completions?.[todayKey]).length} of ${habits.length} done today`}
          </p>
        </div>
        <Button theme={theme} variant="primary" onClick={() => setEditing({ id: null, name: '', description: '', color: EVENT_COLORS[0].hex, completions: {} })}>
          <Plus size={14}/>New habit
        </Button>
      </div>

      {habits.length === 0 ? (
        <EmptyState icon={Target} theme={theme}
          title="Track a habit" description="Tiny daily actions, compounded. Start with one."
          action={<Button theme={theme} variant="primary" onClick={() => setEditing({ id: null, name: '', description: '', color: EVENT_COLORS[0].hex, completions: {} })}><Plus size={14}/>Add your first habit</Button>} />
      ) : (
        <div className={`rounded-lg border ${theme.border} ${theme.bgElev} overflow-hidden`}>
          <div className={`hidden md:grid grid-cols-[1fr_auto_auto] gap-4 px-4 py-2 border-b ${theme.border} text-[10px] uppercase tracking-widest ${theme.textDim}`}>
            <div>Habit</div>
            <div className="flex gap-1">
              {last7.map(d => (
                <div key={toDateKey(d)} className="w-7 text-center">{d.toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
              ))}
            </div>
            <div className="w-16 text-right">Streak</div>
          </div>
          {habits.map((h, i) => {
            const streak = calcStreak(h);
            const doneToday = h.completions?.[todayKey];
            return (
              <div key={h.id} className={`px-4 py-3 ${i !== 0 ? `border-t ${theme.border}` : ''}`}>
                <div className="grid grid-cols-[1fr_auto] md:grid-cols-[1fr_auto_auto] gap-4 items-center">
                  <button onClick={() => setEditing(h)} className="flex items-center gap-3 min-w-0 text-left">
                    <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: h.color || '#d4a14a' }} />
                    <div className="min-w-0">
                      <div className={`text-sm font-medium truncate ${theme.text}`}>{h.name}</div>
                      {h.description && <div className={`text-xs ${theme.textMuted} truncate`}>{h.description}</div>}
                    </div>
                  </button>
                  {/* 7-day strip */}
                  <div className="flex gap-1">
                    {last7.map(d => {
                      const k = toDateKey(d);
                      const done = h.completions?.[k];
                      const isTodayCell = k === todayKey;
                      return (
                        <button key={k} onClick={() => toggle(h, k)}
                          className={`w-7 h-7 rounded-md border ${isTodayCell ? theme.borderStrong : theme.border} transition-all`}
                          style={done ? { background: h.color || '#d4a14a', borderColor: h.color || '#d4a14a' } : {}}
                          title={`${formatDateShort(d)}${done ? ' · done' : ''}`}>
                          {done && <Check size={12} className={`mx-auto ${theme.accentText}`} />}
                        </button>
                      );
                    })}
                  </div>
                  <div className="hidden md:flex items-center justify-end gap-1 w-16">
                    {streak > 0 && <Flame size={14} className={theme.accent}/>}
                    <span className={`font-mono text-sm ${streak > 0 ? theme.accent : theme.textDim}`}>{streak}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {editing && <HabitModal habit={editing} onSave={saveHabit} onClose={() => setEditing(null)} onDelete={deleteHabit} theme={theme} />}
    </div>
  );
}

function HabitModal({ habit, onSave, onClose, onDelete, theme }) {
  const [draft, setDraft] = useState(habit);
  const isNew = !habit.id;
  return (
    <Modal open onClose={onClose} title={isNew ? 'New habit' : 'Edit habit'} theme={theme} widthClass="max-w-md">
      <div className="space-y-3">
        <Input value={draft.name} onChange={v => setDraft({ ...draft, name: v })} placeholder="e.g. Read 20 minutes" theme={theme} autoFocus />
        <Textarea value={draft.description} onChange={v => setDraft({ ...draft, description: v })} placeholder="Why this matters (optional)" theme={theme} rows={2}/>
        <div>
          <label className={`text-xs ${theme.textMuted} block mb-2`}>Color</label>
          <div className="flex gap-2">
            {EVENT_COLORS.map(c => (
              <button key={c.hex} onClick={() => setDraft({ ...draft, color: c.hex })}
                className={`w-7 h-7 rounded-full transition-transform ${draft.color === c.hex ? 'scale-110' : ''}`}
                style={{ background: c.hex, boxShadow: draft.color === c.hex ? `0 0 0 2px ${c.hex}` : 'none' }} />
            ))}
          </div>
        </div>
      </div>
      <div className={`flex items-center justify-between mt-6 pt-4 border-t ${theme.border}`}>
        <div>{!isNew && <Button theme={theme} variant="danger" size="sm" onClick={() => onDelete(draft.id)}><Trash2 size={14}/>Delete</Button>}</div>
        <div className="flex gap-2">
          <Button theme={theme} variant="ghost" onClick={onClose}>Cancel</Button>
          <Button theme={theme} variant="primary" onClick={() => draft.name.trim() && onSave(draft)} disabled={!draft.name.trim()}>Save</Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// FOCUS TIMER
// ============================================================================
function FocusView({ focusSessions, setFocusSessions, tasks, settings, setSettings, theme, showToast }) {
  // phases: work, short-break, long-break, idle
  const [phase, setPhase] = useState('idle');
  const [secondsLeft, setSecondsLeft] = useState(settings.pomodoroWork * 60);
  const [running, setRunning] = useState(false);
  const [sessionCount, setSessionCount] = useState(0);
  const [linkedTaskId, setLinkedTaskId] = useState(null);
  const tickRef = useRef(null);
  const phaseStartRef = useRef(null);

  const phaseMinutes = useCallback((p) => {
    if (p === 'work') return settings.pomodoroWork;
    if (p === 'short-break') return settings.pomodoroShort;
    if (p === 'long-break') return settings.pomodoroLong;
    return settings.pomodoroWork;
  }, [settings]);

  // Reset timer if settings change while idle
  useEffect(() => {
    if (!running && phase === 'idle') setSecondsLeft(settings.pomodoroWork * 60);
  }, [settings.pomodoroWork, phase, running]);

  useEffect(() => {
    if (!running) { if (tickRef.current) clearInterval(tickRef.current); return; }
    tickRef.current = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) {
          // complete phase
          clearInterval(tickRef.current);
          setRunning(false);
          const completedPhase = phase;
          // record session
          const startedAt = phaseStartRef.current || new Date().toISOString();
          const completedAt = new Date().toISOString();
          const durationMin = phaseMinutes(completedPhase);
          const newSession = {
            id: uuid(),
            type: completedPhase === 'work' ? 'work' : (completedPhase === 'long-break' ? 'break-long' : 'break-short'),
            durationMin,
            taskId: completedPhase === 'work' ? linkedTaskId : null,
            startedAt,
            completedAt,
            interrupted: false,
          };
          setFocusSessions(prev => [newSession, ...prev]);
          // advance
          if (completedPhase === 'work') {
            const next = sessionCount + 1;
            setSessionCount(next);
            const nextPhase = next % settings.pomodoroSessionsBeforeLong === 0 ? 'long-break' : 'short-break';
            setPhase(nextPhase);
            setSecondsLeft(phaseMinutes(nextPhase) * 60);
            showToast('success', `Focus session complete — ${nextPhase === 'long-break' ? 'long' : 'short'} break`);
          } else {
            setPhase('work');
            setSecondsLeft(settings.pomodoroWork * 60);
            showToast('info', 'Break over — ready to focus');
          }
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(tickRef.current);
  }, [running, phase, linkedTaskId, sessionCount, settings, setFocusSessions, phaseMinutes, showToast]);

  const start = () => {
    if (phase === 'idle') { setPhase('work'); setSecondsLeft(settings.pomodoroWork * 60); }
    phaseStartRef.current = new Date().toISOString();
    setRunning(true);
  };
  const pause = () => setRunning(false);
  const reset = () => {
    setRunning(false);
    setPhase('idle');
    setSecondsLeft(settings.pomodoroWork * 60);
    setSessionCount(0);
  };
  const skip = () => {
    setRunning(false);
    if (phase === 'work') {
      const next = sessionCount + 1;
      setSessionCount(next);
      const nextPhase = next % settings.pomodoroSessionsBeforeLong === 0 ? 'long-break' : 'short-break';
      setPhase(nextPhase);
      setSecondsLeft(phaseMinutes(nextPhase) * 60);
    } else {
      setPhase('work');
      setSecondsLeft(settings.pomodoroWork * 60);
    }
  };

  const totalSec = phaseMinutes(phase === 'idle' ? 'work' : phase) * 60;
  const progress = 1 - secondsLeft / totalSec;

  const activeTasks = tasks.filter(t => !t.completed).slice(0, 50);
  const today = new Date();
  const todaysFocus = focusSessions.filter(s => s.type === 'work' && s.completedAt && isSameDay(new Date(s.completedAt), today));
  const todaysFocusMin = todaysFocus.reduce((a, s) => a + s.durationMin, 0);

  const phaseLabel = phase === 'idle' ? 'Ready' : phase === 'work' ? 'Focus' : phase === 'short-break' ? 'Short break' : 'Long break';
  const phaseColor = phase === 'work' ? '#d4a14a' : phase === 'idle' ? '#6e6659' : '#7fb069';

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>Focus</h1>
        <p className={`${theme.textMuted} text-sm mt-1`}>Deep work, {settings.pomodoroWork} minutes at a time.</p>
      </div>

      <div className={`rounded-2xl border ${theme.border} ${theme.bgElev} p-8 md:p-12 text-center`}>
        <div className={`text-xs tracking-[0.3em] uppercase mb-6`} style={{ color: phaseColor }}>
          {phaseLabel} {phase === 'work' && sessionCount > 0 && `· session ${sessionCount + 1}`}
        </div>

        {/* Ring */}
        <div className="relative inline-flex items-center justify-center mb-8">
          <svg width="220" height="220" className="-rotate-90">
            <circle cx="110" cy="110" r="100" fill="none" strokeWidth="4" stroke="currentColor" className={theme.textDim} opacity="0.25" />
            <circle cx="110" cy="110" r="100" fill="none" strokeWidth="4"
              stroke={phaseColor} strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 100}
              strokeDashoffset={2 * Math.PI * 100 * (1 - progress)}
              style={{ transition: 'stroke-dashoffset 0.9s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className={`font-mono text-5xl md:text-6xl ${theme.text}`}>{minutesToHMS(secondsLeft)}</div>
            {linkedTaskId && phase === 'work' && (
              <div className={`mt-2 text-xs ${theme.textMuted} max-w-[180px] truncate`}>
                {tasks.find(t => t.id === linkedTaskId)?.title}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 mb-6">
          {!running ? (
            <Button theme={theme} variant="primary" size="lg" onClick={start}><Play size={16}/>{phase === 'idle' ? 'Start' : 'Resume'}</Button>
          ) : (
            <Button theme={theme} variant="ghost" size="lg" onClick={pause}><Pause size={16}/>Pause</Button>
          )}
          <Button theme={theme} variant="ghost" size="lg" onClick={skip}><SkipForward size={16}/>Skip</Button>
          <Button theme={theme} variant="subtle" size="lg" onClick={reset}><RefreshCw size={14}/>Reset</Button>
        </div>

        {phase === 'work' || phase === 'idle' ? (
          <div className="max-w-xs mx-auto">
            <label className={`text-[10px] tracking-widest uppercase ${theme.textDim} block mb-1.5`}>Working on</label>
            <select value={linkedTaskId || ''} onChange={e => setLinkedTaskId(e.target.value || null)}
              className={`w-full rounded-md border px-3 py-2 text-sm outline-none ${theme.input} ${theme.text}`}>
              <option value="">No specific task</option>
              {activeTasks.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}
            </select>
          </div>
        ) : (
          <div className={`text-sm ${theme.textMuted} italic`}>Step away from the screen if you can.</div>
        )}
      </div>

      {/* Today strip */}
      <div className="grid grid-cols-2 gap-3 mt-6">
        <StatCard theme={theme} label="Sessions today" value={todaysFocus.length} icon={Zap} mono />
        <StatCard theme={theme} label="Minutes focused" value={todaysFocusMin} icon={Clock} mono />
      </div>

      {/* Settings strip */}
      <div className={`mt-6 rounded-lg border ${theme.border} ${theme.bgElev} p-4`}>
        <div className={`text-[10px] tracking-widest uppercase ${theme.textDim} mb-3`}>Pomodoro settings</div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <NumberField label="Work min" value={settings.pomodoroWork} onChange={v => setSettings({ ...settings, pomodoroWork: v })} theme={theme} min={5} max={90} />
          <NumberField label="Short break" value={settings.pomodoroShort} onChange={v => setSettings({ ...settings, pomodoroShort: v })} theme={theme} min={1} max={30} />
          <NumberField label="Long break" value={settings.pomodoroLong} onChange={v => setSettings({ ...settings, pomodoroLong: v })} theme={theme} min={5} max={60} />
          <NumberField label="Before long" value={settings.pomodoroSessionsBeforeLong} onChange={v => setSettings({ ...settings, pomodoroSessionsBeforeLong: v })} theme={theme} min={2} max={8} />
        </div>
      </div>

      {/* Recent sessions */}
      {focusSessions.length > 0 && (
        <div className={`mt-6 rounded-lg border ${theme.border} ${theme.bgElev}`}>
          <div className={`px-4 py-3 border-b ${theme.border} flex items-center justify-between`}>
            <div className={`font-serif ${theme.text}`}>Recent sessions</div>
          </div>
          <div className="max-h-[300px] overflow-y-auto">
            {focusSessions.slice(0, 20).map(s => {
              const task = s.taskId ? tasks.find(t => t.id === s.taskId) : null;
              return (
                <div key={s.id} className={`flex items-center gap-3 px-4 py-2.5 border-t ${theme.border}`}>
                  <div className={`w-2 h-2 rounded-full`} style={{ background: s.type === 'work' ? '#d4a14a' : '#7fb069' }} />
                  <div className="flex-1 min-w-0">
                    <div className={`text-sm ${theme.text} truncate`}>
                      {s.type === 'work' ? 'Focus' : s.type === 'break-long' ? 'Long break' : 'Short break'}
                      {task && <span className={`${theme.textMuted}`}> · {task.title}</span>}
                    </div>
                    <div className={`text-xs ${theme.textDim} font-mono`}>{formatRelative(s.completedAt)} · {new Date(s.completedAt).toLocaleTimeString(undefined, {hour:'2-digit', minute:'2-digit'})}</div>
                  </div>
                  <div className={`font-mono text-sm ${theme.textMuted}`}>{s.durationMin}m</div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function NumberField({ label, value, onChange, theme, min = 0, max = 999 }) {
  return (
    <div>
      <label className={`text-[10px] tracking-widest uppercase ${theme.textDim} block mb-1`}>{label}</label>
      <input type="number" value={value} min={min} max={max}
        onChange={e => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className={`w-full rounded-md border px-3 py-1.5 text-sm font-mono outline-none ${theme.input} ${theme.text}`} />
    </div>
  );
}

// ============================================================================
// INSIGHTS
// ============================================================================
function InsightsView({ tasks, events, habits, focusSessions, theme }) {
  const today = new Date();
  const last7 = Array.from({ length: 7 }).map((_, i) => addDays(today, i - 6));
  const last30 = Array.from({ length: 30 }).map((_, i) => addDays(today, i - 29));

  // Daily completion counts last 7 days
  const taskCompletions7 = useMemo(() => {
    return last7.map(d => {
      const count = tasks.filter(t => t.completedAt && isSameDay(new Date(t.completedAt), d)).length;
      return { date: d, count };
    });
  }, [tasks]);
  const focusMinutes7 = useMemo(() => {
    return last7.map(d => {
      const min = focusSessions.filter(s => s.type === 'work' && s.completedAt && isSameDay(new Date(s.completedAt), d))
        .reduce((a, s) => a + s.durationMin, 0);
      return { date: d, minutes: min };
    });
  }, [focusSessions]);
  const habitConsistency30 = useMemo(() => {
    if (habits.length === 0) return 0;
    const possible = habits.length * 30;
    let done = 0;
    habits.forEach(h => { last30.forEach(d => { if (h.completions?.[toDateKey(d)]) done++; }); });
    return Math.round((done / possible) * 100);
  }, [habits]);

  const tasksCompleted30 = tasks.filter(t => t.completedAt && new Date(t.completedAt) > addDays(today, -30)).length;
  const focusMin30 = focusSessions.filter(s => s.type === 'work' && s.completedAt && new Date(s.completedAt) > addDays(today, -30))
    .reduce((a, s) => a + s.durationMin, 0);

  // Productivity score: weighted combo of (tasks completed today), (habits done today), (focus min today)
  const score = useMemo(() => {
    const todayTasks = tasks.filter(t => t.completedAt && isSameDay(new Date(t.completedAt), today)).length;
    const todayHabits = habits.filter(h => h.completions?.[toDateKey(today)]).length;
    const habitRate = habits.length ? todayHabits / habits.length : 0;
    const todayFocusMin = focusSessions.filter(s => s.type === 'work' && s.completedAt && isSameDay(new Date(s.completedAt), today))
      .reduce((a, s) => a + s.durationMin, 0);
    // Scale components and combine
    const taskScore = Math.min(todayTasks / 5, 1) * 40;
    const habitScore = habitRate * 30;
    const focusScore = Math.min(todayFocusMin / 90, 1) * 30;
    return Math.round(taskScore + habitScore + focusScore);
  }, [tasks, habits, focusSessions]);

  // Most productive day of week (last 30d)
  const dayTotals = useMemo(() => {
    const totals = [0,0,0,0,0,0,0];
    tasks.forEach(t => {
      if (t.completedAt && new Date(t.completedAt) > addDays(today, -30)) totals[new Date(t.completedAt).getDay()]++;
    });
    return totals;
  }, [tasks]);
  const bestDay = dayTotals.indexOf(Math.max(...dayTotals));
  const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

  // Smart suggestions
  const suggestions = useMemo(() => {
    const s = [];
    const overdue = tasks.filter(t => !t.completed && t.dueDate && new Date(t.dueDate) < today && !isSameDay(new Date(t.dueDate), today));
    if (overdue.length > 2) s.push(`You have ${overdue.length} overdue tasks. A brief triage pass now will reduce drag all week.`);
    if (habits.length === 0) s.push('You haven’t added any habits yet. Start with one — the smallest one you can imagine sticking to.');
    const longStreaks = habits.filter(h => calcStreak(h) >= 7);
    if (longStreaks.length > 0) s.push(`Great consistency on ${longStreaks.map(h => `"${h.name}"`).join(', ')}. Streaks compound — protect them.`);
    if (focusMin30 < 60 && focusSessions.length < 5) s.push('Try a single 25-minute focus session today. Often the hardest part is the first minute.');
    const neverStarted = tasks.filter(t => !t.completed && new Date(t.createdAt) < addDays(today, -14));
    if (neverStarted.length >= 3) s.push(`${neverStarted.length} tasks have been sitting for over two weeks. Either schedule them or delete them — staleness is a tax on attention.`);
    if (tasks.length > 0 && tasks.filter(t => t.completed).length / tasks.length > 0.8) s.push('Strong completion rate. Consider raising the bar — add something ambitious.');
    if (s.length === 0) s.push('Nothing needs your attention right now. Go do the work.');
    return s.slice(0, 3);
  }, [tasks, habits, focusSessions]);

  const maxTaskCount = Math.max(1, ...taskCompletions7.map(d => d.count));
  const maxFocusMin = Math.max(1, ...focusMinutes7.map(d => d.minutes));

  return (
    <div className="max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>Insights</h1>
        <p className={`${theme.textMuted} text-sm mt-1`}>Patterns from your last 30 days.</p>
      </div>

      {/* Score */}
      <div className={`rounded-lg border ${theme.border} ${theme.bgElev} p-6 mb-6`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className={`text-[10px] tracking-widest uppercase ${theme.textDim}`}>Today's score</div>
            <div className={`font-serif text-5xl ${theme.text} mt-1`}>{score}<span className={`text-xl ${theme.textMuted}`}>/100</span></div>
          </div>
          <div className="text-right">
            <div className={`text-xs ${theme.textMuted}`}>
              {score >= 75 ? 'Strong day.' : score >= 45 ? 'Solid progress.' : score >= 20 ? 'Getting started.' : 'Day is young.'}
            </div>
          </div>
        </div>
        <div className={`h-2 rounded-full ${theme.bgElev2} overflow-hidden`}>
          <div className="h-full transition-all" style={{ width: `${score}%`, background: score >= 75 ? '#7fb069' : score >= 40 ? '#d4a14a' : '#d87a6a' }} />
        </div>
        <div className={`text-[10px] ${theme.textDim} mt-2`}>Score blends tasks completed, habits done, and focused minutes.</div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <StatCard theme={theme} label="Tasks done (30d)" value={tasksCompleted30} icon={CheckSquare} mono />
        <StatCard theme={theme} label="Focus min (30d)" value={focusMin30} icon={Timer} mono />
        <StatCard theme={theme} label="Habit rate (30d)" value={`${habitConsistency30}%`} icon={Target} mono />
        <StatCard theme={theme} label="Best day" value={dayTotals[bestDay] > 0 ? dayNames[bestDay].slice(0,3) : '—'} icon={TrendingUp} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Panel theme={theme} title="Tasks completed — last 7 days">
          <div className="flex items-end gap-2 h-32">
            {taskCompletions7.map(({ date, count }) => (
              <div key={toDateKey(date)} className="flex-1 flex flex-col items-center gap-1.5">
                <div className={`text-[10px] font-mono ${theme.textDim}`}>{count}</div>
                <div className="w-full rounded-t transition-all" style={{ height: `${(count / maxTaskCount) * 100}%`, background: count > 0 ? '#d4a14a' : undefined, minHeight: count > 0 ? 2 : 0, opacity: count > 0 ? 1 : 0 }} />
                <div className={`text-[10px] uppercase tracking-widest ${theme.textDim}`}>{date.toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel theme={theme} title="Focus minutes — last 7 days">
          <div className="flex items-end gap-2 h-32">
            {focusMinutes7.map(({ date, minutes }) => (
              <div key={toDateKey(date)} className="flex-1 flex flex-col items-center gap-1.5">
                <div className={`text-[10px] font-mono ${theme.textDim}`}>{minutes}</div>
                <div className="w-full rounded-t transition-all" style={{ height: `${(minutes / maxFocusMin) * 100}%`, background: minutes > 0 ? '#7fb069' : undefined, minHeight: minutes > 0 ? 2 : 0, opacity: minutes > 0 ? 1 : 0 }} />
                <div className={`text-[10px] uppercase tracking-widest ${theme.textDim}`}>{date.toLocaleDateString(undefined, { weekday: 'narrow' })}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <Panel theme={theme} title="Smart suggestions">
        <div className="space-y-2.5">
          {suggestions.map((s, i) => (
            <div key={i} className={`flex items-start gap-2 p-3 rounded-md ${theme.bgElev2} border ${theme.border}`}>
              <Sparkles size={14} className={`${theme.accent} mt-0.5 shrink-0`} />
              <p className={`text-sm ${theme.text}`}>{s}</p>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ============================================================================
// SETTINGS
// ============================================================================
function SettingsView({ syncKey, changeSyncKey, settings, setSettings, theme, tasks, events, notes, habits, focusSessions, setTasks, setEvents, setNotes, setHabits, setFocusSessions, showToast }) {
  const [newKeyInput, setNewKeyInput] = useState('');
  const [showConfirmClear, setShowConfirmClear] = useState(false);

  const copyKey = async () => {
    try {
      await navigator.clipboard.writeText(syncKey);
      showToast('success', 'Sync key copied');
    } catch {
      showToast('error', 'Copy failed — select and copy manually');
    }
  };

  const exportData = () => {
    const data = { version: 1, syncKey, exportedAt: new Date().toISOString(), tasks, events, notes, habits, focusSessions, settings };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `atelier-backup-${toDateKey(new Date())}.json`;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('success', 'Backup downloaded');
  };

  const importData = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.tasks) setTasks(data.tasks);
        if (data.events) setEvents(data.events);
        if (data.notes) setNotes(data.notes);
        if (data.habits) setHabits(data.habits);
        if (data.focusSessions) setFocusSessions(data.focusSessions);
        if (data.settings) setSettings(data.settings);
        showToast('success', 'Backup restored');
      } catch {
        showToast('error', 'Invalid backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const switchKey = async () => {
    const cleaned = newKeyInput.trim();
    if (!cleaned) return;
    await changeSyncKey(cleaned);
    setNewKeyInput('');
    showToast('success', 'Switched sync key. Reloading your data…');
  };

  const clearAll = () => {
    setTasks([]); setEvents([]); setNotes([]); setHabits([]); setFocusSessions([]);
    setShowConfirmClear(false);
    showToast('info', 'All data cleared for this sync key');
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <h1 className={`font-serif text-2xl md:text-3xl ${theme.text}`}>Settings</h1>
        <p className={`${theme.textMuted} text-sm mt-1`}>Your sync key, preferences, and data.</p>
      </div>

      {/* Sync key */}
      <div className={`rounded-lg border ${theme.border} ${theme.bgElev} p-5 mb-5`}>
        <div className="flex items-center gap-2 mb-3">
          <Key size={16} className={theme.accent} />
          <h2 className={`font-serif ${theme.text} text-lg`}>Sync key</h2>
        </div>
        <p className={`${theme.textMuted} text-sm mb-3`}>
          This is your anonymous identity. Copy it to any other device to access the same data. Keep it private — anyone with the key can read your data.
        </p>
        <div className="flex items-center gap-2 mb-4">
          <code className={`flex-1 font-mono text-xs md:text-sm ${theme.bgElev2} ${theme.text} border ${theme.border} rounded-md px-3 py-2 truncate`}>
            {syncKey || '…'}
          </code>
          <Button theme={theme} variant="ghost" onClick={copyKey}><Copy size={14}/>Copy</Button>
        </div>
        <div className={`pt-4 border-t ${theme.border}`}>
          <div className={`text-xs ${theme.textMuted} mb-2`}>Switch to another sync key (loads that key's data):</div>
          <div className="flex gap-2">
            <Input value={newKeyInput} onChange={setNewKeyInput} placeholder="Paste sync key…" theme={theme} />
            <Button theme={theme} variant="primary" onClick={switchKey} disabled={!newKeyInput.trim()}>Switch</Button>
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div className={`rounded-lg border ${theme.border} ${theme.bgElev} p-5 mb-5`}>
        <h2 className={`font-serif ${theme.text} text-lg mb-4`}>Preferences</h2>
        <div className="space-y-3">
          <Row label="Theme" theme={theme}>
            <select value={settings.theme} onChange={e => setSettings({ ...settings, theme: e.target.value })}
              className={`rounded-md border px-3 py-1.5 text-sm outline-none ${theme.input} ${theme.text}`}>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </Row>
          <Row label="Week starts on" theme={theme}>
            <select value={settings.weekStart} onChange={e => setSettings({ ...settings, weekStart: Number(e.target.value) })}
              className={`rounded-md border px-3 py-1.5 text-sm outline-none ${theme.input} ${theme.text}`}>
              <option value={1}>Monday</option>
              <option value={0}>Sunday</option>
            </select>
          </Row>
        </div>
      </div>

      {/* Data */}
      <div className={`rounded-lg border ${theme.border} ${theme.bgElev} p-5 mb-5`}>
        <h2 className={`font-serif ${theme.text} text-lg mb-3`}>Your data</h2>
        <div className={`text-xs ${theme.textMuted} mb-4`}>
          {tasks.length} tasks · {events.length} events · {notes.length} notes · {habits.length} habits · {focusSessions.length} focus sessions
        </div>
        <div className="flex flex-wrap gap-2">
          <Button theme={theme} variant="ghost" onClick={exportData}><Download size={14}/>Export backup</Button>
          <label className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-sm cursor-pointer ${theme.text} ${theme.bgElev2} border ${theme.border} hover:${theme.borderStrong}`}>
            <Upload size={14}/>Import backup
            <input type="file" accept="application/json" className="hidden" onChange={importData} />
          </label>
          <Button theme={theme} variant="danger" onClick={() => setShowConfirmClear(true)}><Trash2 size={14}/>Clear all data</Button>
        </div>
      </div>

      {/* About */}
      <div className={`rounded-lg border ${theme.border} ${theme.bgElev} p-5`}>
        <h2 className={`font-serif ${theme.text} text-lg mb-2`}>About</h2>
        <p className={`text-sm ${theme.textMuted}`}>
          Atelier is a personal life dashboard: calendar, tasks, notes, habits, and focus time, all in one quiet instrument.
          No accounts, no tracking. Your data is keyed by your anonymous sync key — share it across your own devices to keep them in sync.
        </p>
      </div>

      {showConfirmClear && (
        <Modal open onClose={() => setShowConfirmClear(false)} title="Clear all data?" theme={theme} widthClass="max-w-sm">
          <p className={`text-sm ${theme.text} mb-4`}>
            This will delete all tasks, events, notes, habits, and focus sessions for this sync key. This can't be undone from within the app.
          </p>
          <p className={`text-xs ${theme.textMuted} mb-5`}>Consider exporting a backup first.</p>
          <div className="flex justify-end gap-2">
            <Button theme={theme} variant="ghost" onClick={() => setShowConfirmClear(false)}>Cancel</Button>
            <Button theme={theme} variant="danger" onClick={clearAll}>Yes, clear everything</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Row({ label, children, theme }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className={`text-sm ${theme.text}`}>{label}</span>
      <div>{children}</div>
    </div>
  );
}

// ============================================================================
// MAIN APP
// ============================================================================
export default function App() {
  useEffect(() => { ensureFonts(); }, []);

  const { syncKey, ready: syncReady } = useSyncKey();

  // Data buckets (auto-persist under sync key)
  const [tasks, setTasks, tasksLoaded] = usePersistentState('tasks', [], syncKey);
  const [events, setEvents, eventsLoaded] = usePersistentState('events', [], syncKey);
  const [notes, setNotes, notesLoaded] = usePersistentState('notes', [], syncKey);
  const [habits, setHabits, habitsLoaded] = usePersistentState('habits', [], syncKey);
  const [focusSessions, setFocusSessions, focusLoaded] = usePersistentState('focus', [], syncKey);
  const [settings, setSettings, settingsLoaded] = usePersistentState('settings', DEFAULT_SETTINGS, syncKey);

  const theme = settings.theme === 'light' ? THEMES.light : THEMES.dark;
  const toggleTheme = () => setSettings({ ...settings, theme: settings.theme === 'dark' ? 'light' : 'dark' });

  const [active, setActive] = useState('dashboard');
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const fullyLoaded = syncReady && tasksLoaded && eventsLoaded && notesLoaded && habitsLoaded && focusLoaded && settingsLoaded;

  // --- Sync key change wrapper that actually reloads everything ---
  const changeSyncKey = useCallback(async (newKey) => {
    const cleaned = String(newKey || '').trim();
    if (!cleaned) return;
    await storage.set(SYNC_KEY_LOCAL, cleaned, false);
    // force a full app reload by reloading the iframe / page
    if (typeof window !== 'undefined' && window.location && window.location.reload) {
      window.location.reload();
    }
  }, []);

  if (!fullyLoaded) {
    return (
      <div className={`min-h-screen ${theme.bg} ${theme.text} flex items-center justify-center`} style={{ fontFamily: 'Geist, system-ui, sans-serif' }}>
        <div className="flex items-center gap-2.5">
          <div className={`w-2 h-2 rounded-full ${theme.accentBg} animate-pulse`} />
          <span className={`text-sm ${theme.textMuted}`}>Preparing your workspace…</span>
        </div>
      </div>
    );
  }

  let viewEl;
  switch (active) {
    case 'dashboard': viewEl = <DashboardView tasks={tasks} events={events} habits={habits} focusSessions={focusSessions} setActive={setActive} theme={theme} />; break;
    case 'calendar': viewEl = <CalendarView events={events} setEvents={setEvents} theme={theme} settings={settings} />; break;
    case 'tasks': viewEl = <TasksView tasks={tasks} setTasks={setTasks} theme={theme} />; break;
    case 'notes': viewEl = <NotesView notes={notes} setNotes={setNotes} theme={theme} />; break;
    case 'habits': viewEl = <HabitsView habits={habits} setHabits={setHabits} theme={theme} />; break;
    case 'focus': viewEl = <FocusView focusSessions={focusSessions} setFocusSessions={setFocusSessions} tasks={tasks} settings={settings} setSettings={setSettings} theme={theme} showToast={showToast} />; break;
    case 'insights': viewEl = <InsightsView tasks={tasks} events={events} habits={habits} focusSessions={focusSessions} theme={theme} />; break;
    case 'settings': viewEl = <SettingsView syncKey={syncKey} changeSyncKey={changeSyncKey} settings={settings} setSettings={setSettings} theme={theme}
      tasks={tasks} events={events} notes={notes} habits={habits} focusSessions={focusSessions}
      setTasks={setTasks} setEvents={setEvents} setNotes={setNotes} setHabits={setHabits} setFocusSessions={setFocusSessions}
      showToast={showToast} />; break;
    default: viewEl = null;
  }

  return (
    <div className={`min-h-screen ${theme.bg} ${theme.text} antialiased`}
      style={{ fontFamily: 'Geist, system-ui, -apple-system, sans-serif' }}>
      <style>{`
        @keyframes fadein { from { opacity: 0; transform: translate(-50%, 6px);} to {opacity: 1; transform: translate(-50%, 0);} }
        .font-serif { font-family: 'Fraunces', Georgia, serif; font-optical-sizing: auto; }
        .font-mono { font-family: 'JetBrains Mono', ui-monospace, monospace; }
        * { -webkit-tap-highlight-color: transparent; }
        input[type="datetime-local"]::-webkit-calendar-picker-indicator { filter: ${settings.theme === 'dark' ? 'invert(0.7)' : 'none'}; }
        input[type="number"]::-webkit-inner-spin-button, input[type="number"]::-webkit-outer-spin-button { opacity: 0.4; }
      `}</style>

      <div className="flex">
        <Sidebar active={active} setActive={setActive} theme={theme} onToggleTheme={toggleTheme} />
        <main className="flex-1 min-w-0">
          <MobileTopbar active={active} theme={theme} onOpenMenu={() => setMenuOpen(true)} />
          <div className="p-4 md:p-8 pb-20 md:pb-8">{viewEl}</div>
        </main>
      </div>

      <BottomNav active={active} setActive={setActive} theme={theme} />
      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} active={active} setActive={setActive} theme={theme} onToggleTheme={toggleTheme} />
      <Toast toast={toast} theme={theme} />
    </div>
  );
}
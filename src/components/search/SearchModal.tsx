import { useState, useEffect, useRef, useCallback } from 'react';

interface SearchResult {
  type: string;
  title: string;
  description: string;
  url: string;
  image: string | null;
  badge: string;
  score: number;
  slug: string;
  meta?: Record<string, any>;
}

interface SearchResponse {
  query: string;
  results: SearchResult[];
  grouped: Record<string, SearchResult[]>;
  total: number;
}

const BADGE_COLORS: Record<string, string> = {
  guia: 'bg-emerald-100 text-emerald-800',
  curso: 'bg-blue-100 text-blue-800',
  taller: 'bg-amber-100 text-amber-800',
  protocolo: 'bg-purple-100 text-purple-800',
  formato: 'bg-teal-100 text-teal-800',
  plano: 'bg-sky-100 text-sky-800',
  ruta: 'bg-rose-100 text-rose-800',
  microleccion: 'bg-indigo-100 text-indigo-800',
  acompanamiento: 'bg-orange-100 text-orange-800',
  evento: 'bg-pink-100 text-pink-800',
  recurso: 'bg-neutral-100 text-neutral-700',
};

const TYPE_ORDER = ['guia', 'curso', 'taller', 'protocolo', 'ruta', 'microleccion', 'formato', 'plano', 'acompanamiento', 'evento', 'recurso'];

export default function SearchModal() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const openHandler = () => {
      setOpen(true);
      setQuery('');
      setResults(null);
      setActiveIndex(-1);
    };
    window.addEventListener('search:open', openHandler);
    return () => window.removeEventListener('search:open', openHandler);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    if (query.length < 2) {
      setResults(null);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    abortRef.current?.abort();
    abortRef.current = controller;

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/buscar?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setResults(data);
          setActiveIndex(-1);
        }
      } catch (e) {
        if ((e as Error).name !== 'AbortError') console.error('Search failed:', e);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 250);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const flatResults = results?.results || [];

  const renderMetaLine = (item: SearchResult) => {
    const m = item.meta;
    if (!m) return null;
    const chips: { label: string; color: string }[] = [];

    if (m.categoria) chips.push({ label: m.categoria, color: 'text-emerald-700' });
    if (m.modalidad && m.modalidad !== 'N/A') chips.push({ label: m.modalidad, color: 'text-neutral-500' });
    if (m.nivel && m.nivel !== 'todos') chips.push({ label: m.nivel, color: 'text-neutral-500' });
    if (m.madurez) chips.push({ label: m.madurez, color: 'text-sky-700' });

    if (chips.length === 0) return null;
    return (
      <div className="flex flex-wrap items-center gap-1.5 mt-1">
        {chips.map((c, i) => (
          <span key={i} className={`text-[10px] uppercase tracking-wide ${c.color}`}>
            {c.label}
            {i < chips.length - 1 && <span className="text-neutral-300 ml-1.5">·</span>}
          </span>
        ))}
      </div>
    );
  };

  const navigate = useCallback((url: string) => {
    setOpen(false);
    window.location.href = url;
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, flatResults.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, -1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatResults[activeIndex]) {
      navigate(flatResults[activeIndex].url);
    }
  };

  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll('[data-result-item]');
      items[activeIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  if (!open) return null;

  const groupedEntries = results
    ? TYPE_ORDER.filter((t) => results.grouped[t]?.length).map((t) => [t, results.grouped[t]] as const)
    : [];

  let globalIndex = -1;

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Buscar">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setOpen(false)} />

      <div className="relative mx-auto mt-[8vh] max-w-2xl px-4 sm:px-0 max-h-[80vh] flex flex-col sm:rounded-2xl overflow-hidden bg-white shadow-2xl border border-[#aeb8a9] max-sm:mt-0 max-sm:h-full max-sm:max-h-full max-sm:rounded-none">
        {/* Input */}
        <div className="flex items-center gap-3 px-4 sm:px-5 py-4 border-b border-[#d5dbcf]">
          <svg className="w-5 h-5 text-[#6b7c68] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Buscar guías, cursos, protocolos, rutas…"
            className="flex-1 bg-transparent text-base sm:text-lg text-[#1a2e1a] placeholder-[#6b7c68] outline-none"
            inputMode="search"
            autoComplete="off"
          />
          {loading && (
            <svg className="w-5 h-5 text-[#2d5a3a] animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          )}
          <button
            onClick={() => setOpen(false)}
            className="hidden sm:flex items-center px-1.5 py-0.5 text-xs text-[#6b7c68] border border-[#aeb8a9] rounded"
          >
            Esc
          </button>
        </div>

        {/* Results */}
        <div ref={listRef} className="flex-1 overflow-y-auto overscroll-contain">
          {query.length < 2 && (
            <div className="px-5 py-10 text-center text-sm text-[#6b7c68]">
              Escribe al menos 2 caracteres para buscar en el catálogo
            </div>
          )}

          {query.length >= 2 && !loading && results && results.total === 0 && (
            <div className="px-5 py-10 text-center">
              <p className="text-[#3d5c3d] text-sm">Sin resultados para &quot;{results.query}&quot;</p>
              <p className="text-[#6b7c68] text-xs mt-1">
                Intenta con otro término o revisa la ortografía
              </p>
            </div>
          )}

          {groupedEntries.map(([type, items]) => (
            <div key={type} className="px-4 sm:px-5 pb-4">
              <div className="sticky top-0 z-10 flex items-center gap-2 py-2.5 bg-white/95 backdrop-blur-sm">
                <span
                  className={`inline-block px-2.5 py-1 text-xs font-semibold rounded-full ${BADGE_COLORS[type] || 'bg-neutral-100 text-neutral-600'}`}
                >
                  {items[0].badge}
                </span>
                <span className="text-xs text-[#6b7c68]">
                  {items.length} resultado{items.length !== 1 ? 's' : ''}
                </span>
              </div>
              <div className="space-y-2">
                {items.map((item) => {
                  globalIndex++;
                  const idx = globalIndex;
                  return (
                    <a
                      key={`${item.type}-${item.slug}`}
                      href={item.url}
                      data-result-item
                      onClick={(e) => {
                        e.preventDefault();
                        navigate(item.url);
                      }}
                      onMouseEnter={() => setActiveIndex(idx)}
                      className={`flex items-center gap-3 rounded-xl border p-3 transition-colors cursor-pointer ${
                        idx === activeIndex
                          ? 'border-[#2d5a3a]/60 bg-[#e8f0e8]'
                          : 'border-[#d5dbcf] hover:border-[#aeb8a9]'
                      }`}
                    >
                      {item.image ? (
                        <img
                          src={item.image}
                          alt=""
                          className="w-12 h-12 rounded-lg object-cover flex-shrink-0 bg-neutral-100"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-[#e8f0e8] flex items-center justify-center flex-shrink-0 text-[#6b7c68]">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                          </svg>
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#1a2e1a] truncate">{item.title}</p>
                        {item.description && (
                          <p className="text-xs text-[#6b7c68] line-clamp-2 mt-0.5">
                            {item.description}
                          </p>
                        )}
                        {item.meta && renderMetaLine(item)}
                      </div>
                      <svg
                        className="w-4 h-4 text-[#aeb8a9] flex-shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer hint */}
        {flatResults.length > 0 && (
          <div className="hidden sm:flex items-center gap-4 px-5 py-2.5 border-t border-[#d5dbcf] text-[11px] text-[#6b7c68]">
            <span>
              <kbd className="px-1 py-0.5 bg-[#e8f0e8] rounded text-[10px]">↑↓</kbd> navegar
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-[#e8f0e8] rounded text-[10px]">↵</kbd> abrir
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-[#e8f0e8] rounded text-[10px]">esc</kbd> cerrar
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

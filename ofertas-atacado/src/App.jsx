import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Download, Search, SlidersHorizontal, Users, X } from 'lucide-react';
import OfferCard from './components/OfferCard.jsx';
import ImportModal from './components/ImportModal.jsx';
import SuppliersModal from './components/SuppliersModal.jsx';
import { DEMO_SUPPLIERS, makeDemoOffers } from './data.js';
import { groupKey, normalizeSearch, useNow, useStoredState } from './lib.js';

const CAPACITY_ORDER = ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB', '2 TB'];

function Chip({ active, children, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
        active ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-300 bg-white text-slate-600 hover:border-slate-400'
      }`}
    >
      {children}
    </button>
  );
}

const toggle = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

export default function App() {
  const [suppliers, setSuppliers] = useStoredState('oa.suppliers', DEMO_SUPPLIERS);
  const [offers, setOffers] = useStoredState('oa.offers', makeDemoOffers);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('price');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [fCap, setFCap] = useState([]);
  const [fColor, setFColor] = useState([]);
  const [fSupplier, setFSupplier] = useState([]);
  const [modal, setModal] = useState(null);
  const [toast, setToast] = useState('');
  const now = useNow();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const supplierById = useMemo(() => Object.fromEntries(suppliers.map((s) => [s.id, s])), [suppliers]);

  // Menor preço de cada modelo+capacidade (+condição), considerando todos os fornecedores.
  const bestByGroup = useMemo(() => {
    const m = {};
    for (const o of offers) {
      const k = groupKey(o);
      m[k] = m[k] ? { min: Math.min(m[k].min, o.price), n: m[k].n + 1 } : { min: o.price, n: 1 };
    }
    return m;
  }, [offers]);

  const options = useMemo(() => {
    const caps = [...new Set(offers.map((o) => o.capacity).filter(Boolean))].sort(
      (a, b) => CAPACITY_ORDER.indexOf(a) - CAPACITY_ORDER.indexOf(b),
    );
    const colors = [...new Set(offers.map((o) => o.color).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const sups = suppliers.filter((s) => offers.some((o) => o.supplierId === s.id));
    return { caps, colors, sups };
  }, [offers, suppliers]);

  const visible = useMemo(() => {
    const terms = normalizeSearch(query).split(' ').filter(Boolean);
    const list = offers.filter((o) => {
      if (fCap.length && !fCap.includes(o.capacity)) return false;
      if (fColor.length && !fColor.includes(o.color)) return false;
      if (fSupplier.length && !fSupplier.includes(o.supplierId)) return false;
      if (!terms.length) return true;
      const hay = normalizeSearch(
        [o.model, o.capacity, o.color, o.condition, supplierById[o.supplierId]?.name].filter(Boolean).join(' '),
      );
      const compact = hay.replace(/\s/g, '');
      return terms.every((t) => hay.includes(t) || compact.includes(t));
    });
    return list.sort((a, b) => (sort === 'price' ? a.price - b.price || b.postedAt - a.postedAt : b.postedAt - a.postedAt));
  }, [offers, query, fCap, fColor, fSupplier, sort, supplierById]);

  const activeSuppliers = new Set(visible.map((o) => o.supplierId)).size;
  const activeFilters = fCap.length + fColor.length + fSupplier.length;

  function handleImport({ supplier, isNew, offers: incoming, replace }) {
    if (isNew) setSuppliers((s) => [...s, supplier]);
    setOffers((prev) => [...(replace ? prev.filter((o) => o.supplierId !== supplier.id) : prev), ...incoming]);
    setModal(null);
    setToast(`${incoming.length} ofertas de ${supplier.name} adicionadas`);
  }

  return (
    <div className="min-h-dvh bg-slate-100 pb-16">
      <header className="sticky top-0 z-30 bg-navy-900 text-white shadow-lg">
        <div className="mx-auto max-w-6xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-4">
          <div className="flex items-center gap-2 py-1">
            <h1 className="flex-1 text-xl font-black tracking-tight sm:text-2xl">Ofertas de Atacado</h1>
            <button
              onClick={() => setModal('suppliers')}
              className="rounded-xl p-2 text-white/80 hover:bg-white/10"
              aria-label="Fornecedores"
              title="Fornecedores"
            >
              <Users size={20} />
            </button>
            <button
              onClick={() => setModal('import')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-sm font-bold text-navy-900 hover:bg-slate-100"
            >
              <Download size={16} />
              <span className="hidden sm:inline">Importar Lista do WhatsApp</span>
              <span className="sm:hidden">Importar</span>
            </button>
          </div>
          <div className="relative mt-3">
            <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              type="search"
              placeholder="Buscar: iPhone 17 Pro Max, 256 GB, preto…"
              className="w-full rounded-2xl border-0 bg-white py-3.5 pl-12 pr-11 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-white/25"
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Limpar busca"
              >
                <X size={18} />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4">
        <section className="mt-4 rounded-2xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center gap-2 p-3">
            <button
              onClick={() => setFiltersOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              aria-expanded={filtersOpen}
            >
              <SlidersHorizontal size={16} /> Filtros
              {activeFilters > 0 && (
                <span className="rounded-full bg-wine-600 px-1.5 text-[11px] font-bold text-white">{activeFilters}</span>
              )}
              <ChevronDown size={16} className={`transition ${filtersOpen ? 'rotate-180' : ''}`} />
            </button>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none"
              aria-label="Ordenar"
            >
              <option value="price">Menor Preço</option>
              <option value="recent">Mais Recente</option>
            </select>
            <p className="ml-auto text-sm text-slate-500">
              <strong className="text-navy-900">{visible.length}</strong> {visible.length === 1 ? 'oferta' : 'ofertas'} ·{' '}
              <strong className="text-navy-900">{activeSuppliers}</strong> {activeSuppliers === 1 ? 'fornecedor' : 'fornecedores'}
            </p>
          </div>

          {filtersOpen && (
            <div className="space-y-3 border-t border-slate-100 p-3">
              {[
                ['Capacidade', options.caps.map((c) => [c, c]), fCap, setFCap],
                ['Cor', options.colors.map((c) => [c, c]), fColor, setFColor],
                ['Fornecedor', options.sups.map((s) => [s.id, s.name]), fSupplier, setFSupplier],
              ].map(([label, opts, sel, set]) => (
                <div key={label}>
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-slate-400">{label}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {opts.map(([v, text]) => (
                      <Chip key={v} active={sel.includes(v)} onClick={() => set(toggle(sel, v))}>
                        {text}
                      </Chip>
                    ))}
                  </div>
                </div>
              ))}
              {activeFilters > 0 && (
                <button
                  onClick={() => { setFCap([]); setFColor([]); setFSupplier([]); }}
                  className="text-sm font-semibold text-wine-600 hover:underline"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          )}
        </section>

        {visible.length === 0 ? (
          <div className="mt-16 text-center text-slate-500">
            <p className="font-semibold">Nenhuma oferta encontrada.</p>
            <p className="mt-1 text-sm">Ajuste a busca/filtros ou importe uma lista do WhatsApp.</p>
          </div>
        ) : (
          <div className="mt-6 grid gap-x-4 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((o) => {
              const g = bestByGroup[groupKey(o)];
              return (
                <OfferCard
                  key={o.id}
                  offer={o}
                  supplier={supplierById[o.supplierId]}
                  now={now}
                  best={g.n > 1 && o.price === g.min}
                  diff={o.price - g.min}
                  onDelete={() => setOffers((list) => list.filter((x) => x.id !== o.id))}
                  onToast={setToast}
                />
              );
            })}
          </div>
        )}

        <p className="mt-10 text-center text-xs text-slate-400">
          Dados salvos só neste aparelho. O app não se conecta ao WhatsApp: você cola as listas e os botões apenas
          abrem a conversa para você enviar.
        </p>
      </main>

      {toast && (
        <div className="fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4">
          <div className="rounded-full bg-navy-950 px-4 py-2 text-sm font-medium text-white shadow-lg">{toast}</div>
        </div>
      )}

      {modal === 'import' && (
        <ImportModal suppliers={suppliers} onClose={() => setModal(null)} onImport={handleImport} />
      )}
      {modal === 'suppliers' && (
        <SuppliersModal
          suppliers={suppliers}
          offers={offers}
          onClose={() => setModal(null)}
          onChange={(id, patch) => setSuppliers((list) => list.map((s) => (s.id === id ? { ...s, ...patch } : s)))}
          onDelete={(id) => {
            setSuppliers((list) => list.filter((s) => s.id !== id));
            setOffers((list) => list.filter((o) => o.supplierId !== id));
          }}
          onClearOffers={() => setOffers([])}
          onRestoreDemo={() => {
            setSuppliers(DEMO_SUPPLIERS);
            setOffers(makeDemoOffers());
            setModal(null);
          }}
        />
      )}
    </div>
  );
}

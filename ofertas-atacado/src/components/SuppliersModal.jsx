import { useState } from 'react';
import { RotateCcw, Trash2, X } from 'lucide-react';
import { normalizePhone } from '../parser.js';

export default function SuppliersModal({ suppliers, offers, onChange, onDelete, onClearOffers, onRestoreDemo, onClose }) {
  const count = (id) => offers.filter((o) => o.supplierId === id).length;
  // Confirmação em dois toques (sem pop-ups do navegador).
  const [armed, setArmed] = useState(null);
  const ask = (key, action) => {
    if (armed === key) { setArmed(null); action(); }
    else { setArmed(key); setTimeout(() => setArmed((a) => (a === key ? null : a)), 3000); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy-950/60 sm:items-center sm:p-4" onClick={onClose}>
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center border-b border-slate-100 px-5 py-4">
          <h2 className="flex-1 text-lg font-bold text-navy-900">Fornecedores</h2>
          <button onClick={onClose} className="-mr-2 rounded-lg p-1.5 hover:bg-slate-100" aria-label="Fechar">
            <X size={20} />
          </button>
        </header>
        <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
          {suppliers.length === 0 && <p className="text-sm text-slate-500">Nenhum fornecedor ainda. Importe uma lista para criar.</p>}
          {suppliers.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 p-3">
              <div className="flex items-center gap-2">
                <input
                  value={s.name}
                  onChange={(e) => onChange(s.id, { name: e.target.value.toUpperCase() })}
                  className="min-w-0 flex-1 rounded-lg px-1 py-0.5 text-sm font-bold uppercase focus:outline-none focus:ring-2 focus:ring-navy-700/20"
                />
                <span className="text-xs text-slate-400">{count(s.id)} ofertas</span>
                <button
                  onClick={() => ask(s.id, () => onDelete(s.id))}
                  className={`rounded-md p-1 text-xs font-semibold ${armed === s.id ? 'bg-rose-600 px-2 text-white' : 'text-slate-300 hover:text-rose-600'}`}
                  aria-label="Remover fornecedor e suas ofertas"
                >
                  {armed === s.id ? 'Remover?' : <Trash2 size={15} />}
                </button>
              </div>
              <input
                defaultValue={s.phone}
                onBlur={(e) => onChange(s.id, { phone: normalizePhone(e.target.value) })}
                inputMode="tel"
                placeholder="WhatsApp com DDD (opcional)"
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm focus:border-navy-700 focus:outline-none"
              />
            </div>
          ))}
          <p className="pt-1 text-xs text-slate-400">
            Sem número, o botão de WhatsApp abre o app para você escolher o contato.
          </p>
        </div>
        <footer className="flex gap-2 border-t border-slate-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            onClick={() => ask('clear', onClearOffers)}
            className={`flex-1 rounded-xl border py-2.5 text-sm font-semibold ${armed === 'clear' ? 'border-rose-600 bg-rose-600 text-white' : 'border-rose-200 text-rose-700 hover:bg-rose-50'}`}
          >
            {armed === 'clear' ? 'Toque de novo p/ apagar' : 'Apagar ofertas'}
          </button>
          <button
            onClick={() => ask('demo', onRestoreDemo)}
            className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2.5 text-sm font-semibold ${armed === 'demo' ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
          >
            <RotateCcw size={14} /> {armed === 'demo' ? 'Toque de novo' : 'Dados de exemplo'}
          </button>
        </footer>
      </div>
    </div>
  );
}

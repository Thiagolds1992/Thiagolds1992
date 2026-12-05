import { useEffect, useState } from 'react';
import { brl, stripAccents } from './parser.js';

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function timeAgo(ts, now) {
  const s = Math.max(0, Math.floor((now - ts) / 1000));
  if (s < 60) return 'agora';
  const m = Math.floor(s / 60);
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `há ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

export function useNow(interval = 30_000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), interval);
    return () => clearInterval(t);
  }, [interval]);
  return now;
}

/** Estado salvo no próprio aparelho (localStorage). */
export function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return JSON.parse(raw);
    } catch { /* sem storage: segue em memória */ }
    return typeof initial === 'function' ? initial() : initial;
  });
  useEffect(() => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignora */ }
  }, [key, value]);
  return [value, setValue];
}

// Busca tolerante: sem acento, "256gb" == "256 gb", todas as palavras precisam aparecer.
export function normalizeSearch(s) {
  return stripAccents(String(s || ''))
    .toLowerCase()
    .replace(/(\d+)\s*(gb|tb)/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();
}

export const groupKey = (o) => `${o.model}|${o.capacity || ''}|${o.condition || ''}`;

export const offerTitle = (o) => [o.model, o.capacity, o.color].filter(Boolean).join(' ');

export function copyText(o) {
  const details = [o.capacity, o.color, o.condition].filter(Boolean).join(' · ');
  return [`📱 *${o.model.toUpperCase()}*`, details, `💰 *${brl(o.price)}*`].filter(Boolean).join('\n');
}

export function whatsappLink(o, supplier) {
  const msg =
    `Olá! Ainda tem disponível o *${offerTitle(o)}*` +
    `${o.condition ? ` (${o.condition.toLowerCase()})` : ''} por ${brl(o.price)}? Vi na sua lista.`;
  const phone = supplier?.phone || '';
  // wa.me é o link oficial "clique para conversar": só abre a conversa, você revisa e envia.
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}

export async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* ignora */ }
    ta.remove();
    return ok;
  }
}

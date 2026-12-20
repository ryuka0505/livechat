import { classifyIntent } from './llm.js';

// Kata sisipan yang dibuang sebelum matching
const FILLER_WORDS = [
  'bos', 'kak', 'min', 'bang', 'gan', 'bro', 'sis', 'om', 'tante',
  'saya', 'aku', 'gue', 'gua', 'ane',
  'nih', 'dong', 'sih', 'lah', 'deh', 'ya', 'yaa', 'yah', 'mah', 'kah',
  'please', 'plis', 'pls', 'tolong',
];

function normalizeText(text) {
  let t = (text || '').toLowerCase();
  t = t.replace(/[^\w\s]/g, ' ');
  const words = t.split(/\s+/).filter(w => w && !FILLER_WORDS.includes(w));
  return words.join(' ').trim();
}

export async function detectIntent(message, intents, tenant = null) {
  const normalizedText = normalizeText(message);

  if (!normalizedText) {
    if (tenant?.aiEnabled && tenant?.aiApiKey) {
      const intent = await classifyIntent(message, intents, tenant);
      if (intent) return { intent, method: 'llm' };
    }
    return { intent: null, method: 'none' };
  }

  const sorted = [...intents].sort((a, b) => (b.priority || 0) - (a.priority || 0));

  for (const intent of sorted) {
    const keywords = Array.isArray(intent.keywords) ? intent.keywords : [];
    if (!keywords.length) continue;

    const matched = keywords.some((kw) => {
      const kwNormalized = normalizeText(kw);
      if (!kwNormalized) return false;
      if (kwNormalized.includes(' ')) {
        return normalizedText.includes(kwNormalized);
      }
      const escaped = kwNormalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return new RegExp('\\b' + escaped + '\\b', 'i').test(normalizedText);
    });

    if (matched) {
      return { intent, method: 'keyword' };
    }
  }

  if (tenant?.aiEnabled && tenant?.aiApiKey) {
    const intent = await classifyIntent(message, sorted, tenant);
    if (intent) return { intent, method: 'llm' };
  }

  return { intent: null, method: 'none' };
}

export function findIntentByTag(intents, tag) {
  return intents.find((i) => i.tag === tag);
}

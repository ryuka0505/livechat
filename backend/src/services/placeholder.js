/**
 * Ganti placeholder di template dengan data aktual
 * Support: {nama}, {user}, {bot}, {tenant}, {waktu}, {tanggal}
 */
export function replacePlaceholders(text, session, tenant) {
  if (!text) return text;

  const now = new Date();
  const waktu = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  const tanggal = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });

  return text
    .replace(/\{nama\}/g, session?.customerName || 'bos')
    .replace(/\{user\}/g, session?.customerUsername || '-')
    .replace(/\{bot\}/g, tenant?.botName || 'Customer Service')
    .replace(/\{tenant\}/g, tenant?.name || '')
    .replace(/\{waktu\}/g, waktu)
    .replace(/\{tanggal\}/g, tanggal);
}

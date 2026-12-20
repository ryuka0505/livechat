/**
 * Cek apakah harus handover ke admin
 * Return: { should: boolean, reason: string|null, failCount: number }
 */
export function checkHandover({ message, tenant, session, intent }) {
  const rules = tenant.rules || [];
  const text = (message || '').toLowerCase();

  // 1. Customer minta admin eksplisit
  const explicit = rules.find((r) => r.ruleType === 'explicit_request' && r.isActive);
  if (explicit) {
    const triggers = explicit.config?.keywords || ['admin', 'cs', 'manusia', 'customer service'];
    if (triggers.some((kw) => text.includes(kw.toLowerCase()))) {
      return { should: true, reason: 'explicit_request' };
    }
  }

  // 2. Kata komplain berat
  const keywordRule = rules.find((r) => r.ruleType === 'keyword' && r.isActive);
  if (keywordRule) {
    const triggers = keywordRule.config?.keywords || [];
    if (triggers.some((kw) => text.includes(kw.toLowerCase()))) {
      return { should: true, reason: 'keyword_match' };
    }
  }

  // 3. Gagal paham N kali (default 5x)
  const failRule = rules.find((r) => r.ruleType === 'failed_count' && r.isActive);
  if (failRule) {
    const threshold = failRule.config?.threshold || 5;
    if (!intent && (session.failCount + 1) >= threshold) {
      return { should: true, reason: 'failed_count' };
    }
  }

  return { should: false, reason: null };
}

/**
 * Cek apakah pesan ini butuh fallback menu
 * (dipanggil kalau LLM gak yakin & belum sampai threshold handover)
 */
export function shouldShowFallback({ tenant, session }) {
  const failRule = (tenant.rules || []).find(
    (r) => r.ruleType === 'failed_count' && r.isActive
  );
  const threshold = failRule?.config?.threshold || 5;
  return (session.failCount + 1) < threshold;
}

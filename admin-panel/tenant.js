const API = 'https://chat.domain.com';
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) { window.location.href = '/'; }
if (user.role === 'super') { window.location.href = '/super.html'; }

document.getElementById('userEmail').textContent = user.email;
document.getElementById('logoutBtn').onclick = () => {
  localStorage.clear();
  window.location.href = '/';
};

// ============ AUDIO NOTIF ============
let audioEnabled = true;
let audioCtx = null;
try {
  if (localStorage.getItem('lc_admin_audio') === 'off') audioEnabled = false;
} catch {}

const muteBtn = document.getElementById('muteBtn');
if (!audioEnabled) muteBtn.textContent = '🔕';

muteBtn.onclick = () => {
  audioEnabled = !audioEnabled;
  muteBtn.textContent = audioEnabled ? '🔔' : '🔕';
  try { localStorage.setItem('lc_admin_audio', audioEnabled ? 'on' : 'off'); } catch {}
};

function playNotifSound() {
  if (!audioEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const playBeep = (delay, freq) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = freq;
      osc.type = 'sine';
      const t = audioCtx.currentTime + delay;
      gain.gain.setValueAtTime(0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.start(t);
      osc.stop(t + 0.18);
    };
    playBeep(0, 880);
    playBeep(0.22, 1100);
  } catch (e) { console.warn('Audio error:', e); }
}

async function api(path, options = {}) {
  const res = await fetch(API + path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + token,
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ============ TABS ============
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll('.tab-btn').forEach(b => {
      b.classList.remove('text-blue-600', 'border-blue-600');
      b.classList.add('text-slate-500', 'border-transparent');
    });
    btn.classList.remove('text-slate-500', 'border-transparent');
    btn.classList.add('text-blue-600', 'border-blue-600');

    ['intents', 'inbox', 'handover', 'settings', 'ai', 'retention', 'embed'].forEach(t => {
      const el = document.getElementById('tab-' + t);
      if (el) el.classList.toggle('hidden', btn.dataset.tab !== t);
    });

    if (btn.dataset.tab === 'inbox') loadSessions();
    if (btn.dataset.tab === 'retention') loadRetention();
    if (btn.dataset.tab === 'embed') loadEmbed();
    if (btn.dataset.tab === 'handover') loadHandoverRules();
    if (btn.dataset.tab === 'ai') loadAISettings();
  };
});

// ============ TENANT INFO ============
let tenantData = null;

async function loadTenantInfo() {
  tenantData = await api('/api/tenant/me');
  document.getElementById('tenantName').textContent = tenantData.name;
  document.getElementById('tenantSlug').textContent = tenantData.slug;
  document.getElementById('setName').value = tenantData.name || '';
  document.getElementById('setThemeColor').value = tenantData.themeColor || '#2563eb';
  document.getElementById('setHeaderTitle').value = tenantData.headerTitle || 'Customer Service';
  document.getElementById('setBotStatus').value = tenantData.botStatus || 'Online';
  document.getElementById('setBotName').value = tenantData.botName || 'Mona Pangestu';
  document.getElementById('setBotRole').value = tenantData.botRole || 'CS';
  document.getElementById('setLabelUsername').value = tenantData.labelUsername || 'User';
  document.getElementById('setGreetingTemplate').value = tenantData.greetingTemplate || 'Halo {nama}! 👋';
  document.getElementById('setWaNumber').value = tenantData.waNumber || '';
  document.getElementById('setTgChatId').value = tenantData.tgChatId || '';

  updateAvatarPreview();
  updateGreetingPreview();
  loadFormConfig();
}

// ============ AVATAR ============
function updateAvatarPreview() {
  const preview = document.getElementById('avatarPreview');
  const avatar = tenantData?.botAvatar;
  if (avatar) {
    if (avatar.startsWith('http')) {
      preview.innerHTML = '<img src="' + avatar + '" class="w-full h-full object-cover" alt="">';
    } else {
      preview.textContent = avatar;
    }
  } else {
    preview.textContent = '🤖';
  }
}

document.getElementById('uploadAvatarBtn').onclick = () => {
  document.getElementById('avatarFile').click();
};

document.getElementById('avatarFile').onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  if (file.size > 2 * 1024 * 1024) { alert('Maksimal 2 MB'); return; }

  const reader = new FileReader();
  reader.onload = async (ev) => {
    const base64 = ev.target.result;
    try {
      const res = await api('/api/tenant/upload-avatar', {
        method: 'POST',
        body: JSON.stringify({ base64, mimeType: file.type }),
      });
      tenantData.botAvatar = res.url;
      updateAvatarPreview();
      alert('✅ Avatar berhasil di-upload');
    } catch (err) { alert('Error: ' + err.message); }
  };
  reader.readAsDataURL(file);
};

document.getElementById('removeAvatarBtn').onclick = async () => {
  if (!confirm('Hapus avatar bot?')) return;
  try {
    await api('/api/tenant/settings', {
      method: 'PUT',
      body: JSON.stringify({ botAvatar: '' }),
    });
    tenantData.botAvatar = '';
    updateAvatarPreview();
  } catch (err) { alert('Error: ' + err.message); }
};

// ============ GREETING PREVIEW ============
function updateGreetingPreview() {
  const tpl = document.getElementById('setGreetingTemplate').value || 'Halo {nama}! 👋';
  const botName = document.getElementById('setBotName').value || 'CS';
  const preview = tpl
    .replace(/\{nama\}/g, 'Ucup')
    .replace(/\{user\}/g, 'ucup123')
    .replace(/\{bot\}/g, botName)
    .replace(/\{tenant\}/g, tenantData?.name || '')
    .replace(/\{waktu\}/g, new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }))
    .replace(/\{tanggal\}/g, new Date().toLocaleDateString('id-ID'));
  document.getElementById('greetingPreview').textContent = preview;
}

document.getElementById('setGreetingTemplate').addEventListener('input', updateGreetingPreview);
document.getElementById('setBotName').addEventListener('input', updateGreetingPreview);

// ============ FORM CONFIG ============
let extraFields = [];

function loadFormConfig() {
  const fc = tenantData.formConfig || {};
  document.getElementById('formAskName').checked = fc.askName === true;
  document.getElementById('formHeaderText').value = fc.headerText || 'Selamat datang 👋';
  document.getElementById('formSubtitle').value = fc.subtitle || 'Isi data dulu ya sebelum mulai chat';
  document.getElementById('formButtonText').value = fc.buttonText || 'Mulai Chat';
  document.getElementById('formPromoText').value = fc.promoText || '';
  extraFields = Array.isArray(fc.extraFields) ? [...fc.extraFields] : [];
  renderExtraFields();
}

function renderExtraFields() {
  const list = document.getElementById('extraFieldsList');
  if (!extraFields.length) {
    list.innerHTML = '<p class="text-xs text-slate-400 italic py-2">Belum ada field tambahan.</p>';
    return;
  }
  list.innerHTML = extraFields.map((f, i) => `
    <div class="flex gap-2 items-start p-3 bg-slate-50 rounded-lg">
      <div class="flex-1 grid grid-cols-1 md:grid-cols-3 gap-2">
        <input data-idx="${i}" data-key="label" placeholder="Label" value="${f.label || ''}" class="px-2 py-1.5 border rounded text-sm">
        <input data-idx="${i}" data-key="placeholder" placeholder="Placeholder" value="${f.placeholder || ''}" class="px-2 py-1.5 border rounded text-sm">
        <div class="flex items-center gap-2">
          <label class="flex items-center gap-1 text-xs">
            <input type="checkbox" data-idx="${i}" data-key="required" ${f.required ? 'checked' : ''}>
            Wajib
          </label>
          <input data-idx="${i}" data-key="key" placeholder="key" value="${f.key || ''}" class="flex-1 px-2 py-1.5 border rounded text-xs font-mono">
        </div>
      </div>
      <button type="button" onclick="removeField(${i})" class="text-red-600 hover:text-red-700 text-sm px-2">✕</button>
    </div>
  `).join('');

  list.querySelectorAll('input').forEach(inp => {
    inp.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.idx);
      const key = e.target.dataset.key;
      if (key === 'required') extraFields[idx][key] = e.target.checked;
      else extraFields[idx][key] = e.target.value;
    });
    inp.addEventListener('change', (e) => {
      const idx = parseInt(e.target.dataset.idx);
      const key = e.target.dataset.key;
      if (key === 'required') extraFields[idx][key] = e.target.checked;
    });
  });
}

window.removeField = (i) => {
  extraFields.splice(i, 1);
  renderExtraFields();
};

document.getElementById('addFieldBtn').onclick = () => {
  const n = extraFields.length + 1;
  extraFields.push({
    key: 'field' + n,
    label: 'Field ' + n,
    placeholder: '',
    required: false,
  });
  renderExtraFields();
};

// ============ SETTINGS SUBMIT ============
document.getElementById('settingsForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd);

  data.formConfig = {
    askName: document.getElementById('formAskName').checked,
    headerText: document.getElementById('formHeaderText').value,
    subtitle: document.getElementById('formSubtitle').value,
    buttonText: document.getElementById('formButtonText').value,
    promoText: document.getElementById('formPromoText').value,
    extraFields: extraFields,
  };

  try {
    await api('/api/tenant/settings', { method: 'PUT', body: JSON.stringify(data) });
    alert('✅ Setting disimpan!');
    tenantData = { ...tenantData, ...data };
  } catch (err) { alert('Error: ' + err.message); }
};

// ============ AI SETTINGS ============
async function loadAISettings() {
  try {
    const s = await api('/api/tenant/ai-settings');
    document.getElementById('aiEnabled').checked = s.aiEnabled;
    document.getElementById('aiProvider').value = s.aiProvider || 'openai';
    document.getElementById('aiModel').value = s.aiModel || 'gpt-4o-mini';
    document.getElementById('aiApiKey').value = s.aiApiKey || '';
    document.getElementById('aiTemperature').value = s.aiTemperature ?? 0.7;
    document.getElementById('aiMaxTokens').value = s.aiMaxTokens ?? 300;
    document.getElementById('aiSystemPrompt').value = s.aiSystemPrompt || '';
  } catch (err) { console.error('Load AI:', err); }
}

document.getElementById('testAiBtn').onclick = async () => {
  const btn = document.getElementById('testAiBtn');
  const result = document.getElementById('aiTestResult');
  const apiKey = document.getElementById('aiApiKey').value.trim();

  if (!apiKey || apiKey.includes('...')) {
    result.textContent = '❌ Masukkan API key lengkap dulu';
    result.className = 'text-xs mt-2 text-red-600';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Testing...';
  result.textContent = '⏳ Testing...';

  try {
    const res = await api('/api/tenant/ai-test', {
      method: 'POST',
      body: JSON.stringify({
        provider: document.getElementById('aiProvider').value,
        apiKey,
        model: document.getElementById('aiModel').value,
      }),
    });
    result.textContent = '✅ ' + res.message;
    result.className = 'text-xs mt-2 text-green-600';
  } catch (err) {
    result.textContent = '❌ ' + err.message;
    result.className = 'text-xs mt-2 text-red-600';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Test';
  }
};

document.getElementById('aiForm').onsubmit = async (e) => {
  e.preventDefault();
  const apiKey = document.getElementById('aiApiKey').value.trim();

  const data = {
    aiEnabled: document.getElementById('aiEnabled').checked,
    aiProvider: document.getElementById('aiProvider').value,
    aiModel: document.getElementById('aiModel').value,
    aiTemperature: parseFloat(document.getElementById('aiTemperature').value),
    aiMaxTokens: parseInt(document.getElementById('aiMaxTokens').value),
    aiSystemPrompt: document.getElementById('aiSystemPrompt').value,
  };

  if (apiKey && !apiKey.includes('...')) {
    data.aiApiKey = apiKey;
  }

  try {
    await api('/api/tenant/ai-settings', { method: 'PUT', body: JSON.stringify(data) });
    alert('✅ Setting AI disimpan!');
    loadAISettings();
  } catch (err) { alert('Error: ' + err.message); }
};

// ============ INTENTS ============
async function loadIntents() {
  const intents = await api('/api/tenant/intents');
  const list = document.getElementById('intentList');
  if (!intents.length) {
    list.innerHTML = '<p class="text-slate-500 text-center py-8">Belum ada intent.</p>';
    return;
  }
  list.innerHTML = intents.map(i => {
    const multiCount = Array.isArray(i.responses) ? i.responses.length : 0;
    return `
    <div class="border rounded-lg p-4 hover:bg-slate-50">
      <div class="flex justify-between items-start mb-2">
        <div class="flex-1">
          <div class="flex flex-wrap items-center gap-2 mb-1">
            <span class="font-mono text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded">${i.tag}</span>
            <span class="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded">P: ${i.priority}</span>
            ${i.isPending ? '<span class="text-xs bg-purple-100 text-purple-700 px-2 py-0.5 rounded">Pending</span>' : ''}
            ${multiCount > 0 ? '<span class="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded">Multi x' + multiCount + '</span>' : ''}
            ${i.handoverAfter ? '<span class="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded">HO: ' + i.handoverAfter + 'x</span>' : ''}
            ${i.isActive ? '' : '<span class="text-xs text-red-500">Nonaktif</span>'}
          </div>
          <p class="text-xs text-slate-500">Keywords: ${i.keywords.length ? i.keywords.join(', ') : '(tidak ada)'}</p>
        </div>
        <div class="flex gap-2">
          <button onclick='editIntent(${JSON.stringify(i).replace(/'/g, "&#39;")})' class="text-blue-600 hover:text-blue-700 text-sm">Edit</button>
          <button onclick="deleteIntent('${i.id}')" class="text-red-600 hover:text-red-700 text-sm">Hapus</button>
        </div>
      </div>
      <p class="text-sm text-slate-700 whitespace-pre-wrap mt-2 line-clamp-3">${i.response}</p>
    </div>
  `;
  }).join('');
}

const intentModal = document.getElementById('intentModal');
document.getElementById('addIntentBtn').onclick = () => {
  document.getElementById('intentForm').reset();
  document.getElementById('intentForm').id.value = '';
  document.getElementById('intentModalTitle').textContent = 'Tambah Intent';
  intentModal.classList.remove('hidden');
};

document.querySelectorAll('.cancel-modal').forEach(b => b.onclick = () => intentModal.classList.add('hidden'));

document.getElementById('intentForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd);

  data.keywords = data.keywords ? data.keywords.split(',').map(k => k.trim()).filter(Boolean) : [];
  data.priority = parseInt(data.priority) || 0;
  data.handoverAfter = parseInt(data.handoverAfter) || 3;
  data.isActive = fd.get('isActive') === 'on';
  data.isPending = fd.get('isPending') === 'on';

  // Multi-response
  const hit1 = (fd.get('responseHit1') || '').trim();
  const hit2 = (fd.get('responseHit2') || '').trim();
  const hit3 = (fd.get('responseHit3') || '').trim();
  const hits = [hit1, hit2, hit3].filter(Boolean);
  data.responses = hits.length ? hits : null;

  delete data.responseHit1;
  delete data.responseHit2;
  delete data.responseHit3;

  const id = data.id;
  delete data.id;

  try {
    if (id) {
      await api('/api/tenant/intents/' + id, { method: 'PUT', body: JSON.stringify(data) });
    } else {
      await api('/api/tenant/intents', { method: 'POST', body: JSON.stringify(data) });
    }
    intentModal.classList.add('hidden');
    loadIntents();
  } catch (err) { alert('Error: ' + err.message); }
};

window.editIntent = (i) => {
  const form = document.getElementById('intentForm');
  form.id.value = i.id;
  form.tag.value = i.tag;
  form.keywords.value = i.keywords.join(', ');
  form.response.value = i.response;
  form.priority.value = i.priority;
  form.isActive.checked = i.isActive;
  form.isPending.checked = i.isPending || false;
  form.pendingResponse.value = i.pendingResponse || '';
  form.handoverAfter.value = i.handoverAfter || 3;
  form.handoverResponse.value = i.handoverResponse || '';

  const responses = Array.isArray(i.responses) ? i.responses : [];
  form.responseHit1.value = responses[0] || '';
  form.responseHit2.value = responses[1] || '';
  form.responseHit3.value = responses[2] || '';

  document.getElementById('intentModalTitle').textContent = 'Edit Intent';
  intentModal.classList.remove('hidden');
};

window.deleteIntent = async (id) => {
  if (!confirm('Hapus intent ini?')) return;
  await api('/api/tenant/intents/' + id, { method: 'DELETE' });
  loadIntents();
};

// ============ HANDOVER RULES ============
const RULE_TYPE_INFO = {
  explicit_request: { label: '🙋 Eksplisit Minta Admin', desc: 'Customer ketik "admin", "cs", dll', required: true, color: 'red' },
  keyword: { label: '⚠️ Kata Komplain', desc: 'Kata "tipu", "penipuan", dll', required: false, color: 'orange' },
  failed_count: { label: '🔁 Gagal Paham N Kali', desc: 'AI gak paham N kali', required: true, color: 'yellow' },
};

async function loadHandoverRules() {
  try {
    const rules = await api('/api/tenant/handover-rules');
    const list = document.getElementById('ruleList');
    if (!rules.length) {
      list.innerHTML = '<p class="text-slate-500 text-center py-8">Belum ada rule.</p>';
      return;
    }
    list.innerHTML = rules.map(r => {
      const info = RULE_TYPE_INFO[r.ruleType] || { label: r.ruleType, desc: '', required: false, color: 'slate' };
      let configSummary = '';
      try {
        if (r.ruleType === 'failed_count') {
          configSummary = 'Threshold: ' + (r.config?.threshold || 5) + 'x';
        } else {
          const kws = r.config?.keywords || [];
          configSummary = 'Keywords: ' + (kws.length ? kws.slice(0, 5).join(', ') + (kws.length > 5 ? '...' : '') : '—');
        }
      } catch {}

      const borderColor = r.isActive ? 'border-' + info.color + '-200 bg-' + info.color + '-50' : 'border-slate-200 bg-slate-50 opacity-60';

      return `
        <div class="border-2 rounded-lg p-4 ${borderColor}">
          <div class="flex justify-between items-start mb-2">
            <div class="flex-1">
              <div class="flex items-center gap-2 mb-1">
                <span class="font-semibold">${info.label}</span>
                ${r.isActive ? '<span class="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">Aktif</span>' : '<span class="text-xs bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full">Nonaktif</span>'}
                ${info.required ? '<span class="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">Wajib</span>' : ''}
              </div>
              <p class="text-xs text-slate-600">${info.desc}</p>
              <p class="text-xs text-slate-500 mt-1 font-mono">${configSummary}</p>
            </div>
            <div class="flex gap-1 ml-3">
              <button onclick="toggleRule('${r.id}')" class="text-xs ${r.isActive ? 'text-amber-600' : 'text-green-600'} font-medium px-2 py-1">
                ${r.isActive ? 'Nonaktifkan' : 'Aktifkan'}
              </button>
              <button onclick='editRule(${JSON.stringify(r).replace(/'/g, "&#39;")})' class="text-xs text-blue-600 font-medium px-2 py-1">Edit</button>
              ${info.required ? '' : `<button onclick="deleteRule('${r.id}')" class="text-xs text-red-600 font-medium px-2 py-1">Hapus</button>`}
            </div>
          </div>
        </div>
      `;
    }).join('');
  } catch (err) { console.error(err); }
}

const ruleModal = document.getElementById('ruleModal');
const ruleTypeSelect = document.getElementById('ruleTypeSelect');

function showConfigByType(type) {
  document.getElementById('configExplicit').classList.add('hidden');
  document.getElementById('configKeyword').classList.add('hidden');
  document.getElementById('configFailed').classList.add('hidden');
  if (type === 'explicit_request') document.getElementById('configExplicit').classList.remove('hidden');
  else if (type === 'keyword') document.getElementById('configKeyword').classList.remove('hidden');
  else if (type === 'failed_count') document.getElementById('configFailed').classList.remove('hidden');
}

ruleTypeSelect.addEventListener('change', (e) => showConfigByType(e.target.value));

document.getElementById('addRuleBtn').onclick = () => {
  document.getElementById('ruleForm').reset();
  document.getElementById('ruleForm').id.value = '';
  document.getElementById('ruleModalTitle').textContent = 'Tambah Rule Handover';
  ruleTypeSelect.value = 'explicit_request';
  ruleTypeSelect.disabled = false;
  showConfigByType('explicit_request');
  ruleModal.classList.remove('hidden');
};

document.querySelectorAll('.cancel-rule-modal').forEach(b => {
  b.onclick = () => ruleModal.classList.add('hidden');
});

window.editRule = (r) => {
  const form = document.getElementById('ruleForm');
  form.id.value = r.id;
  ruleTypeSelect.value = r.ruleType;
  ruleTypeSelect.disabled = false;
  document.getElementById('ruleModalTitle').textContent = 'Edit Rule Handover';
  form.isActive.checked = r.isActive;

  if (r.ruleType === 'explicit_request') form.keywordsExplicit.value = (r.config?.keywords || []).join(', ');
  else if (r.ruleType === 'keyword') form.keywordsKeyword.value = (r.config?.keywords || []).join(', ');
  else if (r.ruleType === 'failed_count') form.threshold.value = r.config?.threshold || 5;

  showConfigByType(r.ruleType);
  ruleModal.classList.remove('hidden');
};

document.getElementById('ruleForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const ruleType = fd.get('ruleType');
  const id = fd.get('id');

  let config = {};
  if (ruleType === 'explicit_request') {
    const kws = (fd.get('keywordsExplicit') || '').split(',').map(k => k.trim()).filter(Boolean);
    if (!kws.length) return alert('Isi minimal 1 keyword');
    config = { keywords: kws };
  } else if (ruleType === 'keyword') {
    const kws = (fd.get('keywordsKeyword') || '').split(',').map(k => k.trim()).filter(Boolean);
    if (!kws.length) return alert('Isi minimal 1 keyword');
    config = { keywords: kws };
  } else if (ruleType === 'failed_count') {
    const t = parseInt(fd.get('threshold')) || 5;
    if (t < 1 || t > 10) return alert('Threshold 1-10');
    config = { threshold: t };
  }

  const payload = { ruleType, config, isActive: fd.get('isActive') === 'on' };

  try {
    if (id) await api('/api/tenant/handover-rules/' + id, { method: 'PUT', body: JSON.stringify(payload) });
    else await api('/api/tenant/handover-rules', { method: 'POST', body: JSON.stringify(payload) });
    ruleModal.classList.add('hidden');
    loadHandoverRules();
  } catch (err) { alert('Error: ' + err.message); }
};

window.deleteRule = async (id) => {
  if (!confirm('Hapus rule ini?')) return;
  try {
    await api('/api/tenant/handover-rules/' + id, { method: 'DELETE' });
    loadHandoverRules();
  } catch (err) { alert('Error: ' + err.message); }
};

window.toggleRule = async (id) => {
  try {
    await api('/api/tenant/handover-rules/' + id + '/toggle', { method: 'PATCH' });
    loadHandoverRules();
  } catch (err) { alert('Error: ' + err.message); }
};

// ============ INBOX ============
async function loadSessions() {
  const status = document.getElementById('statusFilter').value;
  const url = '/api/tenant/sessions' + (status ? '?status=' + status : '');
  const sessions = await api(url);

  const list = document.getElementById('inboxList');
  if (!sessions.length) {
    list.innerHTML = '<p class="text-slate-500 text-center py-8">Belum ada percakapan.</p>';
    return;
  }

  const statusBadge = (s) => {
    const map = { ai: '🤖 AI', priority: '🔴 Priority', human: '👤 Admin', closed: '✅ Selesai' };
    const colors = { ai: 'bg-blue-100 text-blue-700', priority: 'bg-red-100 text-red-700', human: 'bg-green-100 text-green-700', closed: 'bg-slate-100 text-slate-700' };
    return '<span class="text-xs px-2 py-0.5 rounded-full ' + (colors[s] || colors.closed) + '">' + (map[s] || s) + '</span>';
  };

  list.innerHTML = sessions.map(s => {
    const custLabel = s.customerName
      ? s.customerName + ' <span class="text-slate-400">(' + (s.customerUsername || '-') + ')</span>'
      : '<span class="font-mono">' + s.visitorId.slice(0, 12) + '</span>';
    return `
    <div class="border rounded-lg p-3 hover:bg-slate-50 cursor-pointer ${s.status === 'priority' ? 'border-red-300 bg-red-50' : ''}" onclick="openSession('${s.id}')">
      <div class="flex justify-between items-start">
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 mb-1">
            ${statusBadge(s.status)}
            <span class="text-xs text-slate-600">${custLabel}</span>
          </div>
          <p class="text-sm text-slate-700 truncate">${s.messages[0]?.content || 'Belum ada pesan'}</p>
        </div>
        <div class="text-right ml-3">
          <p class="text-xs text-slate-500">${s._count.messages} pesan</p>
          <p class="text-xs text-slate-400">${new Date(s.lastMessageAt).toLocaleString('id-ID')}</p>
        </div>
      </div>
    </div>`;
  }).join('');
}

document.getElementById('refreshInbox').onclick = loadSessions;
document.getElementById('statusFilter').onchange = loadSessions;

let currentSessionId = null;
let sessionRefreshInterval = null;
const sessionModal = document.getElementById('sessionModal');

window.openSession = async (id) => {
  currentSessionId = id;
  const s = await api('/api/tenant/sessions/' + id);
  const custInfo = s.customerName ? s.customerName + ' (' + (s.customerUsername || '-') + ')' : 'Visitor: ' + s.visitorId;
  document.getElementById('sessionInfo').textContent = custInfo + ' • Status: ' + s.status;

  const extraEl = document.getElementById('sessionExtra');
  if (s.extraData && Object.keys(s.extraData).length) {
    const entries = Object.entries(s.extraData).filter(([k, v]) => v);
    if (entries.length) {
      extraEl.innerHTML = '📋 ' + entries.map(([k, v]) => '<strong>' + k + ':</strong> ' + v).join(' • ');
      extraEl.classList.remove('hidden');
    } else extraEl.classList.add('hidden');
  } else extraEl.classList.add('hidden');

  renderMessages(s.messages);
  sessionModal.classList.remove('hidden');
  await api('/api/tenant/sessions/' + id + '/seen', { method: 'POST' }).catch(() => {});

  if (sessionRefreshInterval) clearInterval(sessionRefreshInterval);
  sessionRefreshInterval = setInterval(async () => {
    if (!currentSessionId) return;
    try {
      const s2 = await api('/api/tenant/sessions/' + currentSessionId);
      renderMessages(s2.messages);
    } catch {}
  }, 3000);
};

function renderMessages(messages) {
  const el = document.getElementById('sessionMessages');
  el.innerHTML = messages.map(m => {
    const isUser = m.sender === 'user';
    const isAdmin = m.sender === 'admin';
    const isSystem = m.sender === 'system';
    const cls = isUser ? 'bg-blue-600 text-white ml-auto' :
                isAdmin ? 'bg-green-600 text-white ml-auto' :
                isSystem ? 'bg-amber-100 text-amber-800 mx-auto italic text-xs' :
                'bg-white border';
    return '<div class="max-w-[75%] rounded-lg p-2.5 text-sm whitespace-pre-wrap ' + cls + '">' + m.content.replace(/</g, '&lt;') + '</div>';
  }).join('');
  el.scrollTop = el.scrollHeight;
}

document.querySelector('.close-session').onclick = () => {
  sessionModal.classList.add('hidden');
  currentSessionId = null;
  if (sessionRefreshInterval) clearInterval(sessionRefreshInterval);
};

document.getElementById('replyBtn').onclick = async () => {
  const content = document.getElementById('replyInput').value.trim();
  if (!content || !currentSessionId) return;
  try {
    await api('/api/tenant/sessions/' + currentSessionId + '/reply', { method: 'POST', body: JSON.stringify({ content }) });
    document.getElementById('replyInput').value = '';
    const s = await api('/api/tenant/sessions/' + currentSessionId);
    renderMessages(s.messages);
  } catch (err) { alert('Error: ' + err.message); }
};

document.getElementById('closeSessionBtn').onclick = async () => {
  if (!currentSessionId || !confirm('Tutup sesi ini?')) return;
  await api('/api/tenant/sessions/' + currentSessionId + '/close', { method: 'POST' });
  sessionModal.classList.add('hidden');
  currentSessionId = null;
  loadSessions();
};

// ============ RETENTION ============
async function loadRetention() {
  try {
    const stats = await api('/api/tenant/stats');
    document.getElementById('retStatSessions').textContent = stats.totalSessions;
    document.getElementById('retStatMessages').textContent = stats.totalMessages;
    const byStatus = Object.entries(stats.byStatus).map(([k, v]) => k + ': ' + v).join(' • ');
    document.getElementById('retStatStatus').textContent = byStatus || '—';
    document.getElementById('retEnabled').checked = stats.retentionEnabled;
    document.getElementById('retDays').value = stats.retentionDays;
  } catch (err) { console.error(err); }
}

document.getElementById('retentionForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/api/tenant/retention', {
      method: 'PUT',
      body: JSON.stringify({
        retentionDays: parseInt(document.getElementById('retDays').value),
        retentionEnabled: document.getElementById('retEnabled').checked,
      }),
    });
    alert('✅ Retensi disimpan!');
    loadRetention();
  } catch (err) { alert('Error: ' + err.message); }
};

// ============ EMBED ============
async function loadEmbed() {
  const slug = tenantData?.slug || user.tenant?.slug;
  const theme = tenantData?.themeColor || '#2563eb';
  const snippet = '<script \n' +
    '  src="https://chat.domain.com/widget.js"\n' +
    '  data-tenant="' + slug + '"\n' +
    '  data-theme="' + theme + '">\n' +
    '<\/script>';
  document.getElementById('embedCode').textContent = snippet;
  const previewUrl = 'https://chat.domain.com/test/?tenant=' + slug;
  document.getElementById('previewFrame').src = previewUrl;

  document.getElementById('copyEmbedBtn').onclick = () => {
    navigator.clipboard.writeText(snippet).then(() => {
      const btn = document.getElementById('copyEmbedBtn');
      const original = btn.innerHTML;
      btn.innerHTML = '✅ Tersalin!';
      setTimeout(() => { btn.innerHTML = original; }, 2000);
    }).catch(() => alert('Gagal copy.'));
  };
  document.getElementById('openTestBtn').onclick = () => window.open(previewUrl, '_blank');
}

// ============ NOTIF POLLING ============
let lastPriorityCount = 0;
let bannerTimeout = null;

async function checkPriority() {
  try {
    const data = await api('/api/tenant/priority-count');
    const count = data.count;
    const badge = document.getElementById('priorityBadge');
    if (count > 0) { badge.textContent = count; badge.classList.remove('hidden'); }
    else badge.classList.add('hidden');
    document.title = count > 0 ? '(' + count + ') Dashboard Tenant' : 'Dashboard Tenant';
    if (count > lastPriorityCount && lastPriorityCount !== -1) {
      playNotifSound();
      showBanner(count);
    }
    lastPriorityCount = count;
  } catch (err) {}
}

function showBanner(count) {
  const banner = document.getElementById('notifBanner');
  document.getElementById('notifDetail').textContent = count + ' customer butuh bantuan admin';
  banner.classList.remove('hidden');
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(dismissBanner, 15000);
}

window.dismissBanner = () => document.getElementById('notifBanner').classList.add('hidden');

window.goToPriority = () => {
  dismissBanner();
  document.querySelector('.tab-btn[data-tab="inbox"]').click();
  document.getElementById('statusFilter').value = 'priority';
  loadSessions();
};

setInterval(() => {
  const inboxTab = document.getElementById('tab-inbox');
  if (inboxTab && !inboxTab.classList.contains('hidden')) loadSessions();
}, 10000);

// ============ INIT ============
loadTenantInfo();
loadIntents();
checkPriority();
setInterval(checkPriority, 5000);

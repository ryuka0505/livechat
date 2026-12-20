(function () {
  const script = document.currentScript;
  const TENANT = script.getAttribute('data-tenant') || 'default';
  const THEME_ATTR = script.getAttribute('data-theme');
  const API_URL = script.getAttribute('data-api') || 'https://chat.domain.com';

  let tenantConfig = {
    headerTitle: 'Customer Service',
    botName: 'Customer Service',
    botRole: 'CS',
    botAvatar: null,
    botStatus: 'Online',
    themeColor: THEME_ATTR || '#2563eb',
    greetingTemplate: 'Halo {nama}! 👋 Ada yang bisa saya bantu?',
    labelUsername: 'User',
    formConfig: {},
  };

  const visitorId = 'v_' + Math.random().toString(36).slice(2, 11);
  let sessionId = null;
  let lastMessageCount = 0;
  let pollingInterval = null;
  let sessionStatus = 'ai';
  let customerData = null;
  let audioEnabled = true;
  let audioCtx = null;

  try {
    const saved = localStorage.getItem('lc_customer_' + TENANT);
    if (saved) customerData = JSON.parse(saved);
    const audioPref = localStorage.getItem('lc_audio_' + TENANT);
    if (audioPref === 'off') audioEnabled = false;
  } catch {}

  function playNotif() {
    if (!audioEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.frequency.value = 700;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
      osc.start(audioCtx.currentTime);
      osc.stop(audioCtx.currentTime + 0.25);
    } catch {}
  }

  const style = document.createElement('style');
  style.textContent = `
    #lc-toggle{position:fixed;bottom:20px;right:20px;width:60px;height:60px;border-radius:50%;
      background:${tenantConfig.themeColor};color:#fff;display:flex;align-items:center;justify-content:center;
      font-size:26px;cursor:pointer;z-index:99998;box-shadow:0 6px 20px rgba(0,0,0,.25);
      transition:transform .2s;border:none;}
    #lc-toggle:hover{transform:scale(1.08);}
    #lc-toggle .lc-badge{position:absolute;top:-2px;right:-2px;background:#ef4444;color:#fff;
      font-size:11px;padding:2px 6px;border-radius:10px;font-weight:700;display:none;}
    #lc-box{position:fixed;bottom:95px;right:20px;width:360px;height:520px;background:#fff;
      border-radius:16px;box-shadow:0 10px 40px rgba(0,0,0,.25);display:none;flex-direction:column;
      z-index:99999;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;overflow:hidden;}
    #lc-box.lc-open{display:flex;}
    #lc-header{background:${tenantConfig.themeColor};color:#fff;padding:14px 16px;display:flex;
      justify-content:space-between;align-items:center;}
    #lc-header-left{display:flex;align-items:center;gap:10px;}
    #lc-header-avatar{width:36px;height:36px;border-radius:50%;background:rgba(255,255,255,.2);
      display:flex;align-items:center;justify-content:center;font-size:20px;overflow:hidden;flex-shrink:0;}
    #lc-header-avatar img{width:100%;height:100%;object-fit:cover;}
    #lc-header-title{font-weight:600;font-size:15px;line-height:1.2;}
    #lc-status{font-size:11px;opacity:.9;margin-top:2px;}
    #lc-header-actions{display:flex;gap:8px;align-items:center;}
    .lc-hdr-btn{background:rgba(255,255,255,.15);border:none;color:#fff;width:28px;height:28px;
      border-radius:6px;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center;}
    .lc-hdr-btn:hover{background:rgba(255,255,255,.25);}
    #lc-messages{flex:1;padding:16px 12px;overflow-y:auto;background:#f1f5f9;
      display:flex;flex-direction:column;gap:12px;}
    .lc-row{display:flex;gap:8px;align-items:flex-end;animation:lcIn .25s ease;}
    .lc-row.lc-me{flex-direction:row-reverse;}
    @keyframes lcIn{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:translateY(0);}}
    .lc-avatar{width:32px;height:32px;border-radius:50%;background:#fff;flex-shrink:0;
      display:flex;align-items:center;justify-content:center;font-size:16px;overflow:hidden;
      border:1px solid #e2e8f0;}
    .lc-avatar img{width:100%;height:100%;object-fit:cover;}
    .lc-avatar.lc-me{background:${tenantConfig.themeColor};color:#fff;}
    .lc-bubble-wrap{max-width:calc(100% - 50px);display:flex;flex-direction:column;}
    .lc-row.lc-me .lc-bubble-wrap{align-items:flex-end;}
    .lc-name{font-size:11px;color:#64748b;margin-bottom:3px;padding:0 4px;font-weight:600;}
    .lc-msg{padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.45;
      word-wrap:break-word;white-space:pre-wrap;}
    .lc-bot .lc-msg{background:#fff;color:#0f172a;border-bottom-left-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,.06);}
    .lc-me .lc-msg{background:${tenantConfig.themeColor};color:#fff;border-bottom-right-radius:4px;}
    .lc-admin .lc-msg{background:#10b981;color:#fff;border-bottom-left-radius:4px;}
    .lc-time{font-size:10px;color:#94a3b8;margin-top:3px;padding:0 4px;}
    .lc-system{display:flex;justify-content:center;animation:lcIn .25s ease;}
    .lc-system .lc-msg{background:#fef3c7;color:#92400e;font-size:12px;font-style:italic;
      padding:5px 10px;border-radius:10px;max-width:80%;text-align:center;}
    .lc-typing{display:flex;gap:4px;padding:12px 14px;background:#fff;border-radius:14px;
      border-bottom-left-radius:4px;width:fit-content;box-shadow:0 1px 2px rgba(0,0,0,.06);}
    .lc-typing span{width:7px;height:7px;background:#94a3b8;border-radius:50%;
      animation:lcBounce 1.4s infinite;}
    .lc-typing span:nth-child(2){animation-delay:.2s;}
    .lc-typing span:nth-child(3){animation-delay:.4s;}
    @keyframes lcBounce{0%,60%,100%{transform:translateY(0);opacity:.4;}30%{transform:translateY(-6px);opacity:1;}}
    #lc-input-area{display:flex;border-top:1px solid #e2e8f0;padding:10px;gap:8px;background:#fff;align-items:center;}
    #lc-input{flex:1;border:1px solid #e2e8f0;border-radius:22px;outline:none;
      padding:10px 16px;font-size:14px;font-family:inherit;transition:border-color .2s;}
    #lc-input:focus{border-color:${tenantConfig.themeColor};}
    #lc-send{background:${tenantConfig.themeColor};color:#fff;border:none;width:40px;height:40px;
      border-radius:50%;cursor:pointer;display:flex;align-items:center;justify-content:center;
      font-size:16px;transition:opacity .2s;flex-shrink:0;}
    #lc-send:hover{opacity:.9;}
    #lc-send:disabled{opacity:.4;cursor:not-allowed;}
    #lc-form{position:absolute;inset:0;background:#fff;z-index:10;
      display:flex;flex-direction:column;padding:24px;overflow-y:auto;
      font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;}
    #lc-form h3{font-size:18px;font-weight:700;color:#0f172a;margin:0 0 6px 0;}
    #lc-form p.lc-subtitle{font-size:13px;color:#64748b;margin:0 0 20px 0;}
    #lc-form label{display:block;font-size:12px;font-weight:600;color:#334155;margin-bottom:5px;}
    #lc-form label .lc-req{color:#ef4444;}
    #lc-form input{width:100%;padding:11px 14px;border:1px solid #cbd5e1;border-radius:10px;
      outline:none;font-size:14px;margin-bottom:14px;box-sizing:border-box;font-family:inherit;}
    #lc-form input:focus{border-color:${tenantConfig.themeColor};}
    #lc-form button{background:${tenantConfig.themeColor};color:#fff;border:none;padding:12px;
      border-radius:10px;font-weight:600;cursor:pointer;font-size:14px;width:100%;font-family:inherit;
      margin-bottom:12px;}
    #lc-form button:hover{opacity:.9;}
    #lc-form .error{color:#ef4444;font-size:12px;margin-bottom:10px;display:none;
      background:#fef2f2;padding:8px 10px;border-radius:6px;}
    #lc-form .lc-promo{margin-top:8px;padding:12px;background:#fef3c7;color:#92400e;
      font-size:13px;border-radius:8px;line-height:1.5;white-space:pre-wrap;}
  `;
  document.head.appendChild(style);

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div id="lc-toggle">
      💬
      <span class="lc-badge" id="lc-badge">0</span>
    </div>
    <div id="lc-box">
      <div id="lc-header">
        <div id="lc-header-left">
          <div id="lc-header-avatar">🤖</div>
          <div>
            <div id="lc-header-title">Customer Service</div>
            <div id="lc-status">Online</div>
          </div>
        </div>
        <div id="lc-header-actions">
          <button class="lc-hdr-btn" id="lc-mute" title="Suara notif">🔔</button>
          <button class="lc-hdr-btn" id="lc-close">✕</button>
        </div>
      </div>
      <div id="lc-messages"></div>
      <div id="lc-input-area">
        <input id="lc-input" placeholder="Tulis pesan..." autocomplete="off"/>
        <button id="lc-send">➤</button>
      </div>
      <form id="lc-form"></form>
    </div>
  `;
  document.body.appendChild(wrap);

  const box = document.getElementById('lc-box');
  const messagesEl = document.getElementById('lc-messages');
  const input = document.getElementById('lc-input');
  const sendBtn = document.getElementById('lc-send');
  const statusEl = document.getElementById('lc-status');
  const formEl = document.getElementById('lc-form');
  const headerTitleEl = document.getElementById('lc-header-title');
  const headerAvatarEl = document.getElementById('lc-header-avatar');
  const muteBtn = document.getElementById('lc-mute');

  if (!audioEnabled) muteBtn.textContent = '🔕';

  fetch(`${API_URL}/api/chat/config?tenant=${TENANT}`)
    .then(r => r.json())
    .then(cfg => {
      tenantConfig = { ...tenantConfig, ...cfg };
      applyTenantConfig();
      renderForm();
    })
    .catch(() => { renderForm(); });

  function applyTenantConfig() {
    headerTitleEl.textContent = tenantConfig.headerTitle || 'Customer Service';
    statusEl.textContent = tenantConfig.botStatus || 'Online';

    if (tenantConfig.botAvatar) {
      if (tenantConfig.botAvatar.startsWith('http')) {
        headerAvatarEl.innerHTML = '<img src="' + tenantConfig.botAvatar + '" alt="">';
      } else {
        headerAvatarEl.textContent = tenantConfig.botAvatar;
      }
    }
  }

  // ============ RENDER FORM DINAMIS ============
  function renderForm() {
    if (customerData) {
      formEl.style.display = 'none';
      showGreeting();
      return;
    }

    const fc = tenantConfig.formConfig || {};
    const headerText = fc.headerText || 'Selamat datang 👋';
    const subtitle = fc.subtitle || 'Isi data dulu ya sebelum mulai chat';
    const buttonText = fc.buttonText || 'Mulai Chat';
    const promoText = fc.promoText || '';
    const labelUser = tenantConfig.labelUsername || 'User';
    const askName = fc.askName === true;
    const extraFields = Array.isArray(fc.extraFields) ? fc.extraFields : [];

    let fieldsHTML = '';
    if (askName) {
      fieldsHTML += `
        <label>Nama <span class="lc-req">*</span></label>
        <input id="lc-name" placeholder="Nama Anda" maxlength="50" required>
      `;
    }
    fieldsHTML += `
      <label>${labelUser} <span class="lc-req">*</span></label>
      <input id="lc-username" placeholder="${labelUser}" maxlength="30" required>
    `;

    extraFields.forEach((f, idx) => {
      const req = f.required ? ' <span class="lc-req">*</span>' : '';
      const reqAttr = f.required ? 'required' : '';
      fieldsHTML += `
        <label>${f.label || 'Field'}${req}</label>
        <input id="lc-extra-${idx}" data-key="${f.key}" placeholder="${f.placeholder || ''}" ${reqAttr} maxlength="100">
      `;
    });

    formEl.innerHTML = `
      <h3>${headerText}</h3>
      <p class="lc-subtitle">${subtitle}</p>
      <div class="error" id="lc-form-error"></div>
      ${fieldsHTML}
      <button type="submit">${buttonText}</button>
      ${promoText ? '<div class="lc-promo">' + escapeHtml(promoText) + '</div>' : ''}
    `;

    formEl.style.display = 'flex';

    formEl.onsubmit = (e) => {
      e.preventDefault();
      const errEl = document.getElementById('lc-form-error');
      errEl.style.display = 'none';

      const username = document.getElementById('lc-username').value.trim();
      if (!username || username.length < 3) {
        errEl.textContent = labelUser + ' minimal 3 karakter';
        errEl.style.display = 'block';
        return;
      }

      let name = '';
      if (askName) {
        name = document.getElementById('lc-name').value.trim();
        if (!name || name.length < 2) {
          errEl.textContent = 'Nama minimal 2 karakter';
          errEl.style.display = 'block';
          return;
        }
      } else {
        name = username;
      }

      const extraData = {};
      let extraValid = true;
      extraFields.forEach((f, idx) => {
        const el = document.getElementById('lc-extra-' + idx);
        if (!el) return;
        const val = el.value.trim();
        if (f.required && !val) {
          errEl.textContent = f.label + ' wajib diisi';
          errEl.style.display = 'block';
          extraValid = false;
        }
        extraData[f.key] = val;
      });
      if (!extraValid) return;

      customerData = { name, username };
      try { localStorage.setItem('lc_customer_' + TENANT, JSON.stringify(customerData)); } catch {}
      window.__lcExtraData = Object.keys(extraData).length ? extraData : null;

      formEl.style.display = 'none';
      input.focus();
      showGreeting();
      playNotif();
      startPolling();
    };
  }

  function getTime() {
    return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  }

  function getBotAvatarHTML() {
    if (tenantConfig.botAvatar && tenantConfig.botAvatar.startsWith('http')) {
      return '<div class="lc-avatar lc-bot-av"><img src="' + tenantConfig.botAvatar + '" alt=""></div>';
    }
    return '<div class="lc-avatar lc-bot-av">' + (tenantConfig.botAvatar || '🤖') + '</div>';
  }

  function escapeHtml(text) {
    return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function getBotLabel(sender) {
    if (sender === 'admin') return 'Admin';
    const name = tenantConfig.botName || 'CS';
    const role = tenantConfig.botRole ? ' • ' + tenantConfig.botRole : '';
    return name + role;
  }

  function addMessage(text, sender) {
    const row = document.createElement('div');
    const isMe = sender === 'user';
    row.className = 'lc-row' + (isMe ? ' lc-me' : ' lc-bot');
    if (sender === 'admin') row.className = 'lc-row lc-bot lc-admin';

    const avatarHTML = isMe
      ? '<div class="lc-avatar lc-me">👤</div>'
      : getBotAvatarHTML();

    const nameHTML = isMe ? '' : '<div class="lc-name">' + getBotLabel(sender) + '</div>';

    row.innerHTML =
      avatarHTML +
      '<div class="lc-bubble-wrap">' +
        nameHTML +
        '<div class="lc-msg">' + escapeHtml(text) + '</div>' +
        '<div class="lc-time">' + getTime() + '</div>' +
      '</div>';

    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return row;
  }

  function addSystemMessage(text) {
    const div = document.createElement('div');
    div.className = 'lc-system';
    div.innerHTML = '<div class="lc-msg">' + escapeHtml(text) + '</div>';
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return div;
  }

  function addTyping() {
    const row = document.createElement('div');
    row.className = 'lc-row lc-bot';
    row.id = 'lc-typing-row';
    row.innerHTML =
      getBotAvatarHTML() +
      '<div class="lc-bubble-wrap">' +
        '<div class="lc-name">' + getBotLabel('ai') + '</div>' +
        '<div class="lc-typing"><span></span><span></span><span></span></div>' +
      '</div>';
    messagesEl.appendChild(row);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function removeTyping() {
    const el = document.getElementById('lc-typing-row');
    if (el) el.remove();
  }

  function showGreeting() {
    // PERUBAHAN: 'bos' diganti 'Kak' atau 'Pengunjung'
    const name = customerData?.name || 'Kak';
    const greeting = (tenantConfig.greetingTemplate || 'Halo {nama}! 👋')
      .replace(/\{nama\}/g, name)
      .replace(/\{user\}/g, customerData?.username || '-')
      .replace(/\{bot\}/g, tenantConfig.botName)
      .replace(/\{tenant\}/g, tenantConfig.name || '')
      .replace(/\{waktu\}/g, getTime());
    addMessage(greeting, 'bot');
    setStatus(tenantConfig.botStatus || 'Online', '');
  }

  function resetSession() {
    sessionId = null;
    lastMessageCount = 0;
    sessionStatus = 'ai';
    customerData = null;
    window.__lcExtraData = null;
    try { localStorage.removeItem('lc_customer_' + TENANT); } catch {}

    messagesEl.innerHTML = '';
    addSystemMessage('Sesi telah berakhir. Silakan isi ulang untuk chat baru.');
    renderForm();
  }

  document.getElementById('lc-toggle').onclick = () => {
    box.classList.toggle('lc-open');
    if (box.classList.contains('lc-open')) {
      if (customerData) {
        input.focus();
        if (!pollingInterval) startPolling();
      } else {
        const nameInput = document.getElementById('lc-name') || document.getElementById('lc-username');
        if (nameInput) nameInput.focus();
      }
    }
  };
  document.getElementById('lc-close').onclick = () => box.classList.remove('lc-open');

  muteBtn.onclick = () => {
    audioEnabled = !audioEnabled;
    muteBtn.textContent = audioEnabled ? '🔔' : '🔕';
    try { localStorage.setItem('lc_audio_' + TENANT, audioEnabled ? 'on' : 'off'); } catch {}
  };

  function setStatus(text, color) {
    statusEl.textContent = text;
    if (color) statusEl.style.color = color;
  }

  async function sendMessage() {
    const text = input.value.trim();
    if (!text) return;
    if (!customerData) { renderForm(); return; }

    addMessage(text, 'user');
    input.value = '';
    sendBtn.disabled = true;

    if (sessionStatus === 'ai') addTyping();

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-tenant': TENANT },
        body: JSON.stringify({
          message: text,
          sessionId,
          visitorId,
          customerName: customerData.name,
          customerUsername: customerData.username,
          extraData: window.__lcExtraData || null,
        }),
      });
      const data = await res.json();
      removeTyping();

      if (data.sessionId) sessionId = data.sessionId;
      if (data.status) { sessionStatus = data.status; updateStatusUI(); }

      if (data.reply) {
        addMessage(data.reply, 'bot');
        playNotif();
      }
    } catch (err) {
      removeTyping();
      console.warn('[livechat] Send error:', err);
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  }

  function updateStatusUI() {
    if (sessionStatus === 'priority') setStatus('Menunggu admin...', '#fde68a');
    else if (sessionStatus === 'human') setStatus('Admin online', '#86efac');
    else if (sessionStatus === 'closed') setStatus('Sesi selesai', '#cbd5e1');
    else setStatus(tenantConfig.botStatus || 'Online', '');
  }

  async function pollMessages() {
    if (!sessionId) return;
    try {
      const res = await fetch(`${API_URL}/api/chat/messages?sessionId=${sessionId}&tenant=${TENANT}&after=${lastMessageCount}`);
      const data = await res.json();

      if (data.messages && data.messages.length) {
        data.messages.forEach(m => {
          if (m.sender === 'admin') { addMessage(m.content, 'admin'); playNotif(); }
          else if (m.sender === 'system') addSystemMessage(m.content);
        });
      }

      if (data.total !== undefined) lastMessageCount = data.total;

      if (data.status === 'closed' && sessionStatus !== 'closed') {
        resetSession();
        return;
      }

      if (data.status && data.status !== sessionStatus) {
        sessionStatus = data.status;
        updateStatusUI();
      }
    } catch (err) {}
  }

  function startPolling() {
    if (pollingInterval) return;
    pollingInterval = setInterval(pollMessages, 3000);
  }

  sendBtn.onclick = sendMessage;
  input.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && !sendBtn.disabled) sendMessage();
  });
})();
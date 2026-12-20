const API = 'https://chat.domain.com';
const token = localStorage.getItem('token');
const user = JSON.parse(localStorage.getItem('user') || 'null');

if (!token || !user) {
  window.location.href = '/';
}
if (user.role !== 'super') {
  window.location.href = '/tenant.html';
}

document.getElementById('userEmail').textContent = user.email;

document.getElementById('logoutBtn').onclick = () => {
  localStorage.clear();
  window.location.href = '/';
};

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
    document.getElementById('tab-tenants').classList.toggle('hidden', btn.dataset.tab !== 'tenants');
    document.getElementById('tab-users').classList.toggle('hidden', btn.dataset.tab !== 'users');
  };
});

// ============ TENANTS ============
async function loadTenants() {
  try {
    const tenants = await api('/api/super/tenants');
    document.getElementById('statTenants').textContent = tenants.length;
    document.getElementById('statUsers').textContent =
      tenants.reduce((a, t) => a + (t._count?.users || 0), 0);
    document.getElementById('statSessions').textContent =
      tenants.reduce((a, t) => a + (t._count?.sessions || 0), 0);
    document.getElementById('statIntents').textContent =
      tenants.reduce((a, t) => a + (t._count?.intents || 0), 0);

    const tbody = document.getElementById('tenantList');
    if (!tenants.length) {
      tbody.innerHTML = '<tr><td colspan="8" class="text-center py-8 text-slate-500">Belum ada tenant</td></tr>';
    } else {
      tbody.innerHTML = tenants.map(t => `
        <tr class="border-b hover:bg-slate-50">
          <td class="px-4 py-3 font-mono text-xs">${t.slug}</td>
          <td class="px-4 py-3 font-medium">${t.name}</td>
          <td class="px-4 py-3 text-xs text-slate-600">
            <div class="flex items-center gap-2">
              <span class="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-sm overflow-hidden">
                ${t.botAvatar && t.botAvatar.startsWith('http')
                  ? `<img src="${t.botAvatar}" class="w-full h-full object-cover">`
                  : (t.botAvatar || '🤖')}
              </span>
              <span>${t.botName || '—'}</span>
            </div>
          </td>
          <td class="px-4 py-3">${t._count?.sessions || 0}</td>
          <td class="px-4 py-3">${t._count?.intents || 0}</td>
          <td class="px-4 py-3">${t._count?.users || 0}</td>
          <td class="px-4 py-3">
            <span class="px-2 py-0.5 rounded-full text-xs ${t.isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">
              ${t.isActive ? 'Aktif' : 'Nonaktif'}
            </span>
          </td>
          <td class="px-4 py-3 text-right">
            <button onclick="deleteTenant('${t.id}', '${t.name}')" class="text-red-600 hover:text-red-700 text-xs">Hapus</button>
          </td>
        </tr>
      `).join('');
    }

    const select = document.querySelector('#userForm select[name="tenantId"]');
    if (select) {
      select.innerHTML = '<option value="">-- Tanpa Tenant (Super) --</option>' +
        tenants.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    }
  } catch (err) {
    alert('Error load tenants: ' + err.message);
  }
}

const tenantModal = document.getElementById('tenantModal');
document.getElementById('addTenantBtn').onclick = () => {
  document.getElementById('tenantForm').reset();
  document.getElementById('tenantForm').id.value = '';
  document.getElementById('tenantModalTitle').textContent = 'Tambah Tenant Baru';
  tenantModal.classList.remove('hidden');
};

document.getElementById('cancelTenantBtn').onclick = () => tenantModal.classList.add('hidden');

document.getElementById('tenantForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd);
  const id = data.id;
  delete data.id;

  try {
    if (id) {
      await api('/api/super/tenants/' + id, { method: 'PUT', body: JSON.stringify(data) });
    } else {
      await api('/api/super/tenants', { method: 'POST', body: JSON.stringify(data) });
    }
    tenantModal.classList.add('hidden');
    e.target.reset();
    loadTenants();
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

window.deleteTenant = async (id, name) => {
  if (!confirm(`Hapus tenant "${name}"?\n\nSemua data (intents, sessions, users, rules) akan terhapus PERMANEN!\n\nLanjutkan?`)) return;
  if (!confirm(`Konfirmasi terakhir: Yakin hapus "${name}"?`)) return;
  try {
    await api('/api/super/tenants/' + id, { method: 'DELETE' });
    loadTenants();
    loadUsers();
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

// ============ USERS ============
async function loadUsers() {
  try {
    const users = await api('/api/super/users');
    const tbody = document.getElementById('userList');

    if (!users.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="text-center py-8 text-slate-500">Belum ada user</td></tr>';
      return;
    }

    tbody.innerHTML = users.map(u => {
      const isSelf = u.id === user.id;
      const isSuper = u.role === 'super';
      const canDelete = !isSelf && !isSuper;
      const canReset = isSelf || !isSuper;

      return `
      <tr class="border-b hover:bg-slate-50">
        <td class="px-4 py-3 font-mono text-xs">${u.email}</td>
        <td class="px-4 py-3 font-medium">${u.name}</td>
        <td class="px-4 py-3">
          <span class="px-2 py-0.5 rounded-full text-xs ${
            u.role === 'super' ? 'bg-purple-100 text-purple-700' :
            u.role === 'tenant_admin' ? 'bg-blue-100 text-blue-700' :
            'bg-slate-100 text-slate-700'
          }">${u.role}</span>
        </td>
        <td class="px-4 py-3">${u.tenant?.name || '—'}</td>
        <td class="px-4 py-3 text-slate-500 text-xs">
          ${u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('id-ID') : 'Belum pernah'}
          <br>
          <span class="text-xs ${u.hasPassword ? 'text-green-600' : 'text-red-600'}">
            ${u.hasPassword ? '🔑 Password aktif' : '⚠️ Tanpa password'}
          </span>
        </td>
        <td class="px-4 py-3 text-right">
          <div class="flex justify-end gap-2">
            <button onclick="resetPassword('${u.id}', '${u.email}')"
              class="text-amber-600 hover:text-amber-700 text-xs ${canReset ? '' : 'opacity-30 cursor-not-allowed'}"
              ${canReset ? '' : 'disabled'}>
              🔑 Reset
            </button>
            ${canDelete
              ? `<button onclick="deleteUser('${u.id}', '${u.email}')" class="text-red-600 hover:text-red-700 text-xs">Hapus</button>`
              : `<button class="text-slate-300 text-xs cursor-not-allowed" disabled>Hapus</button>`}
          </div>
        </td>
      </tr>
      `;
    }).join('');
  } catch (err) {
    alert('Error load users: ' + err.message);
  }
}

const userModal = document.getElementById('userModal');
document.getElementById('addUserBtn').onclick = () => {
  document.getElementById('userForm').reset();
  document.getElementById('userForm').id.value = '';
  document.getElementById('userModalTitle').textContent = 'Tambah User';
  document.getElementById('passwordField').style.display = 'block';
  document.getElementById('userForm').password.required = true;
  userModal.classList.remove('hidden');
};

document.getElementById('cancelUserBtn').onclick = () => userModal.classList.add('hidden');

document.getElementById('userForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const data = Object.fromEntries(fd);
  const id = data.id;
  delete data.id;
  if (!data.tenantId) data.tenantId = null;

  try {
    if (id) {
      await api('/api/super/users/' + id, { method: 'PUT', body: JSON.stringify(data) });
    } else {
      await api('/api/super/users', { method: 'POST', body: JSON.stringify(data) });
    }
    userModal.classList.add('hidden');
    e.target.reset();
    loadUsers();
    loadTenants();
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

window.deleteUser = async (id, email) => {
  if (!confirm(`Hapus user "${email}"?\n\nUser tidak akan bisa login lagi. Data chat tetap tersimpan.\n\nLanjutkan?`)) return;
  try {
    await api('/api/super/users/' + id, { method: 'DELETE' });
    loadUsers();
    loadTenants();
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

// ============ RESET PASSWORD ============
const resetPassModal = document.getElementById('resetPassModal');

window.resetPassword = (userId, email) => {
  document.getElementById('resetPassForm').reset();
  document.getElementById('resetPassForm').userId.value = userId;
  document.getElementById('resetPassInfo').textContent = `User: ${email}`;
  resetPassModal.classList.remove('hidden');
};

document.getElementById('cancelResetBtn').onclick = () => resetPassModal.classList.add('hidden');

document.getElementById('resetPassForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const userId = fd.get('userId');
  const newPassword = fd.get('newPassword');
  const confirmPassword = fd.get('confirmPassword');

  if (newPassword !== confirmPassword) {
    alert('Password tidak cocok!');
    return;
  }

  if (newPassword.length < 6) {
    alert('Password minimal 6 karakter');
    return;
  }

  try {
    await api('/api/super/users/' + userId + '/reset-password', {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    });
    alert('✅ Password berhasil direset!\n\nKasih tau user password barunya.');
    resetPassModal.classList.add('hidden');
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

// ============ CHANGE OWN PASSWORD ============
const changePassModal = document.getElementById('changePassModal');

document.getElementById('changePassBtn').onclick = () => {
  document.getElementById('changePassForm').reset();
  changePassModal.classList.remove('hidden');
};

document.getElementById('cancelChangeBtn').onclick = () => changePassModal.classList.add('hidden');

document.getElementById('changePassForm').onsubmit = async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const oldPassword = fd.get('oldPassword');
  const newPassword = fd.get('newPassword');
  const confirmPassword = fd.get('confirmPassword');

  if (newPassword !== confirmPassword) {
    alert('Password baru tidak cocok!');
    return;
  }

  if (newPassword.length < 6) {
    alert('Password minimal 6 karakter');
    return;
  }

  try {
    await api('/api/super/change-own-password', {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword }),
    });
    alert('✅ Password berhasil diganti!');
    changePassModal.classList.add('hidden');
  } catch (err) {
    alert('Error: ' + err.message);
  }
};

// ============ INIT ============
loadTenants();
loadUsers();

(function () {
  const token = localStorage.getItem('admin_token');
  if (!token) {
    window.location.href = '/admin/';
    return;
  }

  const ordersBody = document.getElementById('ordersBody');
  const filterStatus = document.getElementById('filterStatus');
  const filterKeyword = document.getElementById('filterKeyword');
  const refreshBtn = document.getElementById('refreshBtn');
  const exportBtn = document.getElementById('exportBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  const modal = document.getElementById('detailModal');
  const modalBody = document.getElementById('modalBody');
  const modalClose = document.getElementById('modalClose');

  const STATUS_LABEL = {
    pending: '待處理',
    shipped: '已出貨',
    completed: '已完成',
    cancelled: '已取消',
  };
  const PAYMENT_LABEL = { cod: '貨到付款', credit: '信用卡', atm: 'ATM 轉帳' };
  const SHIPPING_LABEL = { home: '宅配', '711': '7-11', familymart: '全家' };

  function authHeaders() {
    return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  }

  async function load() {
    const params = new URLSearchParams();
    if (filterStatus.value !== 'all') params.set('status', filterStatus.value);
    if (filterKeyword.value.trim()) params.set('keyword', filterKeyword.value.trim());

    try {
      const res = await fetch(`/api/admin/orders?${params.toString()}`, { headers: authHeaders() });
      if (res.status === 401) {
        localStorage.removeItem('admin_token');
        window.location.href = '/admin/';
        return;
      }
      const data = await res.json();
      renderStats(data.stats);
      renderOrders(data.orders);
    } catch (err) {
      ordersBody.innerHTML = `<tr><td colspan="10" class="empty">載入失敗：${err.message}</td></tr>`;
    }
  }

  function renderStats(stats) {
    document.getElementById('statTotal').textContent = stats.total;
    document.getElementById('statToday').textContent = stats.today;
    document.getElementById('statRevenue').textContent = 'NT$ ' + stats.revenue.toLocaleString();
  }

  function renderOrders(orders) {
    if (!orders.length) {
      ordersBody.innerHTML = '<tr><td colspan="10" class="empty">沒有符合條件的訂單</td></tr>';
      return;
    }
    ordersBody.innerHTML = orders
      .map((o) => `
        <tr>
          <td><span class="order-id">${escapeHtml(o.id)}</span></td>
          <td>${formatTime(o.createdAt)}</td>
          <td>${escapeHtml(o.name)}</td>
          <td>${escapeHtml(o.phone)}</td>
          <td>${o.quantity}</td>
          <td>NT$ ${(o.amount || 0).toLocaleString()}</td>
          <td>${PAYMENT_LABEL[o.payment] || o.payment}</td>
          <td>${SHIPPING_LABEL[o.shipping] || o.shipping}</td>
          <td>
            <select class="status-select status-${o.status}" data-id="${escapeHtml(o.id)}">
              ${Object.entries(STATUS_LABEL).map(([k, v]) =>
                `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`
              ).join('')}
            </select>
          </td>
          <td><button class="detail-btn" data-id="${escapeHtml(o.id)}">詳情</button></td>
        </tr>
      `)
      .join('');

    // 綁定狀態 dropdown
    ordersBody.querySelectorAll('.status-select').forEach((sel) => {
      sel.addEventListener('change', async (e) => {
        e.stopPropagation();
        const id = sel.dataset.id;
        const status = sel.value;
        try {
          const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            headers: authHeaders(),
            body: JSON.stringify({ status }),
          });
          if (!res.ok) throw new Error('狀態更新失敗');
          sel.className = `status-select status-${status}`;
        } catch (err) {
          alert(err.message);
          load();
        }
      });
      sel.addEventListener('click', (e) => e.stopPropagation());
    });

    // 綁定詳情按鈕
    ordersBody.querySelectorAll('.detail-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = btn.dataset.id;
        const order = orders.find((o) => o.id === id);
        if (order) showDetail(order);
      });
    });
  }

  function showDetail(o) {
    modalBody.innerHTML = `
      <div class="detail-row"><span class="label">訂單編號</span><span class="value">${escapeHtml(o.id)}</span></div>
      <div class="detail-row"><span class="label">下單時間</span><span class="value">${formatTime(o.createdAt)}</span></div>
      <div class="detail-row"><span class="label">狀態</span><span class="value">${STATUS_LABEL[o.status]}</span></div>
      <div class="detail-row"><span class="label">商品</span><span class="value">${escapeHtml(o.product)}</span></div>
      <div class="detail-row"><span class="label">數量</span><span class="value">${o.quantity} 瓶</span></div>
      <div class="detail-row"><span class="label">金額</span><span class="value">NT$ ${(o.amount || 0).toLocaleString()}</span></div>
      <div class="detail-row"><span class="label">收件人</span><span class="value">${escapeHtml(o.name)}</span></div>
      <div class="detail-row"><span class="label">電話</span><span class="value">${escapeHtml(o.phone)}</span></div>
      <div class="detail-row"><span class="label">地址</span><span class="value">${escapeHtml(o.address)}</span></div>
      <div class="detail-row"><span class="label">付款方式</span><span class="value">${PAYMENT_LABEL[o.payment] || o.payment}</span></div>
      <div class="detail-row"><span class="label">配送方式</span><span class="value">${SHIPPING_LABEL[o.shipping] || o.shipping}</span></div>
      <div class="detail-row"><span class="label">備註</span><span class="value">${escapeHtml(o.note || '—')}</span></div>
    `;
    modal.classList.add('show');
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[c]);
  }

  function formatTime(iso) {
    const d = new Date(iso);
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  // 事件綁定
  filterStatus.addEventListener('change', load);
  filterKeyword.addEventListener('input', debounce(load, 300));
  refreshBtn.addEventListener('click', load);
  modalClose.addEventListener('click', () => modal.classList.remove('show'));
  modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.remove('show'); });

  logoutBtn.addEventListener('click', () => {
    localStorage.removeItem('admin_token');
    window.location.href = '/admin/';
  });

  exportBtn.addEventListener('click', async () => {
    try {
      const res = await fetch('/api/admin/orders.csv', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('匯出失敗');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `orders-${Date.now()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    }
  });

  function debounce(fn, ms) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  load();
})();

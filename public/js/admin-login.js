(function () {
  // 已登入過直接跳轉
  if (localStorage.getItem('admin_token')) {
    window.location.href = '/admin/dashboard.html';
    return;
  }

  const form = document.getElementById('loginForm');
  const errBox = document.getElementById('loginError');
  const btn = document.getElementById('loginBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.classList.remove('show');
    btn.disabled = true;
    btn.textContent = '登入中...';

    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: form.username.value.trim(),
          password: form.password.value,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        errBox.textContent = data.error || '登入失敗';
        errBox.classList.add('show');
        btn.disabled = false;
        btn.textContent = '登入';
        return;
      }
      localStorage.setItem('admin_token', data.token);
      window.location.href = '/admin/dashboard.html';
    } catch (err) {
      errBox.textContent = '連線錯誤';
      errBox.classList.add('show');
      btn.disabled = false;
      btn.textContent = '登入';
    }
  });
})();

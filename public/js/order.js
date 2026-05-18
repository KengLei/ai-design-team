(function () {
  const form = document.getElementById('orderForm');
  const errBox = document.getElementById('formError');
  const submitBtn = document.getElementById('submitBtn');
  if (!form) return;

  function showError(msg) {
    errBox.textContent = msg;
    errBox.classList.add('show');
    errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function clearError() {
    errBox.textContent = '';
    errBox.classList.remove('show');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const data = {
      name: form.name.value.trim(),
      phone: form.phone.value.replace(/[-\s]/g, ''),
      address: form.address.value.trim(),
      quantity: Number(form.quantity.value),
      payment: form.payment.value,
      shipping: form.shipping.value,
      note: form.note.value.trim(),
    };

    if (!data.name) return showError('請填寫收件人姓名');
    if (!/^09\d{8}$/.test(data.phone)) return showError('請填寫正確的手機號碼（例：0912345678）');
    if (!data.address || data.address.length < 5) return showError('請填寫完整的收件地址');

    submitBtn.disabled = true;
    submitBtn.textContent = '送出中...';

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json();
      if (!res.ok) {
        showError(result.error || '送出失敗，請稍後再試');
        submitBtn.disabled = false;
        submitBtn.textContent = '立即送出訂單 ▸';
        return;
      }
      // 成功 → 導到感謝頁
      const params = new URLSearchParams({ id: result.orderId, amount: result.amount });
      window.location.href = `/thanks.html?${params.toString()}`;
    } catch (err) {
      showError('連線錯誤，請檢查網路後重試');
      submitBtn.disabled = false;
      submitBtn.textContent = '立即送出訂單 ▸';
    }
  });
})();

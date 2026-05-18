// 倒數計時：每天 23:59:59 重置
(function () {
  const h = document.getElementById('cd-h');
  const m = document.getElementById('cd-m');
  const s = document.getElementById('cd-s');
  if (!h || !m || !s) return;

  function tick() {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);
    let diff = Math.max(0, Math.floor((end - now) / 1000));
    const hh = Math.floor(diff / 3600);
    diff %= 3600;
    const mm = Math.floor(diff / 60);
    const ss = diff % 60;
    h.textContent = String(hh).padStart(2, '0');
    m.textContent = String(mm).padStart(2, '0');
    s.textContent = String(ss).padStart(2, '0');
  }
  tick();
  setInterval(tick, 1000);
})();

// FAQ 折疊
document.querySelectorAll('.faq-q').forEach((btn) => {
  btn.addEventListener('click', () => {
    btn.parentElement.classList.toggle('open');
  });
});

// 浮動 CTA：滾動超過 Hero 後才顯示
(function () {
  const sticky = document.getElementById('stickyCta');
  if (!sticky) return;
  const orderSection = document.getElementById('order');
  function onScroll() {
    const scrolled = window.scrollY > window.innerHeight * 0.6;
    const orderInView =
      orderSection &&
      orderSection.getBoundingClientRect().top < window.innerHeight &&
      orderSection.getBoundingClientRect().bottom > 0;
    if (scrolled && !orderInView) {
      sticky.classList.add('show');
    } else {
      sticky.classList.remove('show');
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();

// 數量改變時即時更新總金額
(function () {
  const qty = document.getElementById('quantity');
  const total = document.getElementById('totalAmount');
  if (!qty || !total) return;
  const prices = { 1: 890, 2: 1602, 3: 2136 };
  qty.addEventListener('change', () => {
    total.textContent = prices[qty.value].toLocaleString();
  });
})();

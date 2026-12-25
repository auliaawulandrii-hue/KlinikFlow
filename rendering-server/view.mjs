export function validateSummary(value) {
  const fields = ['total', 'waiting', 'called', 'completed'];
  if (!value || !fields.every(key => Number.isSafeInteger(value[key]) && value[key] >= 0)
      || value.total !== value.waiting + value.called + value.completed) {
    throw new Error('Invalid queue summary');
  }
  return Object.fromEntries(fields.map(key => [key, value[key]]));
}

export function renderSummary(value) {
  const data = validateSummary(value);
  const format = n => new Intl.NumberFormat('id-ID').format(n);
  const cards = [
    ['total', 'Total antrean', 'total'],
    ['waiting', 'Menunggu', 'waiting'],
    ['called', 'Dipanggil', 'called'],
    ['completed', 'Selesai', 'completed']
  ];
  const progress = data.total ? Math.round(data.completed / data.total * 100) : 0;
  return `<section class="stats" aria-label="Statistik antrean" data-summary="ready">
    ${cards.map(([key, label, kind]) => `<article class="stat ${kind}"><span>${label}</span><strong data-value="${key}">${format(data[key])}</strong></article>`).join('')}
    <article class="progress-card"><div><h2>Progres pelayanan</h2><p>${format(data.completed)} dari ${format(data.total)} antrean selesai</p></div><strong>${progress}%</strong><progress max="100" value="${progress}" aria-label="Persentase antrean selesai">${progress}%</progress></article>
  </section>`;
}

export const loadingMarkup = '<section class="state" role="status" data-summary="loading"><span class="spinner" aria-hidden="true"></span><h2>Memuat data antrean...</h2><p>Menunggu respons API.</p></section>';

export function errorMarkup(isCSR) {
  return `<section class="state error" role="alert" data-summary="error"><h2>Data belum dapat dimuat</h2><p>Server statistik sedang tidak tersedia. Silakan coba kembali.</p>${isCSR ? '<button type="button" id="retry">Coba lagi</button>' : '<a class="action" href="/ssr">Coba lagi</a>'}</section>`;
}
export function authMarkup(message='Sesi rendering diperlukan. Masuk melalui menu CSR & SSR pada KlinikFlow.') {
  // Only fixed application messages are passed by the server/client.
  const escaped=String(message).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  return `<section class="state error" role="alert" data-summary="auth"><h2>Akses statistik klinik</h2><p>${escaped}</p><a class="action" href="http://localhost:5173">Kembali ke KlinikFlow</a></section>`;
}

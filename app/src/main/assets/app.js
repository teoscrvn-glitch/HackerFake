const $ = id => document.getElementById(id);
let results = [];
let searching = false;

$('search').addEventListener('click', startSearch);
$('username').addEventListener('keydown', event => {
  if (event.key === 'Enter') startSearch();
});

function startSearch() {
  const username = $('username').value.trim();
  if (!/^[A-Za-z0-9_.-]{1,39}$/.test(username)) {
    $('status').textContent = 'Username không hợp lệ. Chỉ dùng chữ, số, dấu chấm, gạch dưới hoặc gạch ngang (tối đa 39 ký tự).';
    $('username').focus();
    return;
  }
  if (searching) return;
  if (!window.SherlockNative || typeof window.SherlockNative.search !== 'function') {
    $('status').textContent = 'Không khởi tạo được Python runtime. Hãy cài lại bản APK mới.';
    return;
  }
  searching = true;
  results = [];
  $('count').textContent = '…';
  $('results').innerHTML = '<p class="muted">Sherlock đang kiểm tra các website. Có thể mất vài phút...</p>';
  $('status').textContent = 'Đang chạy Sherlock ngay trên điện thoại. Không cần máy chủ.';
  $('search').disabled = true;
  $('search').textContent = 'Đang tìm kiếm...';
  window.SherlockNative.search(username);
}

window.onNativeSearchResult = function(raw) {
  let data;
  try { data = JSON.parse(raw); }
  catch (error) { data = {ok:false,error:'Không đọc được kết quả trả về từ Python.'}; }
  searching = false;
  $('search').disabled = false;
  $('search').textContent = 'Kiểm tra username';
  if (!data.ok) {
    $('count').textContent = '0';
    $('status').textContent = 'Lỗi Sherlock: ' + (data.error || 'Không xác định');
    $('results').innerHTML = '<p class="warn">Không thể hoàn tất tìm kiếm. Hãy kiểm tra kết nối Internet và thử lại.</p>';
    return;
  }
  results = Array.isArray(data.results) ? data.results : [];
  $('count').textContent = results.length;
  $('status').textContent = 'Hoàn tất: ' + results.length + ' kết quả. Cần xác minh thủ công từng liên kết.';
  renderResults();
};

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function renderResults() {
  if (!results.length) {
    $('results').innerHTML = '<p class="muted">Sherlock không tìm thấy tài khoản khớp trong các website đã kiểm tra.</p>';
    return;
  }
  $('results').innerHTML = results.map((item, index) =>
    '<article class="result"><strong>' + escapeHtml(item.site || 'Website') +
    '</strong><a href="' + escapeHtml(item.url) + '" target="_blank" rel="noopener">' +
    escapeHtml(item.url) + '</a><br><button class="secondary" data-copy="' + index +
    '">Sao chép URL</button></article>'
  ).join('');
  document.querySelectorAll('[data-copy]').forEach(button =>
    button.addEventListener('click', () => copyText(results[Number(button.dataset.copy)].url))
  );
}
async function copyText(value) {
  if (!value) { $('status').textContent = 'Chưa có nội dung để sao chép.'; return; }
  try { await navigator.clipboard.writeText(value); $('status').textContent = 'Đã sao chép.'; }
  catch { $('status').textContent = 'Không thể sao chép tự động trên thiết bị này.'; }
}
$('copyUrls').addEventListener('click', () => copyText(results.map(x => x.url).join('\n')));
$('copyReport').addEventListener('click', () => {
  const report = 'BÁO CÁO TEOSTUDIO OSINT\nUsername: ' + $('username').value.trim() +
    '\nSố kết quả: ' + results.length + '\n\n' +
    results.map((x,i) => (i+1)+'. '+x.site+'\n'+x.url).join('\n\n') +
    '\n\nLưu ý: Kết quả tự động, cần xác minh thủ công; không chứng minh danh tính.';
  copyText(report);
});

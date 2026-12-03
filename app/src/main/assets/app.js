const $ = id => document.getElementById(id);
let results = [];
let API_BASE = '';
let searching = false;
const CONFIG_URL = 'https://raw.githubusercontent.com/teoscrvn-glitch/HackerFake/main/server-config.json';

function validUrl(value){
  try { const u = new URL(value); return u.protocol === 'https:'; }
  catch { return false; }
}
function setServerState(kind, message){
  $('serverDot').className = 'dot ' + kind;
  $('serverStatus').textContent = message;
}
async function loadServerConfig(){
  setServerState('pending', 'Đang kiểm tra cấu hình và kết nối máy chủ...');
  try {
    const response = await fetch(CONFIG_URL + '?t=' + Date.now(), {cache:'no-store'});
    if (!response.ok) throw new Error('Không tải được cấu hình máy chủ (HTTP ' + response.status + ').');
    const config = await response.json();
    const candidate = String(config.apiBase || '').trim().replace(/\\/+$/, '');
    if (!validUrl(candidate)) throw new Error('Chưa cấu hình địa chỉ máy chủ Sherlock. Runner trên VPS chưa được công khai.');
    const health = await fetch(candidate + '/health', {cache:'no-store'});
    if (!health.ok) throw new Error('Máy chủ phản hồi HTTP ' + health.status + '.');
    const data = await health.json();
    if (!data.ok || !data.sherlock_available) throw new Error('Máy chủ có phản hồi nhưng Sherlock chưa được cài hoặc chưa sẵn sàng.');
    API_BASE = candidate;
    setServerState('online', 'Đang hoạt động · Sherlock đã sẵn sàng');
    $('status').textContent = 'Máy chủ đã sẵn sàng. Nhập username để bắt đầu.';
  } catch (error) {
    API_BASE = '';
    setServerState('offline', error.message || 'Máy chủ tạm thời không khả dụng.');
    $('status').textContent = 'Chưa thể tìm kiếm vì máy chủ chưa kết nối. Bạn vẫn có thể thử lại bằng nút bên dưới.';
  }
}
$('search').disabled = false;
$('search').textContent = 'Kiểm tra username';
$('retryServer').addEventListener('click', async () => {
  $('retryServer').disabled = true;
  await loadServerConfig();
  $('retryServer').disabled = false;
});
loadServerConfig();

$('search').addEventListener('click', async () => {
  const username = $('username').value.trim();
  if (!/^[A-Za-z0-9_.-]{1,39}$/.test(username)) {
    $('status').textContent = 'Username không hợp lệ. Chỉ dùng chữ, số, dấu chấm, gạch dưới hoặc gạch ngang (tối đa 39 ký tự).';
    $('username').focus();
    return;
  }
  if (searching) return;
  if (!API_BASE) {
    $('status').textContent = 'Đang thử kết nối lại máy chủ trước khi tìm kiếm...';
    await loadServerConfig();
    if (!API_BASE) {
      $('status').textContent = 'Không thể bắt đầu tìm kiếm: máy chủ Sherlock chưa được cấu hình hoặc đang offline. Không có kết quả nào được tạo.';
      return;
    }
  }
  searching = true;
  $('search').disabled = true;
  $('search').textContent = 'Đang tìm kiếm...';
  $('status').textContent = 'Đã gửi yêu cầu cho Sherlock. Quá trình có thể mất vài phút; vui lòng không đóng ứng dụng.';
  $('results').innerHTML = '<p class="muted">Đang chờ máy chủ xử lý username <strong>' + escapeHtml(username) + '</strong>...</p>';
  $('count').textContent = '…';
  results = [];
  try {
    const response = await fetch(API_BASE + '/api/search', {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({username})
    });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) throw new Error(data.detail || ('Máy chủ trả HTTP ' + response.status));
    results = Array.isArray(data.results) ? data.results : [];
    $('status').textContent = 'Hoàn tất: ' + results.length + ' kết quả. Đây là dấu vết tự động, cần xác minh thủ công.';
    renderResults();
  } catch (error) {
    $('status').textContent = 'Tìm kiếm thất bại: ' + error.message;
    $('results').innerHTML = '<p class="warn">Không lấy được kết quả. Kiểm tra kết nối máy chủ rồi thử lại.</p>';
    $('count').textContent = '0';
  } finally {
    searching = false;
    $('search').disabled = false;
    $('search').textContent = 'Kiểm tra username';
  }
});
$('username').addEventListener('keydown', event => {
  if (event.key === 'Enter') $('search').click();
});
function escapeHtml(value){ return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function renderResults(){
  $('count').textContent = results.length;
  if (!results.length) { $('results').innerHTML = '<p class="muted">Sherlock không tìm thấy tài khoản khớp trong các website đã kiểm tra.</p>'; return; }
  $('results').innerHTML = results.map((item, index) => {
    const url = validUrl(item.url) ? item.url : '#';
    return '<article class="result"><strong>' + escapeHtml(item.site || 'Website') + '</strong><a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(item.url || '') + '</a><br><button class="secondary" data-copy="' + index + '">Sao chép URL</button></article>';
  }).join('');
  document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', () => copyText(results[Number(button.dataset.copy)].url)));
}
async function copyText(value){
  if (!value) { $('status').textContent = 'Chưa có nội dung để sao chép.'; return; }
  try { await navigator.clipboard.writeText(value); $('status').textContent = 'Đã sao chép.'; }
  catch { $('status').textContent = 'Không thể sao chép tự động trên thiết bị này.'; }
}
$('copyUrls').addEventListener('click', () => copyText(results.map(x => x.url).join('\\n')));
$('copyReport').addEventListener('click', () => {
  const report = 'BÁO CÁO TEOSTUDIO OSINT\\nUsername: ' + $('username').value.trim() + '\\nSố kết quả: ' + results.length + '\\n\\n' + results.map((x,i) => (i+1)+'. '+x.site+'\\n'+x.url).join('\\n\\n') + '\\n\\nLưu ý: Kết quả tự động, cần xác minh thủ công; không chứng minh danh tính.';
  copyText(report);
});

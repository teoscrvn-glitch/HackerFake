const $ = id => document.getElementById(id);
let results = [];
let API_BASE = '';
const CONFIG_URL = 'https://raw.githubusercontent.com/teoscrvn-glitch/HackerFake/main/server-config.json';

function validUrl(value){
  try { const u = new URL(value); return u.protocol === 'https:'; }
  catch { return false; }
}
async function loadServerConfig(){
  $('serverStatus').textContent = 'Đang lấy cấu hình máy chủ...';
  $('serverDot').className = 'dot pending';
  try {
    const response = await fetch(CONFIG_URL + '?t=' + Date.now(), {cache:'no-store'});
    if (!response.ok) throw new Error('Không tải được cấu hình máy chủ.');
    const config = await response.json();
    const candidate = String(config.apiBase || '').trim().replace(/\/+$/, '');
    if (!validUrl(candidate)) throw new Error('Máy chủ đang được thiết lập.');
    API_BASE = candidate;
    const health = await fetch(API_BASE + '/health', {cache:'no-store'});
    if (!health.ok) throw new Error('Máy chủ chưa phản hồi.');
    const data = await health.json();
    if (!data.ok || !data.sherlock_available) throw new Error('Sherlock chưa sẵn sàng trên máy chủ.');
    $('serverDot').className = 'dot online';
    $('serverStatus').textContent = 'Đang hoạt động';
    $('search').disabled = false;
  } catch (error) {
    API_BASE = '';
    $('serverDot').className = 'dot offline';
    $('serverStatus').textContent = error.message || 'Máy chủ tạm thời không khả dụng.';
    $('search').disabled = true;
  }
}
$('search').disabled = true;
loadServerConfig();

$('search').addEventListener('click', async () => {
  const username = $('username').value.trim();
  if (!/^[A-Za-z0-9_.-]{1,39}$/.test(username)) { alert('Username không hợp lệ.'); return; }
  if (!API_BASE) { $('status').textContent = 'Máy chủ chưa sẵn sàng. Vui lòng thử lại sau.'; await loadServerConfig(); return; }
  $('search').disabled = true;
  $('status').textContent = 'Đang chạy Sherlock. Quá trình có thể mất vài phút.';
  $('results').innerHTML = '<p class="muted">Đang chờ máy chủ...</p>'; results = [];
  try {
    const response = await fetch(API_BASE + '/api/search', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username})});
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || ('HTTP ' + response.status));
    results = Array.isArray(data.results) ? data.results : [];
    $('status').textContent = 'Hoàn tất: ' + results.length + ' kết quả. Hãy xác minh thủ công từng liên kết.';
    renderResults();
  } catch (error) {
    $('status').textContent = 'Lỗi tìm kiếm: ' + error.message;
    $('results').innerHTML = '<p class="warn">Không thể hoàn tất tìm kiếm. Hãy thử lại sau.</p>';
  } finally { $('search').disabled = !API_BASE; }
});
function escapeHtml(value){ return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function renderResults(){
  $('count').textContent = results.length;
  if (!results.length) { $('results').innerHTML = '<p class="muted">Sherlock không trả về kết quả nào.</p>'; return; }
  $('results').innerHTML = results.map((item, index) => {
    const url = validUrl(item.url) || item.url.startsWith('http://') ? item.url : '#';
    return '<article class="result"><strong>' + escapeHtml(item.site || 'Website') + '</strong><a href="' + escapeHtml(url) + '" target="_blank" rel="noopener">' + escapeHtml(item.url || '') + '</a><br><button class="secondary" data-copy="' + index + '">Sao chép URL</button></article>';
  }).join('');
  document.querySelectorAll('[data-copy]').forEach(button => button.addEventListener('click', () => copyText(results[Number(button.dataset.copy)].url)));
}
async function copyText(value){
  try { await navigator.clipboard.writeText(value); $('status').textContent = 'Đã sao chép.'; }
  catch { $('status').textContent = 'Không thể sao chép tự động trên thiết bị này.'; }
}
$('copyUrls').addEventListener('click', () => copyText(results.map(x => x.url).join('\n')));
$('copyReport').addEventListener('click', () => {
  const report = 'BÁO CÁO TEOSTUDIO OSINT\nUsername: ' + $('username').value.trim() + '\nSố kết quả: ' + results.length + '\n\n' + results.map((x,i) => (i+1)+'. '+x.site+'\n'+x.url).join('\n\n') + '\n\nLưu ý: Kết quả tự động, cần xác minh thủ công; không chứng minh danh tính.';
  copyText(report);
});

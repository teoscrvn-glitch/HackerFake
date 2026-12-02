const $ = id => document.getElementById(id);
let results = [];
$('api').value = localStorage.getItem('runner_api') || '';
function apiBase(){ return $('api').value.trim().replace(/\/+$/, ''); }
function validUrl(value){ try { const u = new URL(value); return ['http:','https:'].includes(u.protocol); } catch { return false; } }
$('saveApi').addEventListener('click', () => {
  const value = apiBase();
  if (!validUrl(value)) { alert('Nhập URL máy chủ hợp lệ, bắt đầu bằng http:// hoặc https://'); return; }
  localStorage.setItem('runner_api', value); $('status').textContent = 'Đã lưu địa chỉ Runner.';
});
$('search').addEventListener('click', async () => {
  const username = $('username').value.trim();
  if (!/^[A-Za-z0-9_.-]{1,39}$/.test(username)) { alert('Username không hợp lệ.'); return; }
  if (!validUrl(apiBase())) { alert('Hãy nhập và lưu địa chỉ Runner API trước.'); return; }
  $('search').disabled = true; $('status').textContent = 'Đang chạy Sherlock. Quá trình có thể mất vài phút.';
  $('results').innerHTML = '<p class="muted">Đang chờ máy chủ...</p>'; results = [];
  try {
    const response = await fetch(apiBase() + '/api/search', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username})});
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || ('HTTP ' + response.status));
    results = Array.isArray(data.results) ? data.results : [];
    $('status').textContent = 'Hoàn tất: ' + results.length + ' kết quả. Hãy xác minh thủ công từng liên kết.';
    renderResults();
  } catch (error) {
    $('status').textContent = 'Lỗi kết nối: ' + error.message;
    $('results').innerHTML = '<p class="warn">Không gọi được Runner. Kiểm tra URL, mạng và trạng thái máy chủ.</p>';
  } finally { $('search').disabled = false; }
});
function escapeHtml(value){ return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function renderResults(){
  $('count').textContent = results.length;
  if (!results.length) { $('results').innerHTML = '<p class="muted">Sherlock không trả về kết quả nào.</p>'; return; }
  $('results').innerHTML = results.map((item, index) => {
    const url = validUrl(item.url) ? item.url : '#';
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

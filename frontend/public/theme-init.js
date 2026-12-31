// Gắn chế độ màu trước khi vẽ để không nháy nền sáng khi đang dùng chế độ tối (cùng key với themeStore).
// Nạp đồng bộ trong <head> của index.html.
(function () {
  try {
    var mode = (JSON.parse(localStorage.getItem('orbi-theme') || '{}').state || {}).mode || 'system';
    var dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {}
})();

(() => {
  const outbound = /^(?:tel:|mailto:|https:\/\/(?:t\.me|(?:www\.)?wildberries\.ru|(?:www\.)?ozon\.ru)\/)/i;
  const notice = document.createElement('p');
  notice.className = 'trainer-notice';
  notice.role = 'status';
  notice.hidden = true;
  document.body.append(notice);
  let timer;
  function alertPreview() {
    notice.hidden = false;
    notice.textContent = 'Здесь можно посмотреть интерфейс. Переход к обращению или заказу отключён в версии для просмотра.';
    clearTimeout(timer);
    timer = setTimeout(() => { notice.hidden = true; }, 5000);
  }
  function restrictLinks() {
    document.querySelectorAll('a[href]').forEach(link => {
      if (!outbound.test(link.getAttribute('href'))) return;
      link.setAttribute('data-trainer-preview-link', '');
      link.setAttribute('href', '#trainer-preview');
      link.removeAttribute('target');
    });
  }
  restrictLinks();
  new MutationObserver(restrictLinks).observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['href']});
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!link || (!link.hasAttribute('data-trainer-preview-link') && !outbound.test(link.getAttribute('href') || ''))) return;
    event.preventDefault();
    alertPreview();
  }, true);
})();
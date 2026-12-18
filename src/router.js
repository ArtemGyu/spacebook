const routes = [
  ['home', /^\/$/],
  ['catalog', /^\/spaces\/?$/],
  ['detail', /^\/spaces\/(\d+)\/?$/],
  ['booking', /^\/booking\/(\d+)\/([1-4])\/?$/],
  ['confirmation', /^\/confirmation\/(\d+)\/?$/],
  ['history', /^\/my-bookings\/?$/],
];

function matchRoute(path) {
  for (const [view, pattern] of routes) {
    const match = pattern.exec(path);
    if (match) return {view, id: Number(match[1]), step: Number(match[2])};
  }
  return {view: 'notFound'};
}

export function startRouter(render) {
  let controller;

  function show(notice) {
    controller?.abort();
    controller = new AbortController();
    render(matchRoute(location.pathname), {
      navigate,
      notice,
      signal: controller.signal,
      retry: () => show(notice),
    });
  }

  function navigate(url, {replace = false, notice} = {}) {
    const current = location.pathname + location.search + location.hash;
    if (url !== current) {
      if (replace) history.replaceState(null, '', url);
      else history.pushState(null, '', url);
    }
    show(notice);
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-route][href]');
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
        link.target || link.hasAttribute('download') ||
        link.origin !== location.origin) return;

    event.preventDefault();
    navigate(link.pathname + link.search + link.hash);
  });
  window.addEventListener('popstate', () => show());
  show();
}

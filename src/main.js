import {startRouter} from './router.js';
import {api} from './services/api.js';
import {renderBooking} from './views/booking.js';
import {dateLabel, element, interval, money} from './views/format.js';
import * as templates from './views/templates.js';

const app = document.querySelector('#app');
const roomTypes = {desk: 'Рабочее место', meeting: 'Переговорная', office: 'Кабинет', hall: 'Конференц-зал'};

function show(template, title) {
  app.innerHTML = template;
  document.title = `${title ?? app.querySelector('h1').textContent} · SpaceBook`;
  app.focus();
}

function renderCatalog(rooms) {
  show(templates.catalog);
  document.querySelector('#catalog-count').textContent = `Помещений в каталоге: ${rooms.length}`;
  const list = document.querySelector('#space-list');
  if (!rooms.length) list.append(element('p', 'Сейчас в каталоге нет помещений.'));

  for (const room of rooms) {
    const article = templates.card();
    article.querySelector('.thumb').textContent = roomTypes[room.type] ?? 'Помещение';
    article.querySelector('h2').textContent = room.name;
    article.querySelector('.muted').textContent = `До ${room.capacity} чел.`;
    article.querySelector('.price').textContent = `${money(room.hourlyRate)} / час`;
    const link = article.querySelector('a');
    link.href = `/spaces/${room.id}`;
    link.setAttribute('aria-label', `Подробнее: ${room.name}`);
    list.append(article);
  }
}

function renderDetail(room, services) {
  show(templates.detail, room.name);
  document.querySelector('#space-name').textContent = room.name;
  document.querySelector('.thumb').textContent = roomTypes[room.type] ?? 'Помещение';
  document.querySelector('#space-description').textContent = room.description;
  document.querySelector('#space-capacity').textContent = `Вместимость: ${room.capacity} чел.`;
  const names = services.filter(service => room.services.includes(service.id)).map(service => service.name);
  document.querySelector('#space-services').textContent = names.length ?
    `Доступные услуги: ${names.join(', ')}` : 'Дополнительных услуг нет.';
  document.querySelector('#space-rate').textContent = `${money(room.hourlyRate)} / час`;
  document.querySelector('#start-booking').href = `/booking/${room.id}/1`;
}

function renderConfirmation(booking, room, services) {
  show(templates.confirmation);
  const names = services.filter(service => booking.serviceIds.includes(service.id)).map(service => service.name);
  const date = dateLabel(booking.date);
  const time = interval(booking);
  const serviceList = names.length ? names.join(', ') : 'Без дополнительных услуг';
  const total = money(booking.total);
  const price = element('p', `Бронь № ${booking.id} · ${total}`);
  price.className = 'price';
  document.querySelector('#booking-result').append(
    price,
    element('p', room.name),
    element('p', `${date} · ${time} · Участников: ${booking.people}`),
    element('p', names.length ? `Услуги: ${serviceList}` : serviceList),
  );

  const printDetails = document.querySelector('#booking-print-details');
  const fields = [
    ['Номер брони', booking.id],
    ['Помещение', room.name],
    ['Дата', date],
    ['Время', time],
    ['Участники', booking.people],
    ['Услуги', serviceList],
    ['Итоговая стоимость', total],
  ];
  for (const [label, value] of fields) {
    const row = document.createElement('div');
    row.append(element('dt', label), element('dd', value));
    printDetails.append(row);
  }
  document.querySelector('#print-booking').addEventListener('click', () => window.print());
}

function renderHistory(bookings, rooms) {
  show(templates.history);
  const list = document.querySelector('#bookings-list');
  const created = bookings.filter(booking => booking.seed === false).sort((a, b) => b.id - a.id);
  if (!created.length) list.append(element('p', 'У вас пока нет бронирований.'));

  for (const booking of created) {
    const room = rooms.find(room => room.id === booking.spaceId);
    const article = document.createElement('article');
    article.className = 'space-card stack';
    const link = element('a', `Бронь № ${booking.id}`);
    link.href = `/confirmation/${booking.id}`;
    link.dataset.route = '';
    article.append(
      element('h2', room?.name ?? `Помещение № ${booking.spaceId}`),
      element('p', `${dateLabel(booking.date)} · ${interval(booking)}`),
      element('p', money(booking.total)),
      link,
    );
    list.append(article);
  }
}

function renderError(retry) {
  show('<section class="panel stack"><h1>Не удалось загрузить данные</h1><p role="alert">Проверьте соединение и повторите попытку.</p><button type="button">Повторить</button></section>');
  app.querySelector('button').addEventListener('click', retry);
}

async function render(route, context) {
  const {view, id} = route;
  const {signal, retry} = context;
  const active = {home: '/', catalog: '/spaces', detail: '/spaces', booking: '/spaces', history: '/my-bookings', confirmation: '/my-bookings'};
  for (const link of document.querySelectorAll('.site-header [data-route]')) {
    if (link.pathname === active[view]) {
      link.setAttribute('aria-current', link.pathname === location.pathname ? 'page' : 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
  if (view === 'home' || view === 'notFound') {
    show(templates[view]);
    return;
  }

  app.innerHTML = '<p role="status">Загрузка…</p>';
  document.title = 'Загрузка… · SpaceBook';
  try {
    switch (view) {
      case 'catalog': {
        const rooms = await api.spaces();
        if (!signal.aborted) renderCatalog(rooms);
        break;
      }
      case 'detail': {
        const [room, services] = await Promise.all([api.space(id), api.services()]);
        if (!signal.aborted) renderDetail(room, services);
        break;
      }
      case 'booking': {
        const [room, rooms, services, tariffs, meta] = await Promise.all([
          api.space(id), api.spaces(), api.services(), api.tariffs(), api.meta(),
        ]);
        if (!signal.aborted) {
          renderBooking(app, route, {room, rooms, services, tariffs, meta}, context);
        }
        break;
      }
      case 'confirmation': {
        const booking = await api.booking(id);
        if (signal.aborted) return;
        const [room, services] = await Promise.all([api.space(booking.spaceId), api.services()]);
        if (!signal.aborted) renderConfirmation(booking, room, services);
        break;
      }
      case 'history': {
        const [bookings, rooms] = await Promise.all([api.bookings(), api.spaces()]);
        if (!signal.aborted) renderHistory(bookings, rooms);
        break;
      }
    }
  } catch (error) {
    if (signal.aborted) return;
    if (error.status === 404) show(templates.notFound);
    else renderError(retry);
  }
}

startRouter(render);

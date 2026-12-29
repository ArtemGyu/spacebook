export const home = `<section class="panel hero"><h1>Найдите место для продуктивной работы</h1><p>Выберите помещение, время и услуги. Оформите бронирование онлайн.</p><a class="button" data-route href="/spaces">Открыть каталог</a></section>`;
export const catalog = `<h1>Каталог помещений</h1><p class="muted" id="catalog-count"></p><section class="grid" id="space-list" aria-label="Помещения"></section>`;
export const detail = `<a data-route href="/spaces">← В каталог</a><h1 id="space-name"></h1><div class="layout"><section class="panel stack"><div class="thumb"></div><p id="space-description"></p><p id="space-capacity"></p><p id="space-services"></p></section><aside class="panel stack" aria-label="Стоимость аренды"><p class="price" id="space-rate"></p><a class="button" id="start-booking" data-route>Забронировать</a></aside></div>`;
export const booking = `
  <a data-route href="/spaces">← Каталог</a>
  <h1>Оформление бронирования</h1>
  <ol class="steps" aria-label="Этапы">
    <li data-step="1">1. Помещение</li>
    <li data-step="2">2. Дата и время</li>
    <li data-step="3">3. Услуги</li>
    <li data-step="4">4. Проверка</li>
  </ol>
  <div class="layout">
    <section class="panel">
      <form id="booking-form" class="stack" novalidate>
        <div id="step-content"></div>
        <p id="form-error" class="error" role="alert"></p>
        <div class="actions">
          <button type="button" class="secondary" id="prev-step">Назад</button>
          <button type="submit" id="next-step">Продолжить</button>
        </div>
        <div class="draft-history" role="group" aria-label="История черновика">
          <button type="button" class="secondary" id="undo-draft" disabled>Отменить изменение</button>
          <button type="button" class="secondary" id="redo-draft" disabled>Повторить изменение</button>
        </div>
        <button type="button" class="secondary" id="cancel-draft">Отменить оформление</button>
      </form>
    </section>
    <aside class="panel" aria-label="Расчёт стоимости">
      <h2>Ваше бронирование</h2>
      <div id="summary" aria-live="polite"></div>
      <p class="price" id="total">— ₽</p>
    </aside>
  </div>
`;
export const step1 = `<div class="stack"><h2>Помещение</h2><div class="room-field"><label for="space-select">Выбранное помещение</label><select id="space-select" name="spaceId" required></select></div><p class="muted" id="room-capacity"></p></div>`;
export const step2 = `<div class="stack"><h2>Дата и время</h2><div class="time-fields"><div><label>Дата<input name="date" type="date" required></label></div><div><label>Начало (час)<input name="startHour" type="number" step="1" required></label></div><div><label>Продолжительность (ч)<input name="hours" type="number" step="1" required></label></div><div><label>Количество участников<input name="people" type="number" min="1" step="1" required></label></div></div><div id="availability" class="notice stack" hidden></div></div>`;
export const step3 = `<h2>Дополнительные услуги</h2><fieldset><legend>Выберите услуги</legend><div id="service-options" class="stack"></div></fieldset>`;
export const step4 = `<div class="stack"><h2>Проверьте данные</h2><div id="review" class="stack"></div></div>`;
export const confirmation = `
  <section class="panel stack">
    <h1>Бронирование оформлено</h1>
    <div id="booking-result" class="stack"></div>
    <div class="actions">
      <a class="button" data-route href="/my-bookings">Мои бронирования</a>
      <a class="button secondary" data-route href="/spaces">В каталог</a>
      <button class="secondary" type="button" id="print-booking">Печать подтверждения</button>
    </div>
  </section>
  <section class="booking-print" aria-labelledby="booking-print-title">
    <p>SpaceBook</p>
    <h1 id="booking-print-title">Подтверждение бронирования</h1>
    <dl id="booking-print-details"></dl>
  </section>
`;
export const history = `<h1>Мои бронирования</h1><div id="bookings-list" class="grid"></div>`;
export const notFound = `<section class="panel"><h1>404 — Страница не найдена</h1><a class="button" data-route href="/">На главную</a></section>`;
export function card() {
  const article = document.createElement('article');
  article.className = 'space-card stack';
  article.innerHTML = '<div class="thumb"></div><h2></h2><p class="muted"></p><p class="price"></p><a class="button" data-route>Подробнее</a>';
  return article;
}

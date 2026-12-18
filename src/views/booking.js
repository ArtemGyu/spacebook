import {calculatePrice} from '../domain/pricing.js';
import {validateDraft, validateStep} from '../domain/validation.js';
import {api} from '../services/api.js';
import {getDraft, resetDraft, saveDraft, selectRoom, updateDraft} from '../state/draft.js';
import {dateLabel, element, interval, money} from './format.js';
import {booking, step1, step2, step3, step4} from './templates.js';

const steps = [step1, step2, step3, step4];
const serverErrorSteps = {
  'Неверные данные': 1,
  'Помещение не найдено': 1,
  'Неверная дата': 2,
  'Недопустимая дата': 2,
  'Недопустимое время': 2,
  'Превышена вместимость': 2,
  'Недоступные или повторяющиеся услуги': 3,
};
let pending;

function showFieldErrors(form, errors) {
  for (const error of form.querySelectorAll('.field-error')) error.remove();
  for (const field of form.querySelectorAll('[aria-invalid]')) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
  for (const [name, message] of Object.entries(errors)) {
    const field = form.querySelector(`[name="${name}"]`) ?? form.querySelector('fieldset');
    if (!field) continue;
    const hint = element('p', message);
    hint.className = 'field-error error';
    hint.id = `error-${name}`;
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', hint.id);
    (field.closest('label') ?? field).after(hint);
  }
}

function showSummary(target, total, draft, room, meta, tariffs, services) {
  target.replaceChildren(
    element('p', room.name),
    element('p', `${money(room.hourlyRate)} / час`),
  );
  if (!validateDraft(draft, room, meta, tariffs).valid) {
    total.textContent = 'Итого: —';
    return;
  }

  const cost = calculatePrice(room, draft, services, tariffs);
  target.append(
    element('p', `Аренда: ${money(cost.rent)}`),
    element('p', `Услуги: ${money(cost.extras)}`),
    element('p', `Скидка: ${money(cost.discount)}`),
  );
  total.textContent = `Итого: ${money(cost.total)}`;
}

async function showAvailability(panel, draft, tariffs, signal, useTime) {
  panel.hidden = false;
  const status = element('p', 'Загрузка занятых интервалов…');
  status.setAttribute('role', 'status');
  panel.replaceChildren(status);
  try {
    const occupied = await api.bookings({spaceId: draft.spaceId, date: draft.date});
    if (signal.aborted || panel.hidden) return;
    occupied.sort((a, b) => a.startHour - b.startHour);
    status.textContent = occupied.length ?
      `Занято: ${occupied.map(interval).join(', ')}.` : 'На эту дату занятых интервалов нет.';

    for (let startHour = tariffs.openHour; startHour + draft.hours <= tariffs.closeHour; startHour++) {
      const endHour = startHour + draft.hours;
      if (occupied.some(item => startHour < item.startHour + item.hours && item.startHour < endHour)) continue;
      const suggestion = element('button', `Выбрать ${interval({startHour, hours: draft.hours})}`);
      suggestion.type = 'button';
      suggestion.className = 'secondary';
      suggestion.addEventListener('click', () => useTime(startHour));
      panel.append(suggestion);
      return;
    }
    panel.append(element('p', 'На эту дату нет подходящего интервала. Измените дату или длительность.'));
  } catch {
    if (signal.aborted || panel.hidden) return;
    status.textContent = 'Не удалось загрузить занятые интервалы. Можно указать другое время вручную.';
    const retry = element('button', 'Повторить загрузку интервалов');
    retry.type = 'button';
    retry.className = 'secondary';
    retry.addEventListener('click', () => showAvailability(panel, draft, tariffs, signal, useTime));
    panel.append(retry);
  }
}

export function renderBooking(app, {id, step}, {room, rooms, services, tariffs, meta}, context) {
  const {navigate, notice, signal} = context;
  const url = target => `/booking/${id}/${target}`;
  if (getDraft()?.spaceId !== id) {
    if (step !== 1) {
      navigate(url(1), {replace: true});
      return;
    }
    selectRoom(room);
  }

  const draft = getDraft();
  const firstIncomplete = validateDraft(draft, room, meta, tariffs).step;
  if (step > firstIncomplete) {
    navigate(url(firstIncomplete), {replace: true});
    return;
  }

  app.innerHTML = booking;
  app.querySelector(`[data-step="${step}"]`).setAttribute('aria-current', 'step');
  app.querySelector('#step-content').innerHTML = steps[step - 1];
  const heading = app.querySelector('#step-content h2');
  heading.tabIndex = -1;
  document.title = `${heading.textContent} · Бронирование · SpaceBook`;
  const form = app.querySelector('#booking-form');
  const next = form.querySelector('#next-step');
  const prev = form.querySelector('#prev-step');
  const cancel = form.querySelector('#cancel-draft');
  const errorBox = form.querySelector('#form-error');
  const availability = form.querySelector('#availability');
  const summary = app.querySelector('#summary');
  const total = app.querySelector('#total');
  const availableServices = services.filter(service => room.services.includes(service.id));
  const fields = form.elements;

  function refreshSummary() {
    showSummary(summary, total, getDraft(), room, meta, tariffs, services);
  }

  function readFields() {
    if (step === 2) {
      updateDraft({
        date: fields.date.value,
        startHour: Number.isFinite(fields.startHour.valueAsNumber) ? fields.startHour.valueAsNumber : null,
        hours: Number.isFinite(fields.hours.valueAsNumber) ? fields.hours.valueAsNumber : null,
        people: Number.isFinite(fields.people.valueAsNumber) ? fields.people.valueAsNumber : null,
      });
    } else if (step === 3) {
      const checked = form.querySelectorAll('[name="serviceIds"]:checked');
      updateDraft({serviceIds: Array.from(checked, field => field.value)});
    }
    refreshSummary();
  }

  function clearErrors() {
    showFieldErrors(form, {});
    errorBox.textContent = '';
    if (availability) availability.hidden = true;
  }

  function syncPending() {
    const busy = Boolean(pending);
    prev.disabled = busy;
    cancel.disabled = busy;
    next.disabled = busy;
    next.textContent = busy ? 'Подтверждаем…' : step === 4 ? 'Подтвердить' : 'Продолжить';
  }

  if (step === 1) {
    for (const item of rooms) {
      fields.spaceId.add(new Option(item.name, item.id));
    }
    fields.spaceId.value = id;
    form.querySelector('#room-capacity').textContent = `Вместимость: ${room.capacity} чел.`;
    fields.spaceId.addEventListener('change', () => {
      const selected = rooms.find(item => item.id === Number(fields.spaceId.value));
      if (!selected) return;
      selectRoom(selected, true);
      navigate(`/booking/${selected.id}/1`, {replace: true});
    });
  } else if (step === 2) {
    availability.before(errorBox);
    fields.date.min = meta.today;
    fields.startHour.min = tariffs.openHour;
    fields.startHour.max = tariffs.closeHour - 1;
    fields.hours.min = tariffs.minHours;
    fields.hours.max = tariffs.maxHours;
    fields.people.max = room.capacity;
    for (const key of ['date', 'startHour', 'hours', 'people']) {
      fields[key].value = draft[key] ?? '';
    }
  } else if (step === 3) {
    const options = form.querySelector('#service-options');
    if (!availableServices.length) options.append(element('p', 'Для этого помещения нет дополнительных услуг.'));
    for (const service of availableServices) {
      const label = document.createElement('label');
      label.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'serviceIds';
      input.value = service.id;
      input.checked = draft.serviceIds.includes(service.id);
      label.append(input, element('span', `${service.name} · ${money(service.price)}`));
      options.append(label);
    }
  } else {
    const price = calculatePrice(room, draft, services, tariffs);
    const selected = availableServices.filter(service => draft.serviceIds.includes(service.id));
    const serviceList = selected.map(service => `${service.name} (${money(service.price)})`).join(', ');
    form.querySelector('#review').append(
      element('p', room.name),
      element('p', `${dateLabel(draft.date)} · ${interval(draft)} · Участников: ${draft.people}`),
      element('p', serviceList || 'Без дополнительных услуг'),
      element('p', `Итого: ${money(price.total)}`),
    );
  }

  form.addEventListener('input', () => {
    if (step !== 2 && step !== 3) return;
    readFields();
    clearErrors();
  });
  prev.addEventListener('click', () => navigate(step > 1 ? url(step - 1) : `/spaces/${id}`));
  cancel.addEventListener('click', () => {
    if (!window.confirm('Удалить черновик бронирования?')) return;
    resetDraft();
    navigate('/spaces', {replace: true});
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    readFields();
    const submitted = getDraft();
    const result = validateStep(step, submitted, room, meta, tariffs);
    if (!result.valid) {
      if (step === 4) {
        navigate(url(result.step), {replace: true, notice: {message: 'Проверьте параметры бронирования.'}});
      } else {
        showFieldErrors(form, result.errors);
        errorBox.textContent = 'Исправьте отмеченные поля, чтобы продолжить.';
        form.querySelector('input[aria-invalid], select[aria-invalid]')?.focus();
      }
      return;
    }
    if (step < 4) {
      navigate(url(step + 1));
      return;
    }

    errorBox.textContent = '';
    pending = api.createBooking(submitted);
    syncPending();
    try {
      const created = await pending;
      resetDraft(submitted);
      if (!signal.aborted) navigate(`/confirmation/${created.id}`, {replace: true});
    } catch (error) {
      if (signal.aborted) return;
      if (error.status === 409) {
        saveDraft(submitted);
        navigate(url(2), {replace: true, notice: {message: error.message, conflict: true}});
      } else if (error.status === 422) {
        const target = serverErrorSteps[error.message] ?? 2;
        navigate(url(target), {replace: true, notice: {message: error.message}});
      } else {
        errorBox.textContent = 'Не удалось получить подтверждение. Черновик сохранён. Проверьте раздел «Мои бронирования» перед повторной отправкой.';
      }
    } finally {
      pending = null;
      if (!signal.aborted) syncPending();
    }
  });

  refreshSummary();
  syncPending();
  pending?.then(syncPending, syncPending);
  heading.focus();
  if (notice) errorBox.textContent = notice.message;
  if (notice?.conflict && availability) {
    showAvailability(availability, draft, tariffs, signal, startHour => {
      fields.startHour.value = startHour;
      readFields();
      clearErrors();
      fields.startHour.focus();
    });
  }
}

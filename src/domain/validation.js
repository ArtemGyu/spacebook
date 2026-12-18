function isCalendarDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + 'T12:00:00');
  if (Number.isNaN(+date)) return false;
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}` === value;
}

export function validateStep(step, draft, room, meta, tariffs) {
  if (step === 4) return validateDraft(draft, room, meta, tariffs);
  const errors = {};
  const {spaceId, date, startHour, hours, people, serviceIds} = draft;

  if (step === 1 && (!room || room.id !== spaceId)) {
    errors.spaceId = 'Выберите помещение.';
  }
  if (step === 2) {
    const {openHour, closeHour, minHours, maxHours} = tariffs;
    if (!isCalendarDate(date)) {
      errors.date = 'Укажите корректную дату.';
    } else if (date < meta.today) {
      errors.date = 'Выберите сегодняшнюю или более позднюю дату.';
    }
    if (!Number.isInteger(startHour) || startHour < openHour || startHour >= closeHour) {
      errors.startHour = `Введите целый час от ${openHour} до ${closeHour - 1}.`;
    }
    if (!Number.isInteger(hours) || hours < minHours || hours > maxHours) {
      errors.hours = `Укажите целое число часов от ${minHours} до ${maxHours}.`;
    } else if (!errors.startHour && startHour + hours > closeHour) {
      errors.hours = `Бронирование должно закончиться к ${closeHour}:00.`;
    }
    if (!Number.isInteger(people) || people < 1 || people > (room?.capacity ?? 0)) {
      if (!room) errors.people = 'Выберите помещение.';
      else if (room.capacity === 1) errors.people = 'Помещение рассчитано на одного участника.';
      else errors.people = `Укажите число участников от 1 до ${room.capacity}.`;
    }
  }
  if (step === 3 && (!Array.isArray(serviceIds) ||
      new Set(serviceIds).size !== serviceIds.length ||
      serviceIds.some(id => !room?.services.includes(id)))) {
    errors.serviceIds = 'Выберите доступные услуги без повторов.';
  }

  return {valid: Object.keys(errors).length === 0, errors};
}

export function validateDraft(draft, room, meta, tariffs) {
  for (const step of [1, 2, 3]) {
    const result = validateStep(step, draft, room, meta, tariffs);
    if (!result.valid) return {...result, step};
  }
  return {valid: true, errors: {}, step: 4};
}

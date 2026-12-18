export function calculatePrice(room, draft, services, tariffs) {
  const day = new Date(draft.date + 'T12:00:00').getDay();
  const factor = day === 0 || day === 6 ? tariffs.weekendFactor : 1;
  const rent = room.hourlyRate * draft.hours * factor;
  const discount = draft.hours >= tariffs.discountFromHours ? rent * tariffs.discountRate : 0;
  const extras = services
    .filter(service => draft.serviceIds.includes(service.id))
    .reduce((sum, service) => sum + service.price, 0);

  return {rent, discount, extras, total: Math.round(rent - discount + extras)};
}

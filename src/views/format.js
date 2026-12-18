const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const money = value => rubles.format(value);
export const hour = value => String(value).padStart(2, '0') + ':00';
export const interval = ({startHour, hours}) => `${hour(startHour)}–${hour(startHour + hours)}`;
export const dateLabel = value => value.split('-').reverse().join('.');

export function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

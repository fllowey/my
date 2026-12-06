const test = require('node:test');
const assert = require('node:assert/strict');
const {validate, formatPhone} = require('../contact-validation.js');
test('Телефон: ввод, вставка, российский и международный формат', () => {
  for (const raw of ['+7 (916) 234-56-78', '8 916 234 56 78', '9162345678']) assert.equal(validate('phone', raw).normalized, '+79162345678');
  assert.equal(formatPhone('89162345678'), '+7 (916) 234-56-78');
  assert.equal(formatPhone('+44 20 7946 0958'), '+44 20 7946 0958');
  assert.equal(validate('phone', '+44 20 7946 0958').valid, true);
  for (const raw of ['+7 916 234', '+7 916 234 56 789', '+7 (000) 000-00-00', '+7 999 999 99 99', 'call 79162345678', '++79162345678', '+0123456789']) assert.equal(validate('phone', raw).valid, false, raw);
});
test('Почта: ошибки, пробелы, опечатки, поддомены и кириллический домен', () => {
  for (const raw of ['owner+car@mail.ru', 'name@service.example.com', 'client@автосервис.рф']) assert.equal(validate('email', raw).valid, true, raw);
  assert.equal(validate('email', '  Owner@MAIL.RU  ').normalized, 'Owner@mail.ru');
  assert.equal(validate('email', 'owner@gmial.com').suggestion, 'owner@gmail.com');
  assert.equal(validate('email', 'owner@customservice.ru').suggestion, '');
  for (const raw of ['name', 'name@', '@mail.ru', 'a@@mail.ru', 'a b@mail.ru', 'a..b@mail.ru', 'a@-mail.ru', 'a@mail..ru', 'a@mail.ru.', 'a@mail.ru/path', 'a@mail.ru:443', 'a@mail.1']) assert.equal(validate('email', raw).valid, false, raw);
});
test('Telegram проверяется отдельно от телефона и почты', () => {
  assert.equal(validate('telegram', 'owner_service').normalized, '@owner_service');
  assert.equal(validate('telegram', '@ab').valid, false);
});

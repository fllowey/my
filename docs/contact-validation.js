(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ContactValidation = factory();
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const invalid = (message, incomplete = false) => ({valid: false, message, incomplete});
  function phone(raw) {
    const value = String(raw || '').trim();
    if (!value) return invalid('Введите телефон для обратной связи.', true);
    if (!/^\+?[\d\s().\-]+$/.test(value)) return invalid('В телефоне допустимы только цифры и знак + в начале.');
    let digits = value.replace(/\D/g, '');
    const russian = value.startsWith('+7') || (!value.startsWith('+') && (digits.length === 10 || /^[78]/.test(digits)));
    if (russian) {
      if (!value.startsWith('+') && digits.length === 10 && !/^[78]/.test(digits)) digits = '7' + digits;
      else if (digits.startsWith('8')) digits = '7' + digits.slice(1);
      if (digits.length < 11) return invalid('Осталось ввести цифр: ' + (11 - digits.length) + '.', true);
      if (digits.length > 11) return invalid('В номере +7 должно быть ровно 10 цифр после кода страны.');
      if (!/^7[2-9]\d{9}$/.test(digits)) return invalid('Проверьте код города или мобильного оператора после +7.');
    } else {
      if (!value.startsWith('+')) return invalid('Для международного номера начните с + и кода страны.');
      if (digits.length < 8) return invalid('Введите полный номер с кодом страны.', true);
      if (digits.length > 15 || digits.startsWith('0')) return invalid('Проверьте код страны и длину номера — до 15 цифр.');
    }
    const national = russian ? digits.slice(1) : digits.slice(-10);
    if (/^(\d)\1{6,}$/.test(national) || ['1234567890', '0123456789'].includes(national)) return invalid('Номер похож на заглушку. Проверьте цифры.');
    return {valid: true, normalized: '+' + digits, message: 'Формат телефона верный.'};
  }
  function formatPhone(raw) {
    const value = String(raw || '');
    if (!value.trim() || !/^\+?[\d\s().\-]*$/.test(value)) return value;
    let digits = value.replace(/\D/g, '');
    if (!digits) return value;
    if (value.startsWith('+') && !digits.startsWith('7')) return value;
    if (/^[78]/.test(digits)) digits = digits.slice(1);
    if (digits.length > 10) return value;
    let result = '+7';
    if (digits.length) result += ' (' + digits.slice(0, 3);
    if (digits.length >= 3) result += ')';
    if (digits.length > 3) result += ' ' + digits.slice(3, 6);
    if (digits.length > 6) result += '-' + digits.slice(6, 8);
    if (digits.length > 8) result += '-' + digits.slice(8, 10);
    return result;
  }
  const domainTypos = {'gmal.com':'gmail.com','gamil.com':'gmail.com','gmial.com':'gmail.com','gnail.com':'gmail.com','gmail.con':'gmail.com','gmail.ru':'gmail.com','mail.r':'mail.ru','yandex.r':'yandex.ru','yandx.ru':'yandex.ru','yandex.ry':'yandex.ru','outlok.com':'outlook.com','hotmai.com':'hotmail.com'};
  function email(raw) {
    const value = String(raw || '').trim();
    if (!value) return invalid('Введите электронную почту.', true);
    if (/\s/.test(value)) return invalid('Уберите пробелы внутри адреса почты.');
    const at = value.indexOf('@');
    if (at < 0) return invalid('Добавьте @ и домен, например name@mail.ru.', true);
    if (at !== value.lastIndexOf('@')) return invalid('В адресе должен быть только один знак @.');
    const local = value.slice(0, at), domain = value.slice(at + 1).toLowerCase();
    if (!local || !domain) return invalid('Укажите имя до @ и домен после @.', true);
    if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..') || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return invalid('Проверьте имя до @: латиница, цифры и допустимые символы, без точек подряд.');
    let asciiDomain;
    try { asciiDomain = new URL('https://' + domain).hostname; } catch { return invalid('Проверьте домен после @.'); }
    if (!/^[\p{L}\p{N}.\-]+$/u.test(domain) || domain.endsWith('.') || domain.includes('..')) return invalid('Проверьте домен после @, например mail.ru.');
    const labels = asciiDomain.split('.');
    if (labels.length < 2) return invalid('Добавьте окончание домена, например .ru или .com.', true);
    if (labels.some(label => !label || label.length > 63 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)) || !/^(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(labels.at(-1)) || asciiDomain.length > 253 || value.length > 254) return invalid('Проверьте написание домена после @.');
    const suggestion = domainTypos[domain] ? local + '@' + domainTypos[domain] : '';
    return {valid: true, normalized: local + '@' + asciiDomain, suggestion, message: suggestion ? 'Возможно, в домене опечатка.' : 'Формат почты верный.'};
  }
  function validate(method, value) {
    if (method === 'phone') return phone(value);
    if (method === 'email') return email(value);
    if (method === 'telegram') {
      const username = String(value || '').trim();
      if (/^@?[A-Za-z][A-Za-z0-9_]{4,31}$/.test(username)) return {valid: true, normalized: '@' + username.replace(/^@/, ''), message: 'Формат Telegram верный.'};
      const number = phone(username);
      return number.valid ? number : invalid('Укажите @username от 5 до 32 символов или полный телефон.');
    }
    return invalid('Выберите способ связи.');
  }
  return {validate, formatPhone};
});

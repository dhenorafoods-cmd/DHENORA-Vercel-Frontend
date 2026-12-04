/* Public browser configuration only. Never place API secrets here. */
(function (w) {
  w.DHENORA_CONFIG = Object.freeze({
    apiBase: '/api',
    currency: 'INR',
    referralRate: 0.05,
    referralMonthlyLimit: 20000,
    referralMonthTimeZone: 'Asia/Kolkata'
  });
})(window);

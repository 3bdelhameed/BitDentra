// Tailwind build config — same defaults as the Play CDN (cdn.tailwindcss.com, v3).
// Rebuild after adding new Tailwind classes:   npm run build:css
module.exports = {
    content: ['./index.html', './login.html', './js/**/*.js'],
    theme: { extend: {} },
    plugins: []
};

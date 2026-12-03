# @pickuply/validation

Zod 4 schemas for every API input. Used by the API (request validation) and by the clients (form
validation), so rules are defined once. Compiled to `dist/`.

Modules: `common` (ids, money, phone, pagination), `auth`, `restaurant` (restaurants, branches,
opening hours, employees, search), `menu` (categories, products, variants, extras), `order`
(cart, quote, create, transitions, pickup, reviews).

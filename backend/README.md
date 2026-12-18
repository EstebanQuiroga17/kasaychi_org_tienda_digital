# Backend API REST — Tienda Digital Comunidad Kasaychi

API REST construida en **Node.js + TypeScript + Express + PostgreSQL (`pg`)**, diseñada para conectarse directamente a la base de datos en `database/` (`vw_catalog_products`, `vw_orders_summary`, `fn_create_order`, `fn_review_order`).

---

## 1. Compatibilidad con `database/`

El backend está 100% sincronizado con el esquema híbrido en `database/init/`:
- Lee y escribe `products.attributes` (`JSONB` con índice GIN) directamente desde `vw_catalog_products` y `products`.
- Usa `measure_value` y `measure_unit` (`g`, `kg`, `ml`, `l`, `unidad`) en `product_variants`.
- Ejecuta las funciones transaccionales `fn_create_order` y `fn_review_order`.

---

## 2. Cómo levantar el Backend en local

1. Asegúrate de tener corriendo PostgreSQL desde `database/`:
   ```powershell
   cd database
   docker compose up -d
   ```

2. Configura e inicia el backend:
   ```powershell
   cd ..\backend
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

3. Verifica que esté funcionando en: `http://localhost:4000/api/health`

---

## 3. Endpoints Disponibles

### Públicos (Tienda Digital)
| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/health` | Estado de la API y conexión a PostgreSQL |
| `GET` | `/api/categories` | Lista de categorías con conteo de productos activos |
| `GET` | `/api/products` | Catálogo con variantes y `attributes` (filtros: `?category=`, `?search=`, `?minPrice=`, `?maxPrice=`, `?sort=best_sellers\|price_asc\|price_desc\|newest`) |
| `GET` | `/api/products/:slug` | Ficha completa de un producto y sus variantes activas |
| `POST` | `/api/orders` | Crea un pedido (`multipart/form-data` con campo `receipt` para imagen/PDF del comprobante) llamando a `fn_create_order` |

### Autenticación de Administradores
| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/auth/login` | Login con `email` y `password` (verifica `bcrypt` contra `admins.password_hash` y devuelve JWT) |
| `GET` | `/api/auth/me` | Perfil del administrador autenticado (`Authorization: Bearer <token>`) |

### Módulo Administrador (Requieren `Authorization: Bearer <token>`)
| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/admin/orders` | Lista todas las órdenes desde `vw_orders_summary` (opcional `?status=pending_verification\|confirmed\|rejected\|delivered`) |
| `GET` | `/api/admin/orders/:id` | Detalle completo de una orden con sus ítems |
| `GET` | `/api/admin/orders/:id/receipt` | Descarga/visualiza el comprobante bancario **privado** |
| `PATCH` | `/api/admin/orders/:id/review` | Aprueba (`confirmed`), rechaza (`rejected`) o marca entregada (`delivered`) una orden vía `fn_review_order` (descuenta stock al confirmar) |
| `GET` | `/api/admin/products` | Lista todos los productos (activos e inactivos), sus `attributes` y todas sus variantes |
| `POST` | `/api/admin/products` | Crea producto con `attributes` JSONB, foto (`image` o `imageUrl`) y sus variantes |
| `PUT` | `/api/admin/products/:id` | Actualiza datos, foto o `attributes` de un producto |
| `DELETE` | `/api/admin/products/:id` | Desactiva (`is_active = FALSE`) un producto del catálogo |
| `POST` | `/api/admin/products/:id/variants` | Agrega una nueva variante/presentación a un producto |
| `PATCH` | `/api/admin/variants/:variantId` | Actualiza precio, stock, peso o estado de una variante |

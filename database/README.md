# Base de Datos Híbrida PostgreSQL (Relacional 3FN + NoSQL JSONB) en Docker — Tienda Kasaychi

Módulo de base de datos **Multi-modelo (Relacional ACID en 3FN para transacciones/inventario + Documental `JSONB` con índice `GIN` para atributos polimórficos de productos)** sobre **PostgreSQL 16 (Docker)**, diseñado para una arquitectura descentralizada (`Frontend Astro → Backend API REST → PostgreSQL`).

---

## 1. Estructura del Módulo

```text
database/
├── .env.example               # Plantilla de variables de entorno
├── .gitignore                 # Ignora .env y volúmenes locales
├── docker-compose.yml         # PostgreSQL 16 Alpine + pgAdmin 4 opcional
├── README.md                  # Documentación técnica y comandos
└── init/                      # Ejecutados automáticamente al iniciar el contenedor vacío
    ├── 01_schema.sql          # 8 tablas en 3FN estricta, FKs, CHECKs e índices
    ├── 02_views_and_funcs.sql # Vistas calculadas (más vendidos, stock, totales) y funciones ACID
    └── 03_seed.sql            # Admin inicial (bcrypt) + 3 quesos + 9 subvariantes
```

---

## 2. Diagrama Entidad-Relación (3FN)

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : "clasifica (1:N)"
    PRODUCTS ||--|{ PRODUCT_VARIANTS : "tiene subvariantes (1:N)"
    CUSTOMERS ||--o{ ORDERS : "realiza (1:N)"
    ORDERS ||--|{ ORDER_ITEMS : "detalla (1:N)"
    PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : "se vende en (1:N)"
    ORDERS ||--|| PAYMENT_RECEIPTS : "respaldada por (1:1)"
    ADMINS |o--o{ PAYMENT_RECEIPTS : "aprueba o rechaza (0..1:N)"

    ADMINS {
        uuid id PK
        varchar email UK
        text password_hash
        varchar full_name
        boolean is_active
        timestamptz created_at
    }

    CATEGORIES {
        uuid id PK
        varchar slug UK
        varchar name
    }

    PRODUCTS {
        uuid id PK
        uuid category_id FK
        varchar slug UK
        varchar name
        text description
        text image_url
        jsonb attributes "Ficha polimorfica NoSQL con indice GIN"
        boolean is_active
        timestamptz created_at
    }

    PRODUCT_VARIANTS {
        uuid id PK
        uuid product_id FK
        varchar sku UK
        varchar label
        numeric measure_value
        varchar measure_unit "g | kg | ml | l | unidad"
        numeric price
        int stock
        boolean is_active
    }

    CUSTOMERS {
        uuid id PK
        varchar identification UK
        varchar full_name
        varchar email
        varchar phone
        timestamptz created_at
    }

    ORDERS {
        uuid id PK
        varchar order_code UK
        uuid customer_id FK
        varchar status
        varchar delivery_method
        varchar shipping_province
        varchar shipping_city
        text shipping_address
        numeric shipping_cost
        text notes
        timestamptz created_at
    }

    ORDER_ITEMS {
        uuid order_id PK,FK
        uuid variant_id PK,FK
        int quantity
        numeric unit_price
    }

    PAYMENT_RECEIPTS {
        uuid id PK
        uuid order_id UK,FK
        varchar reference_number
        date transfer_date
        text receipt_file_path
        uuid reviewed_by FK
        timestamptz reviewed_at
        text review_notes
        timestamptz created_at
    }
```

---

## 3. Cómo Levantar la Base de Datos con Docker

1. Entra a la carpeta `database/` y crea tu archivo `.env`:
   ```powershell
   cd database
   Copy-Item .env.example .env
   ```

2. Levanta únicamente el motor PostgreSQL 16 (consume ~50 MB de RAM):
   ```powershell
   docker compose up -d
   ```
   *(Opcional)* Si también quieres abrir la interfaz visual web **pgAdmin 4** en `http://localhost:5050`:
   ```powershell
   docker compose --profile tools up -d
   ```

3. Verifica que las tablas, vistas y los 3 productos con sus 9 subvariantes se hayan cargado:
   ```powershell
   docker exec -it kasaychi_postgres psql -U kasaychi_user -d kasaychi_tienda_db -c "SELECT name, base_price, total_stock, has_stock, total_units_sold FROM vw_catalog_products;"
   ```

---

## 4. Cadena de Conexión para tu API REST

En el `.env` de tu Backend (Node.js / NestJS / FastAPI / Spring Boot):

```env
DATABASE_URL=postgresql://kasaychi_user:kasaychi_secret_2026@localhost:5432/kasaychi_tienda_db
```

### Credenciales del Administrador Semilla (`03_seed.sql`)
* **Email:** `admin@kasaychi.org`
* **Password:** `KasaychiAdmin2026!` *(Almacenada en `admins.password_hash` con algoritmo `bcrypt` `$2a$10$...`)*

---

## 5. Consultas Clave Listas para tu API REST

* **Catálogo ordenado por los Más Vendidos:**
  ```sql
  SELECT * FROM vw_catalog_products
  WHERE is_active = TRUE
  ORDER BY total_units_sold DESC, name ASC;
  ```
* **Filtrar productos por atributos NoSQL (`JSONB` usando el índice `GIN` con `@>`):**
  ```sql
  -- Ej: Buscar quesos pasteurizados o que contengan un ingrediente específico
  SELECT name, attributes->>'tipo_leche' AS tipo_leche, attributes->>'maduracion_dias' AS dias
  FROM products
  WHERE attributes @> '{"pasteurizado": true}'::jsonb;
  ```
* **Crear pedido + comprobante en una transacción ACID:**
  ```sql
  SELECT * FROM fn_create_order(
    '0201948271', 'María Quispe', 'maria@correo.com', '0991234567',
    'shipping', 'Bolívar', 'Guaranda', 'Av. General Enríquez y Sucre', NULL,
    'REF-994812', CURRENT_DATE, '/uploads/receipts/ref-994812.png',
    '[{"variant_id": "<UUID_VARIANTE>", "quantity": 2}]'::jsonb
  );
  ```
* **Aprobar o rechazar comprobante desde `/admin` (descuenta stock automáticamente al aprobar):**
  ```sql
  SELECT fn_review_order('<UUID_ORDEN>', '<UUID_ADMIN>', 'confirmed', 'Transferencia verificada en banca');
  ```

---

## 6. Comandos Útiles y Migración a Otro Servidor

* **Reiniciar la BD desde cero** (vuelve a correr `init/*.sql`):
  ```powershell
  docker compose down -v
  docker compose up -d
  ```
* **Exportar respaldo completo (`backup.sql`) para llevar al servidor del profesor:**
  ```powershell
  docker exec kasaychi_postgres pg_dump -U kasaychi_user -d kasaychi_tienda_db > backup_kasaychi.sql
  ```

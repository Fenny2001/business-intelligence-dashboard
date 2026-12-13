-- Business Intelligence Dashboard — Neon Postgres schema
-- Sample/demo project. The sales table holds synthetic sample data only.

CREATE TABLE IF NOT EXISTS sales (
    id               SERIAL PRIMARY KEY,
    order_date       DATE          NOT NULL,
    region           VARCHAR(50)   NOT NULL,
    category         VARCHAR(80)   NOT NULL,
    product          VARCHAR(120)  NOT NULL,
    customer_segment VARCHAR(50)   NOT NULL,
    units            INTEGER       NOT NULL CHECK (units > 0),
    revenue          NUMERIC(12,2) NOT NULL CHECK (revenue >= 0),
    profit           NUMERIC(12,2) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sales_order_date ON sales (order_date);
CREATE INDEX IF NOT EXISTS idx_sales_region     ON sales (region);
CREATE INDEX IF NOT EXISTS idx_sales_category   ON sales (category);

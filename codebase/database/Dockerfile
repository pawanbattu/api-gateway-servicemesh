FROM postgres:16-alpine

COPY database/001_init.sql /docker-entrypoint-initdb.d/01_init.sql
COPY database/seed.sql /docker-entrypoint-initdb.d/02_seed.sql
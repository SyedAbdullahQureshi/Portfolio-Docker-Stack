FROM mysql:8.4
RUN mkdir /public && chown mysql:mysql /public
COPY --chmod=0644 schema.sql /docker-entrypoint-initdb.d/01-schema.sql
COPY --chmod=0644 publish.sh /docker-entrypoint-initdb.d/02-public.sh

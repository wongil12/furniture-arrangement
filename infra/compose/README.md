# Local services

Start the pinned PostgreSQL and Redis dependencies from the repository root:

```sh
docker compose --env-file infra/compose/.env.example \
  -f infra/compose/compose.yml up -d --wait
```

Inspect health and stop services without deleting the named PostgreSQL volume:

```sh
docker compose --env-file infra/compose/.env.example \
  -f infra/compose/compose.yml ps
docker compose --env-file infra/compose/.env.example \
  -f infra/compose/compose.yml down
```

The example password is local-only and is not a deployment secret. PostgreSQL
18 stores its versioned data below `/var/lib/postgresql`, so the named volume
intentionally mounts that path. The Nginx file is the deployment-boundary
baseline for SPA fallback behavior; it is not started by this dependency-only
compose stack.

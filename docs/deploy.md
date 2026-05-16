# Deploying Keynoter to bigServer

Target URL: **https://keynoter.tripot.dev**

## One-time setup

### 1. DNS

```
keynoter.tripot.dev A 51.68.32.221
```

### 2. Postgres database

```bash
ssh bigServer "docker exec postgres psql -U parley \
  -c \"CREATE USER keynoter WITH PASSWORD 'CHANGE_ME';\" \
  -c \"CREATE DATABASE keynoter OWNER keynoter;\""
```

### 3. Server env file

```bash
ssh bigServer "sudo mkdir -p /opt/keynoter && sudo chown ubuntu:ubuntu /opt/keynoter"
ssh bigServer "cat > /opt/keynoter/.env" <<EOF
NODE_ENV=production
DATABASE_URL=postgresql://keynoter:CHANGE_ME@postgres:5432/keynoter
APP_URL=https://keynoter.tripot.dev
WORKSPACES_DIR=/app/workspaces
OPENAI_API_KEY=sk-...
EOF
```

`OPENAI_API_KEY` powers the embedded Codex CLI — required for the analyze stage.

### 4. SSH key secret on the repo

```bash
gh secret set SSH_PRIVATE_KEY --repo LeopoldTr/keynoter < ~/.ssh/id_ed25519_personal
```

## Deploys

`git push origin main` triggers `.github/workflows/deploy.yml` → builds the Docker image in CI, scp's it to bigServer, applies migrations, and brings up the container behind Traefik with auto-TLS via Let's Encrypt.

## Troubleshooting

```bash
ssh bigServer "docker logs keynoter --tail 100"
ssh bigServer "docker exec keynoter ls -la /app/workspaces"
ssh bigServer "docker exec postgres psql -U keynoter -d keynoter -c '\\dt'"
```

If renders fail with a Chromium error, confirm `REMOTION_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium` is set in the container (it's baked into the Dockerfile).

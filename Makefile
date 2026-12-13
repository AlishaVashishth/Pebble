# Pebble — short commands for the docker compose stack.
#   make up / down / logs / ps / test / smoke / reset

COMPOSE ?= docker compose

.PHONY: help up build down logs ps test smoke reset migrate neon up-https

help:
	@echo "make up        - build + start everything detached"
	@echo "make build     - (re)build images"
	@echo "make down      - stop everything (volumes kept)"
	@echo "make logs      - follow logs"
	@echo "make ps        - service status"
	@echo "make test      - backend + video-engine pytest inside containers"
	@echo "make smoke     - run scripts/smoke.sh against http://localhost"
	@echo "make migrate   - run alembic upgrade head one-shot"
	@echo "make neon      - up against external Neon DB (see compose.neon.yml)"
	@echo "make up-https  - start with the Caddy HTTPS profile (needs DOMAIN)"
	@echo "make reset     - DANGER: stop and DELETE all volumes (asks first)"

up:
	$(COMPOSE) up --build -d

build:
	$(COMPOSE) build

down:
	$(COMPOSE) down

logs:
	$(COMPOSE) logs -f --tail=100

ps:
	$(COMPOSE) ps

test:
	$(COMPOSE) exec -T -e APP_ENV=testing api python -m pytest -q
	$(COMPOSE) exec -T video-engine python -m pytest -q

smoke:
	./scripts/smoke.sh

migrate:
	$(COMPOSE) run --rm migrate

neon:
	$(COMPOSE) -f docker-compose.yml -f compose.neon.yml up --build -d

up-https:
	WEB_PORT=8080 $(COMPOSE) --profile https up --build -d

# Destructive: deletes database and video-engine data. Asks for confirmation.
reset:
	@echo "This deletes ALL Pebble data (Postgres volumes + video engine data)."
	@read -p "Type 'yes' to continue: " ans && [ "$$ans" = "yes" ] || (echo "aborted"; exit 1)
	$(COMPOSE) down -v

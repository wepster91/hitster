#!/usr/bin/env bash
# Installeert of vernieuwt de Hitster gameset-app op deze Linux-server.
# Met Docker Compose als dat er is, anders als systemd-service met Node.js.
# Andere poort: PORT=3002 bash scripts/install-linux.sh
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")/.."
APP=$PWD
PORT=${PORT:-3001}
NAME=hitster-gameset
NODE_DIST=${NODE_DIST:-https://nodejs.org/dist/latest-v22.x}

say() { printf '\n==> %s\n' "$*"; }
die() { printf '\nFOUT: %s\n' "$*" >&2; exit 1; }
fetch() { # url bestand
  if command -v curl >/dev/null; then curl -fsSL "$1" -o "$2"; else wget -qO "$2" "$1"; fi
}
SUDO=sudo
[ "$(id -u)" -eq 0 ] && SUDO=
[ -z "$SUDO" ] || command -v sudo >/dev/null || die "sudo ontbreekt. Log in als root en probeer het opnieuw."

port_free() { ! (exec 3<>"/dev/tcp/127.0.0.1/$PORT") 2>/dev/null; }
port_taken() { die "poort $PORT is al in gebruik. Kies een andere: PORT=3002 bash $APP/scripts/install-linux.sh"; }

if command -v docker >/dev/null && docker compose version >/dev/null 2>&1; then
  say "Docker gevonden: container bouwen en starten"
  DOCKER=(docker)
  docker info >/dev/null 2>&1 || DOCKER=(${SUDO:+$SUDO} docker)
  if [ -z "$("${DOCKER[@]}" ps -q --filter "name=^hitster-cards-gameset$")" ]; then port_free || port_taken; fi
  # poort bewaren, zodat een latere 'docker compose up' dezelfde gebruikt
  touch .env
  sed -i '/^HOST_PORT=/d' .env
  echo "HOST_PORT=$PORT" >>.env
  "${DOCKER[@]}" compose up -d --build
  LOGS="${DOCKER[*]} logs hitster-cards-gameset"
else
  say "Geen Docker Compose gevonden: installeren als systemd-service"
  command -v systemctl >/dev/null || die "deze server heeft geen Docker Compose en geen systemd."
  systemctl is-active --quiet "$NAME" || port_free || port_taken

  NODE=$(command -v node || true)
  if [ -z "$NODE" ] || [ "$("$NODE" -p 'process.versions.node.split(".")[0]')" -lt 20 ]; then
    NODE=$APP/node/bin/node
    if [ ! -x "$NODE" ]; then
      case $(uname -m) in
        x86_64) ARCH=x64 ;;
        aarch64) ARCH=arm64 ;;
        *) die "processortype $(uname -m) wordt niet ondersteund." ;;
      esac
      say "Node.js 22 downloaden (alleen voor deze app)"
      TMP=$(mktemp -d)
      trap 'rm -rf "$TMP"' EXIT
      fetch "$NODE_DIST/SHASUMS256.txt" "$TMP/sums"
      FILE=$(awk -v s="-linux-$ARCH.tar.gz" 'index($2, s) { print $2; exit }' "$TMP/sums")
      [ -n "$FILE" ] || die "geen Node.js-download gevonden voor $ARCH."
      fetch "$NODE_DIST/$FILE" "$TMP/$FILE"
      (cd "$TMP" && grep " $FILE\$" sums | sha256sum -c --quiet -) || die "de Node.js-download is beschadigd."
      mkdir -p node
      tar -xzf "$TMP/$FILE" -C node --strip-components=1
    fi
  fi
  PATH="$(dirname "$NODE"):$PATH"

  say "App klaarzetten"
  # Altijd opnieuw bouwen: een oude web/dist zou anders ongemerkt blijven staan.
  (cd web && npm ci --no-audit --no-fund && npm run build)
  mkdir -p server/public
  cp -R web/dist/. server/public/
  (cd server && npm ci --omit=dev --no-audit --no-fund)

  say "Service instellen (kan om je wachtwoord vragen)"
  $SUDO tee "/etc/systemd/system/$NAME.service" >/dev/null <<UNIT
[Unit]
Description=Hitster gameset-app
After=network-online.target
Wants=network-online.target

[Service]
User=$(id -un)
WorkingDirectory=$APP/server
Environment=NODE_ENV=production PORT=$PORT
EnvironmentFile=-$APP/.env
ExecStart=$NODE src/index.js
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
UNIT
  $SUDO systemctl daemon-reload
  $SUDO systemctl enable "$NAME"
  $SUDO systemctl restart "$NAME"
  LOGS="$SUDO journalctl -u $NAME -n 50"

  UFW=
  if command -v ufw >/dev/null; then UFW=$(LC_ALL=C $SUDO ufw status || true); fi
  if [[ $UFW == *'Status: active'* ]]; then
    read -rp "De firewall (ufw) staat aan. Poort $PORT openen voor 192.168.0.0/16? [j/N] " answer || answer=
    case $answer in [jJyY]*) $SUDO ufw allow from 192.168.0.0/16 to any port "$PORT" proto tcp ;; esac
  fi
fi

say "Controleren of de app draait"
OK=
for _ in $(seq 30); do
  if fetch "http://127.0.0.1:$PORT/api/health" /dev/null 2>/dev/null; then OK=1; break; fi
  sleep 1
done
[ -n "$OK" ] || die "de app reageert niet. Bekijk de log met: $LOGS"

# Eenmalige code voor het beheerwachtwoord; bestaat niet meer als er al een wachtwoord is.
if [ -n "${DOCKER:-}" ]; then
  CODE=$("${DOCKER[@]}" exec hitster-cards-gameset cat data/admin-code.txt 2>/dev/null || true)
else
  CODE=$(cat server/data/admin-code.txt 2>/dev/null || true)
fi

IP=$(echo "${SSH_CONNECTION:-}" | awk '{print $3}')
[ -n "$IP" ] || IP=$(hostname -I | awk '{print $1}')
cat <<DONE

Klaar. De app start voortaan vanzelf mee met de server.

  Spelen:           http://$IP:$PORT/speel
  Kaarten printen:  http://$IP:$PORT
  Beheer:           http://$IP:$PORT/admin
DONE
if [ -n "$CODE" ]; then printf '\n  Kies nu een beheerwachtwoord op /admin. Eenmalige code: %s\n' "$CODE"; fi

#!/usr/bin/env bash
# Provision a host to run the club stack. Safe to run again and again (idempotent).
# Works on Debian/Ubuntu and on the RHEL family (Rocky, AlmaLinux, CentOS Stream, RHEL, Fedora).
#
# What it does:  detect OS -> install Docker -> basic firewall -> put the stack in /opt/club
#                -> install the self-update timer -> first deploy.
# Inputs (uploaded by Vagrant, or copy them yourself):
#   $SRC_DIR/club-compose.yml  $SRC_DIR/club.env  $SRC_DIR/club-update.sh
#   $SRC_DIR/club-update.service  $SRC_DIR/club-update.timer
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/club}"
SRC_DIR="${SRC_DIR:-/tmp}"
OS_RELEASE_FILE="${OS_RELEASE_FILE:-/etc/os-release}"

log() { printf '\n==> %s\n' "$*"; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

require_root() { [[ $EUID -eq 0 ]] || die "run as root (Vagrant does; otherwise use sudo)"; }

# Sets OS_ID, OS_FAMILY (debian|rhel) and OS_CODENAME. Reads os-release in a subshell so
# its variables (ID, VERSION_ID...) don't leak into this script.
detect_os() {
  [[ -r "$OS_RELEASE_FILE" ]] || die "cannot read $OS_RELEASE_FILE"
  local info like
  # shellcheck source=/dev/null
  info="$( . "$OS_RELEASE_FILE"; printf '%s|%s|%s' "${ID:-}" "${ID_LIKE:-}" "${UBUNTU_CODENAME:-${VERSION_CODENAME:-}}" )"
  IFS='|' read -r OS_ID like OS_CODENAME <<<"$info"
  case " $OS_ID $like " in
    *" ubuntu "* | *" debian "*) OS_FAMILY=debian ;;
    *" rhel "* | *" centos "* | *" fedora "* | *" rocky "* | *" almalinux "*) OS_FAMILY=rhel ;;
    *) die "unsupported OS (id=$OS_ID like=$like). Supported: Ubuntu/Debian and the RHEL family." ;;
  esac
}

# Reads KEY from an env file without executing it.
env_value() { grep -E "^$1=" "$2" 2>/dev/null | tail -n1 | cut -d= -f2- || true; }

install_docker_debian() {
  export DEBIAN_FRONTEND=noninteractive
  local repo_os=debian
  [[ "$OS_ID" == ubuntu || "$OS_ID" == linuxmint || "$OS_ID" == pop ]] && repo_os=ubuntu
  apt-get update -y
  apt-get install -y ca-certificates curl gnupg unattended-upgrades
  install -m 0755 -d /etc/apt/keyrings
  curl -fsSL "https://download.docker.com/linux/${repo_os}/gpg" -o /etc/apt/keyrings/docker.asc
  chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${repo_os} ${OS_CODENAME} stable" \
    >/etc/apt/sources.list.d/docker.list
  apt-get update -y
  apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
}

# dnf on modern systems, yum on old ones.
pkg_mgr() { if command -v dnf >/dev/null 2>&1; then echo dnf; else echo yum; fi; }

install_docker_rhel() {
  local pm
  pm="$(pkg_mgr)"
  "$pm" install -y curl ca-certificates
  # Docker's repo file is the same shape everywhere; Rocky/Alma/CentOS all use the "centos" one.
  local repo=centos
  [[ "$OS_ID" == rhel ]] && repo=rhel
  [[ "$OS_ID" == fedora ]] && repo=fedora
  curl -fsSL "https://download.docker.com/linux/${repo}/docker-ce.repo" -o /etc/yum.repos.d/docker-ce.repo
  "$pm" install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
}

install_docker() {
  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    log "Docker already installed"
  else
    log "Installing Docker ($OS_FAMILY family)"
    "install_docker_${OS_FAMILY}"
  fi
  systemctl enable --now docker
  # Let the login user run docker without sudo (takes effect on next login).
  local u
  for u in vagrant ubuntu ec2-user opc; do
    id "$u" >/dev/null 2>&1 && usermod -aG docker "$u" || true
  done
}

# Only SSH is allowed in. The app needs no inbound port: the Cloudflare tunnel connects outward.
# (Docker bypasses ufw for PUBLISHED ports, which is one more reason the compose file publishes none.)
configure_firewall() {
  log "Configuring the firewall (SSH only)"
  if [[ "$OS_FAMILY" == debian ]]; then
    if command -v ufw >/dev/null 2>&1; then
      ufw default deny incoming
      ufw default allow outgoing
      ufw allow 22/tcp
      ufw --force enable
    fi
  else
    command -v firewall-cmd >/dev/null 2>&1 || "$(pkg_mgr)" install -y firewalld
    systemctl enable --now firewalld
    firewall-cmd --permanent --add-service=ssh
    firewall-cmd --reload
  fi
}

install_stack() {
  log "Installing the stack into $APP_DIR"
  install -d -m 0755 "$APP_DIR"
  install -m 0644 "$SRC_DIR/club-compose.yml" "$APP_DIR/compose.yml"
  if [[ -f "$SRC_DIR/club.env" ]]; then
    install -m 0600 -o root -g root "$SRC_DIR/club.env" "$APP_DIR/.env"
    shred -u "$SRC_DIR/club.env" 2>/dev/null || rm -f "$SRC_DIR/club.env"
  fi
  [[ -f "$APP_DIR/.env" ]] || die "no $APP_DIR/.env (upload club.env first)"

  install -m 0755 "$SRC_DIR/club-update.sh" /usr/local/bin/club-update
  install -m 0644 "$SRC_DIR/club-update.service" /etc/systemd/system/club-update.service
  install -m 0644 "$SRC_DIR/club-update.timer" /etc/systemd/system/club-update.timer
  systemctl daemon-reload

  local user token
  user="$(env_value GHCR_USER "$APP_DIR/.env")"
  token="$(env_value GHCR_TOKEN "$APP_DIR/.env")"
  if [[ -n "$user" && -n "$token" ]]; then
    log "Logging in to ghcr.io as $user"
    printf '%s' "$token" | docker login ghcr.io -u "$user" --password-stdin
  fi
}

first_deploy() {
  log "Starting the update timer and doing the first deploy"
  systemctl enable --now club-update.timer
  # The very first pull fails until the pipeline has pushed images; that must not break provisioning.
  systemctl start club-update.service || log "first deploy did not complete yet (no images pushed? check: journalctl -u club-update)"
}

main() {
  require_root
  detect_os
  log "Detected: $OS_ID ($OS_FAMILY family${OS_CODENAME:+, $OS_CODENAME})"
  install_docker
  configure_firewall
  install_stack
  first_deploy
  log "Done. Watch it with:  docker compose -f $APP_DIR/compose.yml ps   |   journalctl -u club-update -f"
}

# Run main only when executed, so the functions can be tested by sourcing this file.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then main "$@"; fi

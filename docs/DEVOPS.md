# DevOps runbook: from `git push` to a running stack

## The picture

```
 you ── git push ──▶ GitHub ──▶ GitHub Actions (.github/workflows/ci-cd.yml)
                                   │  1. lint · type check · unit tests · integration test · secret scan
                                   │  2. build web + game images, run them, scan them
                                   ▼
                        ghcr.io/<you>/club-web   ghcr.io/<you>/club-game      (images, tagged latest + sha-abc1234)
                                   ▲
                                   │ pulls every minute (systemd timer, outbound only)
 ┌───────────── VM (Vagrant now, cloud server later) ─────────────┐
 │  docker compose:  web ─┐                                       │
 │                   game ─┼── cloudflared ══ outbound tunnel ══▶ Cloudflare ──▶ https://stage.lydav.com
 │                         └──                                    │                https://stage-play.lydav.com
 └─────────────────────────────────────────────────────────────────┘
 Supabase (database + login) and LiveKit Cloud (voice) are managed services, called over the internet.
```

Nothing on the VM listens to the internet. The tunnel connects **out** to Cloudflare, and visitors come in through Cloudflare.

---

## 1. One-time setup, in this order

### A. Your project
1. Copy the zip's files over your project (same folders).
2. `package.json` (root): add to `"scripts"`:
   ```json
   "typecheck": "tsc --noEmit",
   "test": "tsx --test \"tests/unit/*.test.ts\""
   ```
   then `npm i -D tsx`.
3. `next.config.ts`: add `output: "standalone"` inside the config object (keep what you have).
4. `.gitignore`: append
   ```
   # secrets: never commit real env files, only the examples
   .env
   .env.*
   !.env.example
   !.env.local.example
   !deploy/.env.example
   !deploy/vagrant/.env.vm.example
   deploy/vagrant/.env.vm
   # tooling
   .vagrant/
   server/node_modules
   server/dist
   ```
5. Check everything passes on your machine (this is exactly what the pipeline runs):
   ```
   npm run lint && npm run typecheck && npm test
   cd server && npm ci && npm run typecheck && npm run build && cd ..
   ```

### B. GitHub
1. Create an empty repository (private is fine). **Before the first push**, make sure no secret is tracked:
   ```
   git add -A 
   git ls-files | grep -E "\.env" 
   ```
   The only hits allowed are the `*.example` files. If a real `.env`/`.env.local` shows up, stop and fix `.gitignore`.
2. `git commit -m "Initial commit"`, then add the remote and push the `main` branch.
3. **Settings → Secrets and variables → Actions → Variables** (not Secrets, these are public values):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_COPY_TONE` (optional, `spicy` or `mild`)

   The pipeline needs **no secrets at all**: it publishes with the automatic `GITHUB_TOKEN`.
4. **Settings → Code security**: turn on Dependabot alerts, secret scanning and push protection.
5. **Settings → Branches**: protect `main` (require the checks to pass before merging).
6. Watch the first run in the **Actions** tab. A green run publishes two packages.
7. **Packages**: open `club-web` and `club-game` → Package settings → change visibility to **Public** (they contain no secrets: configuration is injected when they run). If you keep them private, the VM needs a *classic* personal access token with `read:packages` (GitHub's registry doesn't accept fine-grained tokens for pulling), put in `GHCR_USER`/`GHCR_TOKEN` below.

### C. Cloudflare (a second tunnel, for the VM)
Don't reuse your laptop's tunnel: two machines answering for the same routes will fight.
1. Zero Trust → Networks → Tunnels → **Create a tunnel** → Cloudflared → name it `lydav-stage`.
2. Copy the **token** (SECRET, goes only in `.env.vm`).
3. Public hostnames, type HTTP, service = the **container name**, not localhost:
   - `stage.lydav.com` → `web:3000`
   - `stage-play.lydav.com` → `game:2567`
4. WebSockets work through Cloudflare by default. Leave Bot Fight Mode on.

### D. The VM
```
cd deploy/vagrant
cp .env.vm.example .env.vm      # fill it in: namespace, Supabase values, tunnel token, LiveKit keys
vagrant up
```
Check it:
```
vagrant ssh -c "docker compose -f /opt/club/compose.yml ps"
vagrant ssh -c "journalctl -u club-update -n 30 --no-pager"
```
Then open `https://stage.lydav.com`.

---

## 2. Day to day
- **Deploy** = `git push` to `main`. The pipeline publishes `latest`; the VM pulls within about two minutes and only restarts the containers that changed.
- **Watch**: `vagrant ssh`, then `journalctl -u club-update -f` and `docker compose -f /opt/club/compose.yml logs -f game`.
- **Roll back**: in `/opt/club/.env` set `WEB_TAG=sha-abc1234` (a tag from the Packages page), then `sudo systemctl start club-update`. Change it back to `latest` to resume.
- **Change a secret on the VM**: edit `.env.vm` on your computer, then `vagrant provision`.
- A broken release can't take everything down silently: `docker compose up --wait` fails when healthchecks fail, so the systemd unit goes red and the old container keeps running until the new one is healthy.

---

## 3. Secrets and settings: what lives where

| Item | Secret? | Where it lives | Used by |
|---|---|---|---|
| Supabase URL, publishable key | No (public by design) | GitHub **Variables**; `.env.vm` | image build; game server |
| Supabase secret/service key | Yes | **Nowhere.** We never use it | n/a |
| `GITHUB_TOKEN` | Automatic | GitHub (per run) | pipeline pushes images |
| GHCR read token (only if packages private) | Yes | `.env.vm` on the VM | VM pulls images |
| Cloudflare tunnel token | **Yes** | `.env.vm` on the VM | `cloudflared` |
| LiveKit API key and secret | **Yes** | `.env.vm` on the VM (and your local `.env.local`) | web container |
| `GAME_SERVER_URL`, `LIVEKIT_URL` | No | `.env.vm` | web container (read at runtime) |
| `ALLOW_DEV_AUTH` | n/a | hard-coded `"0"` in `compose.yml` | game server |

Rules that prevent leaks:
- Real env files are git-ignored; only `*.example` files are committed. `.gitattributes` and the secret-scan job back this up.
- **Build args are not for secrets** (they're visible in the image). Secrets are injected when the container runs.
-  an issue, or a commit message. Set GitHub secrets yourself: `gh secret set NAME` prompts for the value, or use Settings → Secrets.
- If one ever leaks: rotate it at the provider first, then clean up.
- Later: GitHub **Environments** (staging/production) with required reviewers for the deploy step, and OIDC instead of stored cloud keys for AWS.

---

## 4. Ports and networking refresher

Three layers decide who can reach what. Keep them separate in your head:

1. **The hypervisor/cloud network** (Vagrant's network settings, AWS security groups)
2. **The host firewall** (ufw / firewalld inside the VM)
3. **The container layer** (`ports:` in compose publishes to the host; `expose:` only inside the Docker network)

| Idea | Vagrant + VirtualBox | AWS | Here |
|---|---|---|---|
| Outbound-only access | NAT adapter (default) | no inbound rules | yes, this is the design |
| Open one port | `forwarded_port` (use `host_ip: "127.0.0.1"`) | security group inbound rule | not needed |
| Reachable from my PC only | `private_network` (host-only) | SG source = your IP/32 | used for SSH |
| Reachable from my Wi-Fi | `public_network` (bridged) | public IP + SG | avoided |
| Private subnet | host-only network | VPC private subnet | n/a |

- Vagrant's SSH works through the NAT adapter: host port 2222 → guest 22.
- The firewall script allows only SSH. Docker edits iptables itself and **bypasses ufw for published ports**, which is why the compose file publishes none.
- On AWS with the old `vagrant-aws` plugin you'd set `aws.security_groups = [...]`. In practice use Terraform for AWS (below): a security group becomes code you can review.
- A tunnel replaces "open port 443 + load balancer + TLS certificate": nothing is open, Cloudflare terminates TLS and filters traffic first.

---

## 5. Boxes and operating systems
- `ubuntu/jammy64` (22.04) is fine and is the default here. Canonical stopped publishing official Vagrant boxes after 22.04 and says its boxes are for local development, not production.
- For 24.04 use a community box such as `bento/ubuntu-24.04`: `VAGRANT_BOX=bento/ubuntu-24.04 vagrant up`.
- To practise the RHEL family use Rocky or AlmaLinux (`generic/rocky9`, `almalinux/9`). CentOS Linux no longer exists; CentOS Stream is the upstream of RHEL.
- Your database is managed (Supabase), so the host only runs two small stateless containers: a hardened RHEL-family image buys nothing here. Ubuntu LTS plus automatic security updates (the script enables them) is the right choice.
- The provisioning script detects the OS from `/etc/os-release`, so the same file works on Ubuntu, Debian, Rocky, Alma, CentOS Stream, RHEL and Fedora.

---

## 6. Why the server pulls instead of the pipeline pushing
GitHub's runners can't reach a VM on your laptop (it's behind NAT), and opening SSH to the internet just for deploys is the thing we're avoiding. So the server pulls: a systemd timer runs `docker compose pull` and `up -d`. It needs only outbound access, and it works the same on a cloud server later. (Watchtower, the usual tool for this, was archived in late 2025, so we use a small script and a timer you can read in 20 lines.)

---

## 7. Terraform and AWS: my recommendation
Do both, in order: **Vagrant first** (you're here), **Terraform second**. They teach the same thing at two levels: provisioning (the script) and infrastructure (the server, network, firewall).

Phase 2 plan:
1. Terraform creates an EC2 instance (small, Ubuntu LTS), a security group with **SSH from your IP only** and nothing else, and an SSH key pair.
2. The same `provision.sh` runs through cloud-init `user_data`: one script, two launchpads.
3. Another Cloudflare tunnel (or the same, as a second connector). No load balancer, no NAT gateway, no public app ports.
4. State in an S3 bucket with locking; GitHub Actions authenticates to AWS with **OIDC** (no stored keys).

AWS cost guardrails (you said bills scare you): set a monthly **Budget alert** before anything else, use one small instance, no load balancer or NAT gateway, and remember credits expire. A cheaper provider such as Hetzner works with the same Terraform skills.

---

## 8. Troubleshooting
| Symptom | Likely cause |
|---|---|
| Pipeline fails at lint/type/test | Run the same command locally; the log shows the file and line |
| Image job fails "Missing build args" | The two `NEXT_PUBLIC_SUPABASE_*` GitHub **Variables** aren't set |
| Image job fails "No standalone output" | Add `output: "standalone"` to `next.config.ts` |
| VM: `denied` pulling images | Packages are private: make them public or set `GHCR_USER`/`GHCR_TOKEN` |
| VM: `first deploy did not complete` | Normal until the pipeline has published images once |
| `\r: command not found` in the VM | Windows line endings: commit `.gitattributes`, then `git add --renormalize .` |
| Site says "Couldn't get you in" | `GAME_SERVER_URL` wrong, or tunnel hostname `stage-play` missing or pointing at the wrong service |
| `vagrant up` hangs at SSH | VirtualBox/Hyper-V conflict on Windows, or a stuck NAT. Try `vagrant reload` |
| Tunnel shows "inactive" | `docker compose logs cloudflared`: usually a wrong token |

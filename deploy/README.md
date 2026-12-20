# Deploying PingPint (D-026)

Every push to `master` that passes CI is deployed to the server by `.github/workflows/deploy.yml`.
The workflow copies the code to `~/PingPint` on the server over SSH and runs
`docker compose -f docker-compose.prod.yml -f docker-compose.deploy.yml up -d --build`.
Caddy serves https://pingpint.duckdns.org and gets its certificate by itself.

## One-time setup

**Azure and DuckDNS**
1. The VM has a static public IP, and the DuckDNS domain `pingpint` points to it.
2. In the VM's network security group, allow inbound TCP **22, 80 and 443**. Port 80 is needed for the certificate, even though the site uses HTTPS.
3. Docker and the Compose plugin are installed, and the SSH user can run `docker` without `sudo` (`sudo usermod -aG docker $USER`, then log in again).

**The server's `.env`** (never in Git, never overwritten by a deploy). On the server:
```bash
mkdir -p ~/PingPint && cd ~/PingPint
cat > .env <<EOF
POSTGRES_USER=pingpint
POSTGRES_PASSWORD=$(openssl rand -hex 24)
POSTGRES_DB=pingpint
JWT_SECRET=$(openssl rand -hex 32)
EOF
chmod 600 .env
```
**Admin account (D-031).** To have an admin, add these to the same `.env` and redeploy (`ADMIN_USERNAME` is optional). Put a password that contains `$` in single quotes:
```bash
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD='a long password with a Capital and a number'
ADMIN_USERNAME=your-name
```

**Email (D-027).** Add the Gmail sender to the same `.env`; a deploy fails without these two lines:
```bash
SMTP_USER=the-gmail-address@gmail.com
SMTP_PASS=the 16-letter app password
```
The app password comes from Google Account → Security → App passwords (2-Step Verification must be on). It is not the Gmail password. The links in the emails point to `https://pingpint.duckdns.org`; set `APP_URL` in `.env` only to change that.

Keep a copy of this file somewhere safe. If `POSTGRES_PASSWORD` is lost or changed later, the existing database cannot be opened.

**A deploy-only SSH key.** On your computer:
```bash
ssh-keygen -t ed25519 -f pingpint-deploy -C pingpint-deploy -N ""
```
Append `pingpint-deploy.pub` to `~/.ssh/authorized_keys` on the server. Then delete both key files from your computer once the secrets below are saved.

**GitHub secrets.** In the repository, go to Settings → Environments → `production` (create it), and add these secrets:

| Secret | Value |
|---|---|
| `VM_HOST` | the VM's public IP (e.g. 20.123.45.67) or the DuckDNS domain |
| `VM_USER` | the user you log in with on the VM (usually `azureuser`) |
| `VM_SSH_KEY` | the whole content of the private key file `pingpint-deploy` |
| `VM_KNOWN_HOSTS` | optional, safer: the output of `ssh-keyscan -t ed25519 <the IP>`; compare its fingerprint with the server's (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` on the server). Without it, the workflow reads the VM's host key at deploy time and trusts it. |

## First deploy
Push or merge to `master`, or re-run the latest CI run on `master` in the Actions tab. The `Deploy` workflow starts when CI succeeds. Its last step checks that the site and the API answer.

## Good to know
- A failed build leaves the running site as it was: Compose builds before it swaps containers.
- Migrations run on every deploy. A bad migration is not undone by deploying again.
- There are no database backups yet.
- Certificates are kept in the `caddy-data` volume. Do not remove it, or Caddy asks for new ones (Let's Encrypt limits how often).
- Files deleted from the repository stay on the server until removed by hand; they are not used.
- To look at the server: `cd ~/PingPint && docker compose -f docker-compose.prod.yml -f docker-compose.deploy.yml logs -f`.

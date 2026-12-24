# Campus Connect on alwaysdata Free

This target runs Campus Connect with an existing Neon database. It does not
launch QueryGuard or Gradio. Use a personal Free account only. Keep all
credentials out of Git and outside the web root.

1. In the hosting account's SSH terminal, install the updater and supervisor
   from a reviewed commit of this branch.

   ```bash
   git clone --depth 1 -b deploy/alwaysdata https://github.com/SyedAbdullahQureshi/Portfolio-Docker-Stack.git "$HOME/bootstrap"
   bash "$HOME/bootstrap/alwaysdata/update.sh"
   ```

2. Create a Node.js site with HTTPS forced. Use the command
   `bash "$HOME/bootstrap/alwaysdata/start.sh"`. Supply the following
   site-only environment variables in the control panel. The host provides
   IP and PORT. Use the trusted HTTPS proxy only.

   - DATABASE_URL from Neon with sslmode=verify-full
   - SESSION_SECRET generated privately with `openssl rand -hex 32`
   - CORS_ORIGINS equal to your HTTPS origin without a trailing slash

3. Check /readyz for HTTP 200. Schedule the update command in step 1 every
   ten minutes under Scheduled tasks. Do not pass site secrets to that job.
   Only deploy/alwaysdata pushes are tracked. Restrict write access to the
   branch. Each update installs production packages in the inactive directory,
   checks syntax, then switches the current symlink. The supervisor checks
   every five seconds while running. An update can briefly interrupt requests.
   A runtime failure requires reverting the faulty change in Git. To update
   the supervisor or updater itself, review and update the bootstrap checkout.

Free resource, disk and idle limits apply. The account must be provisioned
and the scheduled task enabled before the public site can auto-update.

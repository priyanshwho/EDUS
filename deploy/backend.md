# EduSphere backend releases

Push backend changes to main or Priyanshu. Keep their backend directories in sync.
The deployment job moves edus-release to the tested commit with a lease. Do not edit
that branch manually. The job rejects stale backend snapshots. If branches diverge,
bring the current production backend into the branch before publishing.

The VPS checks GitHub over HTTPS every 45 seconds. It stages the backend, installs
locked dependencies, applies additive migrations, switches the current symlink,
and checks the local API revision. GitHub independently checks the public revision.
Database migrations must remain compatible with the previous release. Rolling
back the symlink does not roll back database changes.

On the existing production VPS, install or update the operator-owned files with

```sh
sudo install -m 755 deploy/edus-deploy /usr/local/sbin/edus-deploy
sudo install -m 644 deploy/systemd/edus-deploy.{service,timer} /etc/systemd/system/
sudo install -m 644 deploy/systemd/edus-revision.conf /etc/systemd/system/priyanshu-edus-api.service.d/98-revision.conf
sudo systemctl daemon-reload
sudo systemctl enable --now edus-deploy.timer
```

Check releases with `journalctl -u edus-deploy.service` and `curl -fsS https://api.edusphere.live/health`.
For a manual rollback, stop the timer first, wait for the deployment service to
finish, point /srv/edus/current to the previous release, and restart both
priyanshu-edus-api and priyanshu-edus-study-embeddings. Publish a corrective
commit before resuming the timer. Python dependencies remain in the shared
study runtime and must be provisioned before deploying changes that require them.

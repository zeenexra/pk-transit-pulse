# Pakistan Transit Pulse — GitHub to Windows IIS

Repository: zeenexra/pk-transit-pulse (public). Production site: PakistanTransitPulse-PTP on Windows Server 2022 IIS.

## Safety model

- GitHub validates the source automatically on push and pull request.
- A separate manually dispatched workflow publishes a ZIP + SHA256 to GitHub Releases.
- Release publishing is disabled until the Actions variable PTP_RELEASE_ENABLED is set to true.
- The workflow requests approval from the production GitHub Environment. Configure required reviewers **before** enabling the variable.
- No GitHub Actions runner, SSH password, inbound server port, or credential is installed on IIS.
- Windows IIS does not update when a release is published. An administrator explicitly runs the approved deployment script.
- IIS deployment stages on loopback address 127.0.0.1:18085 and switches only the PTP site root after checks.
- Previous PTP website directory remains on disk; automatic rollback occurs after a failed post-switch smoke check.

## GitHub setup

1. Open GitHub repo Settings > Environments. Add environment `production` with **Required reviewers** and restrict allowed deployment branches to `main`.
2. Open Settings > Secrets and variables > Actions > Variables. Add `PTP_RELEASE_ENABLED` with value `true`, only after step 1.
3. Make a pull request for each code update. Review and merge changes into `main` after CI passes.
4. Open Actions > **PTP | Approve and publish IIS release**, click **Run workflow**, select `main`.
5. Approve the protected production deployment request. The job publishes `ptp-site.zip` and `ptp-site.zip.sha256` as release assets.
6. Inspect the release in GitHub > Releases. Publishing a release does not publish the website.

## One-time Windows Server setup

Open **Administrator PowerShell** on Windows IIS. Download the script once into a folder writable only by Administrators.

    $folder = 'C:\Hosting\Deploy\PTP-CD'
    New-Item -ItemType Directory -Path $folder -Force | Out-Null
    Invoke-WebRequest 'https://raw.githubusercontent.com/zeenexra/pk-transit-pulse/main/deployment/Update-PTP-IIS.ps1' -OutFile "$folder\Update-PTP-IIS.ps1"
    Get-Content "$folder\Update-PTP-IIS.ps1"

Review the file, then restrict write permissions to Administrators and SYSTEM. Do not grant standard user write permission: it is a privileged deployment script.

## Deploy a tested release

    & 'C:\Hosting\Deploy\PTP-CD\Update-PTP-IIS.ps1' -Mode Check
    & 'C:\Hosting\Deploy\PTP-CD\Update-PTP-IIS.ps1' -Mode Deploy

The script requires a published release from the protected workflow. It stages the tested static files using a separate localhost IIS site on port 18085, preserves the original `web.config`, and switches the production IIS physical path only after smoke tests pass. It does not restart IIS or change SSL/DNS or any other IIS website.

## Rollback

    & 'C:\Hosting\Deploy\PTP-CD\Update-PTP-IIS.ps1' -Mode Rollback

Rollback uses the previously saved physical path in `C:\Hosting\Deploy\PTP-CD\deployment-state.json`. The rollback command requires a valid, retained previous web root.

## Notes

- The repository is public, so avoid committing API keys, credentials, private datasets or server backups.
- The website is static HTML, CSS, JS and JSON. Browser caching can preserve older assets; use hashed filenames for later versions.
- The initial deployed website stays at `C:\Hosting\Websites\ptp.shehersaaz.com.pk\wwwroot` for rollback.
- This setup intentionally does NOT enable unattended scheduled deployment. Only an authorized Windows administrator can switch the live release. An unattended pull mechanism can be added after a successful deployment-and-rollback test.
- Confirm SSL certificate renewal independently; these workflows do not configure HTTPS.

## Optional unattended updates (after the first manual staging, deployment, and rollback test)

The included `Enable-PTP-AutoDeploy.ps1` creates a Windows Scheduled Task that polls for the latest approved GitHub Release every 15 minutes. It is **not enabled by default**.

1. Copy `deployment/Enable-PTP-AutoDeploy.ps1` from GitHub into `C:\Hosting\Deploy\PTP-CD` after reviewing the file.
2. Make sure the directory is writable only by Administrators and SYSTEM. The installer enforces folder ACLs as well.
3. Run `& 'C:\Hosting\Deploy\PTP-CD\Enable-PTP-AutoDeploy.ps1' -Enable` in Administrator PowerShell.
4. Check `Get-ScheduledTask -TaskName PTP-Approved-Release-Poller` and inspect its run history.
5. To pause unattended deployments: `Disable-ScheduledTask -TaskName PTP-Approved-Release-Poller`.

**Security warning:** Scheduled tasks running as SYSTEM are highly privileged. The updater script and its folder must remain access-controlled. Enable unattended operation only after you have configured production GitHub Environment reviewers, validated the release workflow, and tested your first manual production deploy and rollback.

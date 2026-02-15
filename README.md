# s3presign (Nextcloud app)

Generate per-file, time-limited **presigned S3 URLs** for files stored on **External Storage (Amazon S3 compatible)** mounts.

This app adds a Files action **"Copy presigned S3 link"** that opens a modal, lets you choose an expiry (up to 7 days), and copies the resulting URL.

## Requirements

- Nextcloud 32.x (tested on 32.0.5)
- `files_external` enabled
- External storage backend: **Amazon S3** (S3 compatible works if it uses AWS SigV4)

Tested with Exoscale Object Storage (SOS / S3 compatible).

## Install (manual)

1. Copy this repository folder to your Nextcloud server as `custom_apps/s3presign`.
2. Enable the app:

```bash
php occ app:enable s3presign
```

3. Reload the Files app.

## Usage

- In Files, open the `...` menu on a file stored on an S3 external storage mount.
- Click **Copy presigned S3 link**.
- Pick an expiry (15m, 1h, 6h, 1d, 7d or custom seconds).

## Limitations

- **Folders are not supported.** Presigned S3 URLs are for single objects (files).
- **Max expiry is 7 days.** This is a SigV4 constraint; the server clamps any larger value to 7 days.
- Only works for nodes that resolve to `OCA\Files_External\Lib\Storage\AmazonS3`.

## Access control

By default, the presign endpoint allows:

- Nextcloud admins (`isAdmin(...)`)
- Users in group `Kreditoren`
- Users in group `admin`

You can change this in **Administration settings -> Security -> S3 Presigned Links**, or via `occ config:app:set`:

```bash
# Allow Nextcloud admins (yes/no)
php occ config:app:set s3presign allow_admins --value yes

# Allowed groups (JSON array of group IDs)
php occ config:app:set s3presign allowed_groups_json --value='["Kreditoren","admin"]'
```

## Development notes

- Backend: `lib/Controller/PresignController.php`
- Frontend: `js/init.js` (registers a Files action via `window._nc_filelistactions`)

## License

GPL-3.0-or-later. See `LICENSE`.

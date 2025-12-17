# tfstate-report

Small CLI that turns Terraform state into:
- a stable NDJSON snapshot (`resources_YYYY_MM_DD_HHMMSS.ndjson`)
- a human report (`report_*.md`)
- a machine report (`report_*.json`)
- diffs between snapshots (`diff_*.{md,json}`)

It is designed for offline-friendly workflows and Medium-style “infrastructure journaling”.

## What it generates

Root (latest):
- `report.md`
- `report.json`
- `resources.ndjson`

Immutable snapshots:
- `snapshots/report_<stamp>.md`
- `snapshots/report_<stamp>.json`
- `snapshots/resources_<stamp>.ndjson`

Optional baseline:
- `snapshots/resources.baseline.ndjson`

Diff outputs:
- `snapshots/diff_<old>__<new>.md`
- `snapshots/diff_<old>__<new>.json`

## Diff semantics

Diff has two separate change signals:
- `changed` = config drift (type, provider, tags_subset)
- `ids_changed` = ID churn only (primary_ids changed at the same address)

This prevents “everything changed” when IDs are naturally volatile, while still letting you spot replacements.

## Commands

### Generate a snapshot report (online mode, pulls remote state)
```bash
tfstate-report report --dir /path/to/terraform/root

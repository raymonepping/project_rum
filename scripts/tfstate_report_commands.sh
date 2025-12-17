#!/usr/bin/env bash
set -euo pipefail

# tfstate_report_commands.sh
# Central place for the most useful tfstate-report commands.

SCRIPT_NAME="$(basename "$0")"
ROOT_DIR="$(pwd)"
SNAP_DIR="${SNAP_DIR:-${ROOT_DIR}/snapshots}"

# Override these per run, or export them before calling the script.
TF_DIR="${TF_DIR:-/path/to/terraform/root}"

# Examples (replace with your real snapshot filenames when needed)
EXAMPLE_BASELINE_SOURCE="${EXAMPLE_BASELINE_SOURCE:-${SNAP_DIR}/resources_2025_12_17_093648.ndjson}"
EXAMPLE_NEW_SOURCE="${EXAMPLE_NEW_SOURCE:-${SNAP_DIR}/resources_2025_12_17_094521.ndjson}"

usage() {
  cat <<'EOF'
Usage:
  tfstate_report_commands.sh <command>

Commands:
  baseline:init
      Create baseline from current resources.ndjson (after a report run)

  baseline:from-snapshot
      Create baseline from a specific snapshot file (EXAMPLE_BASELINE_SOURCE)

  report
      Generate a fresh snapshot report (online mode, runs terraform state pull)
      Uses TF_DIR (default: /path/to/terraform/root)

  diff:latest
      Diff the newest two snapshots

  diff:baseline
      Diff baseline against a specific snapshot (EXAMPLE_NEW_SOURCE)

  diff:two
      Diff two specific snapshots (EXAMPLE_BASELINE_SOURCE vs EXAMPLE_NEW_SOURCE)

  jq:count
      Count lines (instances) in an NDJSON snapshot (EXAMPLE_NEW_SOURCE)

  jq:addresses
      List addresses from an NDJSON snapshot (EXAMPLE_NEW_SOURCE)

  jq:delta-by-type
      Show non-zero deltas by type from any diff JSON in snapshots/

  offline:pull-state
      Export terraform state to state.json (no tfstate-report call)

  offline:report
      Generate report from state.json without calling terraform (tfstate-report offline)

Environment variables:
  TF_DIR                   Terraform root dir used by "report"
  SNAP_DIR                 Snapshot directory (default: ./snapshots)
  EXAMPLE_BASELINE_SOURCE  NDJSON used by baseline:from-snapshot and diff:two
  EXAMPLE_NEW_SOURCE       NDJSON used by diff:baseline, diff:two, and jq:* commands

Examples:
  TF_DIR=. ./scripts/tfstate_report_commands.sh report
  ./scripts/tfstate_report_commands.sh baseline:init
  ./scripts/tfstate_report_commands.sh diff:latest
EOF
}

ensure_snap_dir() {
  mkdir -p "$SNAP_DIR"
}

require_file() {
  local f="$1"
  if [[ ! -f "$f" ]]; then
    echo "❌ missing file: $f" >&2
    exit 1
  fi
}

cmd="${1:-}"
case "$cmd" in
  baseline:init)
    ensure_snap_dir
    require_file "${ROOT_DIR}/resources.ndjson"
    cp "${ROOT_DIR}/resources.ndjson" "${SNAP_DIR}/resources.baseline.ndjson"
    echo "✅ baseline created: ${SNAP_DIR}/resources.baseline.ndjson"
    ;;

  baseline:from-snapshot)
    ensure_snap_dir
    require_file "$EXAMPLE_BASELINE_SOURCE"
    cp "$EXAMPLE_BASELINE_SOURCE" "${SNAP_DIR}/resources.baseline.ndjson"
    echo "✅ baseline set from snapshot: ${SNAP_DIR}/resources.baseline.ndjson"
    ;;

  report)
    ensure_snap_dir
    echo "ℹ️ TF_DIR=${TF_DIR}"
    tfstate-report report --dir "$TF_DIR"
    echo "✅ report generated (latest): report.md, report.json, resources.ndjson"
    echo "✅ snapshots stored in: ${SNAP_DIR}"
    ;;

  diff:latest)
    tfstate-report diff --latest true
    ;;

  diff:baseline)
    ensure_snap_dir
    require_file "${SNAP_DIR}/resources.baseline.ndjson"
    require_file "$EXAMPLE_NEW_SOURCE"

    out_md="${SNAP_DIR}/diff_baseline__$(basename "$EXAMPLE_NEW_SOURCE" .ndjson).md"
    out_json="${SNAP_DIR}/diff_baseline__$(basename "$EXAMPLE_NEW_SOURCE" .ndjson).json"

    tfstate-report diff \
      --old "${SNAP_DIR}/resources.baseline.ndjson" \
      --new "$EXAMPLE_NEW_SOURCE" \
      --out-md "$out_md" \
      --out-json "$out_json"

    echo "✅ diff md:   $out_md"
    echo "✅ diff json: $out_json"
    ;;

  diff:two)
    ensure_snap_dir
    require_file "$EXAMPLE_BASELINE_SOURCE"
    require_file "$EXAMPLE_NEW_SOURCE"

    out_md="${SNAP_DIR}/diff_$(basename "$EXAMPLE_BASELINE_SOURCE" .ndjson)__$(basename "$EXAMPLE_NEW_SOURCE" .ndjson).md"
    out_json="${SNAP_DIR}/diff_$(basename "$EXAMPLE_BASELINE_SOURCE" .ndjson)__$(basename "$EXAMPLE_NEW_SOURCE" .ndjson).json"

    tfstate-report diff \
      --old "$EXAMPLE_BASELINE_SOURCE" \
      --new "$EXAMPLE_NEW_SOURCE" \
      --out-md "$out_md" \
      --out-json "$out_json"

    echo "✅ diff md:   $out_md"
    echo "✅ diff json: $out_json"
    ;;

  jq:count)
    require_file "$EXAMPLE_NEW_SOURCE"
    wc -l "$EXAMPLE_NEW_SOURCE"
    ;;

  jq:addresses)
    require_file "$EXAMPLE_NEW_SOURCE"
    jq -r '.address' "$EXAMPLE_NEW_SOURCE" | sort
    ;;

  jq:delta-by-type)
    ensure_snap_dir
    # Any diff_*.json in snapshots
    shopt -s nullglob
    files=( "${SNAP_DIR}"/diff_*.json )
    shopt -u nullglob
    if [[ ${#files[@]} -eq 0 ]]; then
      echo "❌ no diff_*.json files found in ${SNAP_DIR}" >&2
      exit 1
    fi
    jq '.deltas_by_type[] | select(.delta != 0)' "${files[@]}"
    ;;

  offline:pull-state)
    terraform state pull > "${ROOT_DIR}/state.json"
    echo "✅ wrote: ${ROOT_DIR}/state.json"
    ;;

  offline:report)
    require_file "${ROOT_DIR}/state.json"
    ensure_snap_dir
    tfstate-report report --offline true --state-in "${ROOT_DIR}/state.json"
    echo "✅ offline report generated"
    ;;

  ""|-h|--help|help)
    usage
    ;;

  *)
    echo "❌ unknown command: $cmd" >&2
    echo
    usage
    exit 1
    ;;
esac

#!/usr/bin/env node
/* eslint-disable no-console */
"use strict";

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const TAG_KEY_PREFERENCE = [
  "Name",
  "Application",
  "Environment",
  "Owner",
  "CostCenter",
  "ManagedBy",
  "Module",
  "StackVersion",
];

function die(msg, code = 1) {
  console.error(`❌ ${msg}`);
  process.exit(code);
}

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true });
}

function fileExists(p) {
  try {
    fs.accessSync(p, fs.constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

function readText(p) {
  return fs.readFileSync(p, "utf8");
}

function writeText(p, content) {
  fs.writeFileSync(p, content, "utf8");
}

function toJson(obj) {
  return JSON.stringify(obj, null, 2);
}

function parseBool(v, defaultValue = false) {
  if (v === undefined || v === null) return defaultValue;
  if (v === true) return true;
  if (v === false) return false;
  const s = String(v).trim().toLowerCase();
  if (["1", "true", "yes", "y", "on"].includes(s)) return true;
  if (["0", "false", "no", "n", "off"].includes(s)) return false;
  return defaultValue;
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

function formatStamp(d) {
  // Local time, stable sortable format: YYYY_MM_DD_HHMMSS
  const yyyy = d.getFullYear();
  const mm = pad2(d.getMonth() + 1);
  const dd = pad2(d.getDate());
  const hh = pad2(d.getHours());
  const mi = pad2(d.getMinutes());
  const ss = pad2(d.getSeconds());
  return `${yyyy}_${mm}_${dd}_${hh}${mi}${ss}`;
}

function parseArgs(argv) {
  // Supports: --key value, --key=value, boolean flags
  const args = { _: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      args._.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    if (eq > -1) {
      const k = a.slice(2, eq);
      const v = a.slice(eq + 1);
      args[k] = v;
      continue;
    }
    const k = a.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[k] = true;
    } else {
      args[k] = next;
      i++;
    }
  }
  return args;
}

function runTerraformStatePull(targetDir) {
  try {
    const out = execSync("terraform state pull", {
      cwd: targetDir,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
    });
    return out;
  } catch (e) {
    const stderr = e && e.stderr ? String(e.stderr) : "";
    die(
      `terraform state pull failed in ${targetDir}\n${stderr || String(e)}`.trim()
    );
  }
}

function normalizeIndexSuffix(indexKey, idx) {
  if (indexKey === undefined || indexKey === null) return "";
  if (typeof indexKey === "number") return `[${indexKey}]`;
  if (typeof indexKey === "string") {
    const escaped = indexKey.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `["${escaped}"]`;
  }
  return `[${idx}]`;
}

function resourceBaseAddress(res) {
  const prefix = res.module ? `${res.module}.` : "";
  return `${prefix}${res.type}.${res.name}`;
}

function pickTagsSubset(allTags, maxKeys = 3) {
  const tags = allTags && typeof allTags === "object" ? allTags : {};
  const subset = {};
  for (const k of TAG_KEY_PREFERENCE) {
    if (Object.prototype.hasOwnProperty.call(tags, k)) {
      subset[k] = tags[k];
      if (Object.keys(subset).length >= maxKeys) return subset;
    }
  }
  for (const k of Object.keys(tags).sort()) {
    if (Object.prototype.hasOwnProperty.call(subset, k)) continue;
    subset[k] = tags[k];
    if (Object.keys(subset).length >= maxKeys) return subset;
  }
  return subset;
}

function stableStringify(obj) {
  const seen = new WeakSet();
  function sorter(v) {
    if (v === null || typeof v !== "object") return v;
    if (seen.has(v)) return "[Circular]";
    seen.add(v);

    if (Array.isArray(v)) return v.map(sorter);

    const out = {};
    for (const k of Object.keys(v).sort()) {
      out[k] = sorter(v[k]);
    }
    return out;
  }
  return JSON.stringify(sorter(obj));
}

function readNdjsonMap(filePath) {
  const raw = readText(filePath).trim();
  if (!raw) return new Map();

  const lines = raw.split("\n");
  const map = new Map();
  for (const line of lines) {
    if (!line.trim()) continue;
    const obj = JSON.parse(line);
    map.set(obj.address, obj);
  }
  return map;
}

function listSnapshotResourcesFiles(snapshotsDir) {
  if (!fileExists(snapshotsDir)) return [];
  const files = fs.readdirSync(snapshotsDir);
  return files
    .filter((f) => /^resources_\d{4}_\d{2}_\d{2}_\d{6}\.ndjson$/.test(f))
    .map((f) => path.join(snapshotsDir, f))
    .sort();
}

function stampFromResourcesFilename(filePath) {
  const base = path.basename(filePath);
  const m = base.match(/^resources_(\d{4}_\d{2}_\d{2}_\d{6})\.ndjson$/);
  return m ? m[1] : null;
}

function inferSiblingReportJson(resourcesPath) {
  const dir = path.dirname(resourcesPath);
  const base = path.basename(resourcesPath);

  if (base === "resources.ndjson") {
    const candidate = path.join(dir, "report.json");
    return fileExists(candidate) ? candidate : null;
  }

  if (base === "resources.baseline.ndjson") {
    const candidate = path.join(dir, "report.baseline.json");
    return fileExists(candidate) ? candidate : null;
  }

  const stamp = stampFromResourcesFilename(resourcesPath);
  if (stamp) {
    const candidate = path.join(dir, `report_${stamp}.json`);
    return fileExists(candidate) ? candidate : null;
  }

  return null;
}

function loadReportMeta(reportJsonPath) {
  if (!reportJsonPath) return null;
  try {
    const j = JSON.parse(readText(reportJsonPath));
    return {
      report_file: reportJsonPath,
      generated_at: j.generated_at || null,
      terraform_version: (j.meta && j.meta.terraform_version) || null,
      workspace: (j.meta && j.meta.workspace) || null,
      state: j.state
        ? {
            serial: j.state.serial ?? null,
            lineage: j.state.lineage ?? null,
            version: j.state.version ?? null,
            terraform_version: j.state.terraform_version ?? null,
          }
        : null,
    };
  } catch {
    return null;
  }
}

function computeDeltasByType(oldMap, newMap) {
  const oldCounts = new Map();
  const newCounts = new Map();

  for (const v of oldMap.values()) {
    oldCounts.set(v.type, (oldCounts.get(v.type) || 0) + 1);
  }
  for (const v of newMap.values()) {
    newCounts.set(v.type, (newCounts.get(v.type) || 0) + 1);
  }

  const allTypes = new Set([...oldCounts.keys(), ...newCounts.keys()]);
  const deltas = [];
  for (const t of Array.from(allTypes).sort()) {
    const o = oldCounts.get(t) || 0;
    const n = newCounts.get(t) || 0;
    deltas.push({ type: t, old: o, neu: n, delta: n - o });
  }
  deltas.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  return deltas;
}

function hasField(rec, k) {
  // Backward compatible: treat missing OR null/undefined as "not comparable"
  return (
    rec &&
    Object.prototype.hasOwnProperty.call(rec, k) &&
    rec[k] !== undefined &&
    rec[k] !== null
  );
}

function compareConfigPair(oldRec, newRec, rec) {
  // "Changed" should mean: config-like drift, not schema drift or volatile IDs
  const cfg = { type: rec.type };

  // Only compare provider if both files actually have it (and it's meaningful)
  if (hasField(oldRec, "provider") && hasField(newRec, "provider")) {
    cfg.provider = rec.provider;
  }

  // Only compare tags_subset if both files have it (older baselines might not)
  if (hasField(oldRec, "tags_subset") && hasField(newRec, "tags_subset")) {
    cfg.tags_subset = rec.tags_subset || {};
  }

  return stableStringify(cfg);
}

function compareIdsPair(oldRec, newRec, rec) {
  // Track ID churn separately, but only if both sides have primary_ids
  const ids = {};

  if (hasField(oldRec, "primary_ids") && hasField(newRec, "primary_ids")) {
    ids.primary_ids = rec.primary_ids || {};
  }

  return stableStringify(ids);
}

function diffNdjson({ oldFile, newFile, outJson, outMd }) {
  const oldMap = readNdjsonMap(oldFile);
  const newMap = readNdjsonMap(newFile);

  const oldKeys = new Set(oldMap.keys());
  const newKeys = new Set(newMap.keys());

  const added = [];
  const removed = [];
  const changed = []; // config drift
  const idsChanged = []; // id churn

  for (const k of Array.from(newKeys).sort()) {
    if (!oldKeys.has(k)) added.push(k);
  }
  for (const k of Array.from(oldKeys).sort()) {
    if (!newKeys.has(k)) removed.push(k);
  }

  for (const k of Array.from(newKeys).sort()) {
    if (!oldKeys.has(k)) continue;

    const o = oldMap.get(k);
    const n = newMap.get(k);

    const oCfg = compareConfigPair(o, n, o);
    const nCfg = compareConfigPair(o, n, n);
    if (oCfg !== nCfg) changed.push(k);

    const oIds = compareIdsPair(o, n, o);
    const nIds = compareIdsPair(o, n, n);
    if (oIds !== nIds) idsChanged.push(k);

  }

  const deltasByType = computeDeltasByType(oldMap, newMap);

  const oldReport = inferSiblingReportJson(oldFile);
  const newReport = inferSiblingReportJson(newFile);
  const oldMeta = loadReportMeta(oldReport);
  const newMeta = loadReportMeta(newReport);

  const payload = {
    old: {
      file: oldFile,
      instances: oldMap.size,
      ...(oldMeta ? oldMeta : {}),
    },
    new: {
      file: newFile,
      instances: newMap.size,
      ...(newMeta ? newMeta : {}),
    },
    diff: {
      added: added.length,
      removed: removed.length,
      changed: changed.length,
      ids_changed: idsChanged.length,
    },
    deltas_by_type: deltasByType,
    added,
    removed,
    changed,
    ids_changed: idsChanged,
  };

  if (outJson) {
    ensureDir(path.dirname(outJson));
    writeText(outJson, toJson(payload));
  }

  if (outMd) {
    ensureDir(path.dirname(outMd));
    writeText(outMd, renderDiffMd(payload));
  }

  return payload;
}

function fmtStateMeta(meta) {
  if (!meta) return "";
  const s = meta.state || {};
  const parts = [];
  if (meta.generated_at) parts.push(`generated=${meta.generated_at}`);
  if (meta.workspace) parts.push(`workspace=${meta.workspace}`);
  if (meta.terraform_version) parts.push(`terraform=${meta.terraform_version}`);
  if (s.serial !== null && s.serial !== undefined) parts.push(`serial=${s.serial}`);
  if (s.lineage) parts.push(`lineage=${s.lineage}`);
  return parts.length ? parts.join(", ") : "";
}

function renderDiffMd(payload) {
  const oldMeta = fmtStateMeta(payload.old);
  const newMeta = fmtStateMeta(payload.new);

  const top = [];
  top.push(`# Terraform State Diff`);
  top.push(``);
  top.push(`## Compared`);
  top.push(`- OLD: \`${payload.old.file}\`${oldMeta ? ` (${oldMeta})` : ""}`);
  top.push(`- NEW: \`${payload.new.file}\`${newMeta ? ` (${newMeta})` : ""}`);
  top.push(``);
  top.push(`## Summary`);
  top.push(`- Added: **${payload.diff.added}**`);
  top.push(`- Removed: **${payload.diff.removed}**`);
  top.push(`- Changed (config): **${payload.diff.changed}**`);
  top.push(`- Changed (IDs only): **${payload.diff.ids_changed}**`);
  top.push(``);
  top.push(`## Deltas by type`);
  top.push(`| Type | Old | New | Delta |`);
  top.push(`|---|---:|---:|---:|`);
  for (const d of payload.deltas_by_type) {
    if (d.delta === 0) continue;
    top.push(`| ${d.type} | ${d.old} | ${d.neu} | ${d.delta} |`);
  }
  top.push(``);

  function renderList(title, items, limit = 200) {
    const out = [];
    out.push(`## ${title} (${items.length})`);
    out.push(``);
    if (items.length === 0) {
      out.push(`- _none_`);
      out.push(``);
      return out;
    }
    const shown = items.slice(0, limit);
    for (const a of shown) out.push(`- \`${a}\``);
    if (items.length > limit) out.push(`- ... truncated, showing first ${limit}`);
    out.push(``);
    return out;
  }

  top.push(...renderList("Added", payload.added));
  top.push(...renderList("Removed", payload.removed));
  top.push(...renderList("Changed (config)", payload.changed));
  top.push(...renderList("Changed (IDs only)", payload.ids_changed));

  return top.join("\n");
}

function summarizeState(state, includeData) {
  const resources = Array.isArray(state.resources) ? state.resources : [];
  const filtered = resources.filter((r) => {
    if (r.mode === "managed") return true;
    if (includeData && r.mode === "data") return true;
    return false;
  });

  const totalResourceBlocks = filtered.length;
  let totalInstances = 0;

  const byType = new Map();
  const byProvider = new Map();
  const byMode = new Map();

  for (const r of filtered) {
    const instances = Array.isArray(r.instances) ? r.instances : [];
    totalInstances += instances.length;

    byType.set(r.type, (byType.get(r.type) || 0) + instances.length);

    const providerKey = r.provider || "unknown";
    byProvider.set(providerKey, (byProvider.get(providerKey) || 0) + instances.length);

    byMode.set(r.mode, (byMode.get(r.mode) || 0) + instances.length);
  }

  const toSortedArray = (m) =>
    Array.from(m.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));

  return {
    total_resource_blocks: totalResourceBlocks,
    total_instances: totalInstances,
    by_type_instances: toSortedArray(byType),
    by_provider_instances: toSortedArray(byProvider),
    by_mode_instances: toSortedArray(byMode),
  };
}

function extractResourcesNdjson(state, opts) {
  const includeData = opts.include_data;
  const includeTags = opts.include_tags;

  const resources = Array.isArray(state.resources) ? state.resources : [];
  const filtered = resources.filter((r) => {
    if (r.mode === "managed") return true;
    if (includeData && r.mode === "data") return true;
    return false;
  });

  const records = [];

  for (const r of filtered) {
    const base = resourceBaseAddress(r);
    const instances = Array.isArray(r.instances) ? r.instances : [];
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i] || {};
      const suffix = normalizeIndexSuffix(inst.index_key, i);
      const address = `${base}${suffix}`;

      const attrs = inst.attributes && typeof inst.attributes === "object" ? inst.attributes : {};
      const primaryIds = {};
      for (const k of ["id", "arn", "name", "dns_name", "zone_id"]) {
        if (attrs[k] !== undefined && attrs[k] !== null && attrs[k] !== "") {
          primaryIds[k] = attrs[k];
        }
      }

      const tags =
        (attrs.tags_all && typeof attrs.tags_all === "object" && attrs.tags_all) ||
        (attrs.tags && typeof attrs.tags === "object" && attrs.tags) ||
        {};

      const tagsSubset = includeTags ? pickTagsSubset(tags, 3) : {};

      records.push({
        address,
        module: r.module || null,
        mode: r.mode,
        type: r.type,
        name: r.name,
        provider: r.provider || null,
        primary_ids: primaryIds,
        tags_subset: tagsSubset,
      });
    }
  }

  records.sort((a, b) => a.address.localeCompare(b.address));
  return records;
}

function renderReportMd(reportJson, records, opts) {
  const lines = [];
  const s = reportJson.state;
  const summary = reportJson.summary;

  lines.push(`# Terraform State Resource Report`);
  lines.push(``);
  lines.push(`- Generated: \`${reportJson.generated_at}\``);
  lines.push(`- Target dir: \`${reportJson.target_dir}\``);
  lines.push(`- Terraform: \`${reportJson.meta.terraform_version}\``);
  lines.push(
    `- State: version=\`${s.version}\`, serial=\`${s.serial}\`, lineage=\`${s.lineage}\``
  );
  if (reportJson.meta.workspace) {
    lines.push(`- Workspace: \`${reportJson.meta.workspace}\``);
  }
  lines.push(``);

  lines.push(`## Summary`);
  lines.push(``);
  lines.push(`- Managed resource blocks: **${summary.total_resource_blocks}**`);
  lines.push(`- Managed instances: **${summary.total_instances}**`);
  lines.push(``);

  lines.push(`## Instances by type`);
  lines.push(``);
  lines.push(`| Type | Instances |`);
  lines.push(`|---|---:|`);
  for (const row of summary.by_type_instances) {
    lines.push(`| ${row.key} | ${row.count} |`);
  }
  lines.push(``);

  lines.push(`## Instances by provider`);
  lines.push(``);
  lines.push(`| Provider | Instances |`);
  lines.push(`|---|---:|`);
  for (const row of summary.by_provider_instances) {
    lines.push(`| ${row.key} | ${row.count} |`);
  }
  lines.push(``);

  lines.push(`## Sample instances (top 50)`);
  lines.push(``);
  lines.push(`| Address | Type | Primary IDs | Tags (subset) |`);
  lines.push(`|---|---|---|---|`);

  const max = Math.min(records.length, 50);
  for (let i = 0; i < max; i++) {
    const r = records[i];
    const ids = Object.entries(r.primary_ids || {})
      .map(([k, v]) => `${k}=${String(v)}`)
      .join(", ");
    const tags = Object.entries(r.tags_subset || {})
      .map(([k, v]) => `${k}=${String(v)}`)
      .join("; ");
    lines.push(`| ${r.address} | ${r.type} | ${ids} | ${tags} |`);
  }
  lines.push(``);

  lines.push(`## Notes`);
  lines.push(``);
  lines.push(
    `- Data sources are ${opts.include_data ? "included" : "excluded"} by default (\`--include-data ${opts.include_data}\`).`
  );
  lines.push(`- Treat exported state-derived files as sensitive.`);
  lines.push(``);

  return lines.join("\n");
}

function getWorkspaceName(targetDir) {
  try {
    const out = execSync("terraform workspace show", {
      cwd: targetDir,
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
      maxBuffer: 5 * 1024 * 1024,
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

function commandBaseline(args) {
  const snapshotsDir = path.resolve(String(args.snapshots || path.join(process.cwd(), "snapshots")));
  ensureDir(snapshotsDir);

  const baselinePath = path.join(snapshotsDir, "resources.baseline.ndjson");

  const from = args.from ? String(args.from) : "latest";
  let src = null;

  if (from === "latest") {
    const files = listSnapshotResourcesFiles(snapshotsDir);
    if (files.length < 1) die(`no snapshots found in ${snapshotsDir}`);
    src = files[files.length - 1];
  } else {
    // treat "from" as a file path
    src = path.resolve(from);
  }

  if (!fileExists(src)) die(`baseline source not found: ${src}`);

  writeText(baselinePath, readText(src));
  console.log(`✅ baseline set: ${baselinePath}`);
  console.log(`✅ baseline source: ${src}`);
  console.log(
    `ℹ️ tip: if you want baseline metadata in diffs, create snapshots/report.baseline.json (optional)`
  );
}

function commandReport(args) {
  const targetDir = path.resolve(String(args.dir || process.cwd()));
  const snapshotsDir = path.resolve(String(args.snapshots || path.join(process.cwd(), "snapshots")));

  const includeData = parseBool(args["include-data"], false);
  const includeTags = parseBool(args["include-tags"], true);

  const offline = parseBool(args.offline, false);
  const stateIn = args["state-in"] ? path.resolve(String(args["state-in"])) : null;

  const autoDiffBaseline = parseBool(args["auto-diff-baseline"], true);
  const autoDiffLatest = parseBool(args["auto-diff-latest"], true);

  ensureDir(snapshotsDir);

  const now = new Date();
  const stamp = formatStamp(now);

  const stateJsonRaw = offline
    ? (stateIn ? readText(stateIn) : die(`--offline true requires --state-in <state.json>`))
    : runTerraformStatePull(targetDir);

  const state = JSON.parse(stateJsonRaw);
  const workspace = offline ? null : getWorkspaceName(targetDir);

  const summary = summarizeState(state, includeData);
  const records = extractResourcesNdjson(state, {
    include_data: includeData,
    include_tags: includeTags,
  });

  const reportJson = {
    generated_at: new Date().toISOString(),
    target_dir: targetDir,
    options: {
      include_data: includeData,
      include_tags: includeTags,
      resources_out: path.resolve(process.cwd(), "resources.ndjson"),
    },
    meta: {
      terraform_version: state.terraform_version || null,
      workspace: workspace || null,
    },
    state: {
      version: state.version ?? null,
      terraform_version: state.terraform_version ?? null,
      serial: state.serial ?? null,
      lineage: state.lineage ?? null,
    },
    summary: {
      total_resource_blocks: summary.total_resource_blocks,
      total_instances: summary.total_instances,
      by_type_instances: summary.by_type_instances,
      by_provider_instances: summary.by_provider_instances,
      by_mode_instances: summary.by_mode_instances,
    },
  };

  // Root outputs
  const rootReportJsonPath = path.resolve(process.cwd(), "report.json");
  const rootReportMdPath = path.resolve(process.cwd(), "report.md");
  const rootResourcesPath = path.resolve(process.cwd(), "resources.ndjson");

  writeText(rootReportJsonPath, toJson(reportJson));
  writeText(rootResourcesPath, records.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeText(rootReportMdPath, renderReportMd(reportJson, records, { include_data: includeData }));

  // Snapshot outputs
  const snapReportJsonPath = path.join(snapshotsDir, `report_${stamp}.json`);
  const snapReportMdPath = path.join(snapshotsDir, `report_${stamp}.md`);
  const snapResourcesPath = path.join(snapshotsDir, `resources_${stamp}.ndjson`);

  writeText(snapReportJsonPath, toJson(reportJson));
  writeText(snapResourcesPath, records.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeText(snapReportMdPath, renderReportMd(reportJson, records, { include_data: includeData }));

  console.log(`✅ report json: ${snapReportJsonPath}`);
  console.log(`✅ report md:   ${snapReportMdPath}`);
  console.log(`✅ resources:   ${snapResourcesPath}`);

  // Auto-diff baseline
  const baselinePath = path.join(snapshotsDir, "resources.baseline.ndjson");
  if (autoDiffBaseline && fileExists(baselinePath)) {
    const outJson = path.join(snapshotsDir, `diff_baseline__${stamp}.json`);
    const outMd = path.join(snapshotsDir, `diff_baseline__${stamp}.md`);
    const d = diffNdjson({
      oldFile: baselinePath,
      newFile: snapResourcesPath,
      outJson,
      outMd,
    });
    console.log(
      `✅ diff baseline: added=${d.diff.added} removed=${d.diff.removed} changed=${d.diff.changed} ids_changed=${d.diff.ids_changed}`
    );
    console.log(`✅ diff baseline json: ${outJson}`);
    console.log(`✅ diff baseline md:   ${outMd}`);
  }

  // Auto-diff previous snapshot (most recent before this run)
  if (autoDiffLatest) {
    const all = listSnapshotResourcesFiles(snapshotsDir);
    const idx = all.findIndex((p) => path.resolve(p) === path.resolve(snapResourcesPath));
    const prev = idx > 0 ? all[idx - 1] : null;

    if (prev) {
      const prevStamp = stampFromResourcesFilename(prev) || "prev";
      const outJson = path.join(snapshotsDir, `diff_${prevStamp}__${stamp}.json`);
      const outMd = path.join(snapshotsDir, `diff_${prevStamp}__${stamp}.md`);
      const d = diffNdjson({
        oldFile: prev,
        newFile: snapResourcesPath,
        outJson,
        outMd,
      });
      console.log(
        `✅ diff latest: added=${d.diff.added} removed=${d.diff.removed} changed=${d.diff.changed} ids_changed=${d.diff.ids_changed}`
      );
      console.log(`✅ diff latest json: ${outJson}`);
      console.log(`✅ diff latest md:   ${outMd}`);
    }
  }

  console.log(`✅ report generated (latest): report.md, report.json, resources.ndjson`);
  console.log(`✅ snapshots stored in: ${snapshotsDir}`);
}

function commandDiff(args) {
  const snapshotsDir = path.resolve(String(args.snapshots || path.join(process.cwd(), "snapshots")));
  const useLatest = parseBool(args.latest, false);

  let oldFile = args.old ? path.resolve(String(args.old)) : null;
  let newFile = args.new ? path.resolve(String(args.new)) : null;

  if (useLatest) {
    const files = listSnapshotResourcesFiles(snapshotsDir);
    if (files.length < 2) {
      die(`--latest needs at least 2 snapshot files in ${snapshotsDir}`);
    }
    oldFile = files[files.length - 2];
    newFile = files[files.length - 1];
  }

  if (!oldFile || !newFile) {
    die(`diff requires --old <resources.ndjson> --new <resources.ndjson> (or use --latest true)`);
  }

  if (!fileExists(oldFile)) die(`old file not found: ${oldFile}`);
  if (!fileExists(newFile)) die(`new file not found: ${newFile}`);

  const oldStamp = stampFromResourcesFilename(oldFile) || "old";
  const newStamp = stampFromResourcesFilename(newFile) || "new";

  const outJson =
    args["out-json"]
      ? path.resolve(String(args["out-json"]))
      : path.join(snapshotsDir, `diff_${oldStamp}__${newStamp}.json`);

  const outMd =
    args["out-md"]
      ? path.resolve(String(args["out-md"]))
      : path.join(snapshotsDir, `diff_${oldStamp}__${newStamp}.md`);

  const d = diffNdjson({ oldFile, newFile, outJson, outMd });

  console.log(
    `✅ diff: added=${d.diff.added} removed=${d.diff.removed} changed=${d.diff.changed} ids_changed=${d.diff.ids_changed}`
  );
  console.log(`✅ diff json: ${outJson}`);
  console.log(`✅ diff md:   ${outMd}`);
}

function printHelp() {
  const h = `
tfstate-report

Usage:
  tfstate-report report [options]
  tfstate-report diff [options]
  tfstate-report baseline [options]

Report options:
  --dir <path>                 Terraform working dir (default: cwd)
  --snapshots <path>           Snapshots dir (default: ./snapshots)
  --offline true|false         If true, do not run terraform; use --state-in
  --state-in <state.json>      Input state JSON for offline mode
  --include-data true|false    Include data sources (default: false)
  --include-tags true|false    Include tags subset (default: true)

  --auto-diff-baseline true|false  If snapshots/resources.baseline.ndjson exists, diff it (default: true)
  --auto-diff-latest true|false    Diff previous snapshot to current snapshot (default: true)

Diff options:
  --old <resources.ndjson>
  --new <resources.ndjson>
  --latest true|false          Use newest two snapshot resources_*.ndjson (default: false)
  --snapshots <path>           Snapshots dir used by --latest (default: ./snapshots)
  --out-json <path>            Output JSON (default: snapshots/diff_<old>__<new>.json)
  --out-md <path>              Output MD (default: snapshots/diff_<old>__<new>.md)

Baseline options:
  --snapshots <path>           Snapshots dir (default: ./snapshots)
  --from latest|<file>         Default: latest snapshot in snapshots/
`.trim();
  console.log(h);
}

function main() {
  const args = parseArgs(process.argv);
  const cmd = args._[0] || "report";

  if (args.help || args.h || cmd === "help" || cmd === "--help") {
    printHelp();
    return;
  }

  if (cmd === "report") return commandReport(args);
  if (cmd === "diff") return commandDiff(args);
  if (cmd === "baseline") return commandBaseline(args);

  die(`unknown command: ${cmd}`);
}

main();

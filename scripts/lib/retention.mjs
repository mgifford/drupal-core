/**
 * Removes old installations made by `drupal-test.mjs run`, keeping the most
 * recently used (docs/testing/RUN.md, "Pruning old installations").
 *
 * Only an installation the runner can be shown to have made is touched: a
 * folder workspaces/installations/<source>/<commit>/ that is a Git worktree
 * at that commit and whose .ddev/config.yaml names the project
 * obs-<source>-<sha12>. DDEV projects are always named explicitly, so the
 * root site cannot be reached. Projects with that prefix elsewhere (in
 * other worktrees, say) are reported and left alone. Run records and
 * evidence are kept.
 */
import fs from 'node:fs';
import path from 'node:path';
import yaml from 'js-yaml';
import { newRunId } from '../../tests/playwright/lib/evidence/ids.mjs';
import { EXIT } from './exit-codes.mjs';
import { acquireRunLock, captureSync, ddevProjectName, readRunRecords } from './run.mjs';
import { SourceError } from './sources.mjs';

/** Owner decision of 2026-12-22. */
export const DEFAULT_KEEP = 7;

const realpath = (p) => {
  try {
    return fs.realpathSync(p);
  }
  catch {
    return path.resolve(p);
  }
};

const lastLine = (text) => String(text ?? '').trim().split('\n').filter(Boolean).pop()?.slice(0, 300) ?? '';

/**
 * Every folder under workspaces/installations/<source>/, with whether it
 * may be pruned and when a run last used it.
 */
export function findInstallations(root, sourceId, { store, capture = captureSync, records = readRunRecords(root, sourceId) }) {
  const base = path.join(root, 'workspaces', 'installations', sourceId);
  if (!fs.existsSync(base)) {
    return [];
  }
  const realBase = realpath(base);
  const realStore = realpath(store);
  const lastUsed = new Map();
  for (const r of records) {
    const rel = r.installation?.path;
    if (rel && (r.started_at ?? '') > (lastUsed.get(rel) ?? '')) {
      lastUsed.set(rel, r.started_at);
    }
  }
  return fs.readdirSync(base).filter((name) => !name.startsWith('.')).sort().map((name) => {
    const dir = path.join(base, name);
    const rel = path.relative(root, dir);
    const item = { commit: name, path: rel, dir, project: null, last_used: lastUsed.get(rel) ?? null, eligible: false, reason: null };
    const refuse = (reason) => ({ ...item, reason });
    // lstat: a link could lead to an installation of another checkout.
    const stat = fs.lstatSync(dir);
    if (stat.isSymbolicLink()) {
      return refuse('is a symbolic link');
    }
    if (!stat.isDirectory() || !/^[0-9a-f]{40}$/.test(name)) {
      return refuse('not named after a commit');
    }
    if (realpath(dir) !== path.join(realBase, name)) {
      return refuse('resolves outside the installations folder');
    }
    const project = ddevProjectName(sourceId, name);
    let config = null;
    try {
      config = yaml.load(fs.readFileSync(path.join(dir, '.ddev', 'config.yaml'), 'utf8'));
    }
    catch {
      // Handled below.
    }
    if (config?.name !== project) {
      return refuse(`.ddev/config.yaml does not name the project ${project}`);
    }
    const git = capture('git', ['-C', dir, 'rev-parse', '--path-format=absolute', 'HEAD', '--show-toplevel', '--git-common-dir']);
    if (git.error?.code === 'ENOENT') {
      throw new SourceError('git: command not found', EXIT.DEPENDENCY);
    }
    const [head, top, common] = git.stdout.trim().split('\n');
    if (git.code !== 0 || head !== name || realpath(top ?? '') !== realpath(dir)) {
      return refuse(`not a Git worktree at ${name.slice(0, 12)}`);
    }
    if (realpath(common ?? '') !== realStore) {
      return refuse(`a worktree of ${common}, not of the source store`);
    }
    if (!item.last_used) {
      // No run record names it: fall back to when its state last changed.
      const state = path.join(dir, '.observatory', 'state.json');
      item.last_used = fs.statSync(fs.existsSync(state) ? state : dir).mtime.toISOString();
    }
    return { ...item, project, eligible: true };
  });
}

/**
 * Which installations to keep and which to remove: the `keep` most
 * recently used stay. Also lists obs- projects registered with DDEV that
 * are not installations here, which are never touched.
 */
export function planPrune({ root, sourceId, installations, projects, keep = DEFAULT_KEEP }) {
  const eligible = installations.filter((i) => i.eligible)
    .sort((a, b) => b.last_used.localeCompare(a.last_used) || b.commit.localeCompare(a.commit));
  const here = new Set(installations.filter((i) => i.eligible).map((i) => realpath(i.dir)));
  const prefix = `obs-${sourceId}-`;
  return {
    keep: eligible.slice(0, keep),
    remove: eligible.slice(keep),
    skipped: installations.filter((i) => !i.eligible),
    other_projects: projects
      .filter((p) => p.name?.startsWith(prefix) && !here.has(realpath(p.approot ?? '')))
      .map((p) => ({ name: p.name, approot: p.approot, status: p.status ?? null })),
  };
}

/** Projects registered with DDEV: name, approot, status. */
export function ddevProjects(capture = captureSync) {
  const r = capture('ddev', ['list', '--json-output']);
  if (r.error?.code === 'ENOENT') {
    throw new SourceError('ddev: command not found', EXIT.DEPENDENCY);
  }
  if (r.code !== 0) {
    throw new SourceError(`listing DDEV projects failed: ${lastLine(r.stderr || r.stdout)}`, EXIT.INFRASTRUCTURE);
  }
  let raw;
  try {
    raw = JSON.parse(r.stdout).raw;
  }
  catch {
    // Handled below.
  }
  // Fail closed: an unreadable list would hide a project registered elsewhere.
  if (raw === null) {
    return [];
  }
  if (!Array.isArray(raw)) {
    throw new SourceError('listing DDEV projects returned unexpected output; nothing removed', EXIT.INFRASTRUCTURE);
  }
  return raw;
}

/**
 * Removes one installation: its DDEV project (containers, database volume,
 * registration), any volumes and built images left with its exact name,
 * then the folder and its Git worktree entry. Stops at the first failure,
 * so a folder is never removed while its database is still there.
 */
function removeInstallation(item, { store, projects, capture }) {
  const done = [];
  const fail = (what, r) => ({ ...item, removed: false, done, missing: r.error?.code === 'ENOENT', error: `${what} failed: ${r.error?.code === 'ENOENT' ? 'command not found' : lastLine(r.stderr || r.stdout) || `exit ${r.code}`}` });
  const registered = projects.find((p) => p.name === item.project);
  if (registered && realpath(registered.approot ?? '') !== realpath(item.dir)) {
    return { ...item, removed: false, done, error: `DDEV has ${item.project} registered at ${registered.approot}, not here; not touched` };
  }
  if (registered) {
    const r = capture('ddev', ['delete', '--omit-snapshot', '--yes', item.project], { timeoutMs: 300000 });
    if (r.code !== 0) {
      return fail(`ddev delete ${item.project}`, r);
    }
    done.push(`ddev delete ${item.project}`);
  }
  const volumes = capture('docker', ['volume', 'ls', '--format', '{{.Name}}']);
  if (volumes.code !== 0) {
    return fail('docker volume ls', volumes);
  }
  for (const volume of volumes.stdout.split('\n').filter((v) => v === `${item.project}-mariadb` || v === `${item.project}_project_mutagen`)) {
    const r = capture('docker', ['volume', 'rm', volume]);
    if (r.code !== 0) {
      return fail(`docker volume rm ${volume}`, r);
    }
    done.push(`docker volume rm ${volume}`);
  }
  const images = capture('docker', ['images', '--format', '{{.Repository}}:{{.Tag}}']);
  if (images.code !== 0) {
    return fail('docker images', images);
  }
  const built = new RegExp(`^ddev/ddev-[a-z0-9.-]+:v[0-9][0-9a-z.-]*-${item.project}-built$`);
  for (const image of images.stdout.split('\n').filter((i) => built.test(i))) {
    const r = capture('docker', ['rmi', image]);
    if (r.code !== 0) {
      return fail(`docker rmi ${image}`, r);
    }
    done.push(`docker rmi ${image}`);
  }
  const r = capture('git', ['--git-dir', store, 'worktree', 'remove', '--force', item.dir], { timeoutMs: 15 * 60000 });
  if (r.code !== 0) {
    return fail('removing the installation folder', r);
  }
  done.push(`git worktree remove ${item.path}`);
  return { ...item, removed: true, done, error: null };
}

/**
 * Lists, or with `yes` removes, the installations beyond the `keep` most
 * recently used. Removal holds the run lock, so no run can use a site
 * meanwhile. A list takes no lock, so it leaves a stale one for the next
 * run to report.
 */
export function pruneInstallations({ root, config, sourceId, keep = DEFAULT_KEEP, yes = false }, { capture = captureSync, lock = acquireRunLock } = {}) {
  if (!Number.isInteger(keep) || keep < 1) {
    throw new SourceError('--keep must be a whole number of at least 1', EXIT.CONFIG);
  }
  const store = config.sources[sourceId]?.directory ? path.resolve(root, config.sources[sourceId].directory) : null;
  if (!store) {
    throw new SourceError(`source "${sourceId}" has no store directory`, EXIT.CONFIG);
  }
  const held = yes ? lock(root, `prune-${newRunId()}`) : { replaced: null, release: () => {} };
  try {
    const projects = ddevProjects(capture);
    const plan = planPrune({ root, sourceId, installations: findInstallations(root, sourceId, { store, capture }), projects, keep });
    const result = { source: sourceId, keep_count: keep, dry_run: !yes, replaced_lock: held.replaced, ...plan, removed: [], failed: [] };
    if (yes) {
      for (const item of plan.remove) {
        const outcome = removeInstallation(item, { store, projects, capture });
        (outcome.removed ? result.removed : result.failed).push(outcome);
      }
    }
    result.exit_code = result.failed.some((f) => f.missing) ? EXIT.DEPENDENCY : result.failed.length ? EXIT.INFRASTRUCTURE : EXIT.OK;
    return result;
  }
  finally {
    held.release();
  }
}

/** Text for the result of pruneInstallations. */
export function formatPrune(result) {
  const lines = [`Installations of ${result.source}: keeping the ${result.keep_count} most recently used${result.dry_run ? ' (dry run: nothing removed; add --yes to remove)' : ''}.`];
  if (result.replaced_lock) {
    lines.push(`Replaced the lock of an earlier run whose process is gone (${result.replaced_lock.run_id ?? 'unknown run'}, pid ${result.replaced_lock.pid ?? 'unknown'}); that run was interrupted.`);
  }
  const row = (i) => `  ${i.commit.slice(0, 12)}  last used ${i.last_used}  ${i.path}`;
  lines.push(`Keep (${result.keep.length}):`, ...result.keep.map(row));
  lines.push(`${result.dry_run ? 'Would remove' : 'Remove'} (${result.remove.length}):`, ...result.remove.map(row));
  for (const item of result.removed) {
    lines.push(`Removed ${item.commit.slice(0, 12)}: ${item.done.join('; ')}`);
  }
  for (const item of result.failed) {
    lines.push(`Not removed ${item.commit.slice(0, 12)}: ${item.error}${item.done.length ? ` (done before the failure: ${item.done.join('; ')})` : ''}`);
  }
  for (const item of result.skipped) {
    lines.push(`Not touched ${item.path}: ${item.reason}`);
  }
  for (const p of result.other_projects) {
    lines.push(`Not touched: DDEV project ${p.name} at ${p.approot} is not an installation of this repository; remove it by hand if it is no longer needed.`);
  }
  return lines.join('\n');
}

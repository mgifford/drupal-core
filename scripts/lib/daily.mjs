/**
 * The daily Observatory run and its opt-in schedule (docs/testing/RUN.md,
 * "Daily run and schedule"). `daily` checks that Docker answers, runs the
 * full run against the branch tip (crawl and Lighthouse included), then
 * prunes old installations, writes the static report and, once the results
 * site exists, publishes the run to it. `schedule` writes a launchd agent file and a
 * cron line for the owner to install; it installs nothing (decision D5).
 */
import fs from 'node:fs';
import path from 'node:path';
import { EXIT } from './exit-codes.mjs';
import { captureSync, runObservatory } from './run.mjs';
import { writeReport } from './results-report.mjs';
import { publishResults, resultsSiteReady } from './results-site.mjs';
import { DEFAULT_KEEP, pruneInstallations } from './retention.mjs';
import { SourceError } from './sources.mjs';

/** Owner decision of 2026-12-22. */
export const DEFAULT_TIME = '06:00';
export const LAUNCHD_LABEL = 'local.drupal-main-observatory.daily';
const SYSTEM_PATH = ['/usr/bin', '/bin', '/usr/sbin', '/sbin'];

/** True when the Docker daemon answers within 30 seconds. */
export function dockerAnswers(capture = captureSync) {
  const r = capture('docker', ['info', '--format', '{{.ServerVersion}}'], { timeoutMs: 30000 });
  return { ok: r.code === 0 && r.stdout.trim() !== '', detail: r.error?.code === 'ENOENT' ? 'docker: command not found' : (r.stderr || r.stdout).trim().split('\n').pop()?.slice(0, 300) ?? '' };
}

/**
 * One daily run. The run's exit code wins; a prune failure only sets the
 * exit code when the run itself passed.
 */
export async function runDaily({ root, config, sourceId, keep = DEFAULT_KEEP }, { capture = captureSync, run = runObservatory, prune = pruneInstallations, report = writeReport, publish = publishResults, siteReady = resultsSiteReady } = {}) {
  const started_at = new Date().toISOString();
  const docker = dockerAnswers(capture);
  if (!docker.ok) {
    return { started_at, docker, record: null, prune: null, prune_error: null, report: null, report_error: null, publish: null, publish_error: null, exit_code: docker.detail.includes('command not found') ? EXIT.DEPENDENCY : EXIT.INFRASTRUCTURE };
  }
  const record = await run({ root, config, sourceId, ref: null, offline: false, since: null, crawl: true, lighthouse: true });
  let pruned = null;
  let prune_error = null;
  try {
    pruned = prune({ root, config, sourceId, keep, yes: true }, { capture });
  }
  catch (error) {
    if (!(error instanceof SourceError)) {
      throw error;
    }
    prune_error = { message: error.message, code: error.code };
  }
  // The static report of every run, this one included. A report that
  // cannot be written is shown, but never changes the exit code. A file
  // system error (it has a code) needs only its message; anything else may
  // be a bug, so its stack is kept to show where.
  let written = null;
  let report_error = null;
  try {
    written = report(root, sourceId);
  }
  catch (error) {
    report_error = { message: error.message, stack: typeof error.code === 'string' ? null : (error.stack ?? null) };
  }
  // Import the new run into the results site, if there is one. Like the
  // report, a failure is shown and never changes the exit code.
  let published = null;
  let publish_error = null;
  if (siteReady(root)) {
    try {
      published = await publish({ root, sourceId });
    }
    catch (error) {
      publish_error = { message: error.message, stack: typeof error.code === 'string' || error instanceof SourceError ? null : (error.stack ?? null) };
    }
  }
  const pruneCode = prune_error?.code ?? pruned?.exit_code ?? EXIT.OK;
  return { started_at, docker, record, prune: pruned, prune_error, report: written, report_error, publish: published, publish_error, exit_code: record.exit_code !== EXIT.OK ? record.exit_code : pruneCode };
}

/** Parses HH:MM (24-hour clock). */
export function parseTime(text) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(text ?? '');
  if (!m) {
    throw new SourceError(`--at must be a time such as 06:00 (got "${text}")`, EXIT.CONFIG);
  }
  return { hour: Number(m[1]), minute: Number(m[2]) };
}

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The PATH a scheduled job needs: the folders of node, ddev, docker and
 * git as found now, then the system folders. launchd and cron start jobs
 * with a minimal PATH that has none of the first four.
 */
export function schedulePath(found) {
  const dirs = [];
  for (const file of Object.values(found)) {
    const dir = file ? path.dirname(file) : null;
    if (dir && !dirs.includes(dir)) {
      dirs.push(dir);
    }
  }
  return [...dirs, ...SYSTEM_PATH.filter((d) => !dirs.includes(d))].join(':');
}

/** A launchd user agent that runs `daily` at hour:minute every day. */
export function launchAgentPlist({ root, nodePath, envPath, hour, minute, label = LAUNCHD_LABEL, sourceId = null }) {
  const args = [nodePath, path.join(root, 'scripts', 'drupal-test.mjs'), 'daily', ...(sourceId ? [sourceId] : [])];
  const log = path.join(root, 'workspaces', 'logs', 'daily.log');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${xml(label)}</string>
  <key>ProgramArguments</key>
  <array>
${args.map((a) => `    <string>${xml(a)}</string>`).join('\n')}
  </array>
  <key>WorkingDirectory</key>
  <string>${xml(root)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key>
    <string>${xml(envPath)}</string>
  </dict>
  <key>StartCalendarInterval</key>
  <dict>
    <key>Hour</key>
    <integer>${hour}</integer>
    <key>Minute</key>
    <integer>${minute}</integer>
  </dict>
  <key>RunAtLoad</key>
  <false/>
  <key>StandardOutPath</key>
  <string>${xml(log)}</string>
  <key>StandardErrorPath</key>
  <string>${xml(log)}</string>
</dict>
</plist>
`;
}

const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** The same job as one crontab line. cron reads an unescaped % as a newline, even in quotes. */
export function cronLine({ root, nodePath, envPath, hour, minute, sourceId = null }) {
  const log = path.join(root, 'workspaces', 'logs', 'daily.log');
  const command = `cd ${shellQuote(root)} && PATH=${shellQuote(envPath)} ${shellQuote(nodePath)} scripts/drupal-test.mjs daily${sourceId ? ` ${shellQuote(sourceId)}` : ''} >> ${shellQuote(log)} 2>&1`;
  return `${minute} ${hour} * * * ${command.replace(/%/g, '\\%')}`;
}

/**
 * Writes workspaces/schedule/<label>.plist and workspaces/logs/, and
 * returns the commands for the owner to install, check and remove the job.
 * Touches nothing outside workspaces/.
 */
export function writeSchedule({ root, nodePath, found, at = DEFAULT_TIME, sourceId = null, uid }) {
  const { hour, minute } = parseTime(at);
  const envPath = schedulePath(found);
  const missing = Object.entries(found).filter(([, file]) => !file).map(([name]) => name);
  const dir = path.join(root, 'workspaces', 'schedule');
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(path.join(root, 'workspaces', 'logs'), { recursive: true });
  const plist = path.join(dir, `${LAUNCHD_LABEL}.plist`);
  fs.writeFileSync(plist, launchAgentPlist({ root, nodePath, envPath, hour, minute, sourceId }));
  const agent = `~/Library/LaunchAgents/${LAUNCHD_LABEL}.plist`;
  return {
    at: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    plist,
    path: envPath,
    missing,
    install: [`cp ${shellQuote(plist)} ${agent}`, `launchctl bootstrap gui/${uid} ${agent}`],
    check: [`launchctl print gui/${uid}/${LAUNCHD_LABEL}`, `tail -n 40 ${shellQuote(path.join(root, 'workspaces', 'logs', 'daily.log'))}`],
    remove: [`launchctl bootout gui/${uid}/${LAUNCHD_LABEL}`, `rm ${agent}`],
    cron: cronLine({ root, nodePath, envPath, hour, minute, sourceId }),
  };
}

/** Text for the result of writeSchedule. */
export function formatSchedule(s) {
  return [
    `Wrote ${s.plist}: a launchd agent that runs \`daily\` at ${s.at} every day. Nothing is installed.`,
    ...(s.missing.length ? [`Not found on PATH now: ${s.missing.join(', ')}. The job will fail until it is; run \`schedule\` again after installing.`] : []),
    `PATH for the job: ${s.path}`,
    '',
    'To install it (macOS), run these. If an earlier version is installed, remove it first.',
    ...s.install.map((c) => `  ${c}`),
    'To check it:',
    ...s.check.map((c) => `  ${c}`),
    'To remove it:',
    ...s.remove.map((c) => `  ${c}`),
    '',
    'Or, with cron instead of launchd, add this line with `crontab -e`:',
    `  ${s.cron}`,
  ].join('\n');
}

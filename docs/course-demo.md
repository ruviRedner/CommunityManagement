# Isolated course demo

This runbook is for a trusted, single-user **Linux** workstation with Bash, Python 3,
MongoDB **8.0.17**, `mongosh`, Git and the pinned Node/npm already installed. It
creates a new local replica set; it is not a production deployment or an automated
E2E fixture. Do not execute these steps against an existing database. No real people,
production data, shared secrets or publicly exposed services belong in this demo.

Provisioning/rehearsal is an explicit operator action, not part of CI. The M11
implementation does not execute these commands. Rehearse before presenting; do not
install/download software during the presentation. A single-member replica set is
sufficient here but provides no high availability.

## 1. Prepare the checkout

Use a dedicated clean checkout of the approved `dev` commit, from the repository
root. Record `git rev-parse HEAD` with your rehearsal notes. Use `.nvmrc` through
your Node manager (`nvm use` if available), then:

```bash
(
  set -euo pipefail
  demo_node_version=$(node --version)
  demo_npm_version=$(npm --version)
  demo_expected_node=$(cat .nvmrc)
  test "$demo_node_version" = "v$demo_expected_node"
  test "$demo_npm_version" = '10.9.9'
  npm ci
)
```

Run the README Verification commands, including both full suites twice, before the
rehearsal. These tests create only their own databases; they do not populate the demo.
Do not reuse test database directories or connect the application to a test fixture.

Use an isolated workstation/network: the existing backend listener is not restricted
to loopback by application code. Do not expose port 3000 through a firewall, tunnel,
container port mapping, or public interface. The database below binds only loopback.

## 2. Create a fresh owned replica set (terminal A)

Start a dedicated Bash terminal at the repository root. The fail-fast shell exits on errors;
if it exits, preserve the printed resource identity and follow the recovery guidance. Keep it open; subsequent
blocks use its environment variables. Do not substitute paths, ports or URIs from
another environment. Stop if any command fails.

Create unique names and a fresh directory. Never reuse this directory for a second
rehearsal. These names are identifiers, not credentials:

```bash
set -euo pipefail
export DEMO_ROOT="$(mktemp -d /tmp/community-course-demo.XXXXXXXXXX)"
export DEMO_DB="demo_$(node -e 'process.stdout.write(require("node:crypto").randomBytes(12).toString("hex"))')"
export DEMO_RS="rs_${DEMO_DB}"
export DEMO_PORT=27027
printf 'Resource directory: %s\nDatabase: %s\nReplica set: %s\n' "$DEMO_ROOT" "$DEMO_DB" "$DEMO_RS"
```

Run this complete guarded block. It refuses occupied application/database ports,
starts a new process, verifies its command line, and checks MongoDB's own options
before initialization and collection/index creation. No external URI is accepted.
A local adversary with access to this user's files/processes is outside this demo
threat model; do not use a shared workstation.

```bash
bash <<'BASH'
set -euo pipefail
command -v mongod >/dev/null
command -v mongosh >/dev/null
mongod --version | head -n 1 | grep -Fx 'db version v8.0.17'
[[ "$DEMO_ROOT" == /tmp/community-course-demo.* && -d "$DEMO_ROOT" && ! -L "$DEMO_ROOT" ]]
[[ "$DEMO_DB" =~ ^demo_[0-9a-f]{24}$ && "$DEMO_RS" == "rs_${DEMO_DB}" && "$DEMO_PORT" == 27027 ]]
test -z "$(find "$DEMO_ROOT" -mindepth 1 -maxdepth 1 -print -quit)"
# Bind checks do not connect to any database. Strict startup still detects races.
node <<'JS'
const net = require('node:net');
(async () => {
  for (const port of [27027, 3000, 4200]) {
    await new Promise((resolve, reject) => {
      const s = net.createServer(); s.once('error', reject);
      s.listen(port, '127.0.0.1', () => s.close(resolve));
    });
  }
})().catch(() => { console.error('Required demo port unavailable; stop.'); process.exitCode = 1; });
JS
mkdir "$DEMO_ROOT/data"
printf '%s\n' "$DEMO_DB" "$DEMO_RS" > "$DEMO_ROOT/owner"
mongod --bind_ip 127.0.0.1 --port "$DEMO_PORT" --replSet "$DEMO_RS" \
  --dbpath "$DEMO_ROOT/data" --logpath "$DEMO_ROOT/mongod.log" \
  --pidfilepath "$DEMO_ROOT/mongod.pid" --fork
python3 <<'PY'
import os, shutil
from pathlib import Path
root = Path(os.environ['DEMO_ROOT'])
pid = int((root / 'mongod.pid').read_text())
if pid <= 0:
    raise SystemExit('Invalid owned process ID; stop')
args = Path(f'/proc/{pid}/cmdline').read_bytes().decode().split('\0')
executable = shutil.which('mongod')
if (not executable or not args or Path(args[0]).name != 'mongod' or
        Path(f'/proc/{pid}/exe').resolve(strict=True) != Path(executable).resolve(strict=True)):
    raise SystemExit('Unexpected executable; stop')
for key, value in [('--dbpath', str(root / 'data')), ('--port', '27027'),
                   ('--bind_ip', '127.0.0.1'), ('--replSet', os.environ['DEMO_RS'])]:
    if args.count(key) != 1:
        raise SystemExit('Missing or duplicate process argument; stop')
    position = args.index(key) + 1
    if position >= len(args) or args[position] != value:
        raise SystemExit('Unexpected process argument; stop')
PY
mongosh 'mongodb://127.0.0.1:27027/admin?directConnection=true&serverSelectionTimeoutMS=5000' --quiet --eval "$(cat <<'JS'
const root = process.env.DEMO_ROOT;
const name = process.env.DEMO_DB;
const rsName = process.env.DEMO_RS;
if (!/^demo_[0-9a-f]{24}$/.test(name) || rsName !== `rs_${name}`) throw Error('Invalid demo identity');
const admin = db.getSiblingDB('admin');
function assertOwned() {
  const opts = admin.runCommand({getCmdLineOpts: 1});
  if (opts.ok !== 1 || opts.parsed.storage.dbPath !== `${root}/data` ||
      opts.parsed.net.port !== 27027 || opts.parsed.net.bindIp !== '127.0.0.1' ||
      opts.parsed.replication.replSetName !== rsName) throw Error('Not the owned demo process');
}
assertOwned();
// Refuse a pre-existing replica configuration, even on this endpoint.
if (db.getSiblingDB('local').getCollection('system.replset').countDocuments({}) !== 0) throw Error('Already initialized; stop');
const initiated = admin.runCommand({replSetInitiate: {_id: rsName, members: [{_id: 0, host: '127.0.0.1:27027'}]}});
if (initiated.ok !== 1) throw Error('Initialization failed');
let ready = false;
for (let attempt = 0; attempt < 60; attempt++) {
  const hello = admin.runCommand({hello: 1});
  if (hello.setName === rsName && hello.isWritablePrimary === true && typeof hello.logicalSessionTimeoutMinutes === 'number') { ready = true; break; }
  sleep(500);
}
if (!ready) throw Error('Owned replica set did not become primary');
assertOwned();
const demo = db.getSiblingDB(name);
if (demo.getCollectionNames().length !== 0) throw Error('Demo database is not empty');
for (const collection of ['members', 'guests', 'charges', 'expenses', 'history']) {
  if (demo.createCollection(collection).ok !== 1) throw Error('Collection provisioning failed');
}
// Existing schema indexes only; MongoDB automatically supplies each _id index.
for (const keys of [{phone: 1}, {lastUsedAt: 1}, {lastUsedAt: -1}]) demo.guests.createIndex(keys);
for (const keys of [{payerType: 1}, {memberId: 1}, {guestId: 1}]) demo.charges.createIndex(keys);
for (const keys of [{action: 1}, {entityType: 1}, {entityId: 1}, {createdAt: -1}, {entityType: 1, entityId: 1}]) demo.history.createIndex(keys);
print('Owned empty demo database provisioned.');
JS
)"
printf 'Demo resource directory: %s\n' "$DEMO_ROOT"
BASH
```

If this block fails, do not proceed or rerun initialization. Diagnose local port/tool
availability, then use the guarded cleanup below for this directory and start with
fresh names. Do not replace the URI with a development/production endpoint. Avoid
copying MongoDB logs into presentation materials.

## 3. Configure authentication and start the backend (terminal A)

Before screen sharing, run the existing offline generator in a private interactive
terminal:

```bash
node tools/hash-admin-password.mjs
```

It hides passphrase input, accepts 12–128 characters, and prints a secret hash. Do
not redirect it, supply password arguments, pipe a password, log its output, or
commit the hash. Keep the passphrase in a private password manager. Copy the hash
only into the hidden prompt below; do not paste it as a shell command. Clear the
clipboard/terminal scrollback before presenting.

These process variables override server environment-file values and bind this run
to the newly created database. Do not source `.env` files: hashes contain literal
`$` characters. No usable credentials are supplied by this document.

```bash
[[ "$DEMO_ROOT" == /tmp/community-course-demo.* && -d "$DEMO_ROOT" && ! -L "$DEMO_ROOT" ]]
[[ "$DEMO_DB" =~ ^demo_[0-9a-f]{24}$ && "$DEMO_RS" == "rs_${DEMO_DB}" ]]
test "$(cat "$DEMO_ROOT/owner")" = "$(printf '%s\n%s' "$DEMO_DB" "$DEMO_RS")"
python3 <<'PYGUARD'
import os, shutil
from pathlib import Path
root = Path(os.environ['DEMO_ROOT'])
pid = int((root / 'mongod.pid').read_text())
if pid <= 0:
    raise SystemExit('Invalid owned process ID; stop')
args = Path(f'/proc/{pid}/cmdline').read_bytes().decode().split('\0')
executable = shutil.which('mongod')
if (not executable or not args or Path(args[0]).name != 'mongod' or
        Path(f'/proc/{pid}/exe').resolve(strict=True) != Path(executable).resolve(strict=True)):
    raise SystemExit('Unexpected executable; stop')
for key, value in [('--dbpath', str(root / 'data')), ('--port', '27027'),
                   ('--bind_ip', '127.0.0.1'), ('--replSet', os.environ['DEMO_RS'])]:
    if args.count(key) != 1:
        raise SystemExit('Missing or duplicate process argument; stop')
    position = args.index(key) + 1
    if position >= len(args) or args[position] != value:
        raise SystemExit('Unexpected process argument; stop')
PYGUARD
export NODE_ENV=development PORT=3000 APP_ORIGIN=http://localhost:4200
export AUTH_ALLOW_INSECURE_COOKIE=true ADMIN_USERNAME=course_admin
export MONGODB_URI="mongodb://127.0.0.1:27027/${DEMO_DB}?replicaSet=${DEMO_RS}"
unset TEST_MONGODB_URI
read -r -s -p 'Paste the generated administrator hash (hidden): ' ADMIN_PASSWORD_HASH
printf '\n'
export ADMIN_PASSWORD_HASH
# Keep this shell available for owned-resource cleanup after Ctrl+C or failure.
if ./node_modules/.bin/nx serve server; then
  printf 'Backend stopped.\n'
else
  printf 'Backend failed or was interrupted. Do not continue the demo; inspect its errors or clean up.\n' >&2
fi
```

Do not continue if startup fails. Invalid auth settings fail before connection;
unsupported topology is rejected without a nontransactional fallback. This local
HTTP cookie exception is prohibited in production. Do not print the environment.

## 4. Start the frontend (terminal B)

From the same checkout with the pinned Node selected:

```bash
export VITE_BASE_URL=http://localhost:3000/api
./node_modules/.bin/vite --config apps/client/vite.config.mts --host localhost --port 4200 --strictPort
```

This uses the existing Vite config with strict port selection. Open exactly
`http://localhost:4200`; do not mix `localhost` and `127.0.0.1` in browser/API URLs.
The database's loopback IP does not affect browser cookie hostname matching.

Verify the anonymous security boundary before login:

```bash
test "$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' http://localhost:3000/api/dashboard/summary)" = 401
curl --fail http://localhost:4200/ --output /dev/null
```

Log in using the administrator username and private passphrase. Never put cookies,
CSRF tokens or credentials into curl commands. A successful dashboard read after
login verifies the configured application/database path; the anonymous check alone
does not. Confirm empty totals and history before creating records.

## 5. Demonstrate the financial lifecycle

Use only the following synthetic records. Do not perform extra create/edit/delete
operations if you want exactly eleven history entries. Navigate through the app's
links; do not rely on direct deep-link reloads.

1. Create member `Synthetic Member`, phone `0501234567`.
2. Create member `Second Member`, phone `0501234568`.
3. Create member charges: `Member event` / 100.10 for Synthetic Member and
   `Pending event` / 25.35 for Second Member.
4. Through the existing guest charge drawer, create `Synthetic Guest`, phone
   `0501234569`, note `Synthetic visit`, charge `Guest event` / 50.20.
   Guest creation and charging are two requests, not one exactly-once operation.
5. Create `Expense A` / 20.15 and `Expense B` / 10.10, each with description
   `Synthetic supplies` and date 2026-01-02.
6. Mark Member event paid; visit dashboard/history and return through navigation.
7. Mark Guest event paid; again verify dashboard/history without reloading.
8. Delete Expense B using its confirmation dialog; verify list, dashboard and history.
9. Show the remaining pending charge and the members' open-debt display.
10. Log out and confirm protected data disappears; re-login if continuing.

| Checkpoint | Paid income | Open debts | Expenses | Balance | History rows |
| --- | ---: | ---: | ---: | ---: | ---: |
| Members only | 0 | 0 | 0 | 0 | 2 |
| Three charges and guest created | 0 | 175.65 | 0 | 0 | 6 |
| Expense A | 0 | 175.65 | 20.15 | -20.15 | 7 |
| Expense B | 0 | 175.65 | 30.25 | -30.25 | 8 |
| Member payment | 100.10 | 75.55 | 30.25 | 69.85 | 9 |
| Guest payment | 150.30 | 25.35 | 30.25 | 120.05 | 10 |
| Expense B deleted | 150.30 | 25.35 | 20.15 | 130.15 | 11 |

Final state: two members, one guest, three charges (two paid, one pending), one
expense, eleven history records. History contains two member creations, one guest
creation, three charge creations, two payments, two expense creations and one
expense deletion. Login/logout does not add business history. Original descriptions
remain intact. Labels may omit `.00`; compare monetary value, not invented rounding.

Explain payment retry/concurrency, auth/CSRF rejection, and transactional rollback
using the passing isolated regression results. Do not manually inject failures or
replay creation POSTs in the live presentation. The UI hides payment actions for
paid charges; HTTP retry behavior is covered by backend tests.

## 6. Recovery and presentation fallback

- Port conflict: stop; identify the owner without killing unrelated processes. Do
  not accept Vite's alternative port or substitute another MongoDB URI.
- Login failure: check exact origin/hostname, explicit development mode and the
  privately generated hash. Do not disable guards. Rate limits may require waiting.
- Failed logout: hiding protected frontend data does **not** prove server-side
  revocation. Restore connectivity, follow the UI notice, sign in again if needed,
  and retry logout. In the browser Network panel, verify the logout request succeeds
  with HTTP 204, then reload and verify the session check returns HTTP 401 and the
  login screen remains visible. A network error is not a 401. Re-login can replace
  the prior cookie; these checks confirm the current browser session is no longer
  accepted, not that every session on every device was revoked. Inspect only status
  codes locally: never expand/copy headers or bodies, export a HAR, or capture
  cookies/tokens in logs or screenshots. Do not claim successful revocation while
  connectivity prevents verification.
- Backend restart: sessions are in memory; sign in again. No financial mutation is
  automatically replayed. Do not claim logout cancels already authorized writes.
- Guest charge failure: preserve the acknowledged guest and use the UI recovery
  path. An ambiguous response may have committed; inspect lists/history before a
  new creation attempt. Never automatically delete a guest after failed charging.
- Uncertain dataset: stop the owned instance, keep its data until diagnosis, and
  provision a new instance/directory for another rehearsal. Do not erase arbitrary
  databases or claim a 500 always means rollback.
- Network/download outage: use a pre-rehearsed local checkout and installed binaries.
  Keep a synthetic recording/screenshots made without credentials as a clearly
  labeled fallback. A recording is not evidence the current live run passed.
- Test output: prefer the README trace-off commands. Never share authentication
  traces, browser profiles, environment files or database directories.

## 7. Stop and clean up only this demo

Stop Vite and `nx serve server` with Ctrl+C in their respective terminals. In terminal
A, clear the hash from the shell environment:

```bash
unset ADMIN_PASSWORD_HASH
```

Keep `DEMO_ROOT`, `DEMO_DB` and `DEMO_RS` until cleanup is complete. The block below
checks the ownership marker and exact live process arguments before invoking MongoDB's
local `--shutdown` for that data directory. It does not connect to any database and
never uses `killall`, `pkill`, `dropDatabase`, or recursive deletion. If identity is
uncertain or the shell variables were lost, stop and inspect manually; do not guess.

```bash
bash <<'BASH'
set -euo pipefail
[[ "$DEMO_ROOT" == /tmp/community-course-demo.* && -d "$DEMO_ROOT" && ! -L "$DEMO_ROOT" ]]
[[ "$DEMO_DB" =~ ^demo_[0-9a-f]{24}$ && "$DEMO_RS" == "rs_${DEMO_DB}" ]]
test "$(cat "$DEMO_ROOT/owner")" = "$(printf '%s\n%s' "$DEMO_DB" "$DEMO_RS")"
python3 <<'PY'
import os, shutil
from pathlib import Path
root = Path(os.environ['DEMO_ROOT'])
pid = int((root / 'mongod.pid').read_text())
if pid <= 0:
    raise SystemExit('Invalid owned process ID; stop')
args = Path(f'/proc/{pid}/cmdline').read_bytes().decode().split('\0')
executable = shutil.which('mongod')
if (not executable or not args or Path(args[0]).name != 'mongod' or
        Path(f'/proc/{pid}/exe').resolve(strict=True) != Path(executable).resolve(strict=True)):
    raise SystemExit('Unexpected executable; stop')
for key, value in [('--dbpath', str(root / 'data')), ('--port', '27027'),
                   ('--bind_ip', '127.0.0.1'), ('--replSet', os.environ['DEMO_RS'])]:
    if args.count(key) != 1:
        raise SystemExit('Missing or duplicate process argument; stop')
    position = args.index(key) + 1
    if position >= len(args) or args[position] != value:
        raise SystemExit('Unexpected process argument; stop')
PY
mongod --shutdown --dbpath "$DEMO_ROOT/data"
python3 <<'PY'
import os, time
from pathlib import Path
root = Path(os.environ['DEMO_ROOT'])
# mongod may remove its PID file during shutdown; look for the exact owned dbpath.
for attempt in range(50):
    live = False
    for cmd in Path('/proc').glob('[0-9]*/cmdline'):
        try: args = cmd.read_bytes().decode().split('\0')
        except (OSError, UnicodeError): continue
        if '--dbpath' in args and args[args.index('--dbpath') + 1] == str(root / 'data'): live = True
    if not live: break
    time.sleep(0.1)
else: raise SystemExit('Owned process still present; preserve directory')
print('Owned MongoDB stopped. Preserve or manually remove only this confirmed directory:', root)
PY
BASH
```

After successful shutdown verification, use your file manager to remove only the
printed `/tmp/community-course-demo.*` directory if no longer needed. Keeping it
for diagnosis is acceptable; do not publish it. If initialization failed before a
PID file was created, verify no process references the directory before removing
it manually. Never repurpose an old directory for the next rehearsal.

Real HTTPS/proxy behavior, production topology, backups, public exposure and
multi-replica authentication require the separate README deployment checklist and
explicit deployment approval. This demo does not establish production readiness.

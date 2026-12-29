"""One REISUN sales writer. The browser has no mounts or publication authority."""
import argparse
import contextlib
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
STATE = SITE / 'quotes'
TEMPLATE = ROOT / 'src/data/catalog/storefront-sales.json'
ORIGIN = 'https://www.reisun.cn'
SHOP = 'https://www.16688.com.cn/shop/S777854'
DAY = 86400
DIGEST = re.compile('[0-9a-f]{64}')


class Refused(Exception):
    pass


def require(ok, reason):
    if not ok:
        raise Refused(reason)


def instant(value):
    require(isinstance(value, str) and value.endswith('Z'), 'timestamp')
    return dt.datetime.fromisoformat(value[:-1] + '+00:00').timestamp()


def stamp(now):
    return dt.datetime.fromtimestamp(now, dt.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), sort_keys=True, allow_nan=False).encode()


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(path):
    require(not path.is_symlink() and path.is_file() and path.stat().st_size < 1024 * 1024, 'input')
    return json.loads(path.read_bytes())


def save(path, data, immutable=False):
    body = encode(data)
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as f:
        tmp = Path(f.name)
        try:
            f.write(body)
            f.flush()
            os.fsync(f.fileno())
        except BaseException:
            f.close()
            tmp.unlink(missing_ok=True)
            raise
    try:
        if immutable:
            if os.name == 'posix':
                tmp.chmod(0o400)
            try:
                os.link(tmp, path)
            except FileExistsError:
                require(not path.is_symlink() and path.read_bytes() == body, 'collision')
        else:
            os.replace(tmp, path)
        if os.name == 'posix':
            fd = os.open(path.parent, os.O_RDONLY | os.O_DIRECTORY)
            try:
                os.fsync(fd)
            finally:
                os.close(fd)
    finally:
        tmp.unlink(missing_ok=True)


@contextlib.contextmanager
def exclusive(path):
    import fcntl
    with os.fdopen(os.open(path, os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600), 'r+') as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise Refused('busy') from None
        yield


def prices(data):
    return {row['id']: row['priceMinor'] for row in data['items'] if row['availability'] == 'IN_STOCK'}


def validate(data, template, now, fresh=True):
    require(data.keys() == template.keys() and data['source'] == SHOP, 'source')
    start, end = instant(data['observedAt']), instant(data['validUntil'])
    require(start <= now and 0 < end - start <= DAY + 0.000001, 'clock')
    require(not fresh or now < end, 'expired')
    rows = data['items']
    require(isinstance(rows, list) and len(rows) == len(template['items']) > 0, 'incomplete')
    for row, trusted in zip(rows, template['items']):
        price, state = row['priceMinor'], row['availability']
        require(row == dict(trusted, priceMinor=price, availability=state), 'identity')
        require(state in ('IN_STOCK', 'OUT_OF_STOCK', 'UNKNOWN', 'DISCONTINUED'), 'stock')
        require((price is None and state != 'IN_STOCK') or (type(price) is int and 0 < price <= 100000000), 'amount')
    return end - now


def decision(live, candidate, template, now):
    remaining = validate(live, template, now, False)
    validate(candidate, template, now)
    require(instant(candidate['observedAt']) >= instant(live['observedAt']), 'out_of_order')
    if candidate['observedAt'] == live['observedAt']:
        require(candidate == live, 'duplicate')
        return 'unchanged'
    if remaining <= 0:
        return 'expired'
    if candidate['items'] != live['items'] or instant(candidate['validUntil']) < instant(live['validUntil']):
        return 'changed'
    return 'renew' if remaining <= 21600 else 'unchanged'


def withdraw(live, denied):
    # A negative observation cannot extend the remaining rows' lifetime.
    return dict(live, items=[dict(row, availability='OUT_OF_STOCK') if row['id'] in denied else row
                             for row in live['items']])


def batch_file(batch):
    require(DIGEST.fullmatch(batch), 'batch')
    return STATE / (batch + '.json')


def load(batch, now, fresh=True):
    path = batch_file(batch)
    data = read(path)
    require(digest(path.read_bytes()) == batch, 'corrupt')
    validate(data, read(TEMPLATE), now, fresh)
    return data


def active():
    link = os.readlink(SITE / 'current')
    require(re.fullmatch('releases/[a-zA-Z0-9._-]+', link) and '..' not in link, 'current')
    name = link.split('/')[1]
    manifest = read(SITE / 'manifests' / (name + '.json'))
    require(manifest['release'] == name and manifest['origin'] == ORIGIN, 'manifest')
    path = SITE / link / 'ai/quotes.json'
    index = None
    if 'ai/quotes.json' in manifest['files']:
        index = read(path)
        require(index['code'] == manifest['commit'] and digest(path.read_bytes()) == manifest['files']['ai/quotes.json']['sha256'], 'index')
    return name, manifest['commit'], index


def select_batch(expected, scheduled, now):
    name, code, current = active()
    if scheduled:
        require(name == os.environ['QUOTE_BASE'] and code == os.environ['EXPECTED_COMMIT'], 'conflict')
    batch = expected or (current and current['batch'])
    require(batch, 'initial_batch_required')
    candidate = load(batch, now)
    if current and current['batch'] != batch:
        old = load(current['batch'], now, False)
        if candidate['observedAt'] == old['observedAt']:
            removed = set(prices(old)) - set(prices(candidate))
            require(removed and candidate == withdraw(old, removed), 'unsafe_revision')
        else:
            require(decision(old, candidate, read(TEMPLATE), now) != 'unchanged', 'unchanged')
    elif scheduled:
        raise Refused('duplicate')
    return batch


def verify(root, batch, code):
    data = load(batch, time.time())
    index = read(root / 'ai/quotes.json')
    require(index['code'] == code and index['batch'] == batch and index['prices'] == prices(data)
            and index['validUntil'] == data['validUntil'] and index['observedAt'] == data['observedAt'], 'wrong_batch')
    if prices(data):
        require({'/ai/products', '/ai/tools/choose', '/ai/tools/compare'} <= set(index['pages']), 'missing_views')
    for route, sha in index['pages'].items():
        require(re.fullmatch(r'/ai(?:/[a-z0-9-]+)*', route), 'route')
        file = root / route[1:] / 'offers.json'
        require(digest(file.read_bytes()) == sha and read(file)['batch'] == batch, 'view_digest')
    require(instant(index['validUntil']) > time.time() + 30, 'expires_in_transit')


def command(args, **kwargs):
    return subprocess.check_output(args, cwd=ROOT, text=True, stderr=subprocess.DEVNULL, **kwargs).strip()


def acquire(image, live):
    require(re.fullmatch('sha256:[0-9a-f]{64}', image), 'reader')
    cmd = ['sudo', '-n', 'docker', 'run', '--rm', '--init', '--pull=never', '--read-only', '--cap-drop=ALL',
           '--security-opt=no-new-privileges', '--user', '1000:1000', '--memory=768m', '--cpus=1', '--pids-limit=160',
           '--tmpfs', '/tmp:rw,nosuid,nodev,size=256m', '--shm-size=128m', '-e', 'HOME=/tmp', '-i', image]
    try:
        res = subprocess.run(cmd, input=encode(live), cwd=ROOT, capture_output=True, timeout=110)
    except subprocess.TimeoutExpired:
        return {'status': 'network'}
    require(len(res.stdout) < 250000 and res.returncode in (0, 2), 'reader_failure')
    result = json.loads(res.stdout)
    require((res.returncode == 0) == bool(result.get('candidate')), 'reader_status')
    return result


class Direct(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def public(index, include_directory=True):
    for suffix in ('', '?batch=' + index['batch']):
        paths = [('/ai/quotes.json', None)]
        if include_directory and index['prices']:
            paths.append(('/ai/products/offers.json', index['pages']['/ai/products']))
        for path, expected in paths:
            # Identify our own public readback just like scripts/check_urls.py.
            req = urllib.request.Request(ORIGIN + path + suffix, headers={
                'User-Agent': 'REISUN-URL-Review/1.0', 'Accept-Encoding': 'identity',
            })
            with urllib.request.build_opener(Direct()).open(req, timeout=12) as response:
                body = response.read(1024 * 1024)
                require(response.status == 200 and (digest(body) == expected if expected else json.loads(body) == index), 'public_stale')


def publish(code, base, batch):
    env = dict(os.environ, EXPECTED_COMMIT=code, QUOTE_BASE=base, EXPECTED_BATCH=batch, GIT_OPTIONAL_LOCKS='0')
    subprocess.run(['bash', str(ROOT / 'deploy-reisun.sh'), 'quotes'], cwd=ROOT, env=env, check=True)
    name, actual, index = active()
    require(name != base and actual == code and index and index['batch'] == batch, 'not_activated')
    return name, index


def cycle(action, code, image, state):
    base, actual, index = active()
    auto = action == 'run'
    require(not auto or (actual == code and index), 'conflict')
    require(command(['git', 'rev-parse', 'HEAD']) == code and not command(['git', 'status', '--porcelain', '-uno']), 'code')
    require(command(['timedatectl', 'show', '-p', 'NTPSynchronized', '--value']) == 'yes', 'clock')
    template = read(TEMPLATE)
    live = load(index['batch'], time.time(), False) if index else template
    started = time.time()
    for delay in ([0, 120, 300, 600] if auto else [0]):
        if delay:
            time.sleep(delay)
        result = acquire(image, live)
        if result['status'] != 'network' or result.get('deniedIds'):
            break
    candidate = result.get('candidate')
    error = None
    if candidate:
        require(result['status'] in ('changed', 'renew', 'expired', 'unchanged', 'withdrawn'), 'reader_status')
        require(started - 2 <= instant(candidate['observedAt']) <= time.time(), 'observation')
        reason = decision(live, candidate, template, time.time())
        state['lastComplete'] = candidate['observedAt']
    else:
        error = result['status'] if result['status'] in ('unknown', 'incomplete', 'source', 'invalid', 'network') else 'source'
        denied = set(result.get('deniedIds') or []) & set(prices(live))
        require(auto and denied and instant(live['validUntil']) > time.time(), error)
        candidate = withdraw(live, denied)
        reason = 'withdraw'
    batch = digest(encode(candidate))
    state.update(reason=reason, count=result.get('count'), observedBatch=batch, version=code)
    require(active()[0] == base, 'conflict')
    if action == 'prepare' or (auto and reason != 'unchanged'):
        save(batch_file(batch), candidate, immutable=True)
        if auto:
            state['phase'] = 'publish'
            base, index = publish(code, base, batch)
            state['effectiveAt'] = stamp(time.time())
    if auto:
        if state.get('release') != base and reason == 'unchanged':
            state['effectiveAt'] = stamp((SITE / 'current').lstat().st_mtime)
        state.update(phase='readback', release=base, batch=index['batch'], validUntil=index['validUntil'],
                     sellable=len(index['prices']), remaining=int(instant(index['validUntil']) - time.time()))
        public(index)
    else:
        state.update(sellable=len(prices(candidate)), validUntil=candidate['validUntil'])
    if error:
        raise Refused(error)


def alarms(state, index, now, stale=False):
    issues = set()
    if not state.get('attempt') or now - instant(state['attempt']) > 3600:
        issues.add('heartbeat')
    if state.get('failures', 0) >= 2 or state.get('failure') in ('source', 'unknown', 'invalid', 'incomplete', 'clock'):
        issues.add('acquisition')
    if state.get('failure') and state.get('phase') == 'publish':
        issues.add('publish')
    if stale or (state.get('failure') and state.get('phase') == 'readback'):
        issues.add('public')
    if not index or instant(index['validUntil']) - now < 7200:
        issues.add('expiry')
    if not index or not index['prices']:
        issues.add('withdrawn')
    return sorted(issues)


def watch(state, monitor):
    now = time.time()
    release, code, index = active()
    stale = False
    if index and monitor:
        try:
            public(index, False)
        except (OSError, ValueError, Refused):
            stale = True
    report = dict(state, release=release, liveCode=code, checkedAt=stamp(now))
    report['next'] = command(['systemctl', 'show', 'reisun-quotes.timer', '-p', 'NextElapseUSecRealtime', '--value'])
    if index:
        seconds = int(instant(index['validUntil']) - now)
        report.update(batch=index['batch'], validUntil=index['validUntil'], remaining=seconds,
                      sellable=len(index['prices']) if seconds > 0 else 0)
    if monitor:
        issues = alarms(state, index, now, stale)
        log = STATE / 'alerts.json'
        previous = read(log) if log.exists() else []
        if issues != (previous[-1]['issues'] if previous else []):
            save(log, previous[-99:] + [{'at': stamp(now), 'issues': issues, 'state': 'alert' if issues else 'recovered'}])
        report['issues'] = issues
        save(STATE / 'monitor.json', report)
    else:
        report['monitor'] = read(STATE / 'monitor.json') if (STATE / 'monitor.json').exists() else None
    return report


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('action', choices=['prepare', 'dry-run', 'run', 'watch', 'status', 'select', 'verify'])
    parser.add_argument('--scheduled', action='store_true')
    parser.add_argument('--release')
    args = parser.parse_args()
    os.umask(0o077)
    require(not STATE.is_symlink() and STATE.resolve() == STATE, 'path')
    code = os.environ.get('EXPECTED_COMMIT', '')
    batch = os.environ.get('EXPECTED_BATCH', '')
    if args.action == 'select':
        print(select_batch(batch, args.scheduled, time.time()))
        return
    if args.action == 'verify':
        require(re.fullmatch('[a-zA-Z0-9_-]+', args.release), 'release')
        verify(SITE / 'releases' / args.release, batch, code)
        return
    if args.action != 'status':
        STATE.mkdir(mode=0o700, exist_ok=True)
    path = STATE / 'health.json'
    if args.action in ('watch', 'status'):
        report = watch(read(path) if path.exists() else {}, args.action == 'watch')
        print(json.dumps(report, sort_keys=True))
        return
    with exclusive(STATE / 'cycle.lock'):
        auto = args.action == 'run'
        state = read(path) if auto and path.exists() else {}
        state.update(attempt=stamp(time.time()), phase='reader', reason=None)
        if auto:
            save(path, state)
        try:
            cycle(args.action, code, os.environ['QUOTE_IMAGE'], state)
            state.update(failures=0, failure=None, phase='idle')
        except Exception as ex:
            state.update(failures=state.get('failures', 0) + 1,
                         failure=str(ex) if isinstance(ex, Refused) else type(ex).__name__)
            raise
        finally:
            if auto:
                save(path, state)
            print(json.dumps(state, sort_keys=True))


if __name__ == '__main__':
    try:
        main()
    except Exception as failure:
        print(str(failure) if isinstance(failure, Refused) else type(failure).__name__, file=sys.stderr)
        sys.exit(1)

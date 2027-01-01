"""Offline replay of retired V5.8 file invariants; every external boundary is disabled."""
import contextlib
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
STATE = None
TEMPLATE = ROOT / 'tests/fixtures/legacy/storefront-sales.json'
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


def disabled(*args, **kwargs):
    raise AssertionError('No external operations in offline replay')


active = acquire = command = public = disabled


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


def publish(code, base, batch):
    command('publish', code, base, batch)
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
            state['effectiveAt'] = stamp(time.time())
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

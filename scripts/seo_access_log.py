#!/usr/bin/env python3
"""Summarize local Nginx combined access logs without exporting request data."""

import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
import gzip
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
import zlib


ORIGIN = 'https://www.reisun.cn'
DAYS = (1, 7, 30)
MAX_LINE = 65536
MAX_MANIFEST = 16 * 1024 * 1024
LINE = re.compile(
    rb'[^ ]+ - [^ ]+ \[([^\]]+)\] "([^"]*)" ([1-5][0-9]{2}) (?:[0-9]+|-) "([^"]*)" "([^"]*)"'
)
REQUEST = re.compile(rb'(GET|HEAD|[A-Z]+) ([^ ]+) HTTP/[0-9]+(?:\.[0-9]+)?')
TIME = re.compile(rb'([0-9]{2})/([A-Z][a-z]{2})/([0-9]{4}):([0-9]{2}):([0-9]{2}):([0-9]{2}) ([+-])([0-9]{2})([0-9]{2})')
MONTH = {name: i for i, name in enumerate(b'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(), 1)}
BOT_NAMES = ('Googlebot', 'Bingbot', 'OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User',
             'ClaudeBot', 'PerplexityBot', 'Perplexity-User', 'Baiduspider', 'DuckDuckBot')
BOT_PATTERNS = {name: re.compile(rb'(?<![A-Za-z0-9_-])' + name.encode() + rb'(?![A-Za-z0-9_-])', re.I)
                for name in BOT_NAMES}
PRODUCT_LANDINGS = frozenset('/ai/' + slug for slug in (
    'chatgpt-plus', 'chatgpt-plus-ph', 'chatgpt-plus-us', 'chatgpt-pro-100', 'chatgpt-pro-200', 'chatgpt-pro-500',
    'chatgpt-go', 'codex-credits', 'gemini-pro', 'gemini-ultra', 'chatgpt-plus-renew', 'chatgpt-price',
))
INTERNAL_DOMAINS = {'www.reisun.cn', 'reisun.cn'}
DEFAULT_DOMAINS = {'www.google.com', 'google.com', 'www.bing.com', 'bing.com', 'www.baidu.com', 'baidu.com',
                   'chatgpt.com', 'chat.openai.com', 'www.perplexity.ai', 'perplexity.ai', 'claude.ai',
                   'www.doubao.com', 'www.kimi.com', 'chat.deepseek.com', 'yuanbao.tencent.com', 'gemini.google.com',
                   'duckduckgo.com'}
DNS_NAME = re.compile(r'(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}')


class PrivateParser(argparse.ArgumentParser):
    def error(self, message):
        self.exit(2, 'Invalid arguments; use --help.\n')


def release_paths(path):
    with path.open('rb') as stream:
        raw = stream.read(MAX_MANIFEST + 1)
    if len(raw) > MAX_MANIFEST:
        raise ValueError()
    manifest = json.loads(raw)
    if not isinstance(manifest, dict) or manifest.get('schema_version') != 1 or manifest.get('origin') != ORIGIN:
        raise ValueError()
    urls = manifest.get('indexable_urls')
    if not isinstance(urls, list) or len(urls) > 20000 or f'{ORIGIN}/' not in urls:
        raise ValueError()
    paths = set()
    for url in urls:
        if not isinstance(url, str) or not url.startswith(f'{ORIGIN}/') or not re.fullmatch(r'[!-~]+', url):
            raise ValueError()
        route = url[len(ORIGIN):]
        if re.search(r'[?#\\]|//|(?:^|/)\.{1,2}(?:/|$)', route) or route in paths:
            raise ValueError()
        paths.add(route)
    return paths


def log_lines(paths):
    for path in paths:
        if not path.is_file():
            raise OSError()
        opener = gzip.open if path.suffix.lower() == '.gz' else open
        with opener(path, 'rb') as stream:
            while line := stream.readline(MAX_LINE + 1):
                if len(line) <= MAX_LINE:
                    yield line.rstrip(b'\r\n')
                    continue
                while line and not line.endswith(b'\n'):
                    line = stream.readline(MAX_LINE + 1)
                yield b''


def timestamp(value):
    matched = TIME.fullmatch(value)
    if not matched:
        raise ValueError()
    day, month, year, hour, minute, second, sign, tz_hour, tz_minute = matched.groups()
    if int(tz_minute) >= 60:
        raise ValueError()
    offset = timedelta(hours=int(tz_hour), minutes=int(tz_minute))
    return datetime(int(year), MONTH[month], int(day), int(hour), int(minute), int(second),
                    tzinfo=timezone(offset if sign == b'+' else -offset)).astimezone(timezone.utc)


def referrer_host(value):
    if not re.fullmatch(rb'[!-~]+', value) or b'\\' in value:
        return None
    try:
        url = urlsplit(value.decode('ascii'))
        if url.scheme in ('http', 'https') and url.username is None and url.password is None:
            _ = url.port  # Reject malformed explicit ports.
            host = url.hostname or ''
            if len(host) <= 253 and DNS_NAME.fullmatch(host):
                return host
    except ValueError:
        pass
    return None


def window():
    return {
        'total_requests': 0,
        'status_counts': dict.fromkeys(('200', '301', '404', '5xx', 'other'), 0),
        'bot_suspects': {name: {'requests': 0, 'public_pages': Counter(), 'other_paths': 0} for name in BOT_NAMES},
        'product_page_requests': Counter(), 'guide_page_requests': Counter(), 'referrer_domains': Counter(),
        'internal_referrers': 0, 'missing_referrers': 0, 'other_referrers': 0,
    }


def summarize(paths, public_paths, allowed_domains, as_of):
    windows = {f'{days}d': window() for days in DAYS}
    starts = [(as_of - timedelta(days=days), windows[f'{days}d']) for days in DAYS]
    report = {'as_of_utc': as_of.isoformat(), 'bot_identity_verification': 'not_performed',
              'malformed_lines': 0, 'future_lines': 0, 'windows': windows}
    for line in log_lines(paths):
        matched = LINE.fullmatch(line)
        if not matched:
            report['malformed_lines'] += 1
            continue
        raw_time, raw_request, status, raw_referrer, agent = matched.groups()
        try:
            seen = timestamp(raw_time)
        except (ValueError, KeyError, OverflowError):
            report['malformed_lines'] += 1
            continue
        if seen > as_of:
            report['future_lines'] += 1
            continue
        if seen < starts[-1][0]:
            continue

        request = REQUEST.fullmatch(raw_request)
        method, route = None, None
        if request:
            method, target = request.groups()
            path = target.partition(b'?')[0].decode('ascii', errors='replace')
            if path in public_paths:
                route = path
            elif path.endswith('/') and path[:-1] in public_paths:
                route = path[:-1]
        bot = next((name for name, pattern in BOT_PATTERNS.items() if pattern.search(agent)), None)
        referrer = referrer_host(raw_referrer)
        status_key = status.decode() if status in (b'200', b'301', b'404') else ('5xx' if status.startswith(b'5') else 'other')
        for start, counts in starts:
            if seen < start:
                continue
            counts['total_requests'] += 1
            counts['status_counts'][status_key] += 1
            if bot:
                suspect = counts['bot_suspects'][bot]
                suspect['requests'] += 1
                if route:
                    suspect['public_pages'][route] += 1
                else:
                    suspect['other_paths'] += 1
            if route and method == b'GET' and status == b'200':
                if route in PRODUCT_LANDINGS or route == '/ai/products' or route.startswith('/ai/products/'):
                    counts['product_page_requests'][route] += 1
                elif route.startswith('/ai/guides/'):
                    counts['guide_page_requests'][route] += 1
            if referrer in INTERNAL_DOMAINS:
                counts['internal_referrers'] += 1
            elif referrer in allowed_domains:
                counts['referrer_domains'][referrer] += 1
            elif raw_referrer in (b'-', b''):
                counts['missing_referrers'] += 1
            else:
                counts['other_referrers'] += 1
    return report


def main():
    parser = PrivateParser(description=__doc__)
    parser.add_argument('--manifest', type=Path, required=True, help='Trusted static release manifest JSON')
    parser.add_argument('--as-of', help='ISO 8601 reference time with offset (default: now UTC)')
    parser.add_argument('--referrer-domain', action='append', default=[], help='Exact approved external host; repeatable')
    parser.add_argument('logs', type=Path, nargs='+', help='Non-overlapping combined access log files, plain or .gz')
    args = parser.parse_args()
    allowed = set(DEFAULT_DOMAINS)
    try:
        as_of = datetime.fromisoformat(args.as_of.replace('Z', '+00:00')) if args.as_of else datetime.now(timezone.utc)
        if as_of.tzinfo is None:
            raise ValueError()
        as_of = as_of.astimezone(timezone.utc)
        as_of - timedelta(days=30)
        if len(args.referrer_domain) > 100:
            raise ValueError()
        for host in args.referrer_domain:
            host = host.lower()
            if len(host) > 253 or not DNS_NAME.fullmatch(host):
                raise ValueError()
            allowed.add(host)
    except (ValueError, OverflowError):
        parser.error('invalid options')
    try:
        public_paths = release_paths(args.manifest)
    except (OSError, ValueError, RecursionError):
        print('Expected a trusted local production release manifest.', file=sys.stderr)
        return 2
    try:
        report = summarize(args.logs, public_paths, allowed, as_of)
    except (OSError, EOFError, zlib.error):
        print('Could not read all specified access logs.', file=sys.stderr)
        return 2
    print(json.dumps(report, sort_keys=True, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())

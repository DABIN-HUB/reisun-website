#!/usr/bin/env python3
"""Offline aggregates for pre-sanitized JSONL; never reads live Nginx logs."""
import argparse
import datetime as dt
import json
import re
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit

ROUTE = re.compile(r'^/(?:[a-z0-9-]+(?:/[a-z0-9-]+)*)?$')
DOMAIN = re.compile(r'^(?:[a-z0-9][a-z0-9-]{0,62}\.)+[a-z]{2,63}$')
BOT = {'googlebot', 'bingbot', 'oai-searchbot', 'gptbot', 'chatgpt-user', 'claude-searchbot', 'perplexitybot', 'baiduspider', 'other', 'none'}
CHANNELS = ('萌测', '比比价', 'PriceMemo', 'PriceAI.cc')


def report(day, input_path, channel_path, pages):
    start = day - dt.timedelta(days=6)
    counter = Counter()
    ignored = 0
    if input_path:
        with input_path.open(encoding='utf-8') as handle:
            for line in handle:
                try:
                    row = json.loads(line)
                    if set(row) != {'date', 'path', 'status', 'referrerDomain', 'crawler', 'identity'}:
                        raise ValueError('not a sanitized record')
                    date = dt.date.fromisoformat(row['date'])
                    path, status, domain, bot, identity = (row[k] for k in ('path', 'status', 'referrerDomain', 'crawler', 'identity'))
                    if not ROUTE.fullmatch(path) or len(path) > 200 or not any(path == p for p in pages):
                        raise ValueError('not a declared route')
                    if type(status) is not int or not 100 <= status <= 599 or (domain is not None and not DOMAIN.fullmatch(domain)) or bot not in BOT or identity not in {'verified', 'ua_only', 'unknown'}:
                        raise ValueError('invalid dimensions')
                    if start <= date <= day:
                        counter[(date.isoformat(), path, status, domain or '', bot, identity)] += 1
                except (ValueError, TypeError, KeyError, AttributeError):
                    ignored += 1
    channels = {name: dict(submitted=None, public=None, searchHit=None, visits=None) for name in CHANNELS}
    if channel_path:
        for row in json.loads(channel_path.read_text(encoding='utf-8')):
            name = row['name']
            if name not in channels:
                raise ValueError('unknown channel')
            for key in ('submissionUrl', 'targetUrl', 'publicUrl'):
                if row.get(key):
                    url = urlsplit(row[key])
                    if url.scheme != 'https' or not url.hostname or url.username or url.password:
                        raise ValueError('invalid channel URL')
            visits = row.get('visits')
            if visits is not None and (type(visits) is not int or visits < 0):
                raise ValueError('invalid confirmed visits')
            channels[name] = dict(submitted=True if row.get('submittedAt') else None,
                                  public=True if row.get('publicUrl') and row.get('lastCheckedAt') else None,
                                  searchHit=True if row.get('searchEvidence') else None, visits=visits)
    return {'start': start.isoformat(), 'end': day.isoformat(), 'channels': channels,
            'logCoverage': 'provided' if input_path else 'missing', 'ignoredRecords': ignored,
            'requests': [dict(zip(('date', 'path', 'status', 'referrerDomain', 'crawler', 'identity', 'count'), (*key, count))) for key, count in sorted(counter.items())],
            'outboundClicks': None, 'verifiedOrders': None,
            'note': '浏览量不等于出站或订单；没有合规点击端点及平台回执。'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--end', required=True, type=dt.date.fromisoformat, help='北京时间结束日期，含当天')
    parser.add_argument('--sanitized-log', type=Path)
    parser.add_argument('--channels', type=Path, help='私有目录中的 JSON 台账')
    parser.add_argument('--index-plan', type=Path, help='构件的 ai-index.json，用于限定报告路径')
    args = parser.parse_args()
    pages = {'/', '/services', '/solutions', '/blog', '/ai', '/ai/products', '/ai/guides', '/ai/tools/choose', '/ai/tools/cost', '/ai/tools/compare', '/404'}
    if args.index_plan:
        pages.update(json.loads(args.index_plan.read_text(encoding='utf-8')))
    print(json.dumps(report(args.end, args.sanitized_log, args.channels, pages), ensure_ascii=True, indent=2))


if __name__ == '__main__':
    main()

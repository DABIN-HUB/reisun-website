"""Read-only REISUN production URL review. Python 3.9+, no credentials or submissions."""
import argparse
import json
import re
import sys
import time
import xml.etree.ElementTree as ET
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import cached_property, lru_cache
from html.parser import HTMLParser
from http.client import HTTPException
from pathlib import Path
from typing import Optional
from urllib.error import HTTPError
from urllib.parse import unquote, urldefrag, urlencode, urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener, getproxies

WWW = 'https://www.reisun.cn'
ROOT = WWW + '/'
MAP = WWW + '/sitemap-index.xml'
FEED = WWW + '/rss.xml'
MISSING = WWW + '/reisun-url-review-not-found-v58'
US = '/ai/chatgpt-plus-us'
ARRIVAL = '/ai/guides/arrival-support'
SKU = '/ai/chatgpt-plus?sku=plus-us-ios'
# Only the actual public directory links, never arbitrary filter or tracking queries.
DIRECTORY_FILTERS = {
    urlencode({'platform': '其他平台'}), 'tier=gro-plus', 'tier=gro-premium',
    'category=codex', 'category=go', 'category=gro', 'category=ph-plus', 'category=ph-pro100',
    'category=ph-pro200', 'category=pro100', 'category=pro500', 'category=us-plus', 'category=us-pro100',
}
GSC = {'https://reisun.cn/': 'redirect', 'http://reisun.cn' + US: 'redirect',
       'http://reisun.cn/ai/guides': 'redirect', 'http://reisun.cn' + ARRIVAL: 'old_http_example',
       WWW + '/ai/about': 'crawled_not_indexed'}
REDIRECT = {301, 302, 303, 307, 308}
XML = {'application/xml', 'application/rss+xml', 'text/xml'}
LIMIT = 2 * 1024 * 1024


def allowed(url):
    """Only public routes and deliberate business queries. No ports, credentials or tokens."""
    try:
        p = urlsplit(url)
        return (p.scheme in ('http', 'https') and p.netloc in ('reisun.cn', 'www.reisun.cn')
                and re.fullmatch(r'/[a-zA-Z0-9_./-]{0,240}', p.path) and '//' not in p.path
                and not p.path.lower().endswith(('/quotes.json', '/offers.json'))
                and '..' not in p.path and not p.fragment and not re.search(r'\s', url)
                and (not p.query or re.fullmatch(r'sku=[a-z0-9-]{1,48}', p.query)
                     or (p.path == '/ai/products' and p.query in DIRECTORY_FILTERS)))
    except ValueError:
        return False


def primary(url):
    return allowed(url) and url.startswith(ROOT) and '?' not in url


def directives(value):
    return sorted(set(re.findall(r'\b(?:noindex|none|index|nofollow|follow)\b', value.lower())))


class Page(HTMLParser):
    def __init__(self, data):
        super().__init__()
        self.canonical, self.og, self.robots, self.links = [], [], [], []
        self.ids = set()
        self.capture = self.heading = ''
        self.invalid_ld = False
        self.feed(data.decode('utf-8', 'replace'))
        self.close()

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        if a.get('id'):
            self.ids.add(a['id'])
        if tag == 'meta':
            if a.get('name', '').lower() in ('robots', 'googlebot', 'bingbot', 'baiduspider'):
                self.robots.extend(directives(a.get('content', '')))
            if a.get('property') == 'og:url':
                self.og.append(a.get('content', ''))
        if tag == 'link' and 'canonical' in a.get('rel', '').lower().split():
            self.canonical.append(a.get('href', ''))
        if tag == 'a' or (tag == 'link' and a.get('rel') in ('prev', 'next', 'alternate', 'sitemap')):
            if a.get('href'):
                self.links.append((tag, a['href']))
        if tag in ('title', 'h1') or (tag == 'script' and a.get('type') == 'application/ld+json'):
            self.capture = tag

    def handle_endtag(self, tag):
        if self.capture == tag:
            self.capture = ''

    def handle_data(self, data):
        if self.capture == 'script':
            try:
                self.structured(json.loads(data))
            except (ValueError, RecursionError):
                self.invalid_ld = True
        elif self.capture:
            self.heading += data + ' '

    def structured(self, value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key in ('url', '@id', 'item', 'mainEntityOfPage', 'contentUrl') and isinstance(child, str):
                    self.links.append(('jsonld', child))
                else:
                    self.structured(child)
        elif isinstance(value, list):
            for child in value:
                self.structured(child)


@dataclass
class Reply:
    status: Optional[int]
    body: bytes = b''
    location: str = ''
    mime: str = 'text/html'
    robots: str = ''
    error: str = ''
    edge: bool = False
    retry_from: Optional[dict] = None

    @cached_property
    def page(self):
        return Page(self.body)


class Manual(HTTPRedirectHandler):
    # Do not let urllib resolve, rewrite or open Location, including non-HTTP schemes.
    def http_error_302(self, req, fp, code, msg, headers):
        return fp

    http_error_301 = http_error_303 = http_error_307 = http_error_308 = http_error_302


def transport(mode):
    origin = mode == 'origin'
    opener = build_opener(Manual(), *([ProxyHandler({})] if origin else []))

    def once(method, url):
        if method not in ('GET', 'HEAD') or not allowed(url) or (origin and not url.startswith(ROOT)):
            return Reply(None, error='scope')
        headers = {'User-Agent': 'REISUN-URL-Review/1.0 (+https://www.reisun.cn/)'}
        endpoint = url
        if origin:
            endpoint = 'http://127.0.0.1:8888' + url[len(WWW):]
            headers['Host'] = 'www.reisun.cn'
        reply = Reply(None)
        try:
            try:
                response = opener.open(Request(endpoint, headers=headers, method=method), timeout=12)
            except HTTPError as exc:
                response = exc
            with response:
                h = response.headers
                reply = Reply(response.code, location=h.get('Location', ''), mime=h.get_content_type(),
                              robots=','.join(h.get_all('X-Robots-Tag', [])), edge='cf-ray' in h)
                if len(h.get_all('Location', [])) > 1:
                    reply.error = 'ambiguous_location'
                if method == 'GET' and response.code in (200, 404):
                    reply.body = response.read(LIMIT + 1)
                    if len(reply.body) > LIMIT or (h.get('Content-Length') and int(h['Content-Length']) != len(reply.body)):
                        reply.error = 'body_length'
        except (OSError, ValueError, HTTPException) as exc:
            reply.error = type(exc).__name__
        return reply

    @lru_cache(maxsize=1024)
    def request(method, url):
        reply = once(method, url)
        if not origin and (reply.status in (502, 503, 504) or reply.error in ('TimeoutError', 'URLError', 'RemoteDisconnected')):
            time.sleep(1)
            retry = once(method, url)
            retry.retry_from = dict(status=reply.status, error=reply.error, cf_ray_present=reply.edge)
            return retry
        return reply
    return request


def trace(request, method, url, origin, errors):
    chain, seen = [], set()
    while True:
        if not allowed(url) or (origin and not url.startswith(ROOT)):
            errors.add('origin_scope' if origin else 'scope')
            break
        if url in seen:
            errors.add('loop')
            break
        seen.add(url)
        result = request(method, url)
        hop = dict(url=url, status=result.status, cf_ray_present=result.edge, x_robots=directives(result.robots))
        chain.append(hop)
        if result.retry_from:
            hop['retry_from'] = result.retry_from
        if result.error:
            hop['error'] = result.error
            errors.add(result.error)
            break
        if result.status not in REDIRECT:
            return chain, url, result
        hop['location'] = '[blocked]'
        if result.status not in (301, 308):
            errors.add('temporary_redirect')
        try:
            target = urljoin(url, result.location)
            if not result.location or not allowed(target) or '\\' in result.location:
                raise ValueError
        except ValueError:
            errors.add('unsafe_location')
            break
        hop['location'] = result.location
        if url.startswith('https:') and target.startswith('http:'):
            errors.add('downgrade')
            break
        if urlsplit(target).query != urlsplit(url).query:
            errors.add('query_changed')
        if len(chain) > 5:
            errors.add('hop_limit')
            break
        url = target
    return chain, None, None


def xml_root(reply):
    if reply.error or reply.status != 200 or reply.mime not in XML or b'<!DOCTYPE' in reply.body.upper():
        raise ValueError('invalid_xml')
    try:
        return ET.fromstring(reply.body.decode('utf-8'))
    except (ET.ParseError, UnicodeError) as exc:
        raise ValueError('invalid_xml') from exc


def rss(reply):
    root = xml_root(reply)
    channel = root.find('channel')
    if root.tag != 'rss' or channel is None or channel.findtext('link') not in (WWW, ROOT):
        raise ValueError('rss_channel')
    if [l.get('href') for l in channel.findall('{http://www.w3.org/2005/Atom}link') if l.get('rel') == 'self'] != [FEED]:
        raise ValueError('rss_self')
    articles = set()
    for item in channel.findall('item'):
        link = item.findtext('link', '')
        if (not primary(link) or not link.startswith(WWW + '/blog/') or link in articles
                or item.findtext('guid') != link or len(item.findall('guid')) != 1):
            raise ValueError('rss_guid')
        articles.add(link)
    if not articles:
        raise ValueError('rss_empty')
    return articles


def sitemap(request, maps=None):
    maps = set() if maps is None else maps
    pending, urls = [MAP], set()
    while pending:
        url = pending.pop()
        if url in maps or len(maps) >= 10:
            raise ValueError('sitemap_loop')
        maps.add(url)
        root = xml_root(request('GET', url))
        is_index = root.tag.split('}')[-1] == 'sitemapindex'
        if not len(root) or (not is_index and root.tag.split('}')[-1] != 'urlset'):
            raise ValueError('sitemap_empty_or_invalid')
        for entry in root:
            loc = entry.findtext('{*}loc', '')
            if (not primary(loc) or len(entry.findall('{*}loc')) != 1
                    or entry.tag.split('}')[-1] != ('sitemap' if is_index else 'url')):
                raise ValueError('sitemap_scope')
            if is_index:
                pending.append(loc)
            elif loc in urls or (loc != ROOT and loc.endswith('/')) or loc.endswith('/index.html'):
                raise ValueError('sitemap_duplicate_or_alias')
            else:
                urls.add(loc)
    return urls


def check(request, start, expected, *, kind='html', index=None, fragments=(), origin=False, variant=False):
    errors, warnings = set(), []
    get, final, reply = trace(request, 'GET', start, origin, errors)
    head, _, _ = trace(request, 'HEAD', start, origin, errors)
    row = dict(source=start, expected=expected, kind=kind, get=get, head=head, final=final,
               index_permission=index, gsc_example=GSC.get(start), google_canonical=None, last_crawl=None)
    if [(x['url'], x['status'], x.get('location')) for x in get] != [(x['url'], x['status'], x.get('location')) for x in head]:
        errors.add('head_differs')
    if len(get) > 2:
        warnings.append('multiple_hops')
    if start == expected and get and get[0]['status'] in REDIRECT:
        errors.add('direct_redirect')
    if reply:
        row['mime'] = reply.mime
        if reply.status != (404 if kind == 'missing' else 200):
            errors.add('wrong_status')
        if final != expected and not (variant and final == start and len(get) == 1):
            errors.add('wrong_target')
        if kind == 'rss':
            try:
                row['articles'] = sorted(rss(reply))
            except ValueError as exc:
                errors.add(str(exc))
        if kind == 'html' and reply.status == 200:
            page = reply.page
            canon = expected.split('?')[0]
            row['canonical'] = [v if primary(v) else '[invalid]' for v in page.canonical]
            row['meta_robots'] = page.robots
            if reply.mime != 'text/html' or not page.heading.strip() or re.search(r'\b404\b|not found|页面未找到|页面不存在', page.heading, re.I):
                errors.add('soft_404')
            if page.canonical != [canon]:
                errors.add('canonical_mismatch')
            for link in page.canonical:
                if primary(link) and link != final:
                    target = request('GET', link)
                    if target.status in REDIRECT:
                        errors.add('canonical_redirect')
                    elif target.status != 200 or target.error:
                        errors.add('canonical_unavailable')
            if page.og != [canon]:
                errors.add('og_mismatch')
            if page.invalid_ld:
                errors.add('invalid_jsonld')
            if index and {'noindex', 'none'}.intersection(page.robots + get[-1]['x_robots'] + head[-1]['x_robots']):
                errors.add('noindex')
            if index and 'index' not in page.robots:
                errors.add('missing_index')
            if index is False and not {'noindex', 'none'}.intersection(page.robots):
                errors.add('missing_noindex')
            row['missing_fragments'] = sorted(set(fragments) - page.ids)
            if row['missing_fragments']:
                errors.add('broken_fragment')
    row.update(errors=sorted(errors), warnings=warnings, verdict='fail' if errors else 'review' if warnings else 'pass')
    return row


def discover(pages, documents):
    refs, fragments, errors = defaultdict(set), defaultdict(set), set()
    sources = {url: page.links for url, page in pages.items()}
    for url, text in documents.items():
        sources[url] = [('llms', link) for link in re.findall(r'\]\(([^)]+)\)', text)]
        if not sources[url]:
            errors.add('empty_llms: ' + url)
    for source, links in sources.items():
        for label, link in links:
            try:
                url, fragment = urldefrag(urljoin(source, link))
                if urlsplit(url).hostname not in ('reisun.cn', 'www.reisun.cn'):
                    continue
                if url in (WWW, 'https://reisun.cn', 'http://reisun.cn', 'http://www.reisun.cn'):
                    url += '/'
                if not allowed(url) or not url.startswith(ROOT) or (url != ROOT and url.endswith(('/', '/index.html'))):
                    errors.add('noncanonical_reference: ' + source + ' -> ' + (url if allowed(url) else '[blocked]'))
                    continue
                refs[url].add((label, source))
                if fragment:
                    name = unquote(fragment)
                    if re.fullmatch(r'[\w:.-]{1,200}', name):
                        fragments[url].add(name)
                    else:
                        errors.add('unsupported_fragment: ' + source)
            except ValueError:
                errors.add('malformed_reference: ' + source)
    return refs, fragments, errors


def build_pages(root):
    pages = {}
    for file in root.rglob('index.html'):
        route = file.parent.relative_to(root).as_posix()
        url = ROOT if route == '.' else ROOT + route
        page = Page(file.read_bytes())
        if not primary(url) or page.canonical != [url] or page.og != [url] or not page.robots:
            raise ValueError('invalid_build_metadata')
        pages[url] = page
    if ROOT not in pages or WWW + '/ai/about' not in pages:
        raise ValueError('missing_production_build')
    return pages


def matrix(origin, blogs):
    # Explicit probes are independent of sitemap coverage and the current navigation.
    paths = {'/', US, '/ai/guides', ARRIVAL, '/ai/about', '/ai/data', '/ai', '/services', '/solutions/contract', '/rss.xml', SKU}
    paths.update(urlsplit(url).path for url in blogs)
    for path in sorted(paths):
        target = WWW + path
        yield target, target, False
        if not origin:
            for host in ('http://reisun.cn', 'https://reisun.cn', 'http://www.reisun.cn'):
                yield host + path, target, False
        if path != '/rss.xml':
            clean, sep, query = path.partition('?')
            if clean != '/':
                yield WWW + clean + '/' + sep + query, target, True
            yield WWW + clean.rstrip('/') + '/index.html' + sep + query, target, True
    # Isolate hostname normalization from the path redirects that can follow it.
    if not origin:
        for path in ('/ai/', '/ai/guides/', '/ai/chatgpt-plus/?sku=plus-us-ios'):
            for prefix in ('http://reisun.cn', 'https://reisun.cn'):
                yield prefix + path, WWW + path.replace('/?', '?').rstrip('/'), False


def run(mode, build=None):
    started = datetime.now(timezone.utc).isoformat()
    origin = mode == 'origin'
    request = transport(mode)
    errors, maps, pages = set(), set(), {}
    baseline = build_pages(build) if build else {}
    try:
        locations = sitemap(request, maps)
    except ValueError as exc:
        locations = set()
        errors.add(str(exc))
    if len(locations) > 300:
        raise ValueError('sitemap_limit')
    permissions = {u for u, p in baseline.items() if 'index' in p.robots and not {'noindex', 'none'}.intersection(p.robots)}
    if not build:
        permissions = set(locations)
    if not locations or permissions != locations:
        errors.add('sitemap_permissions')
    if not {ROOT, WWW + '/ai/about', WWW + US, WWW + '/ai/guides', WWW + ARRIVAL} <= locations:
        errors.add('missing_required_location')

    robots = WWW + '/robots.txt'
    policy = request('GET', robots).body.decode('utf-8', 'replace')
    if (not re.search(r'(?im)^User-agent:\s*\*\s*$', policy) or f'Sitemap: {MAP}' not in policy
            or re.search(r'(?im)^Disallow:[ \t]*[^\s#]', policy)):
        errors.add('robots_review')
    docs = {WWW + '/' + name: request('GET', WWW + '/' + name).body.decode('utf-8', 'replace')
            for name in ('llms.txt', 'llms-full.txt')}
    try:
        articles = rss(request('GET', FEED))
    except ValueError as exc:
        errors.add(str(exc))
        articles = set()
    blogs = {u for u in permissions if u.startswith(WWW + '/blog/')}
    if not blogs or blogs != articles:
        errors.add('rss_article_set')
    ai_plan = WWW + '/ai-index.json'
    try:
        plan = json.loads(request('GET', ai_plan).body)
        if not isinstance(plan, dict) or {WWW + p for p in plan} != {u for u in permissions if u.startswith(WWW + '/ai')}:
            errors.add('ai_permissions')
    except (ValueError, RecursionError):
        errors.add('invalid_ai_plan')

    probes = {start: (target, variant) for start, target, variant in matrix(origin, blogs | articles)}
    seeds = locations | set(baseline) | set(docs) | maps | {ROOT, FEED, ai_plan, robots, MISSING}
    # Both legal pages are noindex and only self-linked in the current production output.
    seeds.update({WWW + '/privacy', WWW + '/terms'})
    seeds.update(t for t, _ in probes.values())
    seen = set()
    with ThreadPoolExecutor(max_workers=3) as pool:
        # Inspect actual served HTML, not only the build or sitemap. Limit the crawl even on broken sites.
        for _ in range(10):
            pending = sorted(seeds - seen)
            if not pending:
                break
            if len(seeds) > 350:
                raise ValueError('crawl_limit')
            seen.update(pending)
            for url, reply in zip(pending, pool.map(lambda u: request('GET', u), pending)):
                if reply.status == 200 and not reply.error and reply.mime == 'text/html' and '?' not in url:
                    pages[url] = reply.page
            refs, fragments, problems = discover(pages, docs)
            errors.update(problems)
            seeds.update(refs)
        if seeds - seen:
            errors.add('crawl_depth')
        for url in seen:
            probes[url] = (url, False)
        if baseline and pages.keys() != baseline.keys():
            errors.add('build_route_set')
        for url, page in baseline.items():
            # Preserve old heading and public anchor targets, not generated SVG symbol ids.
            fragments[url].update(i for i in page.ids if not i.startswith('ai:') and re.fullmatch(r'[\w:.-]{1,200}', i))
        fragments[WWW + US].update({'sale-plus-us-ios', 'item-sc-03'})
        fragments[WWW + '/ai/products'].add('item-sc-01')
        probes.setdefault(WWW + '/ai/products', (WWW + '/ai/products', False))

        def review(start):
            expected, variant = probes[start]
            path = expected.split('?')[0]
            kind = ('missing' if path == MISSING else 'rss' if path == FEED else
                    'file' if '.' in urlsplit(path).path.rsplit('/', 1)[-1] and path not in locations else 'html')
            row = check(request, start, expected, kind=kind, origin=origin, variant=variant,
                        index=path in permissions if kind == 'html' else None, fragments=fragments[path])
            row.update(in_sitemap=start in locations, target_in_sitemap=path in locations,
                       references=sorted(refs[start]), target_fragment_count=len(fragments[path]))
            return row

        rows = list(pool.map(review, sorted(probes)))
    summary = dict(urls=len(rows), sitemap=len(locations), html=len(pages), rss_items=len(articles),
                   referenced_targets=sum(bool(v) for v in refs.values()), fragments=sum(map(len, fragments.values())),
                   failed=sum(bool(r['errors']) for r in rows), warnings=sum(bool(r['warnings']) for r in rows),
                   retries=sum(bool(h.get('retry_from')) for r in rows for h in (r['get'][:1] + r['head'][:1])),
                   global_errors=sorted(errors))
    return dict(started=started, finished=datetime.now(timezone.utc).isoformat(), mode=mode,
                proxy_configured=not origin and bool(getproxies().keys() & {'http', 'https'}),
                permission_source='build' if build else 'live_sitemap_and_ai_plan', summary=summary,
                sitemap=sorted(locations), permission_only=sorted(permissions - locations),
                sitemap_only=sorted(locations - permissions), gsc_baseline='2026-12-25',
                browser_fragments='not_tested', rows=rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--mode', choices=['origin', 'public'], required=True)
    parser.add_argument('--build', type=Path, help='optional trusted production build for route, robots and old ID checks')
    args = parser.parse_args()
    try:
        report = run(args.mode, args.build)
    except (ValueError, OSError) as exc:
        print('URL review aborted:', str(exc) if type(exc) is ValueError else type(exc).__name__, file=sys.stderr)
        return 2
    print(json.dumps(report, ensure_ascii=True, indent=2))
    summary = report['summary']
    print(json.dumps(summary), file=sys.stderr)
    return int(bool(summary['failed'] or summary['global_errors']))


if __name__ == '__main__':
    sys.exit(main())

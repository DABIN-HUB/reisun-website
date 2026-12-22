import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from runpy import run_path
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ORIGIN = 'https://www.reisun.cn'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
verification_html = run_path(str(Path(__file__).resolve().parents[1] / 'scripts/static_release.py'))['is_provider_verification_html']
DATA = Path(__file__).resolve().parents[1] / 'src/data/catalog'
TOPICS = {'chatgpt-plus', 'chatgpt-plus-ph', 'chatgpt-plus-us', 'chatgpt-pro-100', 'chatgpt-pro-200',
          'chatgpt-pro-500', 'chatgpt-go', 'codex-credits', 'gemini-pro', 'gemini-ultra', 'chatgpt-plus-renew', 'chatgpt-price'}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.canonical = []
        self.h1 = 0
        self.title = ''
        self.links = []
        self.assets = []
        self.data = []
        self.ids = set()
        self.prices = {}
        self.card_count = 0
        self.category_count = 0
        self.card_purchases = []
        self.sold_out = 0
        self.capture = None
        self.buffer = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids.add(a['id'])
        if 'data-shop-option' in a:
            self.prices[a['data-item-id']] = int(a['data-price'])
        if 'data-shop-card' in a:
            self.card_count += 1
            self.prices[a['id'].removeprefix('item-')] = int(a['data-price'])
        self.category_count += 'data-shop-category' in a
        self.sold_out += 'data-shop-soldout' in a
        if 'data-purchase' in a:
            self.card_purchases.append((a['data-purchase'], a['href']))
        if tag == 'meta':
            self.meta[a.get('name')] = a.get('content', '')
        if tag == 'link' and a.get('rel') == 'canonical':
            self.canonical.append(a.get('href'))
        if tag == 'link' and a.get('rel') in {'stylesheet', 'preload', 'modulepreload', 'icon'}:
            self.assets.append(a.get('href', ''))
        if a.get('src'):
            self.assets.append(a['src'])
        if tag == 'a' and a.get('href'):
            self.links.append(a['href'])
        if tag == 'h1':
            self.h1 += 1
        if tag == 'title' or (tag == 'script' and a.get('type') == 'application/ld+json'):
            self.capture = tag
            self.buffer = []

    def handle_data(self, data):
        if self.capture:
            self.buffer.append(data)

    def handle_endtag(self, tag):
        if self.capture and tag == self.capture:
            data = ''.join(self.buffer)
            if tag == 'title':
                self.title = data
            else:
                self.data.append(json.loads(data))
            self.capture = None


def check(root, production):
    index_plan = root / 'ai-index.json'
    assert index_plan.is_file() == production
    plan = json.loads(index_plan.read_text(encoding='utf-8')) if production else {}
    pages = {}
    ai_titles = set()
    ai_desc = set()
    for file in root.rglob('*.html'):
        path = '/' + file.relative_to(root).as_posix()
        if verification_html(path[1:], file.read_bytes()):
            assert production, 'Verification proof must not appear in preview'
            continue
        route = '/' if path == '/index.html' else path[:-11] if path.endswith('/index.html') else path[:-5]
        body = file.read_text(encoding='utf-8')
        page = Page()
        page.feed(body)
        assert page.canonical == [ORIGIN + route], (route, page.canonical)
        assert page.title and page.meta.get('description') and page.meta.get('robots'), route
        if not production:
            assert 'noindex' in page.meta['robots'], route
        if route == '/ai' or route.startswith('/ai/'):
            assert page.h1 == 1 and '<main' in body and page.links, route
            assert page.title not in ai_titles and page.meta['description'] not in ai_desc, route
            ai_titles.add(page.title)
            ai_desc.add(page.meta['description'])
            assert 'fixture-' not in body, route
            if route.startswith('/ai/guides/'):
                assert any(value.get('@type') == 'Article' for value in page.data if isinstance(value, dict)), route
        for ref in page.assets:
            parsed = urlsplit(urljoin(ORIGIN + route, ref))
            if parsed.netloc == 'www.reisun.cn' and parsed.path != '/':
                assert (root / unquote(parsed.path[1:])).is_file(), (route, parsed.path)
        pages[route] = page
    for route, page in pages.items():
        if route == '/ai' or route.startswith('/ai/'):
            for link in page.links:
                path = urlsplit(urljoin(ORIGIN + route, link))
                if path.netloc == 'www.reisun.cn' and (path.path == '/ai' or path.path.startswith('/ai/')):
                    assert path.path in pages, (route, path.path)
                    if path.fragment:
                        assert unquote(path.fragment) in pages[path.path].ids, (route, link)
    indexable = {route for route, page in pages.items() if 'noindex' not in page.meta['robots']}
    assert {'/ai/' + t for t in TOPICS} <= pages.keys()
    assert '/ai/chatgpt-plus-renew' not in indexable
    directory = pages['/ai/products']
    assert (directory.card_count, directory.category_count, directory.sold_out) == (40, 13, 5)
    assert 8 <= pages['/ai'].card_count <= 12
    direct = [url for kind, url in directory.card_purchases if kind == 'detail']
    fallback = [url for kind, url in directory.card_purchases if kind == 'store']
    assert set(direct) == {'https://www.16688.com.cn/goods/G18590483', 'https://www.16688.com.cn/goods/G78818337'} and len(direct) == 2
    assert fallback == ['https://www.16688.com.cn/shop/S777854'] * 33
    raw = json.loads((DATA / 'shop-snapshot.json').read_text(encoding='utf-8'))
    identities = {(category['id'], item['name']): item['priceMinor'] for category in raw['categories'] for item in category['products']}
    mapping = json.loads((DATA / 'shop-presentation.json').read_text(encoding='utf-8'))
    expected_amounts = {item['id']: identities[(item['categoryId'], item['originalName'])] for item in mapping}
    assert directory.prices == expected_amounts
    for tool in ('/ai/tools/choose', '/ai/tools/compare'):
        assert pages[tool].prices == expected_amounts, tool
    for route, page in pages.items():
        for key, value in page.prices.items():
            assert expected_amounts[key] == value, (route, key)
    for intent in json.loads((DATA / 'search-intents.json').read_text(encoding='utf-8')):
        assert intent['path'] in pages
    assert {'/', '/services', '/solutions', '/blog', '/cases', '/contact', '/about'} <= pages.keys()

    def objects(value):
        if isinstance(value, dict):
            yield value
            for child in value.values():
                yield from objects(child)
        elif isinstance(value, list):
            for child in value:
                yield from objects(child)

    for route in {'/ai', '/ai/products', *('/ai/' + t for t in TOPICS)}:
        page = pages[route]
        assert page.data
        for node in objects(page.data):
            assert node.get('@type') not in ('Offer', 'AggregateRating', 'Review'), route
            if node.get('@type') == 'ListItem' and 'url' in node:
                linked = urlsplit(node['url'])
                assert linked.netloc == 'www.reisun.cn' and linked.path == route and linked.fragment in page.ids, node
    assert 'noindex' in pages['/404'].meta['robots']
    maps = list(root.glob('sitemap-*.xml'))
    robots = (root / 'robots.txt').read_text(encoding='utf-8')
    if production:
        assert len(maps) >= 2 and f'Sitemap: {ORIGIN}/sitemap-index.xml' in robots
        assert {r for r in indexable if r == '/ai' or r.startswith('/ai/')} == set(plan)
        locations = []
        for loc in ET.parse(root / 'sitemap-index.xml').getroot().iter(NS + 'loc'):
            child = root / loc.text.removeprefix(ORIGIN + '/')
            for url in ET.parse(child).getroot().findall(NS + 'url'):
                value = url.findtext(NS + 'loc')
                locations.append(value)
                if value.removeprefix(ORIGIN) in plan:
                    assert url.findtext(NS + 'lastmod') == plan[value.removeprefix(ORIGIN)]
        assert len(locations) == len(indexable) and set(locations) == {ORIGIN + route for route in indexable}
    else:
        assert not maps and 'Sitemap:' not in robots
        assert re.search(r'X-Robots-Tag:\s*noindex', (root / '_headers').read_text(encoding='utf-8'), re.I)
    rss = ET.parse(root / 'rss.xml')
    assert all((item.findtext('link') or '').startswith(ORIGIN + '/blog/') for item in rss.findall('.//item'))
    print(json.dumps(dict(mode='production' if production else 'preview', html=len(pages), indexable=len(indexable), ai=len(ai_titles), rssItems=len(rss.findall('.//item')))))


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('mode', choices=('production', 'preview'))
    cli.add_argument('directory', type=Path)
    args = cli.parse_args()
    check(args.directory, args.mode == 'production')

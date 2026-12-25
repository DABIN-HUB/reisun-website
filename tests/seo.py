import argparse
import json
import re
import struct
import xml.etree.ElementTree as ET
from collections import defaultdict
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
SHARE_ROUTES = {
    'home': {'/ai', '/ai/about', '/ai/chatgpt-go', '/ai/status', '/ai/troubleshoot',
             '/ai/embed/calculator', '/ai/opensource'},
    'plus': {'/ai/chatgpt-plus', '/ai/chatgpt-plus-ph', '/ai/chatgpt-plus-us', '/ai/chatgpt-plus-renew'},
    'pro': {'/ai/chatgpt-pro-100', '/ai/chatgpt-pro-200', '/ai/chatgpt-pro-500'},
    'codex': {'/ai/codex-credits'},
    'gemini': {'/ai/gemini-pro', '/ai/gemini-ultra'},
    'compare': {'/ai/products', '/ai/chatgpt-price', '/ai/tools/choose', '/ai/tools/compare', '/ai/tools/cost',
                '/ai/data', '/ai/data/history', '/ai/archive', '/ai/price-history'},
    'guides': {'/ai/guides', '/ai/guides/account-safety', '/ai/guides/arrival-support', '/ai/guides/compare-pro-tiers',
               '/ai/guides/first-purchase-renewal', '/ai/guides/philippines-vs-us', '/ai/guides/price-differences'},
}
PRICE_AGES = {'reference', 'recheck', 'lowerPriority', 'historical'}
DATA_DOWNLOADS = {
    '/ai/data': {'/ai-catalog.json', '/ai-prices.json'},
    '/ai/data/history': {'/ai/data/history/prices.json'},
}
PUBLIC_FILES = set().union(*DATA_DOWNLOADS.values(), {'/ai/data/schema.json'})
STORE_ABOUT_TITLE = '关于星核AI商城｜AI会员订阅与价格查询服务'


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.meta = {}
        self.social = defaultdict(list)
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
        self.pending_purchase_cards = set()
        self.sold_out = 0
        self.sold_out_cards = set()
        self.purchasable_cards = set()
        self.price_ages = set()
        self.times = set()
        self.capture = None
        self.buffer = []
        self.text = []
        self.card_text = {}
        self.card = None
        self.ignored_text = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids.add(a['id'])
        if 'data-shop-option' in a:
            self.prices[a['data-item-id']] = int(a['data-price'])
        if 'data-shop-card' in a:
            self.card_count += 1
            self.prices[a['id'].removeprefix('item-')] = int(a['data-price'])
            self.card = a['id'].removeprefix('item-')
            self.card_text[self.card] = []
        self.category_count += 'data-shop-category' in a
        self.sold_out += 'data-shop-soldout' in a
        if 'data-shop-soldout' in a and self.card is not None:
            self.sold_out_cards.add(self.card)
        if 'data-purchase' in a:
            self.card_purchases.append((a['data-purchase'], a['href']))
            if self.card is not None:
                self.purchasable_cards.add(self.card)
        if a.get('data-shop-link-status') == 'pending' and self.card is not None:
            self.pending_purchase_cards.add(self.card)
        if 'data-price-age' in a:
            self.price_ages.add(a['data-price-age'])
        if tag == 'time':
            self.times.add(a.get('datetime'))
        if tag == 'meta':
            self.meta[a.get('name')] = a.get('content', '')
            key = a.get('property', a.get('name', ''))
            if key.startswith(('og:', 'twitter:')):
                self.social[key].append(a.get('content', ''))
        if tag in {'script', 'style', 'template'}:
            self.ignored_text = tag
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
        elif not self.ignored_text and data.strip():
            self.text.append(data.strip())
            if self.card is not None:
                self.card_text[self.card].append(data.strip())

    def handle_endtag(self, tag):
        if tag == 'li':
            self.card = None
        if tag == self.ignored_text:
            self.ignored_text = None
        if self.capture and tag == self.capture:
            data = ''.join(self.buffer)
            if tag == 'title':
                self.title = data
            else:
                self.data.append(json.loads(data))
            self.capture = None


def check_social(root, pages):
    ai = {route for route in pages if route == '/ai' or route.startswith('/ai/')}
    for family, routes in SHARE_ROUTES.items():
        for route in sorted(routes & ai):
            page = pages[route]
            image = f'{ORIGIN}/images/stellar-og/{family}.png'
            expected = {
                'og:title': page.title,
                'og:description': page.meta['description'],
                'og:url': ORIGIN + route,
                'og:site_name': '星核AI商城',
                'og:type': 'article' if route.startswith('/ai/guides/') else 'website',
                'og:image': image,
                'og:image:url': image,
                'og:image:width': '1200',
                'og:image:height': '630',
                'twitter:card': 'summary_large_image',
                'twitter:image': image,
            }
            for key, value in expected.items():
                assert page.social[key] == [value], (route, key, page.social[key], value)
            alt = page.social['og:image:alt']
            assert len(alt) == 1 and '星核AI商城' in alt[0] and alt[0] != page.title, (route, alt)
            assert page.social['twitter:image:alt'] == alt, (route, page.social['twitter:image:alt'], alt)
    expected_ai = set().union(*SHARE_ROUTES.values())
    assert ai == expected_ai, (sorted(expected_ai - ai), sorted(ai - expected_ai))

    images = set()
    for family in SHARE_ROUTES:
        file = root / 'images' / 'stellar-og' / f'{family}.png'
        image = file.read_bytes()
        assert image[:16] == b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR', file
        assert struct.unpack('>II', image[16:24]) == (1200, 630), file
        assert image not in images, file
        images.add(image)

    for route in ('/', '/about', '/services', '/blog'):
        assert pages[route].social['og:image'] == [f'{ORIGIN}/images/reisun-og.png'], route
        assert pages[route].social['og:site_name'] == ['小斌opc'], route
        assert pages[route].social['twitter:card'] == ['summary_large_image'], route
        assert not pages[route].social['twitter:image'], route
    for route in pages.keys() - ai:
        assert not any('/images/stellar-og/' in value for values in pages[route].social.values() for value in values), route


def check_consumer_copy(pages, observed_at, source_items, mapping):
    for route, page in pages.items():
        if route == '/ai' or route.startswith('/ai/'):
            text = ' '.join([page.title, page.meta['description'], *page.text])
            assert not re.search(r'16688|S777854|星核AI小铺', text, re.I), route
            assert page.price_ages <= PRICE_AGES, (route, page.price_ages)

    # External destinations may remain in hrefs; they are not public-facing brand copy.
    directory = pages['/ai/products']
    directory_text = ' '.join(directory.text)
    assert all(name not in directory_text for _, name in source_items), '/ai/products'
    for item in mapping:
        item_id = item['id']
        text = ' '.join(directory.card_text[item_id])
        assert '参考价' in text, (item_id, text)
        sold_out = source_items[item['categoryId'], item['originalName']]['soldOut']
        assert (item_id in directory.sold_out_cards) == sold_out, item_id
        if sold_out:
            assert '上次查询时缺货' in text and item_id not in directory.purchasable_cards, (item_id, text)
        if item['categoryId'] == 'ph-plus-eligible':
            assert '半价' in text and '资格' in text, (item_id, text)
        if item['categoryId'] == 'ph-pro200-renewal':
            assert '未到期' in text and '续费' in text, (item_id, text)

    for route in ('/ai/products', '/ai/about'):
        page = pages[route]
        assert page.price_ages and observed_at in page.times, (route, page.price_ages, page.times)
        assert '北京时间' in ' '.join(page.text), route

    about = pages['/ai/about']
    text = ' '.join(about.text)
    assert about.title == STORE_ABOUT_TITLE, ('/ai/about', about.title)
    for pattern in (r'TBGHS2020', r'原购买渠道|原交易渠道', r'退款', r'密码|登录凭据'):
        assert re.search(pattern, text), ('/ai/about', pattern)
    assert {'/ai', '/ai/products', '/ai/tools/compare', '/ai/guides'} <= set(about.links), '/ai/about'
    assert '/ai/about' in pages['/ai'].links
    schema = {node.get('@type'): node for node in about.data if isinstance(node, dict)}
    assert schema.get('AboutPage', {}).get('url') == ORIGIN + '/ai/about', '/ai/about'
    breadcrumbs = schema.get('BreadcrumbList', {}).get('itemListElement', [])
    assert breadcrumbs and breadcrumbs[0].get('item') == ORIGIN + '/ai', '/ai/about'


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
                if path.netloc == 'www.reisun.cn' and path.path in PUBLIC_FILES:
                    assert not path.fragment and not path.query and (root / path.path[1:]).is_file(), (route, link)
                elif path.netloc == 'www.reisun.cn' and (path.path == '/ai' or path.path.startswith('/ai/')):
                    assert path.path in pages, (route, path.path)
                    if path.fragment:
                        assert unquote(path.fragment) in pages[path.path].ids, (route, link)
    indexable = {route for route, page in pages.items() if 'noindex' not in page.meta['robots']}
    assert {'/ai/' + t for t in TOPICS} <= pages.keys()
    assert '/ai/chatgpt-plus-renew' not in indexable
    check_social(root, pages)
    directory = pages['/ai/products']
    assert (directory.card_count, directory.category_count, directory.sold_out) == (40, 13, 5)
    home = pages['/ai']
    if home.price_ages & {'historical', 'lowerPriority'}:
        assert home.card_count == 0, (home.price_ages, home.card_count)
    else:
        assert 8 <= home.card_count <= 12, (home.price_ages, home.card_count)
    direct = [url for kind, url in directory.card_purchases if kind == 'detail']
    fallback = [url for kind, url in directory.card_purchases if kind == 'store']
    # Previous snapshot URL candidates are not verified checkout links. Revisit this gate
    # only when a matching, current evidence record is added for a stable catalog ID.
    assert json.loads((DATA / 'shop-link-evidence.json').read_bytes()) == []
    assert direct == []
    assert fallback == []
    assert directory.purchasable_cards == set()
    assert directory.pending_purchase_cards == directory.prices.keys() - directory.sold_out_cards
    assert 'https://www.16688.com.cn/shop/S777854' in directory.links
    raw = json.loads((DATA / 'shop-snapshot.json').read_text(encoding='utf-8'))
    source_items = {(category['id'], item['name']): item for category in raw['categories'] for item in category['products']}
    mapping = json.loads((DATA / 'shop-presentation.json').read_text(encoding='utf-8'))
    check_consumer_copy(pages, raw['observedAt'], source_items, mapping)
    expected_amounts = {item['id']: source_items[item['categoryId'], item['originalName']]['priceMinor'] for item in mapping}
    assert directory.prices == expected_amounts
    for route, downloads in DATA_DOWNLOADS.items():
        page = pages[route]
        datasets = [item for item in page.data if isinstance(item, dict) and item.get('@type') == 'Dataset']
        assert len(datasets) == 1, route
        dataset = datasets[0]
        assert dataset['url'] == ORIGIN + route and dataset['version'] == '1', route
        assert dataset['description'] == page.meta['description'], route
        assert {x['contentUrl'] for x in dataset['distribution']} == {ORIGIN + p for p in downloads}, route
        assert downloads <= set(page.links), route
        assert (route in indexable) == production, route
    catalog = json.loads((root / 'ai-catalog.json').read_bytes())
    assert catalog == json.loads((root / 'ai-prices.json').read_bytes())
    schema = json.loads((root / 'ai/data/schema.json').read_bytes())
    assert schema == json.loads((DATA / 'public-schema.v1.json').read_bytes())
    assert catalog['dataVersion'] == schema['properties']['dataVersion']['const'] == 1
    assert len(catalog['items']) == len(expected_amounts)
    assert {item['id']: item['price'] for item in catalog['items']} == expected_amounts
    for item in catalog['items']:
        ident = item['id']
        assert set(item) == set(schema['$defs']['item']['required']), ident
        assert item['detailUrl'] == f'{ORIGIN}/ai/products#item-{ident}' and f'item-{ident}' in directory.ids, ident
        assert item['verifiedAt'] == raw['observedAt'] and item['currency'] == 'CNY', ident
        assert item['recordType'] == 'HISTORICAL', ident
    history = json.loads((root / 'ai/data/history/prices.json').read_bytes())
    assert history['dataVersion'] == catalog['dataVersion']
    assert len(history['items']) == len(expected_amounts)
    assert {item['id']: item['latestPrice'] for item in history['items']} == expected_amounts
    assert all('change' not in item for item in history['items'] if len(item['observations']) < 2)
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
        assert '/ai/about' in indexable and '/ai/about' in plan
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

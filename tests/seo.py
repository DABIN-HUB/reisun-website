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
    'home': {'/ai/order-help', '/ai', '/ai/about', '/ai/chatgpt-go', '/ai/status', '/ai/troubleshoot',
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
STORE_HREF = 'https://www.16688.com.cn/shop/S777854'
OPERATIONS_COPY = re.compile(r'暂无已核实报价|未核实|不清楚|核实中|待核验|请自行核对|暂无同时核实|参考价待定')
HISTORICAL_PAGES = {'/ai/archive', '/ai/price-history', '/ai/data/history'}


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
        self.sale_links = []
        self.aria_copy = []
        self.sale_ids = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids.add(a['id'])
        if 'data-shop-option' in a:
            self.prices[a['data-item-id']] = int(a['data-price'])
        if 'data-shop-card' in a:
            self.card_count += 1
            self.card = a.get('data-sale-id') or a['id'].removeprefix('item-')
            self.prices[self.card] = int(a['data-price'])
            self.card_text[self.card] = []
        if 'data-v4-sale' in a and 'data-sale-id' in a:
            self.sale_ids.append(a['data-sale-id'])
        self.aria_copy.extend(v for k, v in a.items() if k in {'aria-label', 'title', 'placeholder', 'alt'} and v)
        self.category_count += 'data-shop-category' in a
        self.sold_out += 'data-shop-soldout' in a
        if 'data-shop-soldout' in a and self.card is not None:
            self.sold_out_cards.add(self.card)
        if 'data-purchase' in a:
            self.card_purchases.append((a['data-purchase'], a['href']))
            self.sale_links.append((tag, a))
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


def check_consumer_copy(pages, source_items):
    for route, page in pages.items():
        if route == '/ai' or route.startswith('/ai/'):
            text = ' '.join([page.title, page.meta['description'], *page.text])
            assert not re.search(r'16688|S777854|星核AI小铺', text, re.I), route
            assert page.price_ages <= PRICE_AGES, (route, page.price_ages)

    # External destinations may remain in hrefs; they are not public-facing brand copy.
    directory = pages['/ai/products']
    directory_text = ' '.join(directory.text)
    assert all(name not in directory_text for _, name in source_items), '/ai/products'

    about = pages['/ai/about']
    text = ' '.join(about.text)
    assert about.title == STORE_ABOUT_TITLE, ('/ai/about', about.title)
    for pattern in (r'TBHGS2020', r'原购买渠道|原交易渠道', r'退款', r'密码|登录凭据'):
        assert re.search(pattern, text), ('/ai/about', pattern)
    assert {'/ai', '/ai/products', '/ai/tools/compare', '/ai/guides'} <= set(about.links), '/ai/about'
    assert '/ai/about' in pages['/ai'].links
    schema = {node.get('@type'): node for node in about.data if isinstance(node, dict)}
    assert schema.get('AboutPage', {}).get('url') == ORIGIN + '/ai/about', '/ai/about'
    breadcrumbs = schema.get('BreadcrumbList', {}).get('itemListElement', [])
    assert breadcrumbs and breadcrumbs[0].get('item') == ORIGIN + '/ai', '/ai/about'


def check_starting_prices(pages):
    config = json.loads((DATA / 'starting-prices.json').read_bytes())
    assert (config['currency'], config['unit']) == ('CNY', 'fen')
    prices = {row['modelId']: row['priceMinor'] for row in config['prices']}
    assert len(prices) == len(config['prices']) == 14
    assert all(type(value) is int and value > 0 for value in prices.values())
    options = json.loads((DATA / 'storefront-options.json').read_bytes())
    valid = {row['id']: row for row in options}
    assert len(valid) == len(options) and valid
    models = {}
    for key, row in valid.items():
        assert (row['months'] is None) != (row['points'] is None)
        assert (row['tier'] == 'codex') == (row['points'] is not None) == (row['eligibility'] == 'paid')
        models[key] = ('codex-' + str(row['points']) if row['points'] else
                       key if row['tier'] == 'gemini-ultra' else row['tier'])
    assert set(models.values()) == set(prices)
    expected = {key: prices[model] for key, model in models.items()}
    directory = pages['/ai/products']
    assert directory.prices == expected, (directory.prices, expected)
    assert directory.card_count == len(expected) and directory.purchasable_cards == set(expected)
    assert not directory.pending_purchase_cards and not directory.sold_out_cards
    assert STORE_HREF in directory.links
    for key, minor in expected.items():
        label = f'¥{minor // 100:,}' + (f'.{minor % 100:02d}' if minor % 100 else '') + ' 起'
        assert label in ' '.join(directory.card_text[key]), (key, label)
        assert '去店铺查看' in ' '.join(directory.card_text[key]), key
    assert not pages['/ai'].card_count, 'Old catalogue cards must not appear on the new storefront'
    home_ids = []
    for tier in ('plus', 'pro100', 'pro200', 'pro500'):
        candidates = [row for row in valid.values() if row['tier'] == tier and row['months'] == 1 and row['eligibility'] == 'standard']
        if candidates and len({row.get('variant') for row in candidates}) == 1:
            home_ids.append(min(candidates, key=lambda row: expected[row['id']])['id'])
    assert pages['/ai'].sale_ids == home_ids, (pages['/ai'].sale_ids, home_ids)

    seen = defaultdict(set)
    for route, page in pages.items():
        if page.sale_links or route == '/ai/products' or route in {'/ai', '/ai/tools/choose', '/ai/tools/compare'}:
            found = OPERATIONS_COPY.search(' '.join([*page.text, *page.aria_copy, json.dumps(page.data, ensure_ascii=False)]))
            assert not found, (route, found.group() if found else '')
        for tag, attrs in page.sale_links:
            assert tag == 'a' and 'data-astro-reload' in attrs and not attrs.get('target'), (route, attrs)
            assert attrs['data-purchase'] == 'store' and attrs['href'] == STORE_HREF, (route, attrs)
            assert not any(key.startswith('on') for key in attrs), (route, attrs)
            key = attrs['data-sale-id']
            assert key in expected and int(attrs['data-sale-minor']) == expected[key], (route, key, attrs)
            assert {'nofollow', 'noopener', 'noreferrer'} <= set(attrs['rel'].split()), route
            assert attrs['data-model-id'] == models[key] and attrs['data-astro-prefetch'] == 'false', (route, key)
            seen[route].add(key)
        assert {key: expected[key] for key in page.prices} == page.prices, (route, page.prices)

    for route in ('/ai/products', '/ai/tools/choose', '/ai/tools/compare'):
        assert seen[route] == set(expected), (route, seen[route], set(expected))
    assert set(home_ids) <= seen['/ai'], (home_ids, seen['/ai'])
    assert not any(seen[route] for route in HISTORICAL_PAGES)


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
        assert 'TBGHS2020' not in body, route
        if route == '/ai' or route.startswith('/ai/'):
            assert not re.search(r'quotes\.json|offers\.json|sale-validity|data-quote-|data-expires|/cdn-cgi/l/email-protection', body), route
            assert not re.search(r'<link[^>]+16688\.com\.cn', body), route
        if route == '/contact' or 'data-support-wechat' in body:
            assert 'TBHGS2020' in body, route
        page = Page()
        page.feed(body)
        if route == '/ai' or route.startswith('/ai/'):
            assert not re.search(r'"(?:offers|priceValidUntil|availability|validThrough)"\s*:|"(?:Aggregate)?Offer"', json.dumps(page.data)), route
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
    # Storefront navigation is not verified per-item checkout evidence.
    assert json.loads((DATA / 'shop-link-evidence.json').read_bytes()) == []
    raw = json.loads((DATA / 'shop-snapshot.json').read_text(encoding='utf-8'))
    source_items = {(category['id'], item['name']): item for category in raw['categories'] for item in category['products']}
    mapping = json.loads((DATA / 'shop-presentation.json').read_text(encoding='utf-8'))
    assert (len(mapping), len(raw['categories']), sum(row['soldOut'] for row in source_items.values())) == (40, 13, 5)
    check_consumer_copy(pages, source_items)
    check_starting_prices(pages)
    expected_amounts = {item['id']: source_items[item['categoryId'], item['originalName']]['priceMinor'] for item in mapping}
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
    assert '/ai/order-help' in pages['/ai'].links
    assert 'https://www.16688.com.cn/order' in pages['/ai/order-help'].links
    assert 'noindex' in pages['/ai/order-help'].meta['robots']
    assert '演示提交需求' not in ''.join(pages['/contact'].text)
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

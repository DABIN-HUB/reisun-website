import argparse
import json
import re
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ORIGIN = 'https://www.reisun.cn'
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'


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
        self.capture = None
        self.buffer = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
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
            assert 'fixture-' not in body and 'Offer' not in [value.get('@type') for value in page.data if isinstance(value, dict)], route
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
    indexable = {route for route, page in pages.items() if 'noindex' not in page.meta['robots']}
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

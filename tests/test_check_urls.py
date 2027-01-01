"""Offline URL checks. Never request the site, even when a fixture is incomplete."""
import json
import unittest
from unittest.mock import patch

from scripts import check_urls as audit


WWW = 'https://www.reisun.cn'
US = '/ai/chatgpt-plus-us'
OLD = 'http://reisun.cn' + US


def html(path, robots='index, follow', extra='', title='美国区'):
    return audit.Reply(200, body=(
        f'<title>{title}</title><link rel="canonical" href="{WWW}{path}">'
        f'<meta property="og:url" content="{WWW}{path}"><meta content="{robots}" name="robots">'
        f'<main><h1>{title}</h1>{extra}</main>'
    ).encode())


def redirect(location, status=301):
    return audit.Reply(status, location=location)


class UrlTests(unittest.TestCase):
    def test_static_catalog_urls_and_no_retired_payloads(self):
        probes = set(audit.matrix(False, []))
        for path in ('/ai', '/ai/data', '/ai/about', '/ai/guides/arrival-support'):
            self.assertIn(('http://reisun.cn' + path, WWW + path, False), probes)
            self.assertIn((WWW + path, WWW + path, False), probes)
        for path in ('/ai/quotes.json', '/ai/products/offers.json', '/ai/tools/compare/offers.json'):
            self.assertFalse(audit.allowed(WWW + path))
        self.assertFalse(audit.allowed('https://www.16688.com.cn/shop/S777854'))
        for query in ('tier=gro-plus', 'tier=gro-premium', 'category=us-pro100', 'category=ph-plus'):
            self.assertTrue(audit.allowed(WWW + '/ai/products?' + query))
            self.assertFalse(audit.allowed(WWW + '/ai?' + query))
            self.assertFalse(audit.allowed(WWW + '/ai/products?' + query + '&extra=1'))
        self.assertFalse(audit.allowed(WWW + '/ai/products?category=unknown'))

    def check(self, responses, start=OLD, expected=WWW + US, **kwargs):
        def request(method, url):
            return responses.get((method, url)) or responses[url]
        return audit.check(request, start, expected, **kwargs)

    def test_domain_alias_single_permanent_hop(self):
        row = self.check({OLD: redirect(WWW + US, 308), WWW + US: html(US)})
        self.assertEqual(row['errors'], [])
        self.assertEqual(row['warnings'], [])
        self.assertEqual(row['final'], WWW + US)
        self.assertEqual(row['get'][0]['location'], WWW + US)
        self.assertEqual([hop['status'] for hop in row['head']], [308, 200])

    def test_multihop_relative_location_and_head_difference(self):
        row = self.check({OLD: redirect(WWW + '/ai/old'), WWW + '/ai/old': redirect('chatgpt-plus-us'),
                          WWW + US: html(US), ('HEAD', OLD): redirect(WWW + US)})
        self.assertEqual(row['final'], WWW + US)
        self.assertEqual(row['get'][1]['location'], 'chatgpt-plus-us')
        self.assertIn('multiple_hops', row['warnings'])
        self.assertIn('head_differs', row['errors'])

    def test_wrong_region_is_not_repaired_by_200(self):
        ph = '/ai/chatgpt-plus-ph'
        row = self.check({OLD: redirect(WWW + ph), WWW + ph: html(ph)})
        self.assertIn('wrong_target', row['errors'])

    def test_loop_and_hop_cap_never_request_next_url(self):
        self.assertIn('loop', self.check({OLD: redirect(OLD)})['errors'])
        chain = {WWW + '/' + str(i): redirect('/' + str(i + 1)) for i in range(6)}
        row = self.check(chain, WWW + '/0', WWW + '/6')
        self.assertIn('hop_limit', row['errors'])
        self.assertEqual(len(row['get']), 6)
        chain[WWW + '/5'] = html('/5')
        self.assertEqual(self.check(chain, WWW + '/0', WWW + '/5')['errors'], [])

    def test_outside_location_downgrade_credentials_and_secrets_are_not_followed(self):
        for target in ('//example.org/secret', 'https://secret@www.reisun.cn/', 'http://www.reisun.cn/',
                       'https://www.reisun.cn:8080/', '/?token=secret', 'file:///secret', '//[broken'):
            with self.subTest(target=target):
                row = self.check({WWW + US: redirect(target)}, WWW + US)
                self.assertTrue(row['errors'])
                self.assertIsNone(row['final'])
                self.assertNotIn('secret', json.dumps(row))

    def test_origin_uses_literal_loopback_and_www_host_for_every_hop(self):
        calls = []

        def send(req, timeout):
            calls.append((req.full_url, req.get_header('Host'), req.get_method()))
            raise TimeoutError('private detail')

        with patch('urllib.request.OpenerDirector.open', side_effect=send):
            request = audit.transport('origin')
            result = request('HEAD', WWW + US + '?sku=plus-us-ios')
        self.assertEqual(calls, [('http://127.0.0.1:8888' + US + '?sku=plus-us-ios', 'www.reisun.cn', 'HEAD')])
        self.assertEqual(result.error, 'TimeoutError')
        row = self.check({WWW + US: redirect('https://reisun.cn/')}, WWW + US, origin=True)
        self.assertIn('origin_scope', row['errors'])
        self.assertIsNone(row['final'])

    def test_query_loss_or_temporary_hop_fails(self):
        query = '?sku=plus-us-ios'
        row = self.check({OLD + query: redirect(WWW + US, 302), WWW + US: html(US)}, OLD + query, WWW + US + query)
        self.assertIn('query_changed', row['errors'])
        self.assertIn('temporary_redirect', row['errors'])
        ok = self.check({OLD + query: redirect(WWW + US + query), WWW + US + query: html(US), WWW + US: html(US)},
                        OLD + query, WWW + US + query)
        self.assertEqual(ok['errors'], [])

    def test_fragment_checked_in_final_html_not_sent_in_request(self):
        row = self.check({WWW + US: html(US, extra='<span id="sale-plus-us-ios"></span>')}, WWW + US,
                         fragments={'sale-plus-us-ios', 'item-sc-03'})
        self.assertEqual(row['missing_fragments'], ['item-sc-03'])
        self.assertIn('broken_fragment', row['errors'])

    def test_canonical_target_redirect_even_if_it_eventually_returns_200(self):
        row = self.check({WWW + US: html('/old'), WWW + '/old': redirect(US)}, WWW + US)
        self.assertIn('canonical_redirect', row['errors'])
        self.assertIn('canonical_mismatch', row['errors'])
        self.assertIn('direct_redirect', self.check({WWW + US: redirect('/'), WWW + '/': html('/')}, WWW + US)['errors'])

    def test_robots_header_and_html_permissions_are_independent(self):
        for response in (html(US, 'noindex'), html(US, extra='<meta name="Googlebot" content="none">'),
                         audit.Reply(200, body=html(US).body, robots='Googlebot: noindex')):
            self.assertIn('noindex', self.check({WWW + US: response}, WWW + US, index=True)['errors'])
        self.assertEqual(self.check({WWW + US: html(US, 'noindex')}, WWW + US, index=False)['errors'], [])
        self.assertIn('missing_noindex', self.check({WWW + US: html(US)}, WWW + US, index=False)['errors'])

    def test_soft_404_unknown_route_and_incomplete_transport(self):
        self.assertIn('soft_404', self.check({WWW + US: html(US, title='页面未找到')}, WWW + US)['errors'])
        self.assertIn('wrong_status', self.check({WWW + US: html(US)}, WWW + US, kind='missing')['errors'])
        row = self.check({WWW + US: audit.Reply(None, error='TimeoutError')}, WWW + US)
        self.assertIsNone(row['final'])
        self.assertIn('TimeoutError', row['errors'])

    def test_rss_requires_xml_self_and_matching_unique_article_guids(self):
        item = f'<item><link>{WWW}/blog/a</link><guid>{WWW}/blog/a</guid></item>'
        feed = (f'<rss xmlns:atom="http://www.w3.org/2005/Atom"><channel><link>{WWW}</link>'
                f'<atom:link rel="self" href="{WWW}/rss.xml"/>{item}</channel></rss>')
        url = WWW + '/rss.xml'
        for xml, mime, valid in ((feed, 'application/rss+xml', True), (feed, 'text/html', False),
                                 (feed.replace('<guid>', '<guid>bad'), 'text/xml', False),
                                 (feed.replace(item, item * 2), 'text/xml', False),
                                 (feed.replace('/rss.xml', '/'), 'application/xml', False),
                                 ('<html/>', 'application/xml', False)):
            with self.subTest(mime=mime, xml=xml):
                row = self.check({url: audit.Reply(200, body=xml.encode(), mime=mime)}, url, url, kind='rss')
                self.assertEqual(not row['errors'], valid)

    def test_discovery_keeps_referrers_and_rejects_old_internal_urls(self):
        data = html('/', extra='<a href="/ai/about#who">about</a><a href="http://reisun.cn/ai/guides">old</a>'
                    '<a href="https://other.example/">external</a><a href="/ai?token=private">bad</a>'
                    '<script type="application/ld+json">{"item":"https://www.reisun.cn/blog"}</script>')
        refs, fragments, errors = audit.discover({WWW + '/': data.page}, {})
        self.assertEqual(refs[WWW + '/ai/about'], {('a', WWW + '/')})
        self.assertEqual(refs[WWW + '/blog'], {('jsonld', WWW + '/')})
        self.assertEqual(fragments[WWW + '/ai/about'], {'who'})
        self.assertTrue(errors)
        self.assertNotIn('private', str((refs, fragments, errors)))
        self.assertNotIn('other.example', str(refs))

    def test_origin_standalone_covers_unlinked_noindex_pages_and_blocks_proxy(self):
        requested = set()

        def unavailable(method, url):
            requested.add(url)
            return audit.Reply(None, error='TimeoutError')

        with patch.object(audit, 'transport', return_value=unavailable):
            report = audit.run('origin')
        self.assertTrue(report['summary']['failed'])
        self.assertIn('sitemap_permissions', report['summary']['global_errors'])
        self.assertTrue(all(url.startswith(WWW + '/') for url in requested))
        self.assertTrue({WWW + '/privacy', WWW + '/terms'} <= requested)

    def test_origin_timeout_does_not_use_proxy_or_fallback_to_public(self):
        with patch('urllib.request.getproxies', side_effect=AssertionError('origin used system proxies')):
            send = audit.transport('origin')
            self.assertEqual(send('GET', 'https://reisun.cn/').error, 'scope')
            self.assertEqual(send('GET', 'https://www.reisun.cn.evil.invalid/').error, 'scope')
            self.assertEqual(send('POST', WWW + '/').error, 'scope')

    def test_public_transient_failure_keeps_the_first_observation(self):
        with patch('urllib.request.OpenerDirector.open', side_effect=TimeoutError('private detail')), patch('time.sleep'):
            response = audit.transport('public')('GET', WWW + '/')
        self.assertEqual(response.retry_from, {'error': 'TimeoutError', 'status': None, 'cf_ray_present': False})
        self.assertEqual(response.error, 'TimeoutError')
        self.assertNotIn('private detail', str(response))

    def test_alias_variant_preserves_regional_query_and_requires_clean_canonical(self):
        slash = WWW + US + '/?sku=plus-us-ios'
        expected = WWW + US + '?sku=plus-us-ios'
        result = self.check({slash: redirect(US + '?sku=plus-us-ios', 308), expected: html(US),
                             WWW + US: html(US)}, slash, expected, variant=True)
        self.assertEqual(result['errors'], [])
        wrong = self.check({slash: html(US + '/'), WWW + US + '/': html(US + '/')}, slash, expected, variant=True)
        self.assertIn('canonical_mismatch', wrong['errors'])

    def test_sitemap_traversal_rejects_duplicates_and_foreign_locations(self):
        index = WWW + '/sitemap-index.xml'
        sub = WWW + '/sitemap-0.xml'
        a = f'<sitemapindex><sitemap><loc>{sub}</loc></sitemap></sitemapindex>'
        b = f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>{WWW}/</loc></url></urlset>'
        def load(body):
            return audit.sitemap(lambda method, url: audit.Reply(200, body={index: a, sub: body}[url].encode(),
                                                                  mime='text/xml'))
        self.assertEqual(load(b), {WWW + '/'})
        for invalid in (b.replace(WWW, 'https://invalid.example'), b.replace('</urlset>', f'<url><loc>{WWW}/</loc></url></urlset>'),
                        '<urlset/>', '<html/>'):
            with self.assertRaises(ValueError):
                load(invalid)


if __name__ == '__main__':
    unittest.main()

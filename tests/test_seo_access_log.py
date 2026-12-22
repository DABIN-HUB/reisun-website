import gzip
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


SCRIPT = Path(__file__).resolve().parents[1] / 'scripts' / 'seo_access_log.py'
ORIGIN = 'https://www.reisun.cn'
AS_OF = '2026-12-22T00:00:00Z'


def row(time, target, status, agent='SyntheticBrowser', ref='-', method='GET'):
    return f'192.0.2.19 - private-account [{time}] "{method} {target} HTTP/1.1" {status} 12 "{ref}" "{agent}"\n'


class AccessLogTest(unittest.TestCase):
    def setUp(self):
        self.assertTrue(SCRIPT.is_file(), 'Missing local log analytics implementation')
        tmp = tempfile.TemporaryDirectory(dir=os.environ.get('SEO_TEST_TEMP'))
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.manifest = self.root / 'release.json'
        self.manifest.write_text(json.dumps({
            'schema_version': 1, 'origin': ORIGIN,
            'indexable_urls': [f'{ORIGIN}{route}' for route in ('/', '/ai/products', '/ai/chatgpt-plus', '/ai/guides/compare-pro-tiers')],
        }), encoding='utf-8')

    def run_cli(self, *args):
        return subprocess.run([sys.executable, str(SCRIPT), '--manifest', str(self.manifest), '--as-of', AS_OF, *map(str, args)],
                              text=True, capture_output=True, check=False)

    def test_rolling_windows_statuses_bots_and_approved_page_counts(self):
        current = self.root / 'access.log'
        archive = self.root / 'access.log.1.gz'
        current.write_text(''.join([
            row('22/Dec/2026:08:00:00 +0800', '/ai/products?email=private-query', 200, 'Mozilla (compatible; Googlebot/2.1)', 'https://www.google.com/search?q=private-ref'),
            row('21/Dec/2026:00:00:00 +0000', '/ai/chatgpt-plus/', 301, 'OAI-SearchBot/1.0'),
            row('21/Dec/2026:23:00:00 +0000', '/ai/guides/compare-pro-tiers', 200, 'ChatGPT-User/1.0'),
            row('21/Dec/2026:23:00:00 +0000', '/ai/products', 200, 'Perplexity-User/1.0', method='HEAD'),
            row('21/Dec/2026:23:00:00 +0000', '/ai/products', 204, 'Claude-SearchBot/1.0'),
            row('22/Dec/2026:00:00:01 +0000', '/ai/products', 599, 'Googlebot/2.1'),
        ]), encoding='ascii')
        with gzip.open(archive, 'wt', encoding='ascii') as log:
            log.write(''.join([
                row('15/Dec/2026:00:00:00 +0000', '/ai/guides/private-slug', 404, 'Bingbot/2.0'),
                row('22/Nov/2026:00:00:00 +0000', '/ai/products', 503, 'ClaudeBot/1.0'),
                row('21/Nov/2026:23:59:59 +0000', '/ai/products', 200, 'Bingbot/2.0'),
                'malformed private-record\n',
                'x' * 70000 + ' private-long-line\n',
            ]))
        result = self.run_cli(current, archive)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, '')
        report = json.loads(result.stdout)
        self.assertEqual(report['malformed_lines'], 2)
        self.assertEqual(report['future_lines'], 1)
        self.assertEqual(report['bot_identity_verification'], 'not_performed')
        one, seven, thirty = (report['windows'][f'{days}d'] for days in (1, 7, 30))
        self.assertEqual((one['total_requests'], seven['total_requests'], thirty['total_requests']), (5, 6, 7))
        self.assertEqual(thirty['status_counts'], {'200': 3, '301': 1, '404': 1, '5xx': 1, 'other': 1})
        self.assertEqual(thirty['bot_suspects']['Googlebot'], {'requests': 1, 'public_pages': {'/ai/products': 1}, 'other_paths': 0})
        self.assertEqual(thirty['bot_suspects']['Bingbot'], {'requests': 1, 'public_pages': {}, 'other_paths': 1})
        self.assertEqual(one['bot_suspects']['OAI-SearchBot']['public_pages'], {'/ai/chatgpt-plus': 1})
        self.assertEqual(one['bot_suspects']['ChatGPT-User']['requests'], 1)
        self.assertEqual(one['bot_suspects']['Perplexity-User']['requests'], 1)
        self.assertEqual(thirty['bot_suspects']['ClaudeBot']['requests'], 1)
        self.assertEqual(thirty['bot_suspects']['Claude-SearchBot']['requests'], 1)
        self.assertEqual(thirty['product_page_requests'], {'/ai/products': 1})
        self.assertEqual(thirty['guide_page_requests'], {'/ai/guides/compare-pro-tiers': 1})
        self.assertEqual(thirty['referrer_domains'], {'www.google.com': 1})
        for sensitive in ('private-', '192.0.2.19', 'Mozilla'):
            self.assertNotIn(sensitive, result.stdout)

    def test_privacy_buckets_reject_spoofed_labels_and_unknown_values(self):
        log = self.root / 'access.log'
        timestamp = '21/Dec/2026:10:00:00 +0000'
        log.write_text(''.join([
            row(timestamp, '/ai/products/not-a-public-slug', 200, 'FakeGooglebotSuffix/device', 'https://private.tenant.invalid/tracking'),
            row(timestamp, '/ai/products', 200, 'private-box-browser', 'https://www.google.com.attacker.invalid/secret'),
            row(timestamp, '/ai/products', 200, 'private-box-browser', 'https://private-credentials@www.google.com/secret'),
            row(timestamp, '/ai/products', 200, 'private-box-browser', 'https://192.0.2.19/secret'),
            row(timestamp, '/ai/products', 200, 'private-box-browser', 'https://WWW.BING.COM/path'),
            row(timestamp, '/ai/products', 200, 'private-box-browser', 'https://example.org/private-path'),
            row(timestamp, '/ai/products', 200, 'private-box-browser', 'https://reisun.cn/private-path'),
        ]), encoding='ascii')
        result = self.run_cli('--referrer-domain', 'example.org', log)
        self.assertEqual(result.returncode, 0, result.stderr)
        report = json.loads(result.stdout)['windows']['1d']
        self.assertEqual(report['bot_suspects']['Googlebot']['requests'], 0)
        self.assertEqual(report['referrer_domains'], {'www.bing.com': 1, 'example.org': 1})
        self.assertEqual(report['other_referrers'], 4)
        self.assertEqual(report['internal_referrers'], 1)
        self.assertEqual(report['product_page_requests'], {'/ai/products': 6})
        for value in ('private', '192.0.2.19', 'attacker.invalid'):
            self.assertNotIn(value, result.stdout + result.stderr)

    def test_invalid_input_errors_do_not_echo_user_controlled_values(self):
        result = self.run_cli(self.root / 'private-path')
        self.assertNotEqual(result.returncode, 0)
        self.assertNotIn('private-path', result.stderr)
        self.assertEqual(result.stdout, '')
        self.manifest.write_text('[]', encoding='utf-8')
        result = self.run_cli(self.root / 'private-path')
        self.assertNotEqual(result.returncode, 0)
        self.assertIn('manifest', result.stderr)


if __name__ == '__main__':
    unittest.main()

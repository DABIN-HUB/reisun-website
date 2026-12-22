#!/usr/bin/env python3
"""Exercise the real release controllers in a new temporary directory (Linux only)."""
import argparse
import contextlib
import fcntl
import hashlib
import http.server
import io
import json
import os
import re
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import threading
from urllib.error import HTTPError
from urllib.parse import unquote, urlsplit
from urllib.request import urlopen


@contextlib.contextmanager
def local_http(site):
    class Origin(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            route = unquote(urlsplit(self.path).path)
            if '..' in route.split('/'):
                self.send_error(404)
                return
            current = site / 'current'
            if route.startswith('/_astro/'):
                target = site / 'assets' / route[1:]
            else:
                target = current / route.lstrip('/')
                if target.is_dir():
                    target = target / 'index.html'
            found = target.is_file() and route not in {'/404', '/404.html'}
            self.send_response(200 if found else 404)
            raw = (target if found else current / '404.html').read_bytes()
            self.send_header('Content-Length', str(len(raw)))
            self.send_header('Content-Type', 'text/html; charset=utf-8' if not found or target.suffix == '.html' else 'application/octet-stream')
            self.end_headers()
            self.wfile.write(raw)

        def log_message(self, *_):
            return

    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), Origin) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()


def package(root, dest, drop=None, override=None):
    with tarfile.open(dest, 'w', format=tarfile.USTAR_FORMAT) as archive:
        for file in sorted(root.rglob('*')):
            if file.is_file() and file != drop:
                key = file.relative_to(root).as_posix()
                raw = override[key] if override and key in override else file.read_bytes()
                entry = tarfile.TarInfo(key)
                entry.size = len(raw)
                archive.addfile(entry, io.BytesIO(raw))


def run(args):
    with tempfile.TemporaryDirectory(prefix='reisun-static-rehearsal-') as temporary:
        scratch = Path(temporary)
        site = Path('/rehearsal') if args.nginx else scratch / 'site'
        if args.nginx and (not site.is_mount() or any(site.iterdir())):
            raise ValueError('Nginx mode requires a fresh empty Docker volume mounted at /rehearsal')
        old_tar, new_tar, negative_tar = (scratch / suffix for suffix in ('old.tar', 'new.tar', 'broken.tar'))
        if args.old.is_dir():
            package(args.old, old_tar)
        else:
            old_tar = args.old.resolve()
        package(args.candidate, new_tar)
        # Missing mandatory member on new tar is an archive validation failure.
        package(args.candidate, negative_tar, args.candidate / 'sitemap-index.xml')
        current_cli = Path(__file__).with_name('static_release.py')

        def call(action, *flags, cli=current_cli, reject=None):
            cmd = [sys.executable, str(cli), '--site-dir', str(site), action, *map(str, flags)]
            result = subprocess.run(cmd, text=True, capture_output=True, timeout=100)
            message = json.loads(result.stderr if result.returncode else result.stdout)
            if not reject:
                assert result.returncode == 0, message
            else:
                assert result.returncode != 0 and message['error']['code'] == reject, message
            print(json.dumps({'step': action, **message}, sort_keys=True), flush=True)
            return message

        call('stage', '--archive', old_tar, '--release', 'old', '--commit', args.old_sha, cli=args.old_controller)
        call('initialize', '--release', 'old', cli=args.old_controller)
        origin = contextlib.nullcontext('http://127.0.0.1:8080') if args.nginx else local_http(site)
        with origin as url:
            http = ('--url', url, '--host', 'www.reisun.cn', '--all-assets')
            old = call('verify', '--release', 'old', *http)
            call('stage', '--archive', negative_tar, '--release', 'invalid', '--commit', args.candidate_sha, reject='missing_artifact')
            removed_css = next((args.candidate / '_astro').glob('*.css'))
            package(args.candidate, negative_tar, drop=removed_css)
            call('stage', '--archive', negative_tar, '--release', 'missing-css', '--commit', args.candidate_sha, reject='missing_asset')
            ai_key = 'ai/index.html'
            ai = (args.candidate / ai_key).read_bytes()
            assert b'https://www.reisun.cn/ai' in ai
            package(args.candidate, negative_tar, override={ai_key: ai.replace(b'https://www.reisun.cn/ai', b'https://example.org/ai')})
            call('stage', '--archive', negative_tar, '--release', 'wrong-canonical', '--commit', args.candidate_sha, reject='invalid_canonical')
            map_key = 'sitemap-0.xml'
            sitemap = (args.candidate / map_key).read_bytes()
            ai_url = re.search(rb'<url><loc>https://www\.reisun\.cn/ai</loc>(?:<lastmod>[^<]+</lastmod>)?</url>', sitemap).group()
            package(args.candidate, negative_tar, override={map_key: sitemap.replace(ai_url, b'', 1)})
            call('stage', '--archive', negative_tar, '--release', 'missing-index-entry', '--commit', args.candidate_sha, reject='sitemap_mismatch')
            unknown_url = b'<url><loc>https://www.reisun.cn/ai/not-indexable</loc></url>'
            package(args.candidate, negative_tar, override={map_key: sitemap.replace(ai_url, ai_url + unknown_url, 1)})
            call('stage', '--archive', negative_tar, '--release', 'extra-index-entry', '--commit', args.candidate_sha, reject='sitemap_mismatch')
            package(args.candidate, negative_tar, override={ai_key: b'<script>0</script>'})
            call('stage', '--archive', negative_tar, '--release', 'invalid-ai-page', '--commit', args.candidate_sha, reject='invalid_canonical')
            lock = site / '.publish.lock'
            with lock.open('rb') as held:
                fcntl.flock(held, fcntl.LOCK_EX | fcntl.LOCK_NB)
                call('stage', '--archive', new_tar, '--release', 'locked', '--commit', args.candidate_sha, reject='publish_busy')
            call('stage', '--archive', new_tar, '--release', 'candidate', '--commit', args.candidate_sha)
            manifest = site / 'manifests/candidate.json'
            before = manifest.read_bytes()
            mode = manifest.stat().st_mode & 0o777

            def replace_fixture_manifest(content):
                temporary_manifest = manifest.with_suffix('.json.fixture')
                temporary_manifest.write_bytes(content)
                temporary_manifest.chmod(mode)
                temporary_manifest.replace(manifest)

            changed = json.loads(before)
            changed['files']['index.html']['sha256'] = '0' * 64
            replace_fixture_manifest(json.dumps(changed).encode())
            try:
                call('activate', '--release', 'candidate', '--expected-current', 'releases/old', *http, reject='manifest_mismatch')
                assert os.readlink(site / 'current') == 'releases/old'
            finally:
                replace_fixture_manifest(before)
            call('activate', '--release', 'candidate', '--expected-current', 'releases/old', *http)
            with urlopen(url + '/ai', timeout=3) as response:
                assert response.status == 200
            old_assets = json.loads((site / 'manifests/old.json').read_text())['files']
            for key, record in old_assets.items():
                if key.startswith('_astro/'):
                    with urlopen(url + '/' + key, timeout=4) as response:
                        assert hashlib.sha256(response.read()).hexdigest() == record['sha256']
            call('rollback', '--release', 'old', '--expected-current', 'releases/candidate', *http)
            if ai_key in old_assets:
                with urlopen(url + '/ai', timeout=3) as response:
                    assert hashlib.sha256(response.read()).hexdigest() == old_assets[ai_key]['sha256']
            else:
                try:
                    with urlopen(url + '/ai', timeout=3):
                        raise AssertionError('old version unexpectedly contains /ai')
                except HTTPError as error:
                    assert error.code == 404
            restored = call('verify', '--release', 'old', *http)
            assert restored['http_checked'] == old['http_checked']
            call('activate', '--release', 'candidate', '--expected-current', 'releases/old', *http)
            assert os.readlink(site / 'current') == 'releases/candidate'
            print('ROUND_TRIP_PASS: old -> candidate -> old -> candidate', flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--old', type=Path, required=True, help='Old distribution directory or tar')
    parser.add_argument('--old-controller', type=Path, required=True)
    parser.add_argument('--old-sha', required=True)
    parser.add_argument('--candidate', type=Path, required=True)
    parser.add_argument('--candidate-sha', required=True)
    parser.add_argument('--nginx', action='store_true', help='Use the isolated Nginx sidecar on loopback:8080 and fresh /rehearsal volume')
    run(parser.parse_args())

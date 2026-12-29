"""Offline QA: no network, host time changes, Docker or deployment access."""
import copy
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from scripts import quote_cycle as q


class QuoteCycle(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)
        self.root = Path(self.dir.name)
        self.template = q.read(q.TEMPLATE)
        self.now = q.instant(self.template['validUntil'])
        self.code = '1' * 40
        self.index = dict(batch='a' * 64, prices=q.prices(self.template), validUntil=self.template['validUntil'])

    def observe(self, when):
        return dict(copy.deepcopy(self.template), observedAt=q.stamp(when), validUntil=q.stamp(when + q.DAY))

    def test_renewal_and_recovery(self):
        for offset, outcome in [(-21601, 'unchanged'), (-21600, 'renew'), (-1, 'renew'), (0, 'expired'), (1, 'expired')]:
            now = self.now + offset
            self.assertEqual(q.decision(self.template, self.observe(now), self.template, now), outcome)
            if offset >= 0:
                with self.assertRaises(q.Refused):
                    q.validate(self.template, self.template, now)
        self.assertEqual(q.decision(self.template, self.template, self.template, self.now - 1), 'unchanged')
        now = self.now - 36000
        earlier = dict(self.observe(now), validUntil=q.stamp(now + 3600))
        self.assertEqual(q.decision(self.template, earlier, self.template, now), 'changed')

    def test_changes_explicit_denial_and_missing(self):
        at = self.now - 36000
        first = self.template['items'][0]['id']
        denied = q.withdraw(self.template, {first})
        self.assertNotIn(first, q.prices(denied))
        self.assertEqual(self.template['validUntil'], denied['validUntil'])
        for update in [dict(priceMinor=1), dict(availability='UNKNOWN', priceMinor=None), dict(availability='OUT_OF_STOCK')]:
            new = self.observe(at)
            new['items'][0].update(update)
            self.assertEqual(q.decision(self.template, new, self.template, at), 'changed')
        self.assertEqual(q.decision(denied, self.observe(at), self.template, at), 'changed')

    def test_candidate_rejected(self):
        at = self.now - 100
        for bad in [dict(items=[]), dict(source='https://example.org/'), dict(validUntil=q.stamp(at)),
                    dict(observedAt=q.stamp(at+1)), dict(validUntil=q.stamp(at+q.DAY+1))]:
            with self.assertRaises(q.Refused):
                q.decision(self.template, dict(self.observe(at), **bad), self.template, at)
        for bad in [dict(priceMinor=0), dict(priceMinor=True), dict(region='?'), dict(availability='?')]:
            new = self.observe(at)
            new['items'][0].update(bad)
            with self.assertRaises(q.Refused):
                q.decision(self.template, new, self.template, at)
        with self.assertRaisesRegex(q.Refused, 'out_of_order'):
            q.decision(self.observe(at), self.observe(at - 1), self.template, at)

    def test_protected_files(self):
        target = self.root / 'observation'
        q.save(target, self.template, True)
        q.save(target, self.template, True)
        with self.assertRaisesRegex(q.Refused, 'collision'):
            q.save(target, self.observe(self.now), True)
        for action in ('replace', 'fsync'):
            with patch.object(q.os, action, side_effect=OSError('interrupted')), self.assertRaises(OSError):
                q.save(target, self.observe(self.now))
            self.assertEqual(q.read(target), self.template)
            self.assertEqual(list(self.root.iterdir()), [target])

    @unittest.skipUnless(os.name == 'posix', 'Linux flock')
    def test_busy_then_stale(self):
        lock = self.root / 'lock'
        with q.exclusive(lock), self.assertRaisesRegex(q.Refused, 'busy'):
            with q.exclusive(lock):
                self.fail()
        with q.exclusive(lock):
            self.assertTrue(lock.is_file())

    def test_publisher_cas(self):
        with patch.object(q, 'active', return_value=('new', self.code, self.index)), patch.dict(os.environ, QUOTE_BASE='old'):
            with self.assertRaisesRegex(q.Refused, 'conflict'):
                q.select_batch('b' * 64, True, self.now)
        with patch.object(q, 'active', return_value=('old', self.code, self.index)), patch.object(q.subprocess, 'run'):
            with self.assertRaisesRegex(q.Refused, 'not_activated'):
                q.publish(self.code, 'old', 'b' * 64)

    def test_simulated_cycle(self):
        for offset, event in [(-36000, 'unchanged'), (-60, 'renew'), (1, 'expired')]:
            now = self.now + offset
            fresh = self.observe(now)
            batch = q.digest(q.encode(fresh))
            result = dict(status=event, candidate=fresh, count=len(fresh['items']))
            after = dict(self.index, batch=batch, validUntil=fresh['validUntil'])
            state = {'release': 'old'}
            with patch.object(q, 'STATE', self.root), patch.object(q.time, 'time', return_value=now), \
                    patch.object(q, 'command', side_effect=[self.code, '', 'yes']), \
                    patch.object(q, 'active', return_value=('old', self.code, self.index)), \
                    patch.object(q, 'load', return_value=self.template), patch.object(q, 'acquire', return_value=result), \
                    patch.object(q, 'publish', return_value=('new', after)) as publish, patch.object(q, 'public') as public:
                q.cycle('run', self.code, '', state)
                self.assertEqual(state['reason'], event)
                if event == 'unchanged':
                    publish.assert_not_called()
                    public.assert_called_once_with(self.index)
                else:
                    publish.assert_called_once_with(self.code, 'old', batch)
                    public.assert_called_once_with(after)
                    self.assertEqual(q.read(q.batch_file(batch)), fresh)

    def test_retry_and_fail_closed(self):
        for error, attempts in [('network', 4), ('incomplete', 1), ('unknown', 1), ('source', 1)]:
            with patch.object(q, 'STATE', self.root), patch.object(q, 'command', side_effect=[self.code, '', 'yes']), \
                    patch.object(q, 'active', return_value=('old', self.code, self.index)), \
                    patch.object(q, 'load', return_value=self.template), patch.object(q.time, 'sleep'), \
                    patch.object(q, 'acquire', return_value=dict(status=error)) as reader, patch.object(q, 'publish') as publish:
                with self.assertRaisesRegex(q.Refused, error):
                    q.cycle('run', self.code, '', {})
                self.assertEqual(reader.call_count, attempts)
                publish.assert_not_called()
                self.assertFalse(list(self.root.iterdir()))

    def test_alert_recovery(self):
        at = self.now - 7200
        state = dict(attempt=q.stamp(at))
        self.assertEqual(q.alarms(state, self.index, at), [])
        self.assertEqual(q.alarms(dict(state, failures=2), self.index, at+3601, True),
                         ['acquisition', 'expiry', 'heartbeat', 'public'])
        with patch.object(q, 'STATE', self.root), patch.object(q.time, 'time', return_value=at), \
                patch.object(q, 'command', return_value='schedule'), patch.object(q, 'public'), \
                patch.object(q, 'active', return_value=('live', self.code, self.index)):
            for failures in [2, 3, 0, 0]:
                q.watch(dict(state, failures=failures), True)
            self.assertEqual([r['state'] for r in q.read(self.root / 'alerts.json')], ['alert', 'recovered'])

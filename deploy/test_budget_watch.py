import base64
import importlib.util
import json
import unittest
from datetime import datetime, timezone
from pathlib import Path

spec = importlib.util.spec_from_file_location('budget_watch', Path(__file__).with_name('budget-watch.py'))
watch = importlib.util.module_from_spec(spec)
spec.loader.exec_module(watch)


class BudgetTest(unittest.TestCase):
    config = {'budget_id': 'budget-1', 'billing_account': 'billing-1', 'currency': 'THB', 'amount': 250, 'stop_fraction': '0.8'}
    now = datetime(2026, 9, 18, tzinfo=timezone.utc)

    def message(self, **changes):
        data = {'costAmount': 200, 'budgetAmount': 250, 'costIntervalStart': '2026-09-01T07:00:00Z',
                'currencyCode': 'THB', 'budgetAmountType': 'SPECIFIED_AMOUNT'}
        data.update(changes)
        return {'attributes': {'budgetId': 'budget-1', 'billingAccountId': 'billing-1', 'schemaVersion': '1.0'},
                'data': base64.b64encode(json.dumps(data).encode()).decode()}

    def test_threshold(self):
        for cost, expected in [(199.99, False), (200, True), (250, True)]:
            self.assertEqual(watch.should_stop(self.message(costAmount=cost), self.config, self.now), expected)

    def test_forecast_does_not_stop(self):
        self.assertFalse(watch.should_stop(self.message(costAmount=100, forecastThresholdExceeded=1), self.config, self.now))

    def test_wrong_budget(self):
        message = self.message()
        message['attributes']['budgetId'] = 'another-budget'
        self.assertFalse(watch.should_stop(message, self.config, self.now))

    def test_old_period(self):
        self.assertFalse(watch.should_stop(self.message(costIntervalStart='2026-08-01T07:00:00Z'), self.config, self.now))

    def test_future_period(self):
        self.assertFalse(watch.should_stop(self.message(costIntervalStart='2026-10-01T07:00:00Z'), self.config, self.now))

    def test_currency_or_amount_changed(self):
        for data in [{'currencyCode': 'USD'}, {'budgetAmount': 1000}, {'costAmount': 'NaN'}]:
            self.assertFalse(watch.should_stop(self.message(**data), self.config, self.now))

    def test_bad_payload(self):
        message = self.message()
        message['data'] = 'invalid!'
        self.assertFalse(watch.should_stop(message, self.config, self.now))

    def test_month_boundary_uses_billing_timezone(self):
        # September 1 UTC is still August in the billing timezone.
        now = datetime(2026, 9, 1, 1, tzinfo=timezone.utc)
        self.assertTrue(watch.should_stop(self.message(costIntervalStart='2026-08-01T07:00:00Z'), self.config, now))


if __name__ == '__main__':
    unittest.main()

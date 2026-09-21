#!/usr/bin/env python3
"""Pull Billing notifications and stop only this VM at 80% of its monthly budget."""
import base64
import json
import sys
from datetime import datetime, timezone
from decimal import Decimal, InvalidOperation
from pathlib import Path
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

CONFIG = Path('/etc/pillbox-budget.json')
LATCH = Path('/var/lib/pillbox-budget/stop-period')
PACIFIC = ZoneInfo('America/Los_Angeles')


def period(now):
    return now.astimezone(PACIFIC).strftime('%Y-%m')


def should_stop(message, config, now):
    attrs = message.get('attributes', {})
    if attrs.get('budgetId') != config['budget_id']:
        return False
    if attrs.get('billingAccountId') != config['billing_account']:
        return False
    if attrs.get('schemaVersion') != '1.0':
        return False
    try:
        data = json.loads(base64.b64decode(message['data'], validate=True))
        start = datetime.fromisoformat(data['costIntervalStart'].replace('Z', '+00:00'))
        cost = Decimal(str(data['costAmount']))
        amount = Decimal(str(data['budgetAmount']))
        if start.tzinfo is None or start > now or period(start) != period(now):
            return False
        if data.get('currencyCode') != config['currency']:
            return False
        if data.get('budgetAmountType') != 'SPECIFIED_AMOUNT':
            return False
        if not cost.is_finite() or not amount.is_finite():
            return False
        if amount != Decimal(str(config['amount'])):
            return False
        return cost >= amount * Decimal(str(config['stop_fraction']))
    except (KeyError, ValueError, TypeError, InvalidOperation):
        return False


def request_json(url, token=None, data=None):
    headers = {'Metadata-Flavor': 'Google'} if token is None else {
        'Authorization': 'Bearer ' + token, 'Content-Type': 'application/json',
    }
    req = Request(url, headers=headers, data=None if data is None else json.dumps(data).encode())
    with urlopen(req, timeout=40) as response:
        return json.load(response)


def main():
    config = json.loads(CONFIG.read_text())
    now = datetime.now(timezone.utc)
    current_period = period(now)
    token = request_json(
        'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token'
    )['access_token']
    subscription = 'https://pubsub.googleapis.com/v1/' + config['subscription']
    # A durable latch retries a failed stop and also stops a manual restart in the same month.
    stop = LATCH.exists() and LATCH.read_text().strip() == current_period
    batch = request_json(subscription + ':pull', token, {'maxMessages': 100})
    ack_ids = []
    for entry in batch.get('receivedMessages', []):
        stop = should_stop(entry['message'], config, now) or stop
        ack_ids.append(entry['ackId'])
    if stop:
        LATCH.parent.mkdir(parents=True, exist_ok=True)
        LATCH.write_text(current_period)
    if ack_ids:
        request_json(subscription + ':acknowledge', token, {'ackIds': ack_ids})
    if stop:
        project, zone, instance = config['project'], config['zone'], config['instance']
        result = request_json(
            f'https://compute.googleapis.com/compute/v1/projects/{project}/zones/{zone}/instances/{instance}/stop',
            token, {},
        )
        if result.get('error'):
            raise RuntimeError('Compute Engine rejected the stop operation')
        print(f'Budget threshold reached: stop requested for {instance}; operation={result.get("name")}')
    else:
        print(f'Budget check OK: {len(ack_ids)} notifications processed')


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'Budget check failed: {type(error).__name__}: {error}', file=sys.stderr)
        sys.exit(1)

#!/usr/bin/env python3
"""Verify the deployed app without printing credentials or changing application data."""
import json
import re
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

credentials = json.loads(Path(__file__).with_name('credentials.local').read_text())
base = credentials['url']
checks = 0


def check(path, expected=200, data=None, token=None):
    global checks
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = 'Bearer ' + token
    req = Request(base + path, headers=headers, data=None if data is None else json.dumps(data).encode())
    try:
        response = urlopen(req, timeout=30)
    except HTTPError as error:
        response = error
    with response:
        status, body = response.status, response.read()
    assert status == expected, f'{path}: expected {expected}, got {status}'
    checks += 1
    return body


html = check('/').decode()
for asset in re.findall(r'(?:src|href)="(/assets/[^\"]+)"', html):
    check(asset)
check('/calendar')
health = json.loads(check('/api/health'))
assert health['ok'] is True and health['database'] == 'up'
check('/api/intake-logs', 401)
check('/api/device/sync', 401)
check('/api/auth/login', 401, {'email': credentials['email'], 'password': 'deliberately-wrong-test-password'})
check('/api/auth/register', 400, {'email': 'invalid-email', 'password': '', 'name': ''})
session = json.loads(check('/api/auth/login', 201, data={'email': credentials['email'], 'password': credentials['password']}))
token = session['access_token']
profile = json.loads(check('/api/auth/me', token=token))
assert profile['email'] == credentials['email']
for endpoint in ['/api/medications', '/api/devices', '/api/intake-logs', '/api/schedules/timetable', '/api/schedules/today']:
    check(endpoint, token=token)
print(f'PASS: {checks} live HTTPS checks; login and database verified; no application data changed')

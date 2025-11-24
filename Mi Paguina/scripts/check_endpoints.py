import requests

BASE = 'http://127.0.0.1:5000'

s = requests.Session()
print('GET /admin/status before login')
try:
    r = s.get(BASE + '/admin/status', timeout=5)
    print(r.status_code, r.text)
except Exception as e:
    print('Error:', e)

print('\nPOST /admin/login with password "admin"')
try:
    r = s.post(BASE + '/admin/login', json={'password': 'admin'}, timeout=5)
    print(r.status_code, r.text)
except Exception as e:
    print('Error:', e)

print('\nGET /admin/status after login')
try:
    r = s.get(BASE + '/admin/status', timeout=5)
    print(r.status_code, r.text)
except Exception as e:
    print('Error:', e)

print('\nGET /news (public)')
try:
    r = s.get(BASE + '/news', timeout=5)
    print(r.status_code, r.text[:1000])
except Exception as e:
    print('Error:', e)

print('\nDone')

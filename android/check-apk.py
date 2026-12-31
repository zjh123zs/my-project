"""Check the actual ZIP payload of an ordinary or study debug APK (Python 3)."""
import argparse
import re
from zipfile import ZipFile

parser = argparse.ArgumentParser()
parser.add_argument('edition', choices=('ordinary', 'study'))
parser.add_argument('apk')
args = parser.parse_args()
study = args.edition == 'study'


def require(condition, message):
    if not condition:
        raise SystemExit('FAIL: ' + message)


with ZipFile(args.apk) as apk:
    require(apk.testzip() is None, 'corrupt archive')
    files = set(apk.namelist())
    page = apk.read('assets/index.html').decode('utf-8')
    scripts = re.findall(r'<script[^>]+src="([^"]+)"', page)
    for name in ('app.js', 'session.js', 'storage.js', 'week.js', 'personal.js', 'companion.js', 'frames.js', 'lower-frames.js'):
        require(name in scripts, 'missing reference ' + name)
    for name in scripts + ['style.css', 'personal.css', 'companion.css', 'ATTRIBUTION.txt']:
        require('assets/' + name in files, 'missing asset ' + name)
    for widget in ('accountEntry','weekGrid','account','accountEdit','allRecords','avatarFile'):
        require('id="' + widget + '"' in page, 'missing personal center control ' + widget)
    require('id="modal"' in page, 'training dialog missing')
    require(('assets/usability-test.js' in files) == study, 'recorder payload')
    require(('usability-test.js' in scripts) == study, 'recorder script')
    require(('id="testPanel"' in page) == study, 'study controls')
    dex = [apk.read(f) for f in files if re.fullmatch(r'classes[0-9]*\.dex', f)]
    require(any(b'Lcn/movemate/course/MainActivity;' in d for d in dex), 'missing main activity')
    for token in (b'Lcn/movemate/course/StudyActivity;', b'TEST_CSV:', b'TEST_EXPORT_OK'):
        require(any(token in d for d in dex) == study, token.decode())
print('PASS:', args.edition, 'assets and native export isolation')

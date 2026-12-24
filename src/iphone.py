"""The iPhone and iPad install file: a profile with one thing in it, a Home Screen icon that opens Magnate Trader full screen, like an app.
usage: python3 src/iphone.py [address of the app]   (needs icons/t-icon-360.png, no larger than 400 px, as Apple asks)"""
import plistlib, sys, uuid
from pathlib import Path
R = Path(__file__).resolve().parent.parent
# follows the newest version on the "sayt" branch; change it here once the site has its own address
URL = sys.argv[1] if len(sys.argv) > 1 else 'https://raw.githack.com/xyoutube70-ai/ai-studio-bot/sayt/trader/index.html'
ID = 'uz.magnatefx.trader.iphone'
u = lambda s: str(uuid.uuid5(uuid.NAMESPACE_DNS, s)).upper()  # always the same, so a newer file replaces the older one
clip = {
    'PayloadType': 'com.apple.webClip.managed', 'PayloadVersion': 1, 'PayloadIdentifier': ID + '.icon', 'PayloadUUID': u(ID + '.icon'),
    'PayloadDisplayName': 'Magnate Trader belgisi', 'PayloadDescription': 'Bosh ekranga Magnate Trader belgisini qoʻshadi.',
    'Label': 'Magnate Trader', 'URL': URL, 'Icon': (R / 'icons/t-icon-360.png').read_bytes(),
    'FullScreen': True, 'IsRemovable': True, 'Precomposed': True, 'IgnoreManifestScope': False,
}
profile = {
    'PayloadType': 'Configuration', 'PayloadVersion': 1, 'PayloadIdentifier': ID, 'PayloadUUID': u(ID),
    'PayloadDisplayName': 'Magnate Trader', 'PayloadOrganization': 'Magnate FX',
    'PayloadDescription': 'Bosh ekranga Magnate Trader ilovasining belgisini qoʻshadi. Telefon sozlamalarini oʻzgartirmaydi, istalgan payt oʻchirish mumkin.',
    'PayloadContent': [clip],
}
out = R / 'trader/Magnate-Trader.mobileconfig'
out.write_bytes(plistlib.dumps(profile, sort_keys=False))
print('iphone', out.stat().st_size, URL)

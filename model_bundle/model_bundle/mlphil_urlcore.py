"""ML Phil URL model — shared URL canonicalisation + feature code.

Used identically by training, evaluation and inference (single source of truth).
URL string analysis only: this module never resolves, fetches or opens a URL.
"""
from __future__ import annotations
import ipaddress, math, re
from collections import Counter
from functools import lru_cache
from urllib.parse import urlsplit, parse_qsl
import numpy as np
import tldextract

_EXT = tldextract.TLDExtract(suffix_list_urls=())   # bundled PSL snapshot, no network
_SCHEME = re.compile(r'^[a-z][a-z0-9+.-]*://', re.I)

# Shared-hosting / user-content platforms: a tenant subdomain is a separate site,
# so grouping + reputation must use the full hostname, not the registered domain.
PLATFORMS = frozenset('''
blogspot.com blogger.com wordpress.com wixsite.com wix.com weebly.com weeblysite.com
000webhostapp.com firebaseapp.com web.app github.io gitlab.io netlify.app vercel.app
pages.dev workers.dev r2.dev glitch.me herokuapp.com azurewebsites.net appspot.com
cloudfront.net amazonaws.com ngrok.io ngrok-free.app ngrok.app duckdns.org no-ip.org
ddns.net hopto.org zapto.org sites.google.com godaddysites.com square.site webflow.io
framer.app framer.website craftum.io tilda.ws mystrikingly.com strikingly.com jimdo.com
jimdofree.com yolasite.com site123.me ucoz.ru ucoz.net narod.ru tripod.com
angelfire.com webnode.page webnode.com ipfs.io dweb.link cloudflare-ipfs.com
myshopify.com repl.co replit.dev replit.app onrender.com fly.dev surge.sh
backblazeb2.com storage.googleapis.com windows.net sharepoint.com
1drv.ms my.canva.site canva.site notion.site typedream.app carrd.co
firebasestorage.googleapis.com page.link qrco.de qrfy.io linktr.ee
contaboserver.net blob.core.windows.net web.core.windows.net
'''.split())

SHORTENERS = frozenset('''bit.ly tinyurl.com t.co goo.gl ow.ly is.gd buff.ly cutt.ly rb.gy
rebrand.ly shorturl.at tiny.cc s.id v.gd bl.ink t.ly lnkd.in qr.ae'''.split())

# Frequently impersonated brands (lower-case tokens). A brand token in the
# hostname/path while the registered domain is NOT that brand is a classic lure.
BRANDS = frozenset('''
paypal apple icloud itunes microsoft office365 office outlook hotmail live onedrive
sharepoint netflix amazon aws prime chase wellsfargo bankofamerica citibank citi
hsbc barclays santander natwest lloyds halifax dhl fedex usps ups royalmail auspost
postnl swisspost laposte correos poste canadapost instagram facebook meta whatsapp
telegram messenger coinbase binance kraken metamask blockchain trustwallet ledger
steam steamcommunity epicgames roblox adobe docusign dropbox linkedin google gmail
yahoo aol att verizon tmobile xfinity comcast spectrum irs hmrc gov ebay walmart
costco bestbuy americanexpress amex mastercard visa discover capitalone usaa
navyfederal sbi hdfc icici axis paytm phonepe kotak airtel jio netbanking
alibaba aliexpress taobao rakuten mercadolibre mercadopago nubank bradesco itau
caixa santander bancodobrasil sparkasse volksbank postbank ing rabobank abnamro
kbc belfius bnpparibas societegenerale creditagricole orange free sfr bouygues
vodafone o2 telstra optus allegro olx booking airbnb uber zoom webex slack
discord twitter x tiktok snapchat spotify yandex mailru vk sberbank tinkoff
wetransfer godaddy namecheap cpanel webmail roundcube zimbra
'''.split())
_GENERIC = {'x', 'free', 'live', 'meta', 'gov', 'axis', 'discover', 'prime', 'office', 'orange', 'messenger', 'ledger', 'booking', 'ing', 'poste', 'citi'}
BRANDS = frozenset(BRANDS - _GENERIC)
_BRAND_SHORT_OK = {'o2', 'aol', 'ups', 'kbc', 'sbi', 'sfr', 'ebay', 'visa', 'jio', 'vk', 'aws', 'irs', 'usps', 'dhl', 'att', 'amex', 'uber', 'zoom', 'olx'}
_BRAND_MATCH = frozenset(b for b in BRANDS if len(b) >= 5)  # substring match only for longer tokens

LURE_WORDS = frozenset('''login logon signin sign-in verify verification secure account accounts update
password passwd credential wallet billing invoice payment confirm recover recovery reset
auth authenticate suspend suspended unlock support bonus gift giveaway crypto claim
reward refund prize unusual activity limited restore validate validation webscr
session token otp kyc banking customer service helpdesk alert notice security'''.split())

# Marketing / click-tracking parameters carry no information about the destination -> removed.
_TRACKING = re.compile(r'^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|yclid|mc_cid|mc_eid|_hsenc|_hsmi|igshid|mkt_tok|oly_anon_id|oly_enc_id|vero_id|_ga|_gl|ref_src)$')

FILE_EXT = re.compile(r'\.(php|html?|aspx?|jsp|cgi|exe|zip|apk|scr|js)$', re.I)


class BadURL(ValueError):
    pass


@lru_cache(maxsize=200_000)
def _ext(host: str):
    return _EXT(host)


def parse(raw: str) -> dict:
    """Canonicalise a URL string into scheme-free, www-free parts.

    Training datasets disagree on whether URLs carry a scheme, 'www.' or a
    trailing slash, and those artefacts correlate with the label (proved in the
    audit), so the model must never see them.
    """
    if not isinstance(raw, str):
        raise BadURL('not a string')
    text = raw.strip()
    if not text or len(text) > 4096 or re.search(r'[\x00-\x1f\x7f\s]', text):
        raise BadURL('empty/too long/whitespace')
    m = _SCHEME.match(text)
    if m and not text.lower().startswith(('http://', 'https://')):
        raise BadURL('non-http scheme')
    if not m:
        text = 'http://' + text
    text = text.replace('\\', '/')
    try:
        p = urlsplit(text)
        host = (p.hostname or '').lower().rstrip('.')
        port = p.port
    except ValueError as e:
        raise BadURL('unparseable') from None
    if not host or ' ' in host:
        raise BadURL('no host')
    userinfo = p.netloc.rsplit('@', 1)[0] if '@' in p.netloc else ''
    if host.startswith('www.') and host.count('.') >= 2:
        host = host[4:]
    path = p.path or ''
    if path == '/':
        path = ''
    query = '&'.join(kv for kv in (p.query or '').split('&') if kv and not _TRACKING.match(kv.split('=', 1)[0].lower()))
    try:
        ip = ipaddress.ip_address(host.strip('[]'))
        is_ip = True
    except ValueError:
        ip = None
        is_ip = False
    if is_ip:
        reg, sub, suffix, sld = 'ip:' + host, '', '', ''
    else:
        e = _ext(host)
        sld, suffix, sub = e.domain or '', e.suffix or '', e.subdomain or ''
        reg = f'{sld}.{suffix}' if sld and suffix else host
    if port in (80, 443):
        port = None
    platform = None
    for cand in (reg, '.'.join(host.split('.')[-3:])):
        if cand in PLATFORMS:
            platform = cand
    group = host if platform else reg          # unit of grouping / independence
    canon = (userinfo + '@' if userinfo else '') + host + (f':{port}' if port else '') + path + ('?' + query if query else '')
    return dict(canon=canon, host=host, path=path, query=query, reg=reg, sld=sld,
                suffix=suffix, sub=sub, is_ip=is_ip, port=port, userinfo=userinfo,
                platform=platform, group=group)


def shape(p: dict) -> str:
    if not p['path'] and not p['query']:
        return 'root'
    depth = len([s for s in p['path'].split('/') if s])
    return 'shallow' if depth <= 1 and not p['query'] else 'deep'


def _entropy(s: str) -> float:
    if not s:
        return 0.0
    c = Counter(s); n = len(s)
    return -sum(v / n * math.log2(v / n) for v in c.values())


def _brand_hits(text: str, exclude: str) -> int:
    toks = set(re.findall(r'[a-z0-9]+', text))
    hits = {t for t in toks if t in BRANDS and (len(t) >= 4 or t in _BRAND_SHORT_OK)}
    # embedded brand substrings in longer tokens (e.g. paypal-secure, appleid)
    for t in toks:
        if len(t) > 6:
            for b in _BRAND_MATCH:
                if b in t and b != t:
                    hits.add(b)
    hits.discard(exclude)
    return len(hits)


NUM_FEATURES = [
    'host_len', 'n_labels', 'sub_labels', 'max_label_len', 'host_digits', 'host_hyphens',
    'host_entropy', 'sld_len', 'sld_digits', 'sld_hyphens', 'suffix_len', 'suffix_is_cc',
    'is_ip', 'punycode', 'platform', 'shortener', 'has_port', 'userinfo',
    'path_len', 'path_depth', 'query_len', 'n_params', 'file_ext', 'path_digits_ratio',
    'path_entropy', 'max_token_len', 'pct_count', 'embedded_url', 'double_slash',
    'brand_in_sub', 'brand_in_path', 'brand_in_sld_mixed', 'lure_words_host', 'lure_words_path',
    'tilde', 'at_in_path', 'is_root', 'is_shallow',
]


def numeric(p: dict) -> list[float]:
    host, path, query, sld, sub, suffix = p['host'], p['path'], p['query'], p['sld'], p['sub'], p['suffix']
    labels = host.split('.')
    pq = (path + '?' + query).lower()
    toks_path = re.findall(r'[a-z0-9]+', pq)
    depth = len([s for s in path.split('/') if s])
    sh = shape(p)
    sld_brand_mixed = 0.0
    for b in _BRAND_MATCH:
        if b in sld and sld != b:
            sld_brand_mixed = 1.0; break
    return [
        len(host), len(labels), len(sub.split('.')) if sub else 0, max(map(len, labels)),
        sum(c.isdigit() for c in host), host.count('-'), _entropy(host),
        len(sld), sum(c.isdigit() for c in sld), sld.count('-'), len(suffix),
        float(len(suffix.split('.')[-1]) == 2), float(p['is_ip']), float('xn--' in host),
        float(p['platform'] is not None), float(p['reg'] in SHORTENERS or host in SHORTENERS),
        float(p['port'] is not None), float(bool(p['userinfo'])),
        len(path), depth, len(query), len(parse_qsl(query, keep_blank_values=True)),
        float(bool(FILE_EXT.search(path))), sum(c.isdigit() for c in pq) / max(len(pq), 1),
        _entropy(pq), max(map(len, toks_path)) if toks_path else 0, pq.count('%'),
        float(bool(re.search(r'https?(:|%3a)', pq))), float('//' in path),
        float(_brand_hits(sub, sld) > 0), float(_brand_hits(pq, sld) > 0), sld_brand_mixed,
        sum(t in LURE_WORDS for t in re.findall(r'[a-z]+', sub + '.' + sld)),
        sum(t in LURE_WORDS for t in re.findall(r'[a-z]+', pq)),
        float('~' in path), float('@' in pq), float(sh == 'root'), float(sh == 'shallow'),
    ]


def numeric_matrix(parsed: list[dict]) -> np.ndarray:
    X = np.asarray([numeric(p) for p in parsed], dtype=np.float32)
    assert X.shape[1] == len(NUM_FEATURES)
    return X


def host_text(p: dict) -> str:
    # TLD + labels with boundary markers; sld kept so char-ngrams see brand lookalikes.
    return '^' + p['host'] + '$'


def path_text(p: dict) -> str:
    return (p['path'] + ('?' + p['query'] if p['query'] else '')).lower()[:400]


# ---------------- extra features (need small resource files) ----------------
EXTRA_BRANDS = frozenset('''opensea uniswap pancakeswap phantom exodus atomicwallet trezor walletconnect
solana ethereum kucoin bybit okx bitget robinhood revolut wise venmo cashapp zelle klarna
docusign dropbox wetransfer onedrive outlook microsoft office365 netflix disney hbomax
roblox fortnite playstation xbox nintendo telegram whatsapp signal instagram tiktok
paypal amazon apple icloud google youtube facebook linkedin twitter spotify'''.split())
LOOKALIKE_BRANDS = sorted({b for b in (BRANDS | EXTRA_BRANDS) if len(b) >= 5})
_HOMO = str.maketrans({'0': 'o', '1': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '$': 's'})
EXTRA_FEATURES = ['lookalike_d1', 'lookalike_d2', 'brand_token_in_host', 'lm_sld', 'lm_min3', 'vowel_ratio', 'consonant_run', 'tld_id']


class CharLM:
    """add-k smoothed char trigram LM over '^sld$' strings."""
    def __init__(self, tri=None, bi=None, k=0.1, V=40):
        self.tri, self.bi, self.k, self.V = tri or {}, bi or {}, k, V
    @classmethod
    def fit(cls, words):
        tri, bi = Counter(), Counter()
        for w in words:
            s = '^^' + w + '$'
            for i in range(len(s) - 2):
                tri[s[i:i+3]] += 1; bi[s[i:i+2]] += 1
        return cls(dict(tri), dict(bi))
    def logps(self, w):
        s = '^^' + w + '$'
        return [math.log((self.tri.get(s[i:i+3], 0) + self.k) / (self.bi.get(s[i:i+2], 0) + self.k * self.V)) for i in range(len(s) - 2)]


def extra(p: dict, lm: CharLM, tld_index: dict) -> list[float]:
    from rapidfuzz.distance import Levenshtein
    sld = p['sld']
    toks = set(re.split(r'[-.]', (p['sub'] + '.' + sld).lower())) | {sld}
    toks |= {t.translate(_HOMO) for t in toks}
    toks = {t for t in toks if len(t) >= 4}
    d1 = d2 = 0.0; tokhit = 0.0
    for t in toks:
        for b in LOOKALIKE_BRANDS:
            if abs(len(t) - len(b)) > 2: 
                if b in t and t != b: tokhit = 1.0
                continue
            if t == b:
                if t != sld: tokhit = 1.0
                continue
            d = Levenshtein.distance(t, b, score_cutoff=2)
            if d == 1: d1 = 1.0
            elif d == 2 and len(b) >= 7: d2 = 1.0
            if b in t: tokhit = 1.0
    if sld in LOOKALIKE_BRANDS:      # the brand's own domain is not a lookalike of itself
        d1 = d2 = 0.0
    lp = lm.logps(sld) if sld and not p['is_ip'] else [0.0]
    letters = [c for c in sld if c.isalpha()]
    vow = sum(c in 'aeiou' for c in letters) / max(len(letters), 1)
    runs = re.findall(r'[bcdfghjklmnpqrstvwxz]+', sld)
    tld = (p['suffix'].split('.')[-1] if p['suffix'] else ('<ip>' if p['is_ip'] else '<none>'))
    return [d1, d2, tokhit, float(np.mean(lp)), float(np.min(lp)) if lp else 0.0, vow,
            max(map(len, runs)) if runs else 0, float(tld_index.get(tld, 0))]

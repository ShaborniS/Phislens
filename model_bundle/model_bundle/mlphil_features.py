"""Featurisation shared by training and inference."""
import numpy as np, scipy.sparse as sp
from sklearn.feature_extraction.text import HashingVectorizer
import mlphil_urlcore as U

HOST_HV = HashingVectorizer(analyzer='char', ngram_range=(2, 5), n_features=2**20, alternate_sign=False, norm=None, lowercase=False)
PATH_HV = HashingVectorizer(analyzer='char', ngram_range=(3, 5), n_features=2**20, alternate_sign=False, norm=None, lowercase=False)
WORD_HV = HashingVectorizer(analyzer='word', token_pattern=r'[a-z0-9]{2,}', n_features=2**18, alternate_sign=False, norm=None, lowercase=False)

def parts_from_rows(df):
    cols = ['canon','host','path','query','reg','sld','suffix','sub','is_ip','port','userinfo','platform','group']
    recs = df[cols].to_dict('records')
    for r in recs:
        if r['platform'] is not None and r['platform'] != r['platform']:  # NaN -> None
            r['platform'] = None
        if r['port'] is not None and r['port'] == r['port']:
            r['port'] = int(r['port'])
        else:
            r['port'] = None
        for k in ('path','query','sub','sld','suffix','userinfo'):
            if r[k] is None or r[k] != r[k]: r[k] = ''
    return recs

def raw_blocks(parsed):
    host = HOST_HV.transform([U.host_text(p) for p in parsed])
    pth = PATH_HV.transform([U.path_text(p) for p in parsed])
    wrd = WORD_HV.transform([U.path_text(p) + ' ' + p['sub'].replace('.', ' ') for p in parsed])
    num = U.numeric_matrix(parsed)
    return host.tocsr(), pth.tocsr(), wrd.tocsr(), num

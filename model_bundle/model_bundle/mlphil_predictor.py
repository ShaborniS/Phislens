"""ML Phil URL predictor — URL-string risk signal only. Never fetches/opens the URL. No pickle."""
from __future__ import annotations
import json, sys
from pathlib import Path
import numpy as np, scipy.sparse as sp, lightgbm as lgb

class URLRisk:
    def __init__(self, bundle_dir):
        d = Path(bundle_dir); sys.path.insert(0, str(d))
        import mlphil_urlcore as U, mlphil_features as F
        self.U, self.F = U, F
        self.meta = json.loads((d / 'metadata.json').read_text())
        self.A = dict(np.load(d / 'text_models.npz'))
        self.gbm = lgb.Booster(model_file=str(d / 'gbm.txt'))
        r = json.loads((d / 'resources.json').read_text())
        self.lm = U.CharLM(r['lm_tri'], r['lm_bi']); self.tld_index = r['tld_index']
        self.thr_high, self.thr_med = float(self.meta['thr_high']), float(self.meta['thr_medium'])
        assert self.gbm.feature_name() == self.meta['feats'], 'feature schema mismatch'

    def _text(self, kind, blocks):
        mats = []
        for n in self.meta['text_blocks'][kind]:
            M = blocks[n].astype(np.float64).tocsr(copy=True); M.data = 1.0 + np.log(M.data)
            M = M @ sp.diags(self.A[f'{kind}__{n}__idf'].astype(np.float64))
            nr = np.sqrt(np.asarray(M.multiply(M).sum(1)).ravel()); nr[nr == 0] = 1
            mats.append(sp.diags(1 / nr) @ M)
        return sp.hstack(mats, format='csr') @ self.A[f'{kind}__coef'].astype(np.float64) + self.A[f'{kind}__intercept'][0]

    def score_many(self, urls):
        parsed, ok = [], []
        for u in urls:
            try: parsed.append(self.U.parse(u)); ok.append(True)
            except self.U.BadURL: ok.append(False)
        out = np.full(len(urls), np.nan)
        if parsed:
            h, p, w, num = self.F.raw_blocks(parsed)
            extra = np.asarray([self.U.extra(q, self.lm, self.tld_index) for q in parsed], dtype=np.float32)
            b = {'host': h, 'path': p, 'word': w}
            X = np.hstack([num, extra, self._text('host', b)[:, None], self._text('path', b)[:, None]])
            out[np.where(ok)[0]] = self.gbm.predict(X)
        return out

    def assess(self, url):
        s = float(self.score_many([url])[0])
        if np.isnan(s): return dict(risk='INVALID', score=None, note='Not a valid public http(s) URL string')
        risk = 'HIGH' if s >= self.thr_high else ('MEDIUM' if s >= self.thr_med else 'LOW')
        note = {'HIGH': 'URL pattern strongly resembles phishing', 'MEDIUM': 'Some phishing-like URL patterns; be careful',
                'LOW': 'No strong URL-pattern warning. NOT a safety guarantee.'}[risk]
        return dict(risk=risk, score=round(s, 4), note=note)

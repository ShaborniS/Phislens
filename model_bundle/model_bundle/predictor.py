"""Website entry point: same interface as the v5 bundle (URLRiskV5, thr_alert, thr_review)."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from mlphil_predictor import URLRisk


class URLRiskV5(URLRisk):
    def __init__(self, bundle_dir):
        super().__init__(bundle_dir)
        self.thr_alert, self.thr_review = self.thr_high, self.thr_med

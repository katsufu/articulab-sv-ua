import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = (
    shutil.which("chrome")
    or shutil.which("google-chrome")
    or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
)
URL = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:5173/"
OUT_PNG = Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / "qa_snapshots" / "app_live_ui.png"
OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
TMP_PROFILE = Path(tempfile.gettempdir()) / "articulab_chrome_qa_live"
TMP_PROFILE.mkdir(parents=True, exist_ok=True)

cmd = [
    CHROME,
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    f"--user-data-dir={TMP_PROFILE}",
    "--window-size=1440,1060",
    "--hide-scrollbars",
    "--virtual-time-budget=3500",
    f"--screenshot={OUT_PNG}",
    URL,
]
res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
print("returncode:", res.returncode)
print("exists:", OUT_PNG.exists(), "size:", OUT_PNG.stat().st_size if OUT_PNG.exists() else 0)

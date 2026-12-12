import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CHROME = (
    shutil.which("chrome")
    or shutil.which("google-chrome")
    or r"C:\Program Files\Google\Chrome\Application\chrome.exe"
)
HTML_URI = (ROOT / "qa_snapshots" / "contact_sheet.html").as_uri()
OUT_PNG = ROOT / "qa_snapshots" / "contact_sheet.png"
TMP_PROFILE = Path(tempfile.gettempdir()) / "articulab_chrome_qa"
TMP_PROFILE.mkdir(parents=True, exist_ok=True)

cmd = [
    CHROME,
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    f"--user-data-dir={TMP_PROFILE}",
    "--window-size=1820,1220",
    "--hide-scrollbars",
    f"--screenshot={OUT_PNG}",
    HTML_URI,
]
res = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
print("returncode:", res.returncode)
if res.stderr:
    print("stderr:", res.stderr[:800])
print("exists:", OUT_PNG.exists(), "size:", OUT_PNG.stat().st_size if OUT_PNG.exists() else 0)

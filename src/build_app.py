"""설치형 안드로이드 앱(app/www) 만들기: 웹 빌드(index.html)와 음성·AI 파일을 복사한다.
뉴스(news/)와 서비스 워커(sw.js)는 넣지 않는다(뉴스는 앱이 인터넷으로 받음)."""
import os, shutil
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(R, "app", "www")
if os.path.isdir(W):
    shutil.rmtree(W)
os.makedirs(W)
FILES = ["index.html", "audio.js", "dialog-audio.js", "easy-audio.js", "word-audio.js",
         "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png"]
for f in FILES:
    shutil.copy2(os.path.join(R, f), os.path.join(W, f))
for d in ["lib", "models"]:
    shutil.copytree(os.path.join(R, d), os.path.join(W, d))
html = open(os.path.join(W, "index.html"), encoding="utf-8").read()
# 앱에서는 화면을 상태바·하단 버튼줄 밑까지 그리지 않는다(글자·버튼이 가려지는 문제 방지)
assert "viewport-fit=cover" in html
html = html.replace(",viewport-fit=cover", "")
open(os.path.join(W, "index.html"), "w", encoding="utf-8").write(html)
assert "var NATIVE=" in html, "index.html에 앱 코드(NATIVE)가 없습니다. build_pages.py 먼저 실행"
n = sum(len(fs) for _, _, fs in os.walk(W))
print("app/www built:", n, "files")

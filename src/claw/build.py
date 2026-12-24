# 夾娃娃機打包：cd src/claw && npm install && python build.py
# 產生 renderer/games/claw.html（小工具用 claw.html?embed 嵌進遊樂場；直接打開就是單獨試玩頁）
# app.js 遊戲程式、page.html 版面、ga.js 音樂音效、claw.glb 機台模型（export_b.py 用 Blender 產生）
import base64, subprocess
R = lambda p: open(p, encoding='utf8').read()
subprocess.run(['npx', 'esbuild', 'app.js', '--bundle', '--minify', '--format=iife', '--outfile=app.min.js', '--log-level=error'], check=True)
app = R('app.min.js').replace('</script', '<\\/script')
glb = base64.b64encode(open('claw.glb', 'rb').read()).decode()
h = R('page.html').replace('<script>/*DATA*/</script>', '<script src="sounds.js"></script><script>window.CLAW_GLB="' + glb + '";</script>').replace('/*GA*/', R('ga.js')).replace('/*APP*/', app)
open('../../renderer/games/claw.html', 'w', encoding='utf8').write(h)
print(len(h) // 1024, 'KB')

"""Draws docs/social.png, docs/favicon.png and docs/apple-touch-icon.png.

Run it after `node build.mjs` whenever the tree or the favicon changes:
    python3 scripts/make-images.py
It needs Playwright for Python and a local Chrome or Chromium.
"""
import asyncio
import os
import pathlib
import shutil

from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
CHROME = os.environ.get("CHROME") or shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")

SOCIAL = """
(() => {
  const fan = document.querySelector('#fan svg');
  const mark = document.querySelector('.mark svg').outerHTML;
  const people = Object.keys(P).length;
  document.body.innerHTML = `
    <div style="width:1200px;height:630px;display:grid;grid-template-columns:520px 1fr;align-items:center;gap:10px;padding:0 20px 0 64px;background:#fbf6ea;overflow:hidden">
      <div>
        <div style="width:92px;height:92px;margin-bottom:26px" id="ogmark">${mark}</div>
        <div style="font-weight:700;font-size:86px;line-height:1;color:#1d3f66">Bohnsack <span style="color:#7a5200">&amp;</span> Lewis</div>
        <div style="font-size:38px;font-weight:500;margin-top:22px;color:#13283e">Family tree</div>
        <div style="display:flex;gap:14px;margin-top:30px;font-size:27px;font-weight:600">
          <span style="background:#1d3f66;color:#fff;border-radius:999px;padding:10px 24px">${people} people</span>
          <span style="background:#f2b632;color:#13283e;border-radius:999px;padding:10px 24px">16 generations</span>
        </div>
      </div>
      <div id="oghost" class="fan" style="height:590px;display:grid;place-items:center"></div>
    </div>`;
  document.body.style.padding = '0';
  const m = document.querySelector('#ogmark svg');
  m.setAttribute('width', 92); m.setAttribute('height', 92);
  fan.style.maxHeight = '590px'; fan.style.height = '590px'; fan.style.width = 'auto';
  fan.querySelectorAll('text').forEach(t => { if (!t.classList.contains('endlabel')) t.style.display = 'block'; });
  document.getElementById('oghost').appendChild(fan);
})()
"""


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=CHROME, args=["--no-sandbox"])
        ctx = await browser.new_context(viewport={"width": 1200, "height": 630}, reduced_motion="reduce")
        page = await ctx.new_page()
        await page.goto((DOCS / "index.html").as_uri())
        await page.wait_for_timeout(400)
        await page.evaluate(SOCIAL)
        await page.wait_for_timeout(200)
        await page.screenshot(path=str(DOCS / "social.png"), clip={"x": 0, "y": 0, "width": 1200, "height": 630})
        await ctx.close()

        svg = (ROOT / "src" / "art" / "favicon.svg").read_text()
        for name, size, bleed in (("favicon.png", 48, False), ("apple-touch-icon.png", 180, True)):
            ctx = await browser.new_context(viewport={"width": size, "height": size})
            page = await ctx.new_page()
            art = svg.replace('rx="14"', 'rx="0"') if bleed else svg
            await page.set_content(f'<body style="margin:0;background:transparent">{art.replace("<svg ", f"<svg width={size} height={size} ", 1)}</body>')
            await page.screenshot(path=str(DOCS / name), omit_background=not bleed)
            await ctx.close()
        await browser.close()
    print("Wrote social.png, favicon.png and apple-touch-icon.png")


asyncio.run(main())

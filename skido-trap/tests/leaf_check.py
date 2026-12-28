"""Verify the public comparison weights, offline navigation and a change of photo."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os
import shutil

from playwright.sync_api import sync_playwright, expect

root = Path(__file__).resolve().parents[1]

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def check(browser, url):
    context = browser.new_context(viewport={'width': 375, 'height': 825})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('!!navigator.serviceWorker.controller', timeout=30000)
    context.set_offline(True)
    page.reload()
    result = page.evaluate("""async () => {
        const mod = await import('./frontend/compare.js');
        return mod.comparePixels(Uint8Array.from({length:192*192*3},(_,i)=>i%229));
    }""")
    reference = [.03714145, .62352836, .14301477, .12208789, .02709858, .04712906]
    assert len(result['scores']) == 6
    assert max(abs(a-b) for a,b in zip(reference, result['scores'])) < .002, result
    assert result['key'] == 'brown_spot'
    pick = page.locator('[data-id=file]')
    pick.set_input_files(root/'assets/guide/healthy.webp')
    page.locator('[data-id=suggest]').click()
    panel = page.locator('[data-id=match]')
    link = panel.locator('[data-guide]')
    expect(link).to_be_visible(timeout=30000)
    title = link.inner_text().replace('→', '').strip()
    link.click()
    expect(page.locator('#sheet-title')).to_have_text(title)
    page.locator('#close').click()
    pick.set_input_files(root/'assets/guide/narrow.webp')
    expect(panel).to_be_empty()
    assert not errors, errors
    context.close()
    print('PASS offline model, reference scores, photo to guide, cleared previous result')

if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(root.parent)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get('CHROME_BIN') or shutil.which('chromium'),
                args=['--disable-gpu','--no-sandbox','--disable-dev-shm-usage'])
            check(browser, f'http://127.0.0.1:{server.server_port}/{root.name}/#scan')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()

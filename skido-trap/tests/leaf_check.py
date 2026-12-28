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
    # Test exact cosine order, class disagreement and weak similarities.
    assert page.evaluate("""async () => {
        const {nearestPhotos} = await import('./frontend/compare.js');
        const q={key:'blast',vector:[1,0]};
        const item=(key,id,x)=>({key,id,vector:[x,Math.sqrt(1-x*x)]});
        const rows=[item('blast',1,.70),item('blast',2,.92),item('narrow',3,.85)];
        return nearestPhotos(q,rows).photos.map(p=>p.id).join(',')==='2,1'
          && nearestPhotos(q,[item('narrow',1,.98)]).key===null
          && nearestPhotos({...q,key:null},rows).photos[0].id===2
          && !nearestPhotos(q,[item('blast',1,.48)])
          && !nearestPhotos(q,[item('blast',1,.65)],true);
    }""")
    pick = page.locator('[data-id=file]')
    panel = page.locator('[data-id=match]')
    link = panel.locator('[data-guide]')
    right = page.locator('[data-id=refImage]')
    left = page.locator('[data-id=photo]')
    page.set_default_timeout(30000)
    page.locator('[data-id=sample]').click()
    expect(link).to_have_attribute('data-guide','narrow',timeout=30000)
    expect(page.locator('[data-id=caption]')).to_have_text('Sample leaf')
    for width in (320, 375, 1280):
        page.set_viewport_size(dict(width=width,height=800))
        a,b=left.bounding_box(),right.bounding_box()
        assert a['x']+a['width'] < b['x'] and abs(a['y']-b['y'])<2, (a,b)
        assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    assert right.evaluate('async i=>{await i.decode();return i.naturalWidth>0;}')
    original = right.get_attribute('src')
    thumb = page.locator('[data-id=alternates] button')
    assert 2 <= thumb.count() <= 3
    thumb.nth(1).click()
    assert right.get_attribute('src')!=original
    expect(thumb.nth(1)).to_have_attribute('aria-pressed','true')
    thumb.first.click()
    assert right.get_attribute('src')==original
    for button, image in [('zoomRef',right),('zoom',left)]:
        page.locator('[data-id='+button+']').click()
        expect(page.locator('.full-leaf')).to_have_attribute('src',image.get_attribute('src'))
        page.locator('#close').click()
    title = link.inner_text().strip()
    link.click()
    expect(page.locator('#sheet-title')).to_have_text(title)
    page.locator('#close').click()
    page.set_viewport_size(dict(width=320,height=800))
    page.locator('#language').click()
    expect(link).to_have_attribute('data-guide','narrow',timeout=30000)
    assert link.inner_text()!=title
    assert abs(left.bounding_box()['y']-right.bounding_box()['y'])<2
    assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
    pick.set_input_files(root/'assets/guide/healthy.webp')
    expect(link).to_have_attribute('data-guide','healthy',timeout=30000)
    assert right.get_attribute('src')!=original
    pick.set_input_files(root/'assets/paddy-leaves-2026-11-10.webp')
    expect(page.locator('[data-id=match] a[href="#guide"]')).to_be_visible(timeout=30000)
    expect(right).to_be_visible()
    expect(link).to_have_count(0)
    pick.set_input_files(root/'assets/paddy-field-2026-11-05.webp')
    expect(page.locator('[data-id=comparePanel]')).to_have_attribute('data-state','unmatched',timeout=30000)
    expect(right).to_be_hidden()
    assert not right.get_attribute('src')
    expect(link).to_have_count(0)
    pick.set_input_files(root/'assets/guide/narrow.webp')
    pick.set_input_files(root/'assets/guide/healthy.webp')
    expect(link).to_have_attribute('data-guide','healthy',timeout=30000)
    # Simulate a rear camera with actual video frames while the network is disabled.
    page.evaluate("""async () => {
      const src=new Image();
      src.src='./assets/guide/narrow.webp';
      await src.decode();
      const c=document.createElement('canvas');
      c.width=src.width; c.height=src.height;
      const ctx=c.getContext('2d');
      const camera=c.captureStream(12);
      const draw=()=>{if(camera.active){ctx.drawImage(src,0,0);requestAnimationFrame(draw)}};
      draw();
      Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>camera});
    }""")
    page.locator('[data-id=open]').click()
    expect(right).to_be_hidden()
    page.locator('[data-id=capture]').click()
    expect(link).to_have_attribute('data-guide','narrow',timeout=30000)
    expect(right).to_be_visible()
    assert page.locator('video').evaluate('v=>v.srcObject===null')
    assert not errors, errors
    context.close()
    print('PASS offline comparison, ranking, zoom, guide, retake, file upload and camera frames')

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

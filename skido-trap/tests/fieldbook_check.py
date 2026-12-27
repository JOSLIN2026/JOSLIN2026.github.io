"""Use synthetic interviews in an isolated browser at the GitHub Pages path."""
import csv
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, url):
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.set_default_timeout(5000)
    page.goto(url)
    page.locator('#dock a[href="#notes"]').click()
    do = lambda key: page.locator(f'[data-do="{key}"]').click()
    field = lambda name: page.locator(f'[name="{name}"]')
    radio = lambda name, option: page.locator(f'[name="{name}"][value="{option}"]').check()
    tab = lambda part: page.locator(f'.book-tabs a[href="#{part}"]').click()
    fits = lambda: page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    expect(page.get_by_text('Paddy field survey', exact=True)).to_be_visible()
    expect(page.locator('.book-tabs a')).to_have_text(['Survey', 'Insights', 'Data'])
    expect(page.locator('a[href="#observations"]')).to_have_count(0)
    assert fits()
    do('new')
    do('home')
    expect(page.locator('#survey-list .row')).to_have_count(0)
    do('new')
    do('agree')
    field('area').fill('Test A')
    radio('season', 'puncha')
    field('story').fill('=test, മഴ')
    page.locator('#language').click()
    expect(page.locator('input[value="puncha"]')).to_be_checked()
    assert fits()
    page.locator('#language').click()
    do('next')
    expect(field('spend')).to_be_hidden()
    radio('issue', 'yes')
    radio('suspect', 'borer')
    radio('timing', 'late')
    field('spend').fill('0')
    do('pause')
    expect(page.locator('#survey-list button')).to_have_count(1)
    expect(page.locator('.survey-summary')).to_have_count(0)
    page.reload()
    page.locator('#survey-list button').click()
    expect(field('spend')).to_have_value('0')
    do('next')
    radio('trial', 'pilot')
    radio('pay', 'group')
    field('price').fill('450')
    do('next')
    expect(page.locator('dd').filter(has_text='₹450')).to_be_visible()
    do('next')
    numbers = page.locator('.survey-numbers strong')
    expect(numbers).to_have_text(['1', '1 / 1', '1 / 1', '1 / 1'])
    assert fits()
    do('new')
    do('agree')
    field('area').fill('Test B')
    do('next')
    radio('issue', 'yes')
    field('spend').fill('190')
    radio('issue', 'no')
    do('next')
    radio('pay', 'free')
    do('next')
    do('next')
    expect(numbers).to_have_text(['2', '1 / 2', '1 / 1', '1 / 1'])
    tab('insights')
    expect(page.locator('.survey-rupees')).to_have_text(['₹0', '₹450'])
    assert fits()
    page.locator('#dock a[href="#home"]').click()
    page.locator('a[href="#scan"]').click()
    page.get_by_role('link', name='Saved scans').click()
    expect(page.get_by_role('heading', name='Saved scans')).to_be_visible()
    expect(page.locator('.book-tabs')).to_have_count(0)
    expect(page.locator('#dock a[aria-current="page"]')).to_have_text('Home')
    expect(page.locator('#records .empty')).to_be_visible()
    expect(page.locator('a[href="./notebook.html#log"]')).to_be_visible()
    assert fits()
    page.locator('#dock a[href="#notes"]').click()
    tab('backups')
    with page.expect_download() as event:
        do('export')
    with event.value.path().open(encoding='utf-8-sig', newline='') as f:
        lines = list(csv.reader(f))
    assert len(lines) == 3 and "'=test, മഴ" in lines[-1]
    with page.expect_download() as event:
        do('backup')
    backup = event.value.path()
    saved = json.loads(backup.read_text(encoding='utf-8'))
    assert 'spend' not in saved['records'][0]['a']
    page.on('dialog', lambda d: d.accept())
    tab('notes')
    page.locator('#survey-list button').first.click()
    do('delete')
    expect(numbers).to_have_text(['1', '1 / 1', '1 / 1', '1 / 1'])
    tab('backups')
    page.locator('#survey-restore').set_input_files(backup)
    expect(numbers).to_have_text(['2', '1 / 2', '1 / 1', '1 / 1'])
    page.reload()
    expect(numbers).to_have_text(['2', '1 / 2', '1 / 1', '1 / 1'])
    assert not errors, errors


if __name__ == '__main__':
    root = Path(__file__).resolve().parents[2]
    handler = partial(QuietHandler, directory=str(root))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN') or shutil.which('chromium'))
        try:
            for width in (360, 1280):
                page = browser.new_page(viewport={'width': width, 'height': 800}, service_workers='block')
                check(page, f'http://127.0.0.1:{server.server_port}/skido-trap/')
                page.close()
                print(f'Passed Notebook survey at {width}px')
        finally:
            browser.close()
            server.shutdown()

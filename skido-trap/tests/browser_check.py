import base64, json, struct, os, shutil, tempfile
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from datetime import datetime,timezone
now=lambda:datetime.now(timezone.utc).isoformat()
root=Path(__file__).resolve().parents[2]
work=tempfile.TemporaryDirectory()
qa=Path(work.name)
server=ThreadingHTTPServer(("127.0.0.1",0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
def make_model():
 def dtype():return {"type":"DT_FLOAT"}
 def shape(dims):return {"dim":[{"size":str(x)} for x in dims]}
 def const(name,dims):return {"name":name,"op":"Const","attr":{"dtype":dtype(),"value":{"tensor":{"dtype":"DT_FLOAT","tensorShape":shape(dims)}}}}
 spec={"format":"graph-model","modelTopology":{"node":[{"name":"photo","op":"Placeholder","attr":{"dtype":dtype(),"shape":{"shape":shape([1,32,32,3])}}},const("head",[1,6,1]),const("proto",[1,4,4,1]),{"name":"boxes","op":"Identity","input":["head"],"attr":{"T":dtype()}},{"name":"masks","op":"Identity","input":["proto"],"attr":{"T":dtype()}}],"versions":{"producer":1}},"signature":{"inputs":{"photo":{"name":"photo:0","tensorShape":shape([1,32,32,3]),"dtype":"DT_FLOAT"}},"outputs":{"boxes":{"name":"boxes:0","tensorShape":shape([1,6,1]),"dtype":"DT_FLOAT"},"masks":{"name":"masks:0","tensorShape":shape([1,4,4,1]),"dtype":"DT_FLOAT"}}},"weightsManifest":[{"paths":["weights.bin"],"weights":[{"name":"head","shape":[1,6,1],"dtype":"float32"},{"name":"proto","shape":[1,4,4,1],"dtype":"float32"}]}]}
 (qa/"model.json").write_text(json.dumps(spec));(qa/"weights.bin").write_bytes(struct.pack("<22f",.5,.5,.5,.5,.91,1,*([1]*16)))
make_model()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME_BIN') or shutil.which('google-chrome') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'])
 c=b.new_context(viewport={'width':1340,'height':960},accept_downloads=True);pg=c.new_page();errs=[]
 pg.on('pageerror',lambda e:errs.append(str(e)))
 pg.set_default_timeout(8000)
 pg.goto(f'http://127.0.0.1:{server.server_port}/skido-trap/')
 expect(pg.locator('#dock a')).to_have_count(3)
 expect(pg.locator('.source')).to_have_text('Sample data')
 pg.click('.sky a')
 csv = b'time_utc,air_c,humidity_pct,probe_mode,probe_c,plate_adc\n2025-01-01T00:00:00Z,28,81,soil,24,200\n2025-01-01T00:01:00Z,29,80,soil,23,0\n'
 pg.locator('#file').set_input_files(dict(name='test.csv',mimeType='text/csv',buffer=csv))
 expect(pg.locator('#keep')).to_be_visible()
 pg.select_option('#metric','7')
 expect(pg.locator('#stats')).to_contain_text('0 – 200')
 pg.click('#keep')
 expect(pg.locator('#keep')).to_have_text('Forget saved copy')
 pg.click('.back')
 expect(pg.locator('.source')).to_have_text('Saved readings')
 pg.reload()
 expect(pg.locator('.source')).to_have_text('Saved readings')
 pg.click('.preview a')
 expect(pg.locator('#results .tile')).to_have_count(25)
 pg.select_option('#topic-filter','disease')
 expect(pg.locator('#results .tile')).to_have_count(14)
 pg.fill('#find','Blast of Rice')
 expect(pg.locator('#results .tile')).to_have_count(1)
 pg.click('[data-guide=blast]')
 expect(pg.locator('#sheet-title')).to_have_text('Rice blast')
 pg.click('#close')
 pg.select_option('#topic-filter','all')
 pg.fill('#find','brown')
 expect(pg.locator('#results .tile')).to_have_count(3)
 pg.click('[data-guide=bph]')
 expect(pg.locator('#sheet-title')).to_have_text('Brown planthopper')
 pg.locator('[data-frame]').last.click()
 expect(pg.locator('.specimen')).to_have_attribute('src','./assets/guide/bph.webp')
 pg.click('#close')
 pg.click('#dock a:first-child')
 pg.click('.sky a')
 pg.click('#clear')
 expect(pg.locator('#keep')).to_have_count(0)
 pg.click('.back')
 expect(pg.locator('.source')).to_have_text('Sample data')
 pg.goto(f'http://127.0.0.1:{server.server_port}/skido-trap/notebook.html');expect(pg.get_by_text('Available offline on this device')).to_be_visible()
 pg.get_by_role('link',name='Scan crop').click()
 expect(pg.get_by_text('The scanner checks for visible dark spots',exact=False)).to_be_visible()
 pg.locator('[data-id=file]').set_input_files(root/'skido-trap/assets/paddy-leaves-2026-11-10.webp')
 expect(pg.get_by_text('Possible elongated marks in numbered boxes',exact=False)).to_be_visible()
 pg.get_by_role('button',name='Show original').click()
 expect(pg.get_by_role('button',name='Show marks')).to_be_visible()
 # A whole-field view should ask for a closer photo instead of implying that no marks exist.
 pg.locator('[data-id=file]').set_input_files(root/'skido-trap/assets/paddy-field-2026-11-05.webp')
 expect(pg.get_by_text('More leaf detail needed.',exact=False)).to_be_visible()
 expect(pg.get_by_role('button',name='Show original')).to_be_hidden()
 # A sufficiently detailed green pattern without an enclosed mark exercises the separate no-match state.
 pattern=pg.evaluate("""() => {
   const canvas=document.createElement('canvas'); canvas.width=480; canvas.height=384;
   const ctx=canvas.getContext('2d'); ctx.fillStyle='#d7dce0'; ctx.fillRect(0,0,480,384);
   ctx.fillStyle='#416e26'; for(let y=7;y<384;y+=41) ctx.fillRect(0,y,480,22);
   return canvas.toDataURL('image/png').split(',')[1];
 }""")
 pg.locator('[data-id=file]').set_input_files({'name':'unmarked-pattern.png','mimeType':'image/png','buffer':base64.b64decode(pattern)})
 expect(pg.get_by_text('Dark spots are unclear.',exact=False)).to_be_visible()
 pg.get_by_role('button',name='Check a spot').click()
 picker=pg.get_by_role('button',name='Select a point on the leaf.',exact=False)
 expect(picker).to_be_focused()
 picker.press('ArrowRight');picker.press('Enter')
 expect(pg.get_by_text('No clear dark spot at the selected point.',exact=False)).to_be_visible()
 expect(pg.get_by_alt_text('Enlarged area around your selection')).to_be_visible()
 pg.get_by_role('button',name='Analyse photo').click()
 expect(pg.get_by_text('Dark spots are unclear.',exact=False)).to_be_visible()
 expect(pg.get_by_alt_text('Enlarged area around your selection')).to_be_hidden()
 pg.get_by_role('button',name='Open camera').click()
 expect(pg.get_by_role('button',name='Take photo')).to_be_enabled()
 pg.get_by_role('button',name='Take photo').click()
 expect(pg.get_by_alt_text('Selected crop photo')).to_be_visible()
 assert pg.locator('video').evaluate("video=>video.srcObject===null")
 pg.get_by_role('button',name='Add to field log').click()
 expect(pg.get_by_label('Field name')).to_be_visible()
 pg.get_by_role('button',name='Close',exact=True).click()
 pg.get_by_role('link',name='Overview',exact=True).click()
 pg.screenshot(path=qa/'desktop.png');pg.get_by_role('button',name='7 days').click();pg.locator('#metric').select_option('air')
 pg.get_by_role('link',name='Field log',exact=True).click();pg.get_by_role('button',name='Import sensor data').click();pg.get_by_label('Field name').fill('North plot');pg.get_by_label('Panchayat').fill('Tholur');pg.get_by_role('button',name='Save field').click()
 inspection=json.dumps({'time':'2024-01-02T01:00:00Z','air':28,'humidity':93,'wet':11,'soil':24}).encode()
 pg.locator('#sensor-file').set_input_files({'name':'older.json','mimeType':'application/json','buffer':inspection})
 expect(pg.locator('dialog')).not_to_be_visible()
 pg.get_by_role('button',name='Import sensor data').click()
 obj={"time":now(),"air":24,"humidity":72,"wet":2,"soil":None};data=json.dumps(obj).encode()
 pg.locator('#sensor-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':data});expect(pg.locator('dialog')).not_to_be_visible();expect(pg.locator('.entries .entry')).to_have_count(2)
 pg.get_by_role('button',name='Import sensor data').click();pg.locator('#sensor-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':data});expect(pg.locator('dialog')).not_to_be_visible();expect(pg.locator('.entries .entry')).to_have_count(2)
 pg.get_by_role('button',name='Add scouting note').click();pg.get_by_label('Folded leaves').check();pg.get_by_label('Field notes').fill('Test inspection');pg.locator('#photo-input').set_input_files(root/'skido-trap/assets/icon-192.png');expect(pg.locator('#photo-review img')).to_be_visible()
 pg.get_by_text('On-device vision model',exact=True).click();pg.get_by_role('button',name='Configure model').click();pg.locator('[data-configure] input[type=file]').set_input_files([qa/'model.json',qa/'weights.bin']);pg.locator('[data-configure] input:not([type=file])').fill('QA class');pg.get_by_role('button',name='Install model on this device').click()
 expect(pg.locator('[data-configure] button')).to_have_text('Model installed',timeout=30000);pg.get_by_role('button',name='Check photo for marks').click();expect(pg.get_by_text('Model suggestions · QA class 91%')).to_be_visible(timeout=30000)
 pg.get_by_role('button',name='Save note').click();expect(pg.locator('dialog')).not_to_be_visible();pg.get_by_role('button',name='Open note').click();expect(pg.get_by_text('Test inspection')).to_be_visible();pg.get_by_role('button',name='Close').click()
 pg.get_by_role('link',name='Scan crop').click()
 pg.locator('[data-id=file]').set_input_files(root/'skido-trap/assets/icon-192.png')
 expect(pg.locator('[data-id=result]')).to_have_text('Model suggestions · QA class 91%',timeout=30000)
 pg.get_by_role('button',name='Add to field log').click()
 expect(pg.locator('#photo-review img')).to_be_visible()
 pg.get_by_role('button',name='Save note').click()
 expect(pg.get_by_role('heading',name='Field log')).to_be_visible()
 pg.get_by_role('link',name='Regional view').click();expect(pg.get_by_text('Tholur')).to_be_visible()
 with pg.expect_download() as dl:pg.get_by_role('button',name='Export summary').click()
 rpt=json.loads(Path(dl.value.path()).read_text());assert 'North plot' not in str(rpt) and 'Test inspection' not in str(rpt) and rpt['groups'][0]['routine']==1
 rpt.update(id='671910a5-9f40-48c7-81cf-19810bfe9417');rpt['groups'][0]['routine']=2;pg.get_by_role('button',name='Import summary').click();pg.locator('#report-file').set_input_files({'name':'summary.json','mimeType':'application/json','buffer':json.dumps(rpt).encode()});expect(pg.locator('tbody td.count').first).to_have_text('3')
 c.set_offline(True);pg.reload();expect(pg.locator('tbody td.count').first).to_have_text('3')
 pg.get_by_role('link',name='Overview').click();expect(pg.get_by_role('heading',name='North plot')).to_be_visible();pg.get_by_role('button',name='മലയാളം').click();expect(pg.get_by_text('പാടത്തിലെ അളവുകൾ')).to_be_visible()
 pg.set_viewport_size({'width':360,'height':780});pg.screenshot(path=qa/'mobile.png');assert pg.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 result=pg.evaluate("""async()=>{const b=await(await fetch('./assets/audio/routine.mp3')).arrayBuffer();const ctx=new AudioContext();const a=await ctx.decodeAudioData(b);return a.duration;}""");assert result>3
 pg.goto(f'http://127.0.0.1:{server.server_port}/skido-trap/#scan')
 expect(pg.get_by_role('heading',name='ഇല സ്കാൻ ചെയ്യൂ')).to_be_visible()
 pg.get_by_role('button',name='English',exact=True).click()
 pg.evaluate("()=>Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{throw new DOMException('Denied','NotAllowedError')}})")
 pg.get_by_role('button',name='Open camera').click()
 expect(pg.get_by_text('Camera unavailable.',exact=False)).to_be_visible()
 expect(pg.get_by_role('button',name='Choose photo')).to_be_enabled()
 assert pg.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 assert not errs, errs
 print('PASS: field creation, file import, deduplication, photo storage, real tensor inference and mask rendering, regional aggregation, export, offline reload, Malayalam, mobile fit and audio decoding')
 from fieldbook_check import check as check_survey
 for width in (360,1280):
  survey=b.new_page(viewport={'width':width,'height':800},service_workers='block')
  check_survey(survey, f'http://127.0.0.1:{server.server_port}/skido-trap/')
  survey.close()
  print(f'PASS: Notebook survey at {width}px')
 from leaf_check import check as check_leaf
 check_leaf(b, f'http://127.0.0.1:{server.server_port}/skido-trap/#scan')
 b.close()


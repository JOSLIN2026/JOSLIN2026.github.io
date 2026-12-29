"""Run from the project root with python run.py."""
import asyncio
from contextlib import asynccontextmanager, suppress
import csv
from datetime import datetime, timezone
import io
import os
from pathlib import Path
from threading import Lock
import time
from urllib.parse import urlsplit

from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image
from pydantic import BaseModel, Field
import httpx

from . import archive, device, vision
from .store import Store, DEFAULT_DB

ROOT = Path(__file__).resolve().parents[1]


class Node(BaseModel):
    address: str = Field(min_length=1, max_length=75)


def build_app(db_path=DEFAULT_DB, reader=device.fetch, polling=True):
    store = Store(db_path)
    poll_lock = Lock()
    image_lock = Lock()

    def collect(new_node=None):
        with poll_lock:
            node = new_node or store.settings()['node']
            if not node:
                return 0
            try:
                payload = reader(node)
                return store.ingest(node,payload,int(time.time()))
            except (httpx.HTTPError, OSError, ValueError, TypeError, RecursionError) as exc:
                msg = 'No valid /samples response. Check the ESP32 address, power and Wi-Fi.'
                if 'Clock mismatch' in str(exc):
                    msg = 'Clock mismatch. Check laptop time and restart the ESP32.'
                store.failed(node,int(time.time()),msg)
                raise HTTPException(502,msg) from exc

    async def monitor():
        while True:
            with suppress(HTTPException):
                await asyncio.to_thread(collect)
            await asyncio.sleep(60)

    @asynccontextmanager
    async def lifespan(app):
        task = asyncio.create_task(monitor()) if polling else None
        yield
        if task:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task

    app = FastAPI(title='SKIDO-TRAP',version='2.0',lifespan=lifespan)
    app.state.store = store

    @app.middleware('http')
    async def boundaries(req: Request, call_next):
        from fastapi.responses import JSONResponse
        host = req.url.hostname
        local = ('127.0.0.1','localhost','::1','testserver')
        if host not in local:
            try:
                device.node_address(host or '')
            except ValueError:
                return JSONResponse({'detail':'Use the local address.'},400)
        if req.method == 'POST':
            origin = req.headers.get('origin')
            if (origin and urlsplit(origin).netloc != req.headers.get('host')) or req.headers.get('sec-fetch-site')=='cross-site':
                return JSONResponse({'detail':'Open the app on this server.'},403)
            size = req.headers.get('content-length','')
            limit = 12582912 + 8192 if req.url.path=='/api/scan' else (2097152 if req.url.path=="/api/history" else 2048)
            if not size.isdigit() or len(size)>12 or int(size)>limit or 'transfer-encoding' in req.headers:
                return JSONResponse({'detail':'Send one photo of up to 12 MB.'},413)
        response = await call_next(req)
        response.headers['X-Content-Type-Options']='nosniff'
        if req.url.path.startswith('/api/'):
            response.headers['Cache-Control']='no-store'
        return response

    @app.get('/api/dashboard')
    def dashboard(history: bool = False):
        return store.dashboard(int(time.time()),history)

    @app.post('/api/history')
    def import_archive(rows: list[dict],request: Request):
        if request.client is None or request.client.host not in ('127.0.0.1','::1','testclient'):
            raise HTTPException(403,'Use the dashboard on the laptop to import a saved file.')
        try:
            return archive.save(store,rows)
        except (ValueError,TypeError,OverflowError) as e:
            raise HTTPException(422,'Invalid export or a conflicting timestamp. No changes saved.') from e

    @app.post('/api/connect')
    def connect(node: Node, request: Request):
        if request.client is None or request.client.host not in ('127.0.0.1','::1','testclient'):
            raise HTTPException(403,'Set the node address on the laptop running SKIDO.')
        try:
            address = device.node_address(node.address)
        except ValueError:
            raise HTTPException(422,'Enter the private IPv4 address printed in Serial Monitor.')
        return {'inserted':collect(address),'node':address}

    @app.get('/api/readings.csv')
    def readings(history: bool = False):
        node = archive.SOURCE if history else store.settings()['node']
        def generate():
            buf = io.StringIO()
            out = csv.writer(buf)
            with store.connect() as db:
                cursor = db.execute('SELECT * FROM readings WHERE node=? ORDER BY ts',(node,))
                out.writerow(['utc']+[c[0] for c in cursor.description])
                for row in cursor:
                    out.writerow([datetime.fromtimestamp(row['ts'],timezone.utc).isoformat(),*row])
                    if buf.tell()>=32768:
                        yield buf.getvalue()
                        buf.seek(0)
                        buf.truncate()
                yield buf.getvalue()
        return StreamingResponse(generate(),media_type='text/csv',
                     headers={'Content-Disposition':'attachment; filename=skido-readings.csv'})

    @app.post('/api/scan')
    def scan(file: UploadFile, sensitive: bool = False):
        if not image_lock.acquire(blocking=False):
            raise HTTPException(429,'A photo is being scanned. Try again in a moment.')
        try:
            if not vision.WEIGHTS.is_file():
                raise HTTPException(503,'Missing local detector weights.')
            data = file.file.read(12582913)
            if len(data)>12582912:
                raise HTTPException(413,'Photo exceeds 12 MB.')
            try:
                image = vision.image_from_bytes(data)
            except (ValueError,OSError,Image.DecompressionBombError,SyntaxError):
                raise HTTPException(422,'Use a JPEG, PNG or WebP photo between 80 px per side and 20 MP.')
            try:
                threshold = .02 if sensitive else vision.MIN_CONFIDENCE
                boxes = vision.detect(image,threshold)
            except ImportError:
                raise HTTPException(503,'Install the Python dependencies and restart the server.')
            return dict(width=image.width,height=image.height,boxes=boxes,threshold=threshold,
                        model='YOLOv8n · visible mark pilot', input_size=vision.IMAGE_SIZE)
        finally:
            image_lock.release()

    # Keep Python, firmware, credentials, weights and the database outside the web app.
    public = {
        "notebook.html", "styles.css", "app.js", "data.js", "scanner.js",
        "vision.js", "leaf-marks.js", "paddy-spots.js", "selected-spot.js",
        "manifest.webmanifest", "canopy.css", "canopy.js", "sw.js",
        "frontend/rice-guide.js", "frontend/readings.js", "frontend/replay.js", "frontend/symbols.js",
        "frontend/survey-data.js", "frontend/survey-questions.js",
        "frontend/fieldbook.js", "frontend/fieldbook.css", "frontend/compare.js",
    }
    for folder in ("assets", "vendor"):
        app.mount("/"+folder, StaticFiles(directory=ROOT/folder), name=folder)

    @app.get("/")
    @app.get("/index.html")
    def home():
        source = (ROOT/"index.html").read_text(encoding="utf-8")
        return HTMLResponse(source.replace("<html ", '<html data-station="yes" ', 1),
                            headers={"Cache-Control": "no-store"})

    @app.get("/{name:path}")
    def web(name: str):
        if name not in public:
            raise HTTPException(404)
        if name == "notebook.html":
            source = (ROOT/name).read_text(encoding="utf-8")
            return HTMLResponse(source.replace("<html ", '<html data-station="yes" ', 1))
        return FileResponse(ROOT/name)

    return app


app = build_app(os.getenv('SKIDO_DB',DEFAULT_DB))

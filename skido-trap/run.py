import argparse
import threading
import webbrowser
import uvicorn

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='SKIDO-TRAP local dashboard')
    parser.add_argument('--lan',action='store_true',help='Allow other devices on your trusted Wi-Fi network')
    parser.add_argument('--no-browser',action='store_true')
    parser.add_argument('--port',type=int,default=8000)
    opts = parser.parse_args()
    if not opts.no_browser:
        threading.Timer(2,webbrowser.open,args=(f'http://127.0.0.1:{opts.port}/',)).start()
    uvicorn.run('backend.main:app',host='0.0.0.0' if opts.lan else '127.0.0.1',port=opts.port,proxy_headers=False)

import http.server
import os
import sys

PORT = 8000
DIR = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIR, **kwargs)

    def end_headers(self):
        # 使页面进入 cross-origin isolated 状态，从而允许 SharedArrayBuffer
        # 和 shared WebAssembly.Memory（GaussianSplats3D 的排序 worker 依赖它们）
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')
        self.send_header('Cross-Origin-Embedder-Policy', 'require-corp')
        super().end_headers()

    def log_message(self, fmt, *args):
        sys.stdout.write("%s - %s\n" % (self.address_string(), fmt % args))


if __name__ == '__main__':
    print(f'Serving http://localhost:{PORT}  (cross-origin isolated)')
    with http.server.ThreadingHTTPServer(('', PORT), Handler) as httpd:
        httpd.serve_forever()

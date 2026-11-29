"""Serve the Qwen-Audio-Jev demo locally or on Wi-Fi, with media byte ranges."""
import argparse
import functools
import http.server
from pathlib import Path
import re
import socket

ROOT = Path(__file__).resolve().parent


class PreviewHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript',
        '.json': 'application/json',
        '.wav': 'audio/wav',
        '.svg': 'image/svg+xml', '.pdf': 'application/pdf',
    }

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_head(self):
        self._range_remaining = None
        file = Path(self.translate_path(self.path))
        value = self.headers.get('Range')
        if not value or not file.is_file():
            return super().send_head()
        total = file.stat().st_size
        match = re.fullmatch(r'bytes=(\d*)-(\d*)', value.strip())
        if not match or not any(match.groups()) or not total:
            return self.range_error(total)
        first, last = match.groups()
        if first:
            start = int(first)
            end = min(int(last), total - 1) if last else total - 1
        else:
            start = max(0, total - int(last))
            end = total - 1
        if start >= total or end < start:
            return self.range_error(total)
        handle = file.open('rb')
        handle.seek(start)
        self._range_remaining = end - start + 1
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(str(file)))
        self.send_header('Content-Length', str(self._range_remaining))
        self.send_header('Content-Range', f'bytes {start}-{end}/{total}')
        self.send_header('Last-Modified', self.date_time_string(file.stat().st_mtime))
        self.end_headers()
        return handle

    def range_error(self, total):
        self.send_response(416)
        self.send_header('Content-Range', f'bytes */{total}')
        self.send_header('Content-Length', '0')
        self.end_headers()
        return None

    def copyfile(self, source, target):
        try:
            if self._range_remaining is None:
                return super().copyfile(source, target)
            remaining = self._range_remaining
            while remaining:
                block = source.read(min(1024 * 128, remaining))
                if not block:
                    break
                target.write(block)
                remaining -= len(block)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def log_message(self, fmt, *args):
        # Keep the user's terminal readable; report HTTP failures only.
        if len(args) >= 2 and str(args[1]).isdigit() and int(args[1]) >= 400:
            super().log_message(fmt, *args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--lan', action='store_true', help='Also accept connections from the local network')
    parser.add_argument('--port', type=int, default=8000)
    args = parser.parse_args()
    host = '0.0.0.0' if args.lan else '127.0.0.1'
    handler = functools.partial(PreviewHandler, directory=str(ROOT))
    with http.server.ThreadingHTTPServer((host, args.port), handler) as server:
        port = server.server_port
        print(f'Computer: http://127.0.0.1:{port}/', flush=True)
        if args.lan:
            try:
                addresses = socket.gethostbyname_ex(socket.gethostname())[2]
            except OSError:
                addresses = []
            for address in sorted(set(addresses)):
                if not address.startswith('127.'):
                    print(f'Wi-Fi: http://{address}:{port}/', flush=True)
            print(f'Phone: open http://<computer LAN IPv4>:{port}/ on the same Wi-Fi.', flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()

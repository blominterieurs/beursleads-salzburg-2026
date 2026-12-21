#!/usr/bin/env python3
"""Lokale server voor de beursleads app.

Doet hetzelfde als `python3 -m http.server`, maar zegt de browser erbij dat
niets bewaard mag worden. Zo laadt de browser na een aanpassing altijd de
nieuwste versie van de app en van het Excelbestand.
"""
import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8642


class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', PORT), Handler) as httpd:
        print('Beursleads app draait op http://localhost:%d' % PORT)
        httpd.serve_forever()

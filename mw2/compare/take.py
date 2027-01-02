"""Takes our side of the comparison points: python3 -I take.py GAME_FOLDER OUT_FOLDER [point ...]
Serves the engine and the player's own game folder on this machine only, opens mw2/index.html in Chrome, hides the
Rabblings badge with the shared menu's own switch, and writes one picture for each point of mw2/compare.yaml."""
import http.server
import json
import os
import re
import sys
import threading

import yaml
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ENGINE = os.path.dirname(os.path.dirname(HERE))
SECONDS = 6.9  # of the mission before its picture, as in the original's: later than that shots and wandering mechs differ

LOAD = """async names => {
  const files = new Map(), all = [];
  for (const n of names) {
    const r = await fetch('/_game/' + n);
    if (!r.ok) continue;
    const f = new File([await r.arrayBuffer()], n.split('/').pop());
    files.set(f.name, f); all.push({file: f});
  }
  await MWLAB.take({files, all, mods: [], report: []});
  RabMenu.hideBadge(true);
}"""
PILOT = """() => {
  const P = MWLAB.progress;
  P.pilots = [{name: 'DDD', clan: P.clan, mission: 0, rank: 0, honor: 1815, kills: 0, hits: 0, shots: 0}];
  P.active = 0; MWLAB.shell.reload(); MWLAB.shell.open('roster');
}"""


class Handler(http.server.SimpleHTTPRequestHandler):
    game = ''

    def translate_path(self, path):
        path = path.split('?')[0]
        root, rest = (self.game, path[7:]) if path.startswith('/_game/') else (ENGINE, path[1:])
        full = os.path.normpath(os.path.join(root, rest))
        return full if full.startswith(root) else root

    def log_message(self, *args):
        pass


def points(game):
    """The screens of the game's list with their steps, and the ids of the missions."""
    legacy = any(n.upper() == 'BASSSCN1.BWD' for n in os.listdir(game))
    with open(os.path.join(ENGINE, 'mw2/compare-gbl.yaml' if legacy else 'mw2/compare.yaml'), encoding='utf8') as f:
        every = yaml.safe_load(f)['points']
    return [(p['id'], p['steps']) for p in every if 'steps' in p], [p['id'] for p in every if 'steps' not in p]


def step(page, what):
    kind, _, arg = what.partition(' ')
    if kind == 'click':
        page.locator('.layer button[aria-label^="%s"]' % arg).last.click(timeout=3000)
        page.mouse.move(1, 1)
    elif kind == 'key':
        page.keyboard.press(arg)
    elif kind == 'pilot':
        page.evaluate(PILOT)
    page.wait_for_timeout(120)


def main():
    game, out, only = os.path.abspath(sys.argv[1]), sys.argv[2], set(sys.argv[3:])
    os.makedirs(out, exist_ok=True)
    Handler.game = game
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    names = [n for n in os.listdir(game) if re.search(r'\.(prj|mw2|bwd)$', n, re.I)]
    if os.path.isdir(os.path.join(game, 'SMK')):
        names += ['SMK/' + n for n in os.listdir(os.path.join(game, 'SMK')) if n.upper().endswith('.SHP')]
    screens, missions = points(game)
    failed = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'),
                                     args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
        page = browser.new_page(viewport={'width': 640, 'height': 480})
        page.on('pageerror', lambda e: failed.append('page: ' + str(e)[:200]))
        page.goto('http://127.0.0.1:%d/mw2/index.html' % server.server_address[1])
        page.evaluate(LOAD, names)

        def shot(name, mission=False):
            path = os.path.join(out, name + '.png')
            page.screenshot(path=path)
            if mission:   # the page shows the original's 320 by 200 at the shape of an old screen; the tool wants its own shape
                Image.open(path).convert('RGB').resize((640, 400), Image.BOX).save(path)

        for name, steps in screens:
            if only and name not in only:
                continue
            page.evaluate("() => { const P = MWLAB.progress; P.pilots = []; P.active = -1; MWLAB.shell.reload(); MWLAB.shell.open('title'); }")
            page.wait_for_timeout(120)
            try:
                for s in steps:
                    step(page, s)
                shot(name)
            except Exception as e:
                failed.append(name + ': ' + str(e).split('\n')[0])
        page.evaluate('() => MWLAB.shell.close()')
        for name in missions:
            if only and name not in only:
                continue
            page.evaluate("id => MWLAB.launch(id, 1, {star: [{file: 'strmcrow', design: 'STM01STD', pilot: 'DDD'}]})", name)
            page.evaluate("s => { for (let i = 0; i < s * 100; i++) MWLAB.sim.tick(10); MWLAB.st.says = ''; const p = MWLAB.sim.player; if (p.power === 2) { p.power = 0; p.startedAt = 0; } }", SECONDS)  # the reactor starts after 6 to 8 seconds, by lot: here it is up
            page.wait_for_timeout(1200)  # a mech that has just landed still nods
            shot(name, True)
        browser.close()
    server.shutdown()
    print('\n'.join(failed) or 'every point taken')


if __name__ == '__main__':
    main()

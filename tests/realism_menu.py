"""The shared Rabblings menu's two sliders in a real browser (ui/menu.js with flight/realism.js menu()): the Look slider
(Classic to Rabblings, How it plays) and the Realism slider (Low to High, its own Realism tab) are kept apart, and every
realism setting can be changed on its own, by mouse or touch, keyboard and controller, and is put into effect on Apply,
mid-flight too. Used by tests/realism_page.py (Skies, Earth Defence) and tests/rbplay_page.py (Red Baron 3D):

    menu_checks(pg, tag, tap, check, game=..., real='<js: the realism now>', look='<js: the look now>' or None,
                fight='<js: the flight's realism>' or None, flown='<js: what the flight should fly by>' or None,
                rows=N, shots=DIR or None)"""
import os, json

APPLY = '.rab-menu .rab-apply'

def menu_checks(pg, tag, tap, check, game, real, look=None, fight=None, flown=None, rows=11, shots=None):
    J = lambda e: json.loads(pg.evaluate('JSON.stringify(%s)' % e))
    get_real = lambda: J(real)
    get_look = lambda: J(look) if look else None
    def apply():
        if pg.locator(APPLY).is_enabled(): tap(pg.locator(APPLY)); pg.wait_for_timeout(60)
    def slide(sel, to):
        pg.evaluate("""([sel, to]) => { const s = document.querySelector(sel); s.value = to === 'max' ? s.max : to;
          s.dispatchEvent(new Event('input', {bubbles: true})); s.dispatchEvent(new Event('change', {bubbles: true})); }""", [sel, to])
    tab = lambda t: tap(pg.locator('.rab-menu .rab-mtabs button[data-t=%s]' % t))
    # ---- How it plays: the Look slider alone ----
    if look:
        tab('how'); pg.wait_for_selector('.rab-menu [data-look=slider]')
        n = pg.evaluate("[document.querySelectorAll('.rab-menu [data-look=slider]').length, document.querySelectorAll('.rab-menu [data-real=slider]').length, document.querySelector('.rab-menu .rab-look-slider .rab-shead b').textContent]")
        check(n[0] == 1 and n[1] == 0 and n[2].startswith('Look'), tag + ': How it plays has the Look slider, named and alone, and no realism on it ' + str(n))
        if shots: pg.screenshot(path=os.path.join(shots, tag + '-menu-look.png'))
        r0, l0 = get_real(), get_look()
        slide('.rab-menu [data-look=slider]', 0); apply(); rc, lc = get_real(), get_look()
        slide('.rab-menu [data-look=slider]', 'max'); apply(); r1, l1 = get_real(), get_look()
        check(rc == r0 and r1 == r0 and l1 != lc, tag + ': moving the Look slider end to end changes the look and never a realism setting')
        slide('.rab-menu [data-look=slider]', 0); apply()
        check(get_real() == r0, tag + ': and back to Classic, the realism still as it was')
    # ---- Realism: its own tab, its own slider, every setting alone ----
    tab('realism'); pg.wait_for_selector('.rab-menu [data-real=slider]')
    n = pg.evaluate("""[document.querySelectorAll('.rab-menu [data-real=slider]').length, document.querySelectorAll('.rab-menu [data-look=slider]').length,
      document.querySelector('.rab-menu .rab-real-slider .rab-shead b').textContent, [...document.querySelectorAll('.rab-menu .rab-mrow[data-real]')].map(r => r.dataset.real)]""")
    check(n[0] == 1 and n[1] == 0 and n[2].startswith('Realism') and len(n[3]) == rows, tag + ': the Realism tab has its own slider, named, no look on it, and %d settings each on its own %s' % (rows, n[3]))
    ids = n[3]
    words = pg.evaluate("[...document.querySelectorAll('.rab-menu .rab-mrow[data-real] .rab-seg button')].map(b => [b.textContent, b.title, b.getBoundingClientRect().height])")
    check(all(len(w.split()) <= 3 and t and h >= 30 for w, t, h in words), tag + ': every choice a word or two, with its hover tip, big enough to tap')
    if shots: pg.screenshot(path=os.path.join(shots, tag + '-menu-realism.png'))
    l0 = get_look()
    slide('.rab-menu [data-real=slider]', 0); apply()
    low, note = get_real(), pg.inner_text('.rab-menu [data-real=note]')
    slide('.rab-menu [data-real=slider]', 'max'); apply()
    high, note2 = get_real(), pg.inner_text('.rab-menu [data-real=note]')
    check(low != high and note.startswith('Low') and note2.startswith('High'), tag + ': the Realism slider sets every setting at once, Low to High (%s / %s)' % (note, note2))
    check(get_look() == l0, tag + ': and never changes the look')
    if fight:
        check(J(fight) == J(flown or real), tag + ': applied mid-flight, the flight flies by it at once')
    own = False
    for i in ids:
        before = get_real()
        b = pg.locator('.rab-menu .rab-mrow[data-real="%s"] .rab-seg button:not(.on)' % i).first
        tap(b); pending = pg.locator('.rab-menu .rab-mrow[data-real="%s"].changed' % i).count() == 1
        apply(); after = get_real()
        diff = sorted(k for k in set(before) | set(after) if before.get(k) != after.get(k))
        check(pending and diff == [i], tag + ': %s changes alone, waiting until Apply (%s)' % (i, diff))
        if fight: check(J(fight) == J(flown or real), tag + ': %s is flown at once' % i)
        own = own or pg.inner_text('.rab-menu [data-real=note]').startswith('Your own mix')
    check(own, tag + ': a setting changed alone makes the slider say "Your own mix"')
    check(get_look() == l0, tag + ': no realism setting changed the look')
    # ---- the keyboard: Tab to a choice and Space chooses it ----
    pg.evaluate("document.querySelector('.rab-menu .rab-mrow[data-real=\"%s\"] .rab-seg button:not(.on)').focus()" % ids[0]); pg.keyboard.press('Space')
    check(pg.locator('.rab-menu .rab-mrow[data-real="%s"].changed' % ids[0]).count() == 1, tag + ': a choice is made from the keyboard')
    tap(pg.locator('.rab-menu .rab-defs')); apply()
    # ---- the controller: input/pad.js menu mode moves over the tab with the d-pad and A presses ----
    got = pg.evaluate("""(id) => { const P = window.RabPad && RabPad._test; if (!P) return 'no pad'; const box = P.topMenu(); if (!box) return 'no menu';
      for (let k = 0; k < 80; k++) { const f = box.querySelector('.rabpad-focus'); if (f && f.closest('[data-real="' + id + '"] .rab-seg') && !f.classList.contains('on')) { f.click(); return 'ok'; }
        const row = f && f.closest('[data-real="' + id + '"]'), to = row && row.querySelector('.rab-seg button:not(.on)');
        P.nav(box, to ? (to.getBoundingClientRect().left > f.getBoundingClientRect().left ? 'right' : 'left') : 'down'); } return 'not reached'; }""", 'torque' if 'torque' in ids else ids[0])
    check(got == 'ok' and pg.locator('.rab-menu .rab-mrow.changed[data-real]').count() == 1, tag + ': the controller reaches a setting with the d-pad and chooses it (%s, %s)' % (got, pg.evaluate("[...document.querySelectorAll('.rab-menu .rab-mrow.changed')].map(r => r.dataset.real + ':' + r.textContent.slice(0, 30))")))
    tap(pg.locator('.rab-menu .rab-defs')); apply()
    tab('controls'); tab('realism')   # the tab opened afresh, at its top
    got = pg.evaluate("""() => { const P = RabPad._test, box = P.topMenu(); document.querySelectorAll('.rabpad-focus').forEach(e => e.classList.remove('rabpad-focus')); const path = [];
      for (let k = 0; k < 30; k++) { const f = box.querySelector('.rabpad-focus'); path.push(f ? (f.dataset.mark || f.textContent.slice(0, 10)) : '-');
        if (f && f.dataset.mark != null && f.closest('.rab-real-slider') && !f.classList.contains('on')) { f.click(); return 'ok'; }
        P.nav(box, f && f.closest('.rab-real-slider') ? 'right' : 'down'); } return path.join(' '); }""")
    check(got == 'ok' and pg.locator('.rab-menu .rab-mrow.changed[data-real]').count() > 0, tag + ': the controller goes down from the tabs to the Realism slider\'s marks and picks a place with A (%s)' % got)
    tap(pg.locator('.rab-menu .rab-defs')); apply()

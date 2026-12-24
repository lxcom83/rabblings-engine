"""Solves the Instant Battle's points (roa2/roa2points.js) from trial fights (tools/roa2_trials.js). Needs numpy and scipy.
  python3 tools/roa2_points.py original <trials.json> [more.json ...]     (or: rabblings)
Every creature gets a worth of its own; a hero's comes from their numbers (roa2instant.js, ofParts) with weights that are the
same for everybody, plus their battle spells. A side: the sum, a bonus for a front line with others behind it, and help (healing,
hindering spells) as far as there are fighters to use it. The chance to win depends on the two totals alone. All of it is found together, as what makes the fights as they went most likely.
A tenth of the fights is kept out first, to print what was said against what happened; then all are used."""
import json, re, sys, os
import numpy as np, scipy.sparse as sp
from scipy.optimize import minimize

NAMES = ['base', 'harm', 'hard', 'last', 'far', 'level', 'attack', 'parry', 'armour', 'life', 'damage']
SCALE = np.array([1, 1, 1, 1, 1, 10, 10, 10, 5, 1, 10])
HARMFUL = ('52', '53')                          # the other battle spells are help (roa2instant.js)
AT_LEAST_0 = [1, 2, 3, 5, 6, 7, 8, 9, 10]          # more of any of these must never cost points

def load(files):
    fights, behind = [], set()
    for f in files:
        d = json.load(open(f)); fights += d['fights']; behind |= set(d['behind'])
    n = len(fights); ids = sorted({x for d in fights for s in d[1:3] for x in s if isinstance(x, int)}); ix = {i: k for k, i in enumerate(ids)}
    spells = sorted({k for d in fights for s in d[1:3] for x in s if not isinstance(x, int) for k in x[4]}, key=int); sx = {k: i for i, k in enumerate(spells)}
    creatures, heroes, r, c, v = ([], []), [], [], [], []
    for i, d in enumerate(fights):
        for s in (0, 1):
            for x in d[1 + s]:
                if isinstance(x, int): creatures[s].append((i, ix[x])); continue
                for k, a in x[4].items(): r.append(len(heroes)); c.append(sx[k]); v.append(a)
                heroes.append([i, s, 1 if x[3] or x[4] else 0, x[0], x[1], x[2], x[3]] + x[5:11])
    C = []
    for l in creatures: l = np.array(l); C.append(sp.csr_matrix((np.ones(len(l)), (l[:, 0], l[:, 1])), shape=(n, len(ids))))
    H = np.array(heroes, float)
    return dict(y=np.array([d[0] for d in fights]), n=n, ids=ids, C=C, H=H, spells=spells, S=sp.csr_matrix((v, (r, c)), shape=(len(H), len(spells))), behind=np.array([i in behind for i in ids]))

def features(H):
    harm, hard, last, far, level, attack, parry, armour, life, damage = H[:, 3:13].T
    return np.array([np.ones(len(H)), np.log(harm), np.log(hard), np.log(last), far, level, attack, parry, armour, np.log(life), damage]).T / SCALE

def solve(D, use):
    X = features(D['H']); side = D['H'][:, 1].astype(int); fight = D['H'][:, 0].astype(int); back = D['H'][:, 2] > 0
    n, m, k, q, y, S = D['n'], len(D['ids']), X.shape[1], len(D['spells']), D['y'], D['S']
    mu, sd = X.mean(0), X.std(0); mu[0], sd[0] = 0, 1; Z = (X - mu) / sd; W = use / use.sum(); cb = D['behind']; ll = np.log(np.maximum(5, D['H'][:, 11]) / 30); bad = np.array([x in HARMFUL for x in D['spells']])
    G = [sp.csr_matrix((np.ones((side == t).sum()), (fight[side == t], np.where(side == t)[0])), shape=(n, len(X))) for t in (0, 1)]
    def cost(th, only=False):
        lc, b, ls, team, steep = th[:m], th[m:m + k], th[m + k:m + k + q], th[-2], np.exp(th[-1]); de = th[-3]; lone = np.exp(th[-4]); grow = np.exp(de * ll)     # who lives longer casts more
        body = np.exp(np.clip(Z @ b, -9, 9)); w = np.exp(ls); h = S @ (w * bad) * grow; v = body + h; u = S @ (w * ~bad) * grow; cv = np.exp(lc); T = []
        for t in (0, 1):
            B = G[t] @ (v * back) + D['C'][t] @ (cv * cb); A = G[t] @ v + D['C'][t] @ cv; F = np.maximum(A - B, 0); U = G[t] @ u; T.append((A, B, F, A + team * F * B / A + U * A / (A + lone * U), U))
        z = steep * (np.log(T[0][3]) - np.log(T[1][3])); p = np.clip(1 / (1 + np.exp(-z)), 1e-6, 1 - 1e-6)
        if only: return p
        r = (p - y) * W; gv, gu, gc, gt = np.zeros(len(X)), np.zeros(len(X)), np.zeros(m), 0; gl = 0
        for t, sign in ((0, 1), (1, -1)):
            A, B, F, all_, U = T[t]; g = r * steep * sign / all_; N = A + lone * U; more = 1 + lone * (U / N) ** 2; gl -= (g * lone * U * U * A / N ** 2).sum(); front = more + team * (B / A) ** 2; rear = more + team * (F / A) ** 2; gu += G[t].T @ (g * (A / N) ** 2)
            gv += (G[t].T @ (g * front)) * ~back + (G[t].T @ (g * rear)) * back; gc += (D['C'][t].T @ (g * front)) * ~cb + (D['C'][t].T @ (g * rear)) * cb; gt += (g * F * B / A).sum()
        mid = lc - lc.mean()
        loss = -(W * (y * np.log(p) + (1 - y) * np.log(1 - p))).sum() + 1e-4 * (b[1:] ** 2).sum() + 2e-5 * ((ls + 1.5) ** 2).sum() + 2e-5 * (mid ** 2).sum() + 1e-6 * lc.mean() ** 2 + 1e-4 * de ** 2 + 1e-4 * th[-4] ** 2
        g = np.concatenate([gc * cv + 4e-5 * mid + 2e-6 * lc.mean() / m, Z.T @ (gv * body), (S.T @ (gv * grow)) * w * bad + (S.T @ (gu * grow)) * w * ~bad + 4e-5 * (ls + 1.5), [gl + 2e-4 * th[-4]], [((gv * h + gu * u) * ll).sum() + 2e-4 * de], [gt, (r * z).sum()]]); g[m + 1:m + k] += 2e-4 * b[1:]
        return loss, g
    start = np.concatenate([np.zeros(m + k), np.full(q, -1.5), [0, 0, .3, 1.5]]); low = [None] * len(start); low[-3] = low[-2] = 0
    for c in AT_LEAST_0: low[m + c] = 0
    th = minimize(cost, start, jac=True, method='L-BFGS-B', bounds=[(l, None) for l in low], options=dict(maxiter=1500, maxfun=2000)).x
    return th, cost, mu, sd

def main():
    name, D = sys.argv[1], load(sys.argv[2:]); n, y = D['n'], D['y']; kept = np.arange(n) % 10 == 0
    th, cost, _, _ = solve(D, (~kept).astype(float)); p = cost(th, True); fav, won = np.maximum(p, 1 - p), np.where(p < .5, 1 - y, y)
    print(n, 'fights. The favourite, on those kept out, said/won:', ' '.join('%.0f/%.0f' % (100 * fav[k].mean(), 100 * won[k].mean()) for k in [kept & (fav >= a) & (fav < a + .1) for a in (.5, .6, .7, .8, .9)]))
    th, _, mu, sd = solve(D, np.ones(n)); m, k = len(D['ids']), len(NAMES); orc = th[D['ids'].index(2)]
    b = th[m:m + k] / sd; b[0] = th[m] - (b[1:] * mu[1:]).sum() - orc; b = b / SCALE; H = D['H']
    hero = {a: round(float(v), 5) for a, v in zip(NAMES, b)}; hero['lone_help'] = round(float(np.exp(th[-4])), 4); hero['spell_life'] = round(float(th[-3]), 4); hero['team'] = round(float(th[-2]), 4)
    hero['limits'] = {a: [float(np.quantile(H[:, c], q)) for q in (.002, .998)] for a, c in (('attack', 8), ('parry', 9), ('armour', 10), ('damage', 12))}
    hero['spells'] = {s: round(float(np.exp(v - orc)), 4) for s, v in zip(D['spells'], th[m + k:-4])}
    out = dict(steep=round(float(np.exp(th[-1])), 3), hero=hero, points={str(i): max(1, round(100 * float(np.exp(v - orc)))) for i, v in zip(D['ids'], th[:m])})
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../roa2/roa2points.js'); s = open(f).read()
    s, done = re.subn(r'(?m)^%s:\{.*\}(,|\};)$' % name, lambda t: name + ':' + json.dumps(out, separators=(',', ':')) + t[1], s); assert done == 1, name
    open(f, 'w').write(s); print('written:', name, hero)

main()

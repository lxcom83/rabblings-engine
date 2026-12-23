/* Remembered game folders, shared by every game in the Rabblings Engine.
 *
 * What this does: remembers WHERE a player keeps a game, so they do not have to
 * find the folder again every visit. It never stores the game's files. The
 * browser hands us a directory handle, we keep the handle, and the files are
 * read from the player's disk each time, exactly as before.
 *
 * The handle is useless to anyone else: it only works in this browser, on this
 * device, for the player who granted it, and only while they keep granting it.
 *
 * Needs the File System Access API (Chrome, Edge, Opera, Brave) and a secure
 * page. Everywhere else RBFolders.supported() is false and the caller keeps its
 * existing folder picker. Nothing breaks, the shortcut simply is not offered.
 */
(function (global) {
  'use strict';

  var DB = 'rabblings-engine', STORE = 'folders', VER = 1;
  var hasFS = typeof global.showDirectoryPicker === 'function';
  // Handles must go in IndexedDB: localStorage holds strings only, and a handle
  // is a live object the browser keeps for us.
  var hasIDB = !!global.indexedDB;

  function open() {
    return new Promise(function (res, rej) {
      var r = global.indexedDB.open(DB, VER);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains(STORE)) {
          d.createObjectStore(STORE, { keyPath: 'key' }).createIndex('game', 'game');
        }
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }

  function tx(mode, fn) {
    return open().then(function (d) {
      return new Promise(function (res, rej) {
        var t = d.transaction(STORE, mode), s = t.objectStore(STORE), out;
        out = fn(s);
        t.oncomplete = function () { d.close(); res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function () { d.close(); rej(t.error); };
      });
    });
  }

  function req(r) { return new Promise(function (res, rej) { r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; }); }

  /* ---- the API ---------------------------------------------------------- */

  var RB = {

    /* Can this browser remember a folder at all? */
    supported: function () { return hasFS && hasIDB; },

    /* Every folder remembered for one game, newest use first. */
    list: function (game) {
      if (!this.supported()) return Promise.resolve([]);
      return open().then(function (d) {
        return new Promise(function (res, rej) {
          var t = d.transaction(STORE, 'readonly'), out = [];
          var c = t.objectStore(STORE).index('game').openCursor(IDBKeyRange.only(game));
          c.onsuccess = function (e) {
            var cur = e.target.result;
            if (cur) { out.push(cur.value); cur.continue(); }
            else { d.close(); out.sort(function (a, b) { return (b.used || 0) - (a.used || 0); }); res(out); }
          };
          c.onerror = function () { d.close(); rej(t.error); };
        });
      }).catch(function () { return []; });
    },

    /* Ask the player for a folder and remember it. Must run inside a click.
     * Returns the stored entry, or null if they cancelled. */
    add: function (game, label) {
      if (!this.supported()) return Promise.resolve(null);
      return global.showDirectoryPicker({ id: 'rb-' + game, mode: 'read' }).then(function (handle) {
        var entry = {
          key: game + ':' + handle.name + ':' + Date.now(),
          game: game,
          label: label || handle.name,
          folder: handle.name,
          handle: handle,
          added: Date.now(),
          used: Date.now()
        };
        return tx('readwrite', function (s) { s.put(entry); }).then(function () { return entry; });
      }).catch(function (e) {
        if (e && (e.name === 'AbortError' || e.name === 'NotAllowedError')) return null;  // they cancelled
        throw e;
      });
    },

    forget: function (key) {
      if (!this.supported()) return Promise.resolve();
      return tx('readwrite', function (s) { s.delete(key); }).catch(function () {});
    },

    /* Open a remembered folder and hand back its files.
     *
     * Must run inside a click: if the browser has let the permission lapse
     * (it often does between sessions) it will ask the player to confirm, and
     * that prompt needs a gesture. One click, no navigating the file tree.
     *
     * opts.match    RegExp tested against the file name (default: everything)
     * opts.maxDepth how far to look into subfolders (default 2)
     * opts.limit    stop after this many matches (default 400)
     *
     * Resolves to { files: [{ file, path }], entry } or rejects with an Error whose
     * .reason is one of: 'denied', 'missing', 'unsupported'.
     */
    openFolder: function (key, opts) {
      opts = opts || {};
      var match = opts.match || null, maxDepth = opts.maxDepth == null ? 2 : opts.maxDepth,
          limit = opts.limit || 400;
      if (!this.supported()) return Promise.reject(fail('unsupported', 'This browser cannot remember folders.'));

      return open().then(function (d) {
        return req(d.transaction(STORE, 'readonly').objectStore(STORE).get(key)).then(function (entry) {
          d.close();
          if (!entry) throw fail('missing', 'That folder is no longer remembered.');
          return entry;
        });
      }).then(function (entry) {
        var h = entry.handle;
        return h.queryPermission({ mode: 'read' }).then(function (p) {
          if (p === 'granted') return 'granted';
          return h.requestPermission({ mode: 'read' });
        }).then(function (p) {
          if (p !== 'granted') throw fail('denied', 'Permission to read that folder was not given.');
          return collect(h, match, maxDepth, limit);
        }).then(function (files) {
          entry.used = Date.now();
          return tx('readwrite', function (s) { s.put(entry); })
            .catch(function () {})
            .then(function () { return { files: files, entry: entry }; });
        }).catch(function (e) {
          if (e && e.reason) throw e;
          // Folder moved, renamed or deleted since it was remembered.
          if (e && (e.name === 'NotFoundError' || e.name === 'NotReadableError')) throw fail('missing', 'That folder has moved or is gone.');
          if (e && e.name === 'SecurityError') throw fail('denied', 'The browser needs a click before it can reopen that folder.');
          throw e;
        });
      });
    }
  };

  function fail(reason, msg) { var e = new Error(msg); e.reason = reason; return e; }

  /* Walk a directory handle and return matching files. Depth-limited so a
   * player who points us at a whole drive does not hang the page. Each file
   * comes back as { file, path }, path being where it sits inside the chosen
   * folder ("DATA/STAR.DAT"), so files that share a name in different
   * subfolders (CD layouts, uw1/uw2) can be told apart. */
  function collect(dir, match, maxDepth, limit) {
    var out = [];
    function walk(h, depth, prefix) {
      if (depth > maxDepth || out.length >= limit) return Promise.resolve();
      var it = h.values();
      return (function step() {
        return it.next().then(function (r) {
          if (r.done || out.length >= limit) return;
          var e = r.value;
          if (e.kind === 'file') {
            if (!match || match.test(e.name)) {
              return e.getFile().then(function (f) { out.push({ file: f, path: prefix + e.name }); }).catch(function () {}).then(step);
            }
            return step();
          }
          if (e.kind === 'directory') return walk(e, depth + 1, prefix + e.name + '/').then(step);
          return step();
        });
      })();
    }
    return walk(dir, 0, '').then(function () { return out; });
  }

  global.RBFolders = RB;
})(window);

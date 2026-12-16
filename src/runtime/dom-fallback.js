// devin-zh DOM fallback v6 — appended to devin-zh-translation.js at build time.
// Runs as a module side effect whenever the zh-CN pack is loaded by i18next.
// Translates server-provided / hardcoded UI strings that bypass i18next.
// The dict placeholder is replaced by the build with {e,a,p,t}:
//   e = auto-derived i18n pairs, a = annotations, p = regex rules, t = trusted.
//
// Performance design:
//  - charCode prefilter rejects non-Latin / already-CJK text before any regex
//  - hard containers (code/pre/editable/markdown/monaco…) prune traversal
//  - iterative traversal (no per-call TreeWalker allocation)
//  - pending nodes deduped via Set, processed once per animation frame
//  - per-element skip decisions cached in WeakMap
//  - missing-string writes are batched and debounced
// Fully fault-tolerant: any failure silently no-ops.
(function () {
  try {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (typeof MutationObserver !== 'function') return;
    // Both translation and review chunks carry this runtime; one per document.
    if (window.__devinZh) return;

    var CFG = __DOM_DICT__;
    var DICT = (CFG && CFG.e) || {};
    var ANN = (CFG && CFG.a) || {};
    // Trusted curated entries: unambiguous UI strings allowed to translate
    // inside soft-skipped containers (chat/editor-classed menus, popovers),
    // but never inside hard-protected zones (code/pre/editable).
    var TRUSTED = (CFG && CFG.t) || {};
    var RULES = [];
    try {
      var rawRules = (CFG && CFG.p) || [];
      for (var ri = 0; ri < rawRules.length; ri++) {
        RULES.push([new RegExp(rawRules[ri][0]), rawRules[ri][1]]);
      }
    } catch (e) { RULES = []; }
    var MISSING_KEY = 'devin-zh-missing';
    var PERF = false;
    try { PERF = localStorage.getItem('devin-zh-perf') === '1'; } catch (e) { /* ignore */ }
    var stats = { visited: 0, hits: 0, anns: 0, rules: 0, misses: 0, ms: 0 };
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1, KBD: 1, SAMP: 1, NOSCRIPT: 1 };
    // Hard content: definite user-content markers — prune traversal entirely.
    // Deliberately narrow: a wrong guess here kills translation for a subtree.
    var CONTENT_HARD = { markdown: 1, prose: 1, transcript: 1, 'comment-body': 1 };
    // Compound class signatures that only match as phrases (token split would
    // lose the compound meaning, e.g. monaco-editor vs monaco-menu).
    var HARD_PHRASES = ['monaco-editor', 'diff-editor', 'xterm'];
    // Soft UI containers (chat/editor/code/message…): descend but gate the
    // generic dict. Ancestor matching is DEPTH-LIMITED — a soft token high
    // in the tree (e.g. a .chat page wrapper) must not neuter the whole doc.
    var CONTENT_TOKENS = { markdown: 1, prose: 1, editor: 1, terminal: 1, chat: 1, message: 1, messages: 1, monaco: 1, xterm: 1, code: 1, diff: 1, transcript: 1, 'comment-body': 1, log: 1, logs: 1 };
    var SOFT_DEPTH = 6;
    var MIN_SOFT_DICT_LEN = 24;
    var UI_TAGS = { H1: 1, H2: 1, H3: 1, H4: 1, H5: 1, H6: 1, BUTTON: 1, A: 1, LABEL: 1, LEGEND: 1, SUMMARY: 1, DT: 1, TH: 1, CAPTION: 1, TITLE: 1, P: 1, SPAN: 1, STRONG: 1, EM: 1, B: 1, I: 1, LI: 1 };
    var TOKEN_SPLIT = /[\s_\-\[\]().:]+/;
    var HAS_DIGIT = /[0-9]/;
    var MAX_LEN = 400;

    function tokensHit(s, table) {
      var parts = s.split(TOKEN_SPLIT);
      for (var i = 0; i < parts.length; i++) {
        if (parts[i] && table[parts[i].toLowerCase()]) return true;
      }
      return false;
    }
    function phraseHit(s, phrases) {
      s = s.toLowerCase();
      for (var i = 0; i < phrases.length; i++) {
        if (s.indexOf(phrases[i]) >= 0) return true;
      }
      return false;
    }
    function tokensHitContent(s) { return tokensHit(s, CONTENT_TOKENS); }
    function tokensHitHard(s) {
      return tokensHit(s, CONTENT_HARD) || phraseHit(s, HARD_PHRASES);
    }

    function isSkipped(el) {
      var res = false;
      try {
        if (SKIP_TAGS[el.tagName]) return true;
        if (el.isContentEditable) return true;
        var cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '';
        if (cls && tokensHitContent(cls)) return true;
        var idc = el.id || '';
        if (idc && tokensHitContent(idc)) return true;
        if (el.getAttribute && (el.getAttribute('data-no-translate') !== null || el.getAttribute('translate') === 'no')) return true;
      } catch (e) { /* ignore */ }
      return res;
    }
    // Depth-limited ancestor check for the SOFT gate: only a nearby container
    // may mark a subtree as "probably content". A token on a far-away page
    // wrapper (.chat-page, .editor-mode) must not gate the whole document.
    function inSkipped(el) {
      var res = false;
      var depth = 0;
      for (var n = el; n && n !== document.body && depth < SOFT_DEPTH; n = n.parentNode) {
        if (n.nodeType !== 1) continue;
        depth++;
        if (isSkipped(n)) { res = true; break; }
      }
      return res;
    }

    // Hard-protected: never touch text inside code/pre/editable ancestors.
    // Soft skips (class/id tokens) do NOT block trusted entries.
    function isHardSkipped(el) {
      try {
        if (SKIP_TAGS[el.tagName]) return true;
        if (el.isContentEditable) return true;
        var cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '';
        if (cls && tokensHitHard(cls)) return true;
        var idc = el.id || '';
        if (idc && tokensHitHard(idc)) return true;
        if (el.getAttribute && (el.getAttribute('data-no-translate') !== null || el.getAttribute('translate') === 'no')) return true;
      } catch (e) { /* ignore */ }
      return false;
    }
    var hardCache = new WeakMap();
    function inHardSkipped(el) {
      var cached = hardCache.get(el);
      if (cached !== undefined) return cached;
      var res = false;
      for (var n = el; n && n !== document.body; n = n.parentNode) {
        if (n.nodeType !== 1) continue;
        var up = hardCache.get(n);
        if (up !== undefined) { res = up; break; }
        if (isHardSkipped(n)) { res = true; break; }
      }
      hardCache.set(el, res);
      return res;
    }

    // Charcode prefilter: needs a Latin letter AND must not already contain CJK.
    // Covers >95% of DOM text nodes (symbols, digits, CJK) without regex/trim.
    function prefilter(raw) {
      var hasLatin = false;
      var n = Math.min(raw.length, MAX_LEN);
      for (var i = 0; i < n; i++) {
        var c = raw.charCodeAt(i);
        if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) hasLatin = true;
        else if (c >= 0x4E00 && c <= 0x9FFF) return false;
      }
      return hasLatin;
    }

    var missingArr = null;
    var flushTimer = 0;
    function recordMissing(text) {
      try {
        if (!missingArr) {
          try { missingArr = JSON.parse(localStorage.getItem(MISSING_KEY) || '[]'); }
          catch (e) { missingArr = []; }
        }
        if (missingArr.indexOf(text) < 0 && missingArr.length < 800) {
          missingArr.push(text);
          if (!flushTimer) flushTimer = setTimeout(function () {
            flushTimer = 0;
            try { localStorage.setItem(MISSING_KEY, JSON.stringify(missingArr)); } catch (e) { /* ignore */ }
          }, 2000);
        }
      } catch (e) { /* ignore */ }
    }

    // Insert replacement into raw at the position of text — by index/slice, so
    // neither $-sequences in the replacement nor irregular whitespace in the
    // source can corrupt the result. Falls back to a whitespace-tolerant match
    // when the collapsed text is not a literal substring of raw.
    function escapeRe(x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function replaceInRaw(raw, text, rep) {
      var idx = raw.indexOf(text);
      if (idx >= 0) return raw.slice(0, idx) + rep + raw.slice(idx + text.length);
      var parts = text.split(' ');
      var pat = '';
      for (var i = 0; i < parts.length; i++) pat += (i ? '\\s+' : '') + escapeRe(parts[i]);
      var m = raw.match(new RegExp(pat));
      if (!m) return null;
      return raw.slice(0, m.index) + rep + raw.slice(m.index + m[0].length);
    }

    // No handled-set: React reuses text nodes via characterData, so a node
    // translated once may later carry new English. Successful replacements
    // naturally become CJK and fail the prefilter — that is the real dedup.
    function handleNode(node) {
      try {
        stats.visited++;
        var raw = node.nodeValue;
        if (!raw || raw.length < 2 || !prefilter(raw)) return;
        var text = raw.trim().replace(/\s+/g, ' ');
        if (text.length < 2) return;
        var parent = node.parentElement;
        if (!parent || inHardSkipped(parent)) return;
        // Annotate runs before skip checks: '/'-prefixed commands are
        // unambiguous and menus wrap them in <code>/<kbd> (skip-tags).
        var ann = ANN[text];
        if (ann) { var ra = replaceInRaw(raw, text, text + '（' + ann + '）'); if (ra !== null) { node.nodeValue = ra; stats.anns++; } return; }
        var tr = TRUSTED[text];
        if (tr) { var rt = replaceInRaw(raw, text, tr); if (rt !== null) { node.nodeValue = rt; stats.hits++; } return; }
        // Digit patterns are unambiguous — allowed everywhere non-hard.
        if (HAS_DIGIT.test(text)) {
          for (var i = 0; i < RULES.length; i++) {
            var out = text.replace(RULES[i][0], RULES[i][1]);
            if (out !== text) { var rr = replaceInRaw(raw, text, out); if (rr !== null) { node.nodeValue = rr; stats.rules++; } return; }
          }
        }
        // In soft-skipped containers only long, unambiguous strings may use
        // the generic dict; short text still collects for the feedback loop.
        var soft = inSkipped(parent);
        if (soft && text.length < MIN_SOFT_DICT_LEN) {
          if (text.length <= 120 && UI_TAGS[parent.tagName]) recordMissing(text);
          return;
        }
        var hit = DICT[text];
        if (hit) { var rh = replaceInRaw(raw, text, hit); if (rh !== null) { node.nodeValue = rh; stats.hits++; } return; }
        stats.misses++;
        if (text.length <= 120 && UI_TAGS[parent.tagName]) recordMissing(text);
      } catch (e) { /* ignore */ }
    }

    // Attribute pass: placeholder / title / aria-label are the most common
    // English leftovers (search boxes, icon tooltips, a11y labels).
    var ATTRS = ['placeholder', 'title', 'aria-label', 'aria-description'];
    function translateAttrs(el) {
      try {
        if (!el.getAttribute) return;
        for (var i = 0; i < ATTRS.length; i++) {
          var v = el.getAttribute(ATTRS[i]);
          if (!v || v.length < 2 || !prefilter(v)) continue;
          var t = v.trim().replace(/\s+/g, ' ');
          var ann = ANN[t];
          if (ann) { var aa = replaceInRaw(v, t, t + '（' + ann + '）'); if (aa !== null) { el.setAttribute(ATTRS[i], aa); stats.anns++; } continue; }
          var tr = TRUSTED[t];
          if (tr) { var at = replaceInRaw(v, t, tr); if (at !== null) { el.setAttribute(ATTRS[i], at); stats.hits++; } continue; }
          var hit = DICT[t];
          if (hit) { var ah = replaceInRaw(v, t, hit); if (ah !== null) { el.setAttribute(ATTRS[i], ah); stats.hits++; } }
        }
      } catch (e) { /* ignore */ }
    }

    // Iterative DFS with container pruning: skipped elements' children are
    // never visited — whole chat/editor/terminal subtrees cost one check.
    function walk(root) {
      try {
        if (!root) return;
        var node = root.nodeType === 9 || root.nodeType === 11 ? root.firstChild : root;
        var top = root.nodeType === 3 ? root.parentNode : (root.parentNode || null);
        while (node) {
          if (node.nodeType === 3) { handleNode(node); }
          else if (node.nodeType === 1) {
            translateAttrs(node);
            // Open shadow roots are separate DOM trees — adopt them too.
            if (node.shadowRoot && node.shadowRoot.nodeType === 11) {
              adoptShadow(node.shadowRoot);
            }
            // Only hard-protected subtrees are pruned from traversal. Soft
            // skips (class/id tokens like chat/editor containers) still
            // descend — menus live inside them — but their text nodes are
            // limited to ANN/TRUSTED matches in handleNode.
            var hard = isHardSkipped(node);
            if (hard && (node.tagName === 'CODE' || node.tagName === 'KBD')) {
              for (var ch = node.firstChild; ch; ch = ch.nextSibling) {
                if (ch.nodeType !== 3) continue;
                var ct = ch.nodeValue.trim().replace(/\s+/g, ' ');
                var cann = ANN[ct];
                if (cann) { var cr = replaceInRaw(ch.nodeValue, ct, ct + '（' + cann + '）'); if (cr !== null) { ch.nodeValue = cr; stats.anns++; } }
              }
            }
            if (!hard && node.firstChild) {
              node = node.firstChild;
              continue;
            }
          }
          while (node && !node.nextSibling) {
            node = node.parentNode;
            // Stop at the traversal root — never leak into root's siblings.
            if (node === root || node === top || node === document.body || !node) return;
          }
          if (node === root) return;
          if (node) node = node.nextSibling;
        }
      } catch (e) { /* ignore */ }
    }

    var pending = new Set();
    var scheduled = false;
    function drain() {
      scheduled = false;
      var t0 = PERF ? performance.now() : 0;
      var batch = pending;
      pending = new Set();
      batch.forEach(function (a) {
        try {
          if (a.nodeType === 3) handleNode(a);
          else if (a.nodeType === 1) walk(a);
        } catch (e) { /* ignore */ }
      });
      batch.clear();
      if (PERF) {
        stats.ms += performance.now() - t0;
        if (window.__devinZhPerf !== stats) window.__devinZhPerf = stats;
        console.debug('[devin-zh]', JSON.stringify(stats));
      }
    }
    function schedule(node) {
      pending.add(node);
      if (pending.size > 2000) { drain(); return; }
      if (!scheduled) {
        scheduled = true;
        (window.requestAnimationFrame || window.setTimeout)(drain, 16);
      }
    }

    var observer;
    try {
      observer = new MutationObserver(function (muts) {
        try {
          for (var i = 0; i < muts.length; i++) {
            var m = muts[i];
            if (m.type === 'characterData') {
              // Chat streaming mutates text nodes inside hard zones at high
              // frequency — gate at the observer so they cost one lookup.
              var p = m.target && m.target.parentElement;
              if (p && !inHardSkipped(p)) schedule(m.target);
              continue;
            }
            for (var j = 0; j < m.addedNodes.length; j++) {
              var a = m.addedNodes[j];
              // Only HARD containers are rejected at the gate — soft-skipped
              // additions (menus/popovers inside chat/editor containers)
              // must still be scheduled so ANN/TRUSTED can reach them.
              if (a.nodeType === 1 && isHardSkipped(a)) continue;
              schedule(a);
            }
          }
        } catch (e) { /* ignore */ }
      });
    } catch (e) { return; }

    var shadowSeen = new WeakSet();
    function adoptShadow(sr) {
      try {
        if (shadowSeen.has(sr)) return;
        shadowSeen.add(sr);
        walk(sr);
        observer.observe(sr, { childList: true, subtree: true, characterData: true });
      } catch (e) { /* ignore */ }
    }

    function start() {
      var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 200); };
      idle(function () {
        try {
          // Window/document title is outside body — translate it once.
          var dt = document.title && document.title.trim().replace(/\s+/g, ' ');
          var dth = dt && (TRUSTED[dt] || DICT[dt]);
          if (dth) { var nr = replaceInRaw(document.title, dt, dth); if (nr !== null) document.title = nr; }
        } catch (e) { /* ignore */ }
        walk(document.body);
      });
      try { if (document.body) observer.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) { /* ignore */ }
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();

    // Debug surface: window.__devinZh.isSkipped(el) / inHardSkipped(el) /
    // walk(el) / stats — for diagnosing why a node didn't translate.
    try {
      window.__devinZh = {
        stats: stats,
        isSkipped: isSkipped,
        isHardSkipped: isHardSkipped,
        inSkipped: inSkipped,
        inHardSkipped: inHardSkipped,
        walk: walk,
      };
    } catch (e) { /* ignore */ }
  } catch (e) { /* never break language loading */ }
})();

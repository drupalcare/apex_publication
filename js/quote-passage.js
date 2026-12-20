/**
 * @file
 * APEX Publication: "Copy as citation" for a passage the reader selects.
 *
 * Select 8 to 300 characters in the main content and a small "Citation
 * tools" bar appears at the foot of the window with one button. It copies a
 * ready citation, on three lines: the quote in quotation marks; the story
 * title and the site name; and a link that opens the page at that passage (a
 * URL text fragment, `#:~:text=`). The citation never carries a date, on
 * purpose.
 *
 * The link matches whole words: a selection that starts or ends inside a
 * word is widened to the whole word for the link only (the quote keeps what
 * the reader selected). A passage longer than ten words, or one that spans
 * paragraphs, links by its first and last words (textStart,textEnd), because
 * one exact term cannot cross a paragraph.
 *
 * Copying, the copied state and the "Citation copied" announcement are the
 * parent's one routine (apex/js/apex-clipboard.js, library apex/clipboard).
 * This file only reads the selection, places the bar and builds the text.
 * The page's own markup (Paragraphs Bundles included) is read, never changed:
 * the bar is one element placed after `main`.
 *
 * Keyboard path:
 * 1. Turn on caret browsing (F7 in Chrome, Edge and Firefox; Safari has no
 *    caret browsing, so there a reader selects with the screen reader's own
 *    text selection or the pointer), move the caret into the story, and hold
 *    Shift with the arrow keys, Home, End, Page Up or Page Down to select.
 * 2. A reader who selected by keyboard hears "Citation tools ready. Press Tab
 *    to copy as citation." once per selection.
 * 3. The very next Tab (no Shift or other modifier) moves focus straight to
 *    "Copy as citation", even when it is pressed before the bar has shown:
 *    the selection is read at that moment. A new passage arms this again.
 * 4. Enter or Space copies; "Citation copied" is announced.
 * 5. Escape on the bar hides it, puts the selection back and returns focus to
 *    where it was. While focus is on the bar it never disappears, even when
 *    copying moves the selection.
 *
 * Nothing is stored. Without JavaScript nothing appears.
 *
 * @license   SPDX-License-Identifier: GPL-2.0-or-later
 *
 * @param {Object} Drupal
 *   The Drupal global object.
 * @param {Function} once
 *   Core's once() function, which marks elements so a behavior runs once each.
 */

(function (Drupal, once) {
  /**
   * Shortest and longest quote, in characters, after spaces are collapsed.
   *
   * @constant {number}
   */
  const MIN_LENGTH = 8;
  const MAX_LENGTH = 300;

  /**
   * Wait after the last selection change before reading it, in milliseconds.
   *
   * @constant {number}
   */
  const SETTLE_MS = 200;

  /**
   * A quote longer than this many words links by its first and last words
   * (textStart,textEnd), so a long passage still matches across paragraphs.
   *
   * @constant {number}
   */
  const LONG_WORDS = 10;
  const EDGE_WORDS = 4;

  /**
   * Where a selection never counts: form controls and editable text.
   *
   * @constant {string}
   */
  const SKIP = 'form, input, textarea, select, button, [contenteditable]';

  /**
   * Keys that extend a selection from the keyboard (with Shift held).
   *
   * @constant {Set<string>}
   */
  const SELECT_KEYS = new Set([
    'ArrowLeft',
    'ArrowRight',
    'ArrowUp',
    'ArrowDown',
    'Home',
    'End',
    'PageUp',
    'PageDown',
  ]);

  /**
   * One AbortController per main element, so detach removes every listener.
   *
   * @type {WeakMap<HTMLElement, AbortController>}
   */
  const controllers = new WeakMap();

  /**
   * Collapses runs of white space to one space and trims the ends.
   *
   * @param {string} text
   *   Raw text.
   *
   * @return {string}
   *   The cleaned text.
   */
  const clean = (text) => text.replace(/\s+/g, ' ').trim();

  /**
   * Encodes one text-fragment term. A dash is syntax in a text fragment, so
   * it is escaped too (encodeURIComponent leaves it).
   *
   * @param {string} term
   *   The words to match.
   *
   * @return {string}
   *   The encoded term.
   */
  const encodeTerm = (term) => encodeURIComponent(term).replace(/-/g, '%2D');

  /**
   * One letter or digit: the characters a word is made of.
   *
   * @constant {RegExp}
   */
  const WORD_CHAR = /[\p{L}\p{N}]/u;

  /**
   * Reads the rest of a word cut by a selection edge, in the same text node.
   *
   * @param {Range} range
   *   The selected range.
   *
   * @return {{before: string, after: string}}
   *   The letters before the start and after the end that finish those words.
   */
  const wordEdges = (range) => {
    let before = '';
    let after = '';
    const start = range.startContainer;
    if (start.nodeType === Node.TEXT_NODE) {
      let i = range.startOffset;
      while (i > 0 && WORD_CHAR.test(start.data[i - 1])) {
        i -= 1;
      }
      before = start.data.slice(i, range.startOffset);
    }
    const end = range.endContainer;
    if (end.nodeType === Node.TEXT_NODE) {
      let j = range.endOffset;
      while (j < end.data.length && WORD_CHAR.test(end.data[j])) {
        j += 1;
      }
      after = end.data.slice(range.endOffset, j);
    }
    return { before, after };
  };

  /**
   * Builds the text-fragment directive for a selection.
   *
   * @param {string} raw
   *   The selection's own text (block breaks are new lines).
   * @param {Range} range
   *   The selected range, to widen cut words.
   *
   * @return {string}
   *   The value after `#:~:text=`.
   */
  const textDirective = (raw, range) => {
    const lines = raw.split(/\n+/).map(clean).filter(Boolean);
    if (lines.length === 0) {
      return '';
    }
    const { before, after } = wordEdges(range);
    lines[0] = `${before}${lines[0]}`;
    lines[lines.length - 1] = `${lines[lines.length - 1]}${after}`;
    const first = lines[0].split(' ');
    const last = lines[lines.length - 1].split(' ');
    if (lines.length === 1 && first.length <= LONG_WORDS) {
      return encodeTerm(lines[0]);
    }
    const startTerm = first.slice(0, EDGE_WORDS).join(' ');
    const endTerm = last.slice(-EDGE_WORDS).join(' ');
    return `${encodeTerm(startTerm)},${encodeTerm(endTerm)}`;
  };

  /**
   * Returns the element a selection boundary sits in.
   *
   * @param {Node|null} node
   *   A boundary node.
   *
   * @return {Element|null}
   *   The node itself when it is an element, else its parent element.
   */
  const elementOf = (node) => {
    if (!node) {
      return null;
    }
    return node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
  };

  /**
   * Reads the current selection as a quote, when it qualifies.
   *
   * @param {HTMLElement} main
   *   The main content element.
   *
   * @return {{text: string, range: Range, directive: string}|null}
   *   The cleaned quote, a copy of its range and its text-fragment directive,
   *   or NULL.
   */
  const readQuote = (main) => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || selection.rangeCount === 0) {
      return null;
    }
    const anchor = elementOf(selection.anchorNode);
    const focus = elementOf(selection.focusNode);
    if (!anchor || !focus || !main.contains(anchor) || !main.contains(focus)) {
      return null;
    }
    if (anchor.closest(SKIP) || focus.closest(SKIP)) {
      return null;
    }
    const range = selection.getRangeAt(0);
    const crossesForm = Array.from(main.querySelectorAll('form')).some((form) =>
      range.intersectsNode(form),
    );
    if (crossesForm) {
      return null;
    }
    const raw = selection.toString();
    const text = clean(raw);
    if (text.length < MIN_LENGTH || text.length > MAX_LENGTH) {
      return null;
    }
    return {
      text,
      range: range.cloneRange(),
      directive: textDirective(raw, range),
    };
  };

  /**
   * Builds the citation: quote, then title and site, then the link.
   *
   * @param {string} quote
   *   The cleaned quote.
   * @param {string} directive
   *   The text-fragment directive for the link.
   *
   * @return {string}
   *   The text to copy. It never holds a date.
   */
  const citation = (quote, directive) => {
    const meta = document.querySelector('meta[property="og:site_name"]');
    const site = meta ? clean(meta.getAttribute('content') || '') : '';
    let title = clean(document.title);
    const tail = site ? ` | ${site}` : '';
    if (tail && title.endsWith(tail)) {
      title = title.slice(0, -tail.length).trim();
    } else if (title.lastIndexOf(' | ') > 0) {
      title = title.slice(0, title.lastIndexOf(' | ')).trim();
    }
    const source = [title, site].filter(Boolean).join(', ');
    const link = `${window.location.origin}${window.location.pathname}#:~:text=${directive}`;
    // Curly quotation marks, as in a printed citation.
    return [`\u201C${quote}\u201D`, source, link].filter(Boolean).join('\n');
  };

  /**
   * Puts a saved range back as the document selection.
   *
   * @param {Range|null} range
   *   The range to restore.
   */
  const restoreSelection = (range) => {
    const selection = window.getSelection();
    if (!range || !selection) {
      return;
    }
    selection.removeAllRanges();
    selection.addRange(range);
  };

  /**
   * Wires the quote bar for one main content element.
   *
   * @param {HTMLElement} main
   *   The main content element.
   */
  const setup = (main) => {
    const clipboard = Drupal.apex && Drupal.apex.clipboard;
    if (!clipboard || typeof window.getSelection !== 'function') {
      return;
    }

    const label = Drupal.t('Copy as citation');
    const bar = document.createElement('div');
    bar.className = 'apex-publication-quote';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', Drupal.t('Citation tools'));
    bar.hidden = true;

    // The parent's copy button (icon + visually hidden name), plus the same
    // words shown beside the icon. The shown words are hidden from assistive
    // technology so the name is read once; the visible label matches it.
    const button = clipboard.createButton(label);
    button.classList.add('apex-publication-quote__button');
    button.removeAttribute('title');
    const shown = document.createElement('span');
    shown.className = 'apex-publication-quote__label';
    shown.setAttribute('aria-hidden', 'true');
    shown.textContent = label;
    button.append(shown);
    bar.append(button);
    main.after(bar);

    const controller = new AbortController();
    controllers.set(main, controller);
    const { signal } = controller;

    let current = null;
    let byKeyboard = false;
    let tabPending = false;
    let returnTo = null;
    let timer = 0;

    const focusInBar = () => bar.contains(document.activeElement);

    const show = (quote, silent = false) => {
      const changed = !current || current.text !== quote.text;
      current = quote;
      if (!bar.hidden) {
        // A different passage re-arms the first-Tab jump, without a second
        // announcement while the reader is still selecting.
        if (changed && !focusInBar()) {
          tabPending = true;
        }
        return;
      }
      bar.hidden = false;
      tabPending = true;
      if (byKeyboard && !silent) {
        Drupal.announce(
          Drupal.t('Citation tools ready. Press Tab to copy as citation.'),
        );
      }
    };

    const hide = () => {
      bar.hidden = true;
      tabPending = false;
      current = null;
    };

    const update = (silent = false) => {
      const quote = readQuote(main);
      if (quote) {
        show(quote, silent);
      } else if (!focusInBar()) {
        hide();
      }
    };

    document.addEventListener(
      'selectionchange',
      () => {
        clearTimeout(timer);
        timer = setTimeout(() => update(), SETTLE_MS);
      },
      { signal },
    );

    // Track how the selection is being made, so only keyboard selection is
    // announced (a pointer user sees the bar).
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.shiftKey && SELECT_KEYS.has(event.key)) {
          byKeyboard = true;
        }
        const plainTab =
          event.key === 'Tab' &&
          !event.shiftKey &&
          !event.altKey &&
          !event.ctrlKey &&
          !event.metaKey;
        if (plainTab && !focusInBar()) {
          // A reader may press Tab before the settle delay has passed: read
          // the selection now, so the jump never depends on typing speed.
          // Silent, because focus is about to land on the button anyway.
          clearTimeout(timer);
          update(true);
        }
        if (plainTab && tabPending && !bar.hidden && !focusInBar()) {
          // The first Tab after a new selection goes to the bar, which sits
          // after main in the page and would otherwise be far away.
          event.preventDefault();
          tabPending = false;
          returnTo =
            document.activeElement instanceof HTMLElement &&
            document.activeElement !== document.body
              ? document.activeElement
              : null;
          button.focus();
        }
      },
      { signal },
    );
    document.addEventListener(
      'pointerdown',
      (event) => {
        if (!bar.contains(event.target)) {
          byKeyboard = false;
        }
      },
      { signal },
    );

    // Escape on the bar: hide it, put the selection back, return focus.
    bar.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') {
          return;
        }
        event.preventDefault();
        const range = current ? current.range : null;
        const target = returnTo;
        hide();
        restoreSelection(range);
        if (target && target.isConnected) {
          target.focus({ preventScroll: true });
        } else {
          button.blur();
        }
        returnTo = null;
      },
      { signal },
    );

    // Leaving the bar with no quote selected hides it.
    bar.addEventListener(
      'focusout',
      (event) => {
        if (!bar.contains(event.relatedTarget) && !readQuote(main)) {
          hide();
        }
      },
      { signal },
    );

    // A pointer press on the bar must not clear the reader's selection.
    bar.addEventListener('mousedown', (event) => event.preventDefault(), {
      signal,
    });

    button.addEventListener(
      'click',
      () => {
        if (!current) {
          return;
        }
        const { text, range, directive } = current;
        clipboard
          .copy(button, citation(text, directive), {
            done: Drupal.t('Citation copied'),
            failed: Drupal.t('Could not copy the citation'),
          })
          .then(() => {
            // The copy fallback (plain http) selects a hidden textarea;
            // give the reader their selection back.
            restoreSelection(range);
          });
      },
      { signal },
    );
  };

  /**
   * Adds the "Copy as citation" bar for selections in the main content.
   *
   * @type {Drupal~behavior}
   *
   * @prop {Drupal~behaviorAttach} attach
   *   Places the bar after main and listens for selections.
   * @prop {Drupal~behaviorDetach} detach
   *   Removes the bar and its listeners when main is unloaded.
   */
  Drupal.behaviors.apexPublicationQuote = {
    attach(context) {
      once('apex-quote', 'main#main-middle', context).forEach(setup);
    },
    detach(context, settings, trigger) {
      if (trigger !== 'unload') {
        return;
      }
      once.remove('apex-quote', 'main#main-middle', context).forEach((main) => {
        const controller = controllers.get(main);
        if (controller) {
          controller.abort();
          controllers.delete(main);
        }
        const bar = main.nextElementSibling;
        if (bar && bar.classList.contains('apex-publication-quote')) {
          bar.remove();
        }
      });
    },
  };
})(Drupal, once);

/**
 * @param {Object} Drupal
 *   The Drupal global object.
 * @param {Function} once
 *   Core's once() function, which marks elements so a behavior runs once each.
 * @file
 * APEX Publication: a reader's text size control (A, A+, A++) on story pages.
 *
 * A small "Text size" group with three buttons is placed at the start of the
 * content area, on pages with body text (`.apex-field--text-formatted` in
 * main). Pressing a
 * button sets `data-apex-text-size` on `<html>`, and
 * css/components/text-size.css scales the story body text by it. The choice
 * is a reading preference kept in localStorage under
 * `apexPublicationTextSize` (only the keyword: "standard", "large" or
 * "larger"), so it stays on every story page.
 *
 * Story pages are node pages other than the front page
 * (`body.path-node:not(.path-frontpage)`), the same scope as the reading
 * progress bar. Elsewhere this file does nothing and applies no stored size.
 *
 * A body field inside a link or button (the hero's linked summary) is never
 * the insertion point: buttons inside a link are invalid and unusable.
 *
 * Without JavaScript, or when storage is blocked, the page shows no control
 * and the text keeps its normal size. Browser zoom works as always.
 *
 * @license   SPDX-License-Identifier: GPL-2.0-or-later
 */

(function (Drupal, once) {
  /**
   * The localStorage key; it holds one keyword from SIZES.
   *
   * @constant {string}
   */
  const STORAGE_KEY = 'apexPublicationTextSize';

  /**
   * The attribute on `<html>` that the stylesheet reads.
   *
   * @constant {string}
   */
  const ATTRIBUTE = 'data-apex-text-size';

  /**
   * The body text the control sits before and the stylesheet scales.
   *
   * @constant {string}
   */
  const BODY_TEXT = '.apex-field--text-formatted';

  /**
   * Ancestors that make a field unusable as the insertion point.
   *
   * @constant {string}
   */
  const INTERACTIVE = 'a, button, label, summary, select, textarea';

  /**
   * The allowed sizes, in order. "standard" removes the attribute.
   *
   * @constant {string[]}
   */
  const SIZES = ['standard', 'large', 'larger'];

  /**
   * Reads the stored keyword; anything unknown or unreadable is "standard".
   *
   * @return {string}
   *   One keyword from SIZES.
   */
  const readStored = () => {
    try {
      const value = window.localStorage.getItem(STORAGE_KEY);
      return SIZES.includes(value) ? value : 'standard';
    } catch (e) {
      return 'standard';
    }
  };

  /**
   * Stores the keyword; "standard" clears the key. Fails silently.
   *
   * @param {string} size
   *   One keyword from SIZES.
   */
  const store = (size) => {
    try {
      if (size === 'standard') {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, size);
      }
    } catch (e) {
      // Storage blocked: the size still applies on this page.
    }
  };

  /**
   * Sets or clears the size attribute on `<html>`.
   *
   * @param {string} size
   *   One keyword from SIZES.
   */
  const apply = (size) => {
    if (size === 'standard') {
      document.documentElement.removeAttribute(ATTRIBUTE);
    } else {
      document.documentElement.setAttribute(ATTRIBUTE, size);
    }
  };

  /**
   * Whether this page is a story page.
   *
   * @return {boolean}
   *   TRUE on node pages other than the front page.
   */
  const isStoryPage = () =>
    document.body.classList.contains('path-node') &&
    !document.body.classList.contains('path-frontpage');

  /**
   * Builds the group and places it before the first usable body field.
   *
   * @param {HTMLElement} main
   *   The main content element.
   */
  const setup = (main) => {
    const target = Array.from(main.querySelectorAll(BODY_TEXT)).find(
      (field) =>
        !field.parentElement || !field.parentElement.closest(INTERACTIVE),
    );
    if (!target) {
      return;
    }

    // The stored size applies as soon as the control exists.
    let current = readStored();
    apply(current);

    // Visible words, then a visually hidden word, so the name of each button
    // starts with what is shown ("A+ Large").
    const labels = {
      standard: ['A', Drupal.t('Standard')],
      large: ['A+', Drupal.t('Large')],
      larger: ['A++', Drupal.t('Larger')],
    };

    const group = document.createElement('div');
    group.className = 'apex-publication-text-size';
    group.setAttribute('role', 'group');

    const heading = document.createElement('span');
    heading.className = 'apex-publication-text-size__label';
    heading.id = `apex-publication-text-size-${Math.random().toString(36).slice(2, 10)}`;
    heading.textContent = Drupal.t('Text size');
    group.setAttribute('aria-labelledby', heading.id);
    group.append(heading);

    const buttons = SIZES.map((size) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'apex-publication-text-size__button';
      button.dataset.size = size;
      const [glyph, name] = labels[size];
      const shown = document.createElement('span');
      shown.className = `apex-publication-text-size__glyph apex-publication-text-size__glyph--${size}`;
      shown.textContent = glyph;
      const word = document.createElement('span');
      word.className = 'visually-hidden';
      word.textContent = ` ${name}`;
      button.append(shown, word);
      button.setAttribute('aria-pressed', String(size === current));
      group.append(button);
      return button;
    });

    group.addEventListener('click', (event) => {
      const button = event.target.closest(
        '.apex-publication-text-size__button',
      );
      if (!button || !group.contains(button)) {
        return;
      }
      current = button.dataset.size;
      apply(current);
      store(current);
      buttons.forEach((item) => {
        item.setAttribute('aria-pressed', String(item === button));
      });
    });

    // The control stands outside the sections, so it never takes room in one.
    const slot = target.closest('.apex-main__slot--content');
    if (slot) {
      slot.prepend(group);
    } else {
      target.before(group);
    }
  };

  /**
   * Adds the text size control to story pages.
   *
   * @type {Drupal~behavior}
   *
   * @prop {Drupal~behaviorAttach} attach
   *   Applies the stored size and places the control before the story body.
   */
  Drupal.behaviors.apexPublicationTextSize = {
    attach(context) {
      if (!isStoryPage()) {
        return;
      }
      once('apex-text-size', 'main', context).forEach(setup);
    },
  };
})(Drupal, once);

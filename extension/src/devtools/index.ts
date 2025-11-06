/**
 * DevTools registration
 * Creates the "GQL Network" panel in Chrome DevTools
 */

chrome.devtools.panels.create(
  'GQL Network',
  '', // No icon for now
  'src/devtools/panel.html',
  () => {
    console.log('[NetScope GQL] DevTools panel created');
  }
);

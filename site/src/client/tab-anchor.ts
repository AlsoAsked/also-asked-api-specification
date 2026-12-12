// Opens the tab that holds the element the URL's fragment names, and scrolls to it. Without this, a link to a heading
// in a language tab that isn't selected (src/remark/language-tabs.ts) lands on a hidden element and doesn't scroll.
// Selecting the tab changes the reader's remembered language, as clicking it would.
import type { ClientModule } from '@docusaurus/types';

function hiddenPanel(id: string): HTMLElement | undefined {
  const panel = document.getElementById(id)?.closest<HTMLElement>('[role="tabpanel"]');
  return panel?.hidden ? panel : undefined;
}

function reveal(hash: string): void {
  if (hash.length < 2) {
    return;
  }
  const id = decodeURIComponent(hash.slice(1));
  const panel = hiddenPanel(id);
  const panels = Array.from(panel?.parentElement?.children ?? []);
  const tab = panel
    ?.closest('.tabs-container')
    ?.querySelectorAll<HTMLElement>('[role="tab"]')
    .item(panels.indexOf(panel));
  if (!tab) {
    return;
  }
  tab.click();
  // React renders the panel again, so look the element up again. The tab click also keeps the clicked tab where it
  // is until the next render, which would undo an immediate scroll, so scroll after that render.
  let tries = 25;
  const scroll = (): void => {
    if (hiddenPanel(id) && tries-- > 0) {
      setTimeout(scroll, 20);
      return;
    }
    requestAnimationFrame(() =>
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView()),
    );
  };
  scroll();
}

const tabAnchor: ClientModule = {
  onRouteDidUpdate({ location }) {
    // After the page renders, so its tabs exist.
    setTimeout(() => reveal(location.hash), 0);
  },
};

if (typeof window !== 'undefined') {
  window.addEventListener('hashchange', () => reveal(window.location.hash));
}

export default tabAnchor;

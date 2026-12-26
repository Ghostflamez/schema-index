// Use the same viewport reference for both layouts, independent of the translated
// group headings. Grid cards on one line share a top, so keep the first card.
const referenceTop = 120;

function visibleItem(root) {
  const rows = root.querySelectorAll('.item');
  const bottom = window.innerHeight;
  let previous, fallback;
  for (const row of rows) {
    const rect = row.getBoundingClientRect();
    if (rect.top < referenceTop) {
      if (!row.matches('.default-item')) previous = row.dataset.id;
      continue;
    }
    if (rect.bottom > bottom) break;
    const item = {id:row.dataset.id, top:rect.top, previous};
    if (!row.matches('.default-item')) return item;
    fallback ??= item;
  }
  return fallback;
}

// A translated detail can be taller even though the same item is still selected.
// Keep the first visible control, stat or section in place within its own scroller.
function rememberPane(pane) {
  const scroll = pane.scrollTop;
  const selectors = '.detail-title,.implant-stat,[data-action],.subhead,.sources,.review-row';
  const elements = scroll ? pane.querySelectorAll(selectors) : [];
  const offset = node => node.getBoundingClientRect().top - pane.getBoundingClientRect().top;
  const index = [...elements].findIndex(node=>offset(node)>=0);
  const y = index<0 ? 0 : offset(elements[index]);
  return () => {
    const replacement = index<0 ? null : pane.querySelectorAll(selectors)[index];
    pane.scrollTop = replacement ? pane.scrollTop + offset(replacement) - y : scroll;
  };
}

export function languageSnapshot(root,preview) {
  const scroll = document.scrollingElement.scrollTop;
  const anchor = scroll>0 ? visibleItem(root) : null;
  const panes = [preview,...document.querySelectorAll('.sheet-body')].map(rememberPane);
  return {scroll,anchor,panes};
}

export function languageScroll(root,preview) {
  let cancel, last;
  return function preserve(redraw,snapshot) {
    cancel?.();
    const page = document.scrollingElement;
    const {scroll,anchor,panes} = snapshot ?? languageSnapshot(root,preview);
    // Do not accumulate fractional pixel rounding or a shorter preceding row
    // across repeated toggles at the same location.
    const target = anchor && last?.id===anchor.id && Math.abs(last.top-anchor.top)<1
      ? last.target : anchor?.top;
    last = null;
    const native = page.style.overflowAnchor;
    page.style.overflowAnchor = 'none';
    const controller = new AbortController();
    let frame, stable=0, attempts=0;
    function stop() {
      controller.abort();
      cancelAnimationFrame(frame);
      page.style.overflowAnchor = native;
      cancel = null;
    }
    cancel = stop;
    try {
      redraw();
      for (const restore of panes) restore();
    } catch (error) {
      stop();
      throw error;
    }
    const find = id=>id && root.querySelector('[data-id="'+CSS.escape(id)+'"]');
    const row = find(anchor?.id);
    if (!row) {
      page.scrollTop = scroll;
      stop();
      return;
    }
    const previous = find(anchor.previous);
    // content-visibility:auto initially uses intrinsic sizes. Recheck after
    // Chromium lays out the newly visible rows, without fighting user input.
    function align() {
      if (!row.isConnected) return stop();
      const top = row.getBoundingClientRect().top;
      let delta = top-target;
      if (previous) {
        // If the preceding line shrank, keep it above the reference line.
        delta = Math.max(delta,previous.getBoundingClientRect().top-referenceTop+1);
      }
      // Leave room for rounding to a device pixel on fractional zoom levels.
      delta = Math.min(delta,top-referenceTop-1);
      if (Math.abs(delta)>=0.5) page.scrollTop += delta;
      const position = row.getBoundingClientRect().top;
      last = {id:anchor.id,top:position,target};
      stable = Math.abs(position-top)<0.5 && document.fonts?.status!=='loading' ? stable+1 : 0;
      if (stable>=4 || ++attempts>=30) stop();
      else frame=requestAnimationFrame(align);
    }
    for (const event of ['wheel','pointerdown','touchstart','keydown','input']) {
      window.addEventListener?.(event,stop,{capture:true,passive:true,signal:controller.signal});
    }
    align();
  };
}

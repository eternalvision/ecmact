/**
 * Makes an iframe as tall as the page inside it, and keeps it so while that page grows or shrinks, so that the
 * frame never has a scrollbar of its own. For a page of the same origin it reads the height of the page from its
 * root element's own box, not from `scrollHeight`, which browsers never let fall below the height of the frame. A page
 * of another origin cannot be read, so it tells its height in a message `{ ecmactHostHeight }` (the host pages of
 * `hosts.ecmact.dev` do), which counts only when it comes from the frame and from the origin of its address.
 *
 * @param frame - The iframe.
 */
export const fitFrame = (frame: HTMLIFrameElement) => {
  let observer: ResizeObserver | undefined;
  /** Sets the height of the frame to the height of its page plus the frame's own border. */
  const fit = () => {
    const page = frame.contentDocument?.documentElement;
    if (page)
      frame.style.height = `${page.offsetHeight + frame.offsetHeight - frame.clientHeight}px`;
  };
  let loaded = false;
  /**
   * Takes the height a page of another origin tells. The listener lets go once the frame has loaded and left the page.
   *
   * @param event - The message.
   */
  const onMessage = (event: MessageEvent) => {
    if (loaded && !frame.isConnected) {
      window.removeEventListener('message', onMessage);
      return;
    }
    const height = (event.data as { ecmactHostHeight?: unknown } | null)?.ecmactHostHeight;
    if (
      event.source === null ||
      event.source !== frame.contentWindow ||
      event.origin !== new URL(frame.src, window.location.href).origin ||
      typeof height !== 'number' ||
      !Number.isFinite(height)
    )
      return;
    frame.style.height = `${height + frame.offsetHeight - frame.clientHeight}px`;
  };
  window.addEventListener('message', onMessage);
  frame.setAttribute('scrolling', 'no');
  frame.addEventListener('load', () => {
    loaded = true;
    fit();
    observer?.disconnect();
    const page = frame.contentDocument?.documentElement;
    if (!page || typeof ResizeObserver !== 'function') return;
    observer = new ResizeObserver(fit);
    observer.observe(page);
  });
};

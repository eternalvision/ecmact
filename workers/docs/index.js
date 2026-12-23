/* global Response */
/*
 * The docs Worker runs this for `/llm/*` only (`run_worker_first`, D231). The single-page fallback of the assets
 * answers a missing file with the page of the app and status 200; an agent that asks for a file of the reference
 * has to get a 404. The reference holds no HTML, so an HTML answer under `/llm/` is always that fallback.
 */
export default {
  /**
   * Answers a request for a file of the reference.
   *
   * @param {Request} request The request.
   * @param {{ ASSETS: { fetch: (request: Request) => Promise<Response> } }} env The assets of the Worker.
   * @returns {Promise<Response>} The file, or a 404 in plain text.
   */
  async fetch(request, env) {
    const response = await env.ASSETS.fetch(request);
    if (!response.headers.get('content-type')?.startsWith('text/html')) return response;
    return new Response('Not found\n', {
      status: 404,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  },
};

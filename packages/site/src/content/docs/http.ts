import { callout, code, demo, h2, h3, p, table, ul } from '@site/content/builders';
import type { DocPage } from '@site/content/types';

/** The HTTP client: createHttp, config, errors, interceptors, retries. */
export const page: DocPage = {
  slug: 'http',
  title: 'HTTP client',
  summary:
    'Send requests with an axios-style client on fetch, and handle interceptors, cancellation, timeouts, retries and typed errors.',
  group: 'Application',
  blocks: [
    p(
      'You make one client with its base URL, timeout and headers, and send every request through it. Below, a telephone exchange sends one call on each of four lines, and you see the four ways a request can end: answered, cancelled by you, retried and then answered, refused after its retries.',
    ),
    demo('switchboard'),
    p(
      'Try it: plug into `Clear`, and the line answers `200` after a moment. `Slow` never answers: press it again to pull the plug, and the call ends with `ERR_CANCELED`, with nothing retried. `Crackly` fails twice with noise and is answered on the third attempt. `Dead` answers `503` every time, and after two retries the call is refused with an `HttpError`. The client is `createHttp({ fetch, retry: { retries: 2, delay: 300 } })` with a made-up `fetch`, so the example needs no network, and a response interceptor writes the strip under the lines. Its full source is in the [gallery](/examples#switchboard).',
    ),
    p(
      "`createHttp` makes a client used like axios: the same method shortcuts, config, interceptors and errors, on top of `fetch`. It has no dependencies and runs wherever `fetch` does: browsers, Node 18 and newer, workers. This complete file for `src/users.ts` loads a list of users, then the same list as a bare array, then creates a user. The complete files of this guide are not entry points: to run one, import it from `src/main.ts`, for example `import './users';`.",
    ),
    code(
      'ts',
      `
import { createHttp } from 'ecmact';

interface User {
  id: number;
  name: string;
}

const api = createHttp({ baseURL: 'https://api.example.com', timeout: 5000 });

const response = await api.get<User[]>('/users', { params: { page: 1 } });
console.log(response.status, response.data);

const users = await api.get<User[]>('/users').data;
console.log(users);
await api.post('/users', { name: 'Ada' });
`,
      'src/users.ts',
    ),
    p(
      'A call returns a promise of the response: `data`, `status`, `statusText`, `headers`, `config` and `duration`. The promise also has a `data` property, a promise of the body alone, so `await api.get(url).data` skips the response object.',
    ),
    h2('Calls'),
    table(
      ['Call', 'Description'],
      ['`api(config)`, `api(url, config?)`, `api.request(config)`', 'Send a request.'],
      ['`get`, `delete`, `head`, `options`', '`(url, config?)`.'],
      ['`post`, `put`, `patch`', '`(url, data?, config?)`. Objects are sent as JSON.'],
      ['`postForm`, `putForm`, `patchForm`', 'An object is sent as `multipart/form-data`.'],
      ['`getUri(config?)`', 'The URL a config would request. Sends nothing.'],
      [
        '`resource(url, config?)`',
        'A GET as a resource with `data`, `error` and `loading`. See [Data fetching](/docs/data).',
      ],
      [
        '`defaults`, `interceptors`',
        'The defaults of the client, to change in place, and its interceptors. See [Config](/docs/http#config) and [Interceptors](/docs/http#interceptors).',
      ],
    ),
    p(
      '`http` is a ready-made client with the library defaults, for scripts and tests. Create your own with `createHttp` for an app. `toFormData(object)` turns a plain object into `FormData`, the way `postForm` does: nested objects use `key[name]`, arrays use `key[]`, `null` and `undefined` are left out, a `Date` is written as an ISO string, and a `FormData` is returned as it is.',
    ),
    h2('Config'),
    p(
      'Set what every request shares when you create the client, and change it for one request in the call. This complete file for `src/api.ts` exports a client with a base URL, a timeout and a header, and a function whose request waits up to 30 seconds and is sent without that header.',
    ),
    code(
      'ts',
      `
import { createHttp } from 'ecmact';

export const api = createHttp({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: { 'X-App': 'shop' },
});

export const loadReport = () =>
  api.get('/report', { timeout: 30000, headers: { 'X-App': null } });
`,
      'src/api.ts',
    ),
    table(
      ['Option', 'Description'],
      [
        '`baseURL`, `params`, `paramsSerializer`',
        'URL building. Arrays are `a[]=1&a[]=2`, nested objects `a[b]=1`.',
      ],
      [
        '`headers`',
        'Case-insensitive; `common`, `get`, `post`, ... buckets in defaults; `null` removes a header.',
      ],
      [
        '`data`, `transformRequest`, `transformResponse`',
        'Bodies. Objects become JSON; JSON responses are parsed.',
      ],
      [
        '`timeout`, `signal`',
        'Abort after a time in milliseconds (default `0`, no timeout), or when an `AbortSignal` aborts.',
      ],
      ['`responseType`', '`json` (default), `text`, `blob`, `arraybuffer`, `formdata`, `stream`.'],
      [
        '`validateStatus`',
        'Which statuses succeed. Default 200 to 299; `null` accepts every status.',
      ],
      [
        '`auth`, `withCredentials`, `xsrf*`',
        'Basic auth, cookies for other origins, XSRF cookie to header.',
      ],
      ['`onDownloadProgress`', '`{ loaded, total, progress }` while the body arrives.'],
      [
        '`retry`',
        'A number of retries, or `{ retries, delay, retryOn }`. Off by default, see below.',
      ],
      [
        '`fetch`, `maxRedirects`, `allowAbsoluteUrls`',
        'The `fetch` to use instead of the global one (handy in tests); `0` does not follow redirects; `false` also prefixes an absolute URL with `baseURL`.',
      ],
      ['`redact`', 'Names of config keys and headers that `error.toJSON()` masks.'],
    ),
    p(
      'Precedence: library defaults, then `createHttp(config)` and `api.defaults`, then the request; the last one wins. Headers merge bucket by bucket.',
    ),
    h2('Errors'),
    p(
      'A request rejects with an `HttpError` when the status fails `validateStatus`, when nothing answered, on a timeout, when it was cancelled and for an invalid URL. It carries `code`, `status`, `response`, `config` and `cause`, and `toJSON()` masks the keys listed in `redact`.',
    ),
    table(
      ['Code', 'Meaning'],
      ['`ERR_BAD_REQUEST`', 'A status below 500 that `validateStatus` rejected: 4xx by default.'],
      ['`ERR_BAD_RESPONSE`', 'A status of 500 or more that `validateStatus` rejected.'],
      ['`ERR_NETWORK`', 'No answer: network down, host unreachable, CORS.'],
      [
        '`ECONNABORTED`, `ETIMEDOUT`',
        'The timeout ran out (`ETIMEDOUT` with `clarifyTimeoutError`).',
      ],
      ['`ERR_CANCELED`', 'The `signal` aborted. The error is a `CanceledError`.'],
      ['`ERR_INVALID_URL`', 'The URL is empty or malformed.'],
    ),
    p(
      'Put this complete file in `src/loadUser.ts`. `loadUser` returns the user, returns `undefined` when the call was cancelled, logs the status and the body of a refusal, or the code when there was no answer, and throws the error on.',
    ),
    code(
      'ts',
      `
import { createHttp, isCancel, isHttpError } from 'ecmact';

const api = createHttp({ baseURL: 'https://api.example.com' });

export const loadUser = async (id: number) => {
  try {
    return await api.get<{ name: string }>(\`/users/\${id}\`).data;
  } catch (error) {
    if (isCancel(error)) return undefined;
    if (isHttpError(error)) {
      if (error.response) console.log(error.status, error.response.data);
      else console.log(error.code);
    }
    throw error;
  }
};
`,
      'src/loadUser.ts',
    ),
    h2('Interceptors'),
    p(
      'Request interceptors run in reverse order of adding; response interceptors run in the order of adding. Both take a second argument that handles errors, and an interceptor can recover by returning a value or rethrow. A third argument, `{ runWhen }`, skips a request interceptor for the requests it returns `false` for. `use` returns an id for `eject(id)`; `clear()` removes all. This complete file for `src/session.ts` adds the token to every request and refreshes the session after a `401`, then rethrows, so the caller decides whether to repeat the call.',
    ),
    code(
      'ts',
      `
import { createHttp, isHttpError } from 'ecmact';

const api = createHttp({ baseURL: 'https://api.example.com' });

const session = {
  token: 'secret',
  refresh: async () => {
    session.token = await api.post<string>('/session/refresh').data;
  },
};

api.interceptors.request.use((config) => ({
  ...config,
  headers: { ...config.headers, Authorization: \`Bearer \${session.token}\` },
}));

const id = api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (isHttpError(error) && error.status === 401) await session.refresh();
    throw error;
  },
);

api.interceptors.response.eject(id);
`,
      'src/session.ts',
    ),
    h3('Cancelling, timeouts and retries'),
    p(
      'Cancel a request with an `AbortSignal`, give it a `timeout`, and ask for `retry` when a failure is worth another attempt. Put this complete file in `src/requests.ts`: the first call is cancelled and logs `true`; the second is tried up to four times; the third is repeated twice, and only after a `503`.',
    ),
    code(
      'ts',
      `
import { createHttp, isCancel } from 'ecmact';

const api = createHttp({ baseURL: 'https://api.example.com' });

const controller = new AbortController();
const pending = api.get('/slow', { signal: controller.signal });
controller.abort();
await pending.catch((error: unknown) => console.log(isCancel(error)));

await api.get('/flaky', { retry: 3 });
await api.post('/orders', { product: 'book' }, {
  retry: { retries: 2, delay: 500, retryOn: (error) => error.status === 503 },
});
`,
      'src/requests.ts',
    ),
    ul(
      'Cancelling uses `AbortSignal` only. A signal that is already aborted ends the call at once with `ERR_CANCELED`.',
      'The default retry policy retries network failures, timeouts and 5xx statuses of idempotent methods (`get`, `head`, `options`, `put`, `delete`), never a cancellation, and waits `300 * 2 ** attempt` ms, with `attempt` counted from 0. `delay` can also be a number or a function of the attempt and the error. Axios has nothing like it built in.',
      'A retry repeats only the send. Request interceptors run once, before the first attempt, and response interceptors once, with the final result. `timeout` counts for each attempt.',
      'The pause between two attempts listens to the `signal`. If the signal aborts during the pause, the timer is cleared at once and the call rejects with `ERR_CANCELED`; no further attempt starts. A signal that is already aborted starts no pause. In 3.1.0 and earlier the pause ignored the `signal` (#74, fixed on main for 3.1.1, not released yet).',
    ),
    callout(
      'note',
      'Differences from axios: it is built on `fetch`, so there is no Node `http` adapter, proxy or upload progress. `CancelToken`, `axios.all` and `axios.spread` are not provided. JSON that cannot be parsed stays text.',
    ),
    h2('Next step'),
    p(
      'Feed a request into the markup with a loading state and an error state: [Data fetching](/docs/data). See a search that borrows books and meets a closing desk and a rate limit: [Library card catalogue](/examples#catalog).',
    ),
  ],
};

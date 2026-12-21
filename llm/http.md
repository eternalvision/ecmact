# HTTP client

> Send requests with an axios-style client on fetch, and handle interceptors, cancellation, timeouts, retries and typed errors.

The demo is a telephone exchange with four lines, and a call on each line ends in a different way. The client is `createHttp({ fetch, retry: { retries: 2, delay: 300 } })` with a made-up `fetch`, so the demo needs no network. A response interceptor writes the log under the lines. Its full source is in the [gallery](https://ecmact.dev/examples#switchboard).

[Example: Telephone exchange](examples.md#switchboard)

1. Press **Clear**. The line answers after a moment, and the log shows `GET /line/1 ... 200` with the time in milliseconds.
2. Press **Slow**, then press it again. The line never answers, and the second press pulls the plug: the log shows `GET /line/2 ... ERR_CANCELED, nothing retried.`
3. Press **Crackly**. Two attempts fail with noise, and the third is answered: `GET /line/3 ... failed, failed, 200 on attempt 3 of 3.`
4. Press **Dead**. Every attempt gets `503`, and after two retries the call is refused: `GET /line/4 ... 503, 503, 503: refused with status 503 after 2 retries. HttpError.`

`createHttp` makes a client used like axios: the same method shortcuts, config, interceptors and errors, on top of `fetch`. It has no dependencies and runs wherever `fetch` does: browsers, Node 18 and newer, workers.

The complete files of this guide are not entry points. To run one, import it from `src/main.ts`, for example `import './users';`.

A client with a base URL. It loads a list of users, then the same list as a bare array, then creates a user:

```ts title="src/users.ts"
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
```

A call returns a promise of the response: `data`, `status`, `statusText`, `headers`, `config` and `duration`. The promise also has a `data` property, a promise of the body alone, so `await api.get(url).data` skips the response object.

<a id="calls"></a>
## Calls

| Call | Description |
| --- | --- |
| `api(config)`, `api(url, config?)`, `api.request(config)` | Sends a request. |
| `get`, `delete`, `head`, `options` | `(url, config?)`. |
| `post`, `put`, `patch` | `(url, data?, config?)`. Sends an object as JSON. |
| `postForm`, `putForm`, `patchForm` | Sends an object as `multipart/form-data`. |
| `getUri(config?)` | Returns the URL a config would request. Sends nothing. |
| `resource(url, config?)` | Returns a resource of a GET, with `data`, `error` and `loading`. See [Data fetching](data.md). |
| `defaults`, `interceptors` | The defaults of the client, to change in place, and its interceptors. See [Config](http.md#config) and [Interceptors](http.md#interceptors). |

`http` is a ready-made client with the library defaults, for scripts and tests. An app creates its own with `createHttp`.

`toFormData(object)` turns a plain object into `FormData`, the way `postForm` does:

- A nested object uses the key `key[name]`, and an array uses `key[]`.
- `null` and `undefined` are left out.
- A `Date` is written as an ISO string.
- A `FormData` is returned as it is.

<a id="config"></a>
## Config

Set what every request shares when the client is created, and change it for one request in the call.

A client with a base URL, a timeout and a header. One request waits up to 30 seconds and is sent without that header:

```ts title="src/api.ts"
import { createHttp } from 'ecmact';

export const api = createHttp({
  baseURL: 'https://api.example.com',
  timeout: 5000,
  headers: { 'X-App': 'shop' },
});

export const loadReport = () =>
  api.get('/report', { timeout: 30000, headers: { 'X-App': null } });
```

| Option | Description |
| --- | --- |
| `baseURL`, `params`, `paramsSerializer` | URL building. Arrays are `a[]=1&a[]=2`, nested objects `a[b]=1`. |
| `headers` | Case-insensitive; `common`, `get`, `post`, ... buckets in defaults; `null` removes a header. |
| `data`, `transformRequest`, `transformResponse` | Bodies. Objects become JSON; JSON responses are parsed. |
| `timeout`, `signal` | A limit in milliseconds (default `0`, no timeout), and an `AbortSignal` that cancels the request. |
| `responseType` | `json` (default), `text`, `blob`, `arraybuffer`, `formdata`, `stream`. |
| `validateStatus` | Which statuses succeed. Default 200 to 299; `null` accepts every status. |
| `auth`, `withCredentials`, `xsrf*` | Basic auth, cookies for other origins, XSRF cookie to header. |
| `onDownloadProgress` | `{ loaded, total, progress }` while the body arrives. |
| `retry` | A number of retries, or `{ retries, delay, retryOn }`. Off by default, see below. |
| `fetch`, `maxRedirects`, `allowAbsoluteUrls` | The `fetch` to use instead of the global one, handy in tests. `0` returns a redirect response as it is. `false` also prefixes an absolute URL with `baseURL`. |
| `redact` | Names of config keys and headers that `error.toJSON()` masks. |

Precedence: library defaults, then `createHttp(config)` and `api.defaults`, then the request; the last one wins. Headers merge bucket by bucket.

<a id="errors"></a>
## Errors

A request rejects with an `HttpError` when the status fails `validateStatus`, when nothing answers, on a timeout, on a cancellation and for an invalid URL. The error carries `code`, `status`, `response`, `config` and `cause`, and `toJSON()` masks the keys listed in `redact`.

| Code | Meaning |
| --- | --- |
| `ERR_BAD_REQUEST` | A status below 500 that `validateStatus` rejected, such as a 4xx, or a redirect when `maxRedirects` is `0`. |
| `ERR_BAD_RESPONSE` | A status of 500 or more that `validateStatus` rejected. |
| `ERR_NETWORK` | No answer: network down, host unreachable, CORS. |
| `ECONNABORTED`, `ETIMEDOUT` | The timeout ran out (`ETIMEDOUT` with `clarifyTimeoutError`). |
| `ERR_CANCELED` | The `signal` aborted. The error is a `CanceledError`. |
| `ERR_INVALID_URL` | The URL is empty or malformed. |

A function that handles each kind of failure:

```ts title="src/loadUser.ts"
import { createHttp, isCancel, isHttpError } from 'ecmact';

const api = createHttp({ baseURL: 'https://api.example.com' });

export const loadUser = async (id: number) => {
  try {
    return await api.get<{ name: string }>(`/users/${id}`).data;
  } catch (error) {
    if (isCancel(error)) return undefined;
    if (isHttpError(error)) {
      if (error.response) console.log(error.status, error.response.data);
      else console.log(error.code);
    }
    throw error;
  }
};
```

`loadUser` returns the user, or `undefined` when the call was cancelled. It logs the status and the body of a refusal, or the code when nothing answered, and throws the error on.

<a id="interceptors"></a>
## Interceptors

Interceptors change a request before it is sent and a response before the caller gets it.

- Request interceptors run in reverse order of adding. Response interceptors run in the order of adding.
- Both take a second argument that handles errors. An interceptor recovers by returning a value, or rethrows.
- A third argument, `{ runWhen }`, skips a request interceptor for the requests where `runWhen` returns `false`.
- `use` returns an id for `eject(id)`. `clear()` removes all interceptors.

A request interceptor adds the token to every request. A response interceptor refreshes the session after a `401` and rethrows, so the caller decides whether to repeat the call. The last line ejects the response interceptor:

```ts title="src/session.ts"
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
  headers: { ...config.headers, Authorization: `Bearer ${session.token}` },
}));

const id = api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (isHttpError(error) && error.status === 401) await session.refresh();
    throw error;
  },
);

api.interceptors.response.eject(id);
```

<a id="cancelling-timeouts-and-retries"></a>
### Cancelling, timeouts and retries

Cancel a request with an `AbortSignal`, give it a `timeout`, and ask for `retry` when a failure is worth another attempt.

A cancelled call, a call with `retry: 3`, and a call that retries only after a `503`:

```ts title="src/requests.ts"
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
```

The first call is cancelled and logs `true`. The second is tried up to four times. The third is repeated twice, and only after a `503`.

- Cancelling uses `AbortSignal` only. A signal that is already aborted ends the call at once with `ERR_CANCELED`.
- The default retry policy retries network failures, timeouts and 5xx statuses of idempotent methods (`get`, `head`, `options`, `put`, `delete`). It never retries a cancellation.
- The default pause is `300 * 2 ** attempt` ms, with `attempt` counted from 0. `delay` can also be a number or a function of the attempt and the error.
- A retry repeats only the send. Request interceptors run once, before the first attempt, and response interceptors once, with the final result. `timeout` counts for each attempt.
- The pause between two attempts listens to the `signal`. If the signal aborts during the pause, the timer is cleared at once and the call rejects with `ERR_CANCELED`, and no further attempt starts. A signal that is already aborted starts no pause. In 3.1.0 and earlier the pause ignored the `signal`; fixed in 3.1.1 (#74).

Differences from axios:

- The client is built on `fetch`, so there is no Node `http` adapter, proxy or upload progress.
- `CancelToken`, `axios.all` and `axios.spread` are not provided.
- JSON that cannot be parsed stays text.
- Retries are built in, and axios has nothing like them.

<a id="next-step"></a>
## Next step

The [library card catalogue](https://ecmact.dev/examples#catalog) is a search that borrows books and meets a closing desk and a rate limit. It uses a request interceptor, a response interceptor and a signal that cancels the older search.

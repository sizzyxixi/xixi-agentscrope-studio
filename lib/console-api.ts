/** Bound reads so an unavailable service cannot leave a page loading forever. */
export async function consoleApi<T>(token: string, path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  const timer = method === "GET" ? setTimeout(() => controller.abort(new DOMException("Read timed out", "TimeoutError")), 20_000) : undefined;
  try {
    const response = await fetch(`/api/console/${path}`, {
      method,
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, controller.signal]) : controller.signal,
    });
    const payload = await response.json() as T & { detail?: string };
    if (!response.ok) throw Object.assign(new Error(payload.detail ?? `请求失败（${response.status}）`), { status: response.status });
    return payload;
  } catch (error) {
    if (controller.signal.aborted && !signal?.aborted) throw Object.assign(new Error("读取超时，请稍后重试。"), { code: "read_timeout" });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

/** Background reads may fail while the optional local backend is stopped. */
export function backgroundErrorMessage(error:unknown):string {
 if(error&&typeof error==='object'){
  const failure=error as {status?:number;code?:string;name?:string;message?:string};
  if([502,503,504].includes(failure.status??0)||failure.code==='read_timeout'||failure.name==='AbortError')return '';
  if(failure.name==='TypeError'&&/fetch|network|load failed/i.test(failure.message??''))return '';
  return failure.message??'读取失败，请重试。';
 }
 return '读取失败，请重试。';
}

/* tslint:disable */
/* eslint-disable */
/**
 * The `ReadableStreamType` enum.
 *
 * *This API requires the following crate features to be activated: `ReadableStreamType`*
 */

export type ReadableStreamType = "bytes";

export class IntoUnderlyingByteSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableByteStreamController): Promise<any>;
    start(controller: ReadableByteStreamController): void;
    readonly autoAllocateChunkSize: number;
    readonly type: ReadableStreamType;
}

export class IntoUnderlyingSink {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    abort(reason: any): Promise<any>;
    close(): Promise<any>;
    write(chunk: any): Promise<any>;
}

export class IntoUnderlyingSource {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    cancel(): void;
    pull(controller: ReadableStreamDefaultController): Promise<any>;
}

/**
 * JavaScript-facing proxy client.
 *
 * Usage from JS:
 * ```js
 * import init, { ProxyClient } from "./wasm/wasm_proxy.js";
 * await init();
 * const client = await ProxyClient.new();
 * const response = await client.proxy_request(ticket, httpRequestBytes);
 * ```
 */
export class ProxyClient {
    private constructor();
    free(): void;
    [Symbol.dispose](): void;
    /**
     * Returns this endpoint's NodeId as a string.
     */
    endpoint_id(): string;
    /**
     * Create a new proxy client with an iroh endpoint.
     */
    static new(): Promise<ProxyClient>;
    /**
     * Proxy an HTTP request through the dumbpipe tunnel.
     *
     * `ticket` - The dumbpipe ticket string
     * `http_request` - Raw HTTP request bytes as Uint8Array
     *
     * Returns raw HTTP response bytes as Uint8Array.
     */
    proxy_request(ticket: string, http_request: Uint8Array): Promise<Uint8Array>;
}

export function start(): void;

export type InitInput = RequestInfo | URL | Response | BufferSource | WebAssembly.Module;

export interface InitOutput {
    readonly memory: WebAssembly.Memory;
    readonly __wbg_proxyclient_free: (a: number, b: number) => void;
    readonly proxyclient_endpoint_id: (a: number, b: number) => void;
    readonly proxyclient_new: () => number;
    readonly proxyclient_proxy_request: (a: number, b: number, c: number, d: number, e: number) => number;
    readonly start: () => void;
    readonly __wbg_intounderlyingbytesource_free: (a: number, b: number) => void;
    readonly __wbg_intounderlyingsink_free: (a: number, b: number) => void;
    readonly __wbg_intounderlyingsource_free: (a: number, b: number) => void;
    readonly intounderlyingbytesource_autoAllocateChunkSize: (a: number) => number;
    readonly intounderlyingbytesource_cancel: (a: number) => void;
    readonly intounderlyingbytesource_pull: (a: number, b: number) => number;
    readonly intounderlyingbytesource_start: (a: number, b: number) => void;
    readonly intounderlyingbytesource_type: (a: number) => number;
    readonly intounderlyingsink_abort: (a: number, b: number) => number;
    readonly intounderlyingsink_close: (a: number) => number;
    readonly intounderlyingsink_write: (a: number, b: number) => number;
    readonly intounderlyingsource_cancel: (a: number) => void;
    readonly intounderlyingsource_pull: (a: number, b: number) => number;
    readonly ring_core_0_17_14__bn_mul_mont: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
    readonly __wasm_bindgen_func_elem_14727: (a: number, b: number, c: number, d: number) => void;
    readonly __wasm_bindgen_func_elem_14729: (a: number, b: number, c: number, d: number) => void;
    readonly __wasm_bindgen_func_elem_4803: (a: number, b: number, c: number) => void;
    readonly __wasm_bindgen_func_elem_2407: (a: number, b: number, c: number) => void;
    readonly __wasm_bindgen_func_elem_6452: (a: number, b: number, c: number) => void;
    readonly __wasm_bindgen_func_elem_4603: (a: number, b: number) => void;
    readonly __wasm_bindgen_func_elem_5700: (a: number, b: number) => void;
    readonly __wasm_bindgen_func_elem_5752: (a: number, b: number) => void;
    readonly __wasm_bindgen_func_elem_12505: (a: number, b: number) => void;
    readonly __wbindgen_export: (a: number, b: number) => number;
    readonly __wbindgen_export2: (a: number, b: number, c: number, d: number) => number;
    readonly __wbindgen_export3: (a: number) => void;
    readonly __wbindgen_export4: (a: number, b: number, c: number) => void;
    readonly __wbindgen_export5: (a: number, b: number) => void;
    readonly __wbindgen_add_to_stack_pointer: (a: number) => number;
    readonly __wbindgen_start: () => void;
}

export type SyncInitInput = BufferSource | WebAssembly.Module;

/**
 * Instantiates the given `module`, which can either be bytes or
 * a precompiled `WebAssembly.Module`.
 *
 * @param {{ module: SyncInitInput }} module - Passing `SyncInitInput` directly is deprecated.
 *
 * @returns {InitOutput}
 */
export function initSync(module: { module: SyncInitInput } | SyncInitInput): InitOutput;

/**
 * If `module_or_path` is {RequestInfo} or {URL}, makes a request and
 * for everything else, calls `WebAssembly.instantiate` directly.
 *
 * @param {{ module_or_path: InitInput | Promise<InitInput> }} module_or_path - Passing `InitInput` directly is deprecated.
 *
 * @returns {Promise<InitOutput>}
 */
export default function __wbg_init (module_or_path?: { module_or_path: InitInput | Promise<InitInput> } | InitInput | Promise<InitInput>): Promise<InitOutput>;

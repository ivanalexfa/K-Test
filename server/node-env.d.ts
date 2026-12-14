declare class Buffer extends Uint8Array {
  static isBuffer(obj: unknown): obj is Buffer;
  static from(value: string, encoding?: string): Buffer;
  static from(value: Uint8Array | readonly number[]): Buffer;
  static concat(list: readonly Uint8Array[]): Buffer;
  toString(encoding?: string): string;
}

declare const process: {
  env: Record<string, string | undefined>;
  cwd(): string;
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  removeAllListeners(event?: string): unknown;
};

declare module 'node:fs' {
  export function existsSync(path: string): boolean;
  export function readFileSync(path: string, encoding: 'utf-8' | 'utf8'): string;
  export function readFileSync(path: string): Buffer;
  export function writeFileSync(path: string, data: string | Uint8Array, encoding?: string): void;
  export function mkdirSync(path: string, options?: { recursive?: boolean }): void;
  export function statSync(path: string): { size: number; mtimeMs: number };
  export function copyFileSync(src: string, dest: string): void;
  export function unlinkSync(path: string): void;
  export function createReadStream(path: string): {
    pipe(dest: unknown): void;
    on?(event: string, cb: (...args: unknown[]) => void): void;
  };
}

declare module 'node:path' {
  export function resolve(...paths: string[]): string;
  export function join(...paths: string[]): string;
  export function dirname(p: string): string;
  export function basename(p: string, suffix?: string): string;
  export function extname(p: string): string;
}

declare module 'node:crypto' {
  export function randomUUID(): string;
  export function randomBytes(size: number): Buffer;
  export function createHash(algorithm: string): {
    update(data: string | Uint8Array): { digest(encoding: 'hex' | 'base64url' | 'base64'): string };
  };
  export function createHmac(
    algorithm: string,
    key: string | Uint8Array
  ): {
    update(data: string | Uint8Array): { digest(encoding: 'hex' | 'base64url' | 'base64'): string };
  };
  export function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean;
}

declare module 'node:module' {
  export function createRequire(filename: string | URL): (id: string) => unknown;
}

declare module 'node:http' {
  export interface IncomingMessage {
    url?: string;
    method?: string;
    headers?: Record<string, string | string[] | undefined>;
    socket?: { remoteAddress?: string };
    readableEnded?: boolean;
    on?(event: string, listener: (chunk: unknown) => void): void;
  }

  export interface ServerResponse {
    statusCode: number;
    writableEnded?: boolean;
    setHeader(name: string, value: string | number): void;
    end(chunk?: string | Uint8Array): void;
  }
}

declare module 'node:zlib' {
  export function deflateRawSync(buf: Uint8Array): Buffer;
  export function inflateRawSync(buf: Uint8Array): Buffer;
}

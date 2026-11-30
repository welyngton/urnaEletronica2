/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_MODE?: "server" | "simulation";
  readonly VITE_API_URL?: string;
}
declare module "sql.js/dist/sql-wasm.wasm?url" {
  const url: string;
  export default url;
}

/// <reference types="vite/client" />
// Vite `?raw` imports: the file's text as a string (used by tests that check source-level constants).
declare module '*?raw' {
  const content: string;
  export default content;
}

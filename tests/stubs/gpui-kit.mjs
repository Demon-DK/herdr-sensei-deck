// Stand-in for "gpui-kit" and "gpui-base": every element is a chainable no-op, so code that builds
// elements runs without drawing anything. Tests check logic, not pixels.

const element = () => new Proxy(function () {}, {
  get: (_, prop) => (prop === "then" ? undefined : () => element()),
  apply: () => element(),
});

export class View {}
export class InputState { constructor() { this.value = ""; } }
export class ScrollHandle {}
export const div = element;
export const image = element;
export const svg = element;
export const h_flex = element;
export const v_flex = element;
export const Input = element;

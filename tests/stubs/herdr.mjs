// Stand-in for herdr-app's "herdr" module. Shared state is a real in-memory store; everything that
// reaches the app (exec, run, overlays) records its calls in `calls` and answers from `stub`, which
// a test sets up and resets with `reset()`.

const state = new Map();
export const calls = [];
export const stub = {};

export function reset() {
  state.clear();
  calls.length = 0;
  for (const k of Object.keys(stub)) delete stub[k];
}

const record = (name, fallback) => (...args) => {
  calls.push({ name, args });
  return stub[name] ? stub[name](...args) : fallback?.(...args);
};
const list = (name) => () => (stub[name] ? stub[name]() : []);

export const shared = (key) => state.get(key);
export const setShared = (key, value) => { state.set(key, value); };

export const exec = record("exec", async () => ({ code: 0, stdout: "", stderr: "" }));
export const run = record("run");
export const hc = record("hc", async () => ({ code: 0, stdout: "" }));
export const openOverlay = record("openOverlay");
export const closeOverlay = record("closeOverlay");
export const pickFolder = record("pickFolder", async () => null);
export const setAgentOrder = record("setAgentOrder");
export const watchFolder = record("watchFolder");
export const nextCommand = record("nextCommand", async () => null);

export const spaces = list("spaces");
export const agents = list("agents");
export const panes = list("panes");
export const terminals = list("terminals");
export const machines = list("machines");
export const keys = list("keys");

export const appHome = () => stub.appHome?.() ?? "/tmp/herdr-app";
export const home = () => "/home/user";
export const checking = () => false;
export const focused = () => null;
export const layout = () => stub.layout?.() ?? { id: "root", children: [] };
export const layoutOptions = () => stub.layoutOptions?.() ?? {};
export const props = () => stub.props?.() ?? {};
export const theme = () => ({});
export const updates = () => ({ app: {} });
export const window = () => stub.window?.() ?? { visible: true, platform: "linux" };

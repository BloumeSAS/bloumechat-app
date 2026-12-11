import { runLaunchSequence, CHECK_TIMEOUT_MS } from "./launch-sequence";
import type { UpdateState } from "../updater/types";

type Listener = (s: UpdateState) => void;

function makeApi(checkResult: UpdateState | undefined = undefined) {
  let listener: Listener = () => undefined;
  let continueResolve: () => void = () => undefined;
  const api = {
    check: jest.fn(async () => checkResult),
    onState: jest.fn((l: Listener) => {
      listener = l;
      return jest.fn();
    }),
    install: jest.fn(),
    setSplash: jest.fn(),
    waitForContinue: jest.fn(
      () => new Promise<void>((r) => (continueResolve = r)),
    ),
  };
  return {
    api,
    emit: (s: UpdateState) => listener(s),
    pressContinue: () => continueResolve(),
  };
}

const flush = () => Promise.resolve().then(() => Promise.resolve());

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("no update: resolves right away", async () => {
  const { api, emit } = makeApi();
  const done = jest.fn();
  void runLaunchSequence(api).then(done);
  emit({ status: "not-available" });
  await flush();
  expect(done).toHaveBeenCalled();
  expect(api.install).not.toHaveBeenCalled();
});

test("update found: shows progress, installs when downloaded, never resolves", async () => {
  const { api, emit } = makeApi();
  const done = jest.fn();
  void runLaunchSequence(api).then(done);
  emit({ status: "available", version: "2.25.0" });
  emit({ status: "downloading", version: "2.25.0", percent: 40 });
  expect(api.setSplash).toHaveBeenLastCalledWith({
    phase: "downloading",
    version: "2.25.0",
    percent: 40,
  });
  emit({ status: "downloaded", version: "2.25.0" });
  expect(api.setSplash).toHaveBeenLastCalledWith({
    phase: "installing",
    version: "2.25.0",
  });
  expect(api.install).toHaveBeenCalledTimes(1);
  await flush();
  expect(done).not.toHaveBeenCalled();
});

test("network error on the check: starts normally", async () => {
  const { api, emit } = makeApi();
  const done = jest.fn();
  void runLaunchSequence(api).then(done);
  emit({ status: "error", message: "offline" });
  await flush();
  expect(done).toHaveBeenCalled();
});

test("failed download: shows the error and waits for the user", async () => {
  const { api, emit, pressContinue } = makeApi();
  const done = jest.fn();
  void runLaunchSequence(api).then(done);
  emit({ status: "error", version: "2.25.0", message: "bad signature" });
  expect(api.setSplash).toHaveBeenLastCalledWith({
    phase: "error",
    version: "2.25.0",
  });
  await flush();
  expect(done).not.toHaveBeenCalled();
  pressContinue();
  await flush();
  await flush();
  expect(done).toHaveBeenCalled();
});

test("a silent check that never answers times out", async () => {
  const { api } = makeApi();
  const done = jest.fn();
  void runLaunchSequence(api).then(done);
  jest.advanceTimersByTime(CHECK_TIMEOUT_MS + 1);
  await flush();
  expect(done).toHaveBeenCalled();
});

import { think, limits, type RequestAI } from "./ai";
self.onmessage = (e: MessageEvent<RequestAI>) => {
  const req = e.data;
  req.ms = Math.min(
    req.ms ?? Infinity,
    limits[req.level - 1],
    navigator.hardwareConcurrency <= 4
      ? Math.round(limits[req.level - 1] * 0.7)
      : Infinity,
  );
  self.postMessage(think(req));
};

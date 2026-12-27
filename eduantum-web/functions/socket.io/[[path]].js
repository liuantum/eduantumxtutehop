import { proxyToApi } from '../_proxy.js';

export function onRequest(context) {
  return proxyToApi(context);
}

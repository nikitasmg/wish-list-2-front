/** Runs synchronously in <head>, before hydration or third-party scripts. */
export const AUTH_LINK_CAPTURE_SCRIPT = `(function(){
  var l=window.location;
  if(l.pathname!=='/reset-password'&&l.pathname!=='/verify-email'&&l.pathname!=='/gift-unsubscribe')return;
  var p=new URLSearchParams(l.hash.slice(1));
  if(!p.has('token'))p=new URLSearchParams(l.search);
  if(!p.has('token'))return;
  Object.defineProperty(window,'__authLinkData',{value:{path:l.pathname,params:p.toString()},configurable:true,enumerable:false});
  window.history.replaceState(null,'',l.pathname);
})();`

export function takeAuthLink(): URLSearchParams {
  const target = window as Window & { __authLinkData?: { path: string; params: string } }
  const saved = target.__authLinkData
  delete target.__authLinkData
  if (saved?.path === window.location.pathname) return new URLSearchParams(saved.params)
  const params = new URLSearchParams(window.location.hash.slice(1))
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname)
  return params
}

/*
 * Select the shared runtime before the page's inline application scripts run.
 * Keep this loader ES5: Kobo's legacy WebKit cannot parse common.js itself.
 */
(function () {
  var useKoboRuntime = !!(window.KoboCompat && window.KoboCompat.isKobo);
  var sources = useKoboRuntime ?
    ['/shared/kobo-polyfills.js', '/shared/common-kobo.js'] :
    ['/shared/common.js'];

  // These script tags are synchronous and appear in the document head. Using
  // document.write here preserves that ordering on older WebKit browsers.
  var i;
  for (i = 0; i < sources.length; i++) {
    document.write('<script type="text/javascript" src="' + sources[i] + '"></' + 'script>');
  }
}());

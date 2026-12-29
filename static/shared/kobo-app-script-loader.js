/* ES5 loader for a page's modern and Kobo-transpiled application scripts. */
(function () {
  var tags = document.getElementsByTagName('script');
  var loader = tags[tags.length - 1];
  var isKobo = !!(window.KoboCompat && window.KoboCompat.isKobo);
  var source = isKobo ? loader.getAttribute('data-kobo') : loader.getAttribute('data-modern');
  if (source) {
    document.write('<script type="text/javascript" src="' + source + '"></' + 'script>');
  }
}());

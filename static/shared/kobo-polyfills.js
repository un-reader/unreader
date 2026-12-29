/* Small ES5 compatibility layer used only by common-kobo.js. */
(function (root) {
  if (!String.prototype.includes) {
    String.prototype.includes = function (search, start) {
      return this.indexOf(search, start || 0) !== -1;
    };
  }

  if (!String.prototype.padStart) {
    String.prototype.padStart = function (length, fill) {
      var value = String(this);
      var padding = fill === undefined ? ' ' : String(fill);
      if (!padding) return value;
      while (value.length < length) value = padding + value;
      return value.slice(value.length - Math.max(length, String(this).length));
    };
  }

  if (!Number.isInteger) {
    Number.isInteger = function (value) {
      return typeof value === 'number' && isFinite(value) && Math.floor(value) === value;
    };
  }
  if (!Number.isFinite) {
    Number.isFinite = function (value) {
      return typeof value === 'number' && isFinite(value);
    };
  }

  if (!Array.prototype.includes) {
    Array.prototype.includes = function (search, start) {
      var index = start || 0;
      if (index < 0) index = Math.max(this.length + index, 0);
      for (; index < this.length; index++) {
        if (this[index] === search || (this[index] !== this[index] && search !== search)) return true;
      }
      return false;
    };
  }

  if (!Object.assign) {
    Object.assign = function (target) {
      if (target === null || target === undefined) throw new TypeError('Cannot convert undefined or null to object');
      var output = Object(target);
      var sourceIndex;
      for (sourceIndex = 1; sourceIndex < arguments.length; sourceIndex++) {
        var source = arguments[sourceIndex];
        if (!source) continue;
        var key;
        for (key in source) {
          if (Object.prototype.hasOwnProperty.call(source, key)) output[key] = source[key];
        }
      }
      return output;
    };
  }

  if (root.Uint8Array && !root.Uint8Array.from) {
    root.Uint8Array.from = function (source, mapper) {
      var length = source && typeof source.length === 'number' ? source.length : 0;
      var result = new root.Uint8Array(length);
      var i;
      for (i = 0; i < length; i++) result[i] = mapper ? mapper(source[i], i) : source[i];
      return result;
    };
  }

  if (!root.TextEncoder && root.Uint8Array) {
    root.TextEncoder = function TextEncoder() {};
    root.TextEncoder.prototype.encode = function (value) {
      var encoded = unescape(encodeURIComponent(String(value)));
      var bytes = new root.Uint8Array(encoded.length);
      var i;
      for (i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
      return bytes;
    };
  }

  if (!root.TextDecoder && root.Uint8Array) {
    root.TextDecoder = function TextDecoder() {};
    root.TextDecoder.prototype.decode = function (input) {
      var bytes = input || [];
      if (bytes.buffer && bytes.byteLength !== undefined) {
        bytes = new root.Uint8Array(bytes.buffer, bytes.byteOffset || 0, bytes.byteLength);
      } else if (bytes.byteLength !== undefined) {
        bytes = new root.Uint8Array(bytes);
      }
      var escaped = '';
      var i;
      for (i = 0; i < bytes.length; i++) {
        escaped += '%' + ('0' + bytes[i].toString(16)).slice(-2);
      }
      try { return decodeURIComponent(escaped); } catch (ignoreDecode) {
        var output = '';
        for (i = 0; i < bytes.length; i++) output += String.fromCharCode(bytes[i]);
        return output;
      }
    };
  }

  // common.js uses Promise for its reaction CSV load and as return values from
  // credential helpers. This compact implementation supports chaining and
  // thenable adoption; callbacks run asynchronously through setTimeout.
  if (!root.Promise) {
    var SimplePromise = function (executor) {
      if (!(this instanceof SimplePromise)) throw new TypeError('Promises must be constructed');
      if (typeof executor !== 'function') throw new TypeError('Promise executor must be a function');
      this._state = 0;
      this._value = undefined;
      this._handlers = [];
      var self = this;
      var settled = false;

      function settle(state, value) {
        if (settled) return;
        if (value === self) return settle(2, new TypeError('Promise cannot resolve itself'));
        if (state === 1 && value && (typeof value === 'object' || typeof value === 'function')) {
          var then;
          try { then = value.then; } catch (error) { return settle(2, error); }
          if (typeof then === 'function') {
            settled = true;
            var thenableCalled = false;
            try {
              then.call(value, function (next) {
                if (thenableCalled) return;
                thenableCalled = true;
                settled = false;
                settle(1, next);
              }, function (error) {
                if (thenableCalled) return;
                thenableCalled = true;
                settled = false;
                settle(2, error);
              });
            } catch (error) {
              if (!thenableCalled) { settled = false; settle(2, error); }
            }
            return;
          }
        }
        settled = true;
        self._state = state;
        self._value = value;
        flush();
      }

      function flush() {
        if (!self._state || !self._handlers.length) return;
        setTimeout(function () {
          var handlers = self._handlers.slice();
          self._handlers.length = 0;
          var i;
          for (i = 0; i < handlers.length; i++) run(handlers[i]);
        }, 0);
      }

      function run(handler) {
        var callback = self._state === 1 ? handler.fulfilled : handler.rejected;
        if (typeof callback !== 'function') {
          (self._state === 1 ? handler.resolve : handler.reject)(self._value);
          return;
        }
        try { handler.resolve(callback(self._value)); } catch (error) { handler.reject(error); }
      }

      this.then = function (fulfilled, rejected) {
        return new SimplePromise(function (resolve, reject) {
          self._handlers.push({ fulfilled: fulfilled, rejected: rejected, resolve: resolve, reject: reject });
          flush();
        });
      };
      this['catch'] = function (rejected) { return this.then(null, rejected); };

      try { executor(function (value) { settle(1, value); }, function (error) { settle(2, error); }); }
      catch (error) { settle(2, error); }
    };

    SimplePromise.resolve = function (value) {
      return value instanceof SimplePromise ? value : new SimplePromise(function (resolve) { resolve(value); });
    };
    SimplePromise.reject = function (error) {
      return new SimplePromise(function (resolve, reject) { reject(error); });
    };
    root.Promise = SimplePromise;
  }

  // The old WebKit reports no fetch(). These app requests only need the small
  // response surface implemented here; XHR keeps same-origin cookie behavior.
  if (!root.fetch && root.XMLHttpRequest) {
    root.fetch = function (input, options) {
      options = options || {};
      return new root.Promise(function (resolve, reject) {
        var request = new root.XMLHttpRequest();
        var method = String(options.method || 'GET').toUpperCase();
        var headers = options.headers || {};
        var key;
        request.open(method, String(input), true);
        if (options.credentials === 'include') request.withCredentials = true;
        for (key in headers) {
          if (Object.prototype.hasOwnProperty.call(headers, key)) request.setRequestHeader(key, headers[key]);
        }
        request.onload = function () {
          var bodyText = request.responseText || '';
          var response = {
            ok: request.status >= 200 && request.status < 300,
            status: request.status,
            statusText: request.statusText || '',
            url: String(input),
            text: function () { return root.Promise.resolve(bodyText); },
            json: function () {
              try { return root.Promise.resolve(JSON.parse(bodyText)); }
              catch (error) { return root.Promise.reject(error); }
            }
          };
          resolve(response);
        };
        request.onerror = function () { reject(new TypeError('Network request failed')); };
        request.ontimeout = function () { reject(new TypeError('Network request timed out')); };
        request.onabort = function () { reject(new TypeError('Network request was aborted')); };
        try { request.send(options.body === undefined ? null : options.body); }
        catch (error) { reject(error); }
      });
    };
  }
}(window));

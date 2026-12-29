/* Generated from oregonTrailGame.js with Babel preset-env for legacy Kobo WebKit. */
function _typeof(o) { "@babel/helpers - typeof"; return _typeof = "function" == typeof Symbol && "symbol" == typeof Symbol.iterator ? function (o) { return typeof o; } : function (o) { return o && "function" == typeof Symbol && o.constructor === Symbol && o !== Symbol.prototype ? "symbol" : typeof o; }, _typeof(o); }
function ownKeys(e, r) { var t = Object.keys(e); if (Object.getOwnPropertySymbols) { var o = Object.getOwnPropertySymbols(e); r && (o = o.filter(function (r) { return Object.getOwnPropertyDescriptor(e, r).enumerable; })), t.push.apply(t, o); } return t; }
function _objectSpread(r) { for (var t = 1; t < arguments.length; t++) { var o = null != arguments[t] ? arguments[t] : {}; t % 2 ? ownKeys(Object(o), !0).forEach(function (t) { _defineProperty(r, t, o[t]); }) : Object.getOwnPropertyDescriptors ? Object.defineProperties(r, Object.getOwnPropertyDescriptors(o)) : ownKeys(Object(o)).forEach(function (e) { Object.defineProperty(r, e, Object.getOwnPropertyDescriptor(o, e)); }); } return r; }
function _defineProperty(r, t, o) { return (t = _toPropertyKey(t)) in r ? Object.defineProperty(r, t, { value: o, enumerable: !0, configurable: !0, writable: !0 }) : r[t] = o, r; }
function _regenerator() { /*! regenerator-runtime -- Copyright (c) 2014-present, Facebook, Inc. -- license (MIT): https://github.com/babel/babel/blob/main/packages/babel-helpers/LICENSE */ var r, e, o = "function" == typeof Symbol ? Symbol : {}, n = o.iterator || "@@iterator", a = o.toStringTag || "@@toStringTag"; function i(o, n, a, i) { var u = n && n.prototype instanceof Generator ? n : Generator, f = Object.create(u.prototype); return _regeneratorDefine2(f, "_invoke", function (t, o, n) { var a, i, u, f = 0, p = n || [], y = !1, G = { p: 0, n: 0, v: r, a: l, f: l.bind(r, 4), d: function d(t, e) { return a = t, i = 0, u = r, G.n = e, c; } }; function l(t, o) { for (i = t, u = o, e = 0; !y && f && !n && e < p.length; e++) { var n, a = p[e], l = G.p, F = a[2]; t > 3 ? (n = F === o) && (u = a[(i = a[4]) ? 5 : (i = 3, 3)], a[4] = a[5] = r) : a[0] <= l && ((n = t < 2 && l < a[1]) ? (i = 0, G.v = o, G.n = a[1]) : l < F && (n = t < 3 || a[0] > o || o > F) && (a[4] = t, a[5] = o, G.n = F, i = 0)); } if (n || t > 1) return c; throw y = !0, o; } return function (n, p, F) { if (f > 1) throw TypeError("Generator is already running"); for (y && 1 === p && l(p, F), i = p, u = F; (e = i < 2 ? r : u) || !y;) { a || (i ? (i > 1 && (G.n = i < 3 ? -1 : u), l(i, u)) : G.v = u); try { if (f = 2, a) { if (i || (n = "next"), e = a[n]) { if (!(e = e.call(a, u))) throw TypeError("iterator result is not an object"); if (!e.done) return e; u = e.value, i < 2 && (i = 0); } else 1 === i && (e = a["return"]) && e.call(a), i < 2 && (u = TypeError("The iterator does not provide a '" + n + "' method"), i = 1); a = r; } else if ((e = (y = G.n < 0) ? u : t.call(o, G)) !== c) break; } catch (t) { a = r, i = 1, u = t; } finally { f = 1; } } return { value: e, done: y }; }; }(o, a, i), !0), f; } var c = {}; function Generator() {} function GeneratorFunction() {} function GeneratorFunctionPrototype() {} e = Object.getPrototypeOf; var u = [][n] ? e(e([][n]())) : (_regeneratorDefine2(e = {}, n, function () { return this; }), e), f = GeneratorFunctionPrototype.prototype = Generator.prototype = Object.create(u); function p(r) { return Object.setPrototypeOf ? Object.setPrototypeOf(r, GeneratorFunctionPrototype) : (r.__proto__ = GeneratorFunctionPrototype, _regeneratorDefine2(r, a, "GeneratorFunction")), r.prototype = Object.create(f), r; } return GeneratorFunction.prototype = GeneratorFunctionPrototype, _regeneratorDefine2(f, "constructor", GeneratorFunctionPrototype), _regeneratorDefine2(GeneratorFunctionPrototype, "constructor", GeneratorFunction), GeneratorFunction.displayName = "GeneratorFunction", _regeneratorDefine2(GeneratorFunctionPrototype, a, "GeneratorFunction"), _regeneratorDefine2(f), _regeneratorDefine2(f, a, "Generator"), _regeneratorDefine2(f, n, function () { return this; }), _regeneratorDefine2(f, "toString", function () { return "[object Generator]"; }), (_regenerator = function _regenerator() { return { w: i, m: p }; })(); }
function _regeneratorDefine2(e, r, n, t) { var i = Object.defineProperty; try { i({}, "", {}); } catch (e) { i = 0; } _regeneratorDefine2 = function _regeneratorDefine(e, r, n, t) { function o(r, n) { _regeneratorDefine2(e, r, function (e) { return this._invoke(r, n, e); }); } r ? i ? i(e, r, { value: n, enumerable: !t, configurable: !t, writable: !t }) : e[r] = n : (o("next", 0), o("throw", 1), o("return", 2)); }, _regeneratorDefine2(e, r, n, t); }
function asyncGeneratorStep(n, t, e, r, o, a, c) { try { var i = n[a](c), u = i.value; } catch (n) { return void e(n); } i.done ? t(u) : Promise.resolve(u).then(r, o); }
function _asyncToGenerator(n) { return function () { var t = this, e = arguments; return new Promise(function (r, o) { var a = n.apply(t, e); function _next(n) { asyncGeneratorStep(a, r, o, _next, _throw, "next", n); } function _throw(n) { asyncGeneratorStep(a, r, o, _next, _throw, "throw", n); } _next(void 0); }); }; }
function _classCallCheck(a, o) { if (!{}.isPrototypeOf.call(o.prototype, a)) throw new TypeError("Cannot call a class as a function"); }
function _defineProperties(r, t) { for (var o = 0; o < t.length; o++) { var i = t[o]; i.enumerable = i.enumerable || !1, i.configurable = !0, "value" in i && (i.writable = !0), Object.defineProperty(r, _toPropertyKey(i.key), i); } }
function _createClass(e, r, t) { return r && _defineProperties(e.prototype, r), t && _defineProperties(e, t), Object.defineProperty(e, "prototype", { writable: !1 }), e; }
function _toPropertyKey(r) { var o = _toPrimitive(r, "string"); return "symbol" == _typeof(o) ? o : o + ""; }
function _toPrimitive(t, e) { if ("object" != _typeof(t) && "function" != typeof t || !t) return t; for (var i, o, r = _toPrimitive.call, n = "undefined" != typeof Symbol && null != (i = t[Symbol.toPrimitive]), f = n ? 1 : 2; f--;) if ((n || "function" == typeof (i = "string" === e == !f ? t.valueOf : t.toString)) && ("object" != _typeof(o = n ? r.call(i, t, e || "default") : r.call(i, t)) && "function" != typeof o || !o)) return o; throw new TypeError(n ? "@@toPrimitive must return a primitive value." : "Cannot convert object to primitive value"); }
var OregonTrailGame = /*#__PURE__*/function () {
  function OregonTrailGame() {
    var options = arguments.length > 0 && arguments[0] !== undefined ? arguments[0] : {};
    _classCallCheck(this, OregonTrailGame);
    this.onMessage = options.onMessage || function (msg) {
      return console.log(msg);
    };
    this.onInput = options.onInput || function () {
      return Promise.resolve('');
    };
    this.onGameEnd = options.onGameEnd || function () {};
    this.onStateChange = options.onStateChange || function () {};
    this.gameVariables = this.setup();
  }
  return _createClass(OregonTrailGame, [{
    key: "setup",
    value: function setup() {
      return {
        animals: 0,
        ammunition: 0,
        clothing: 0,
        insufficient_clothing: false,
        event_counter: 0,
        game_turn: 0,
        shooting_expert_level: 0,
        eating_choice: 0,
        food: 0,
        south_pass_flag: false,
        injury: false,
        blizzard: false,
        mileage: 0,
        supplies: 0,
        turn_mileage: 0,
        South_Pass_Mileage_Flag: false,
        illness: false,
        cash: 700,
        fort_flag: false
      };
    }
  }, {
    key: "log",
    value: function log(message) {
      this.onMessage(message);
    }
  }, {
    key: "prompt",
    value: function () {
      var _prompt = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee(message) {
        var type,
          response,
          parsed,
          _args = arguments;
        return _regenerator().w(function (_context) {
          while (1) switch (_context.n) {
            case 0:
              type = _args.length > 1 && _args[1] !== undefined ? _args[1] : 'number';
              _context.n = 1;
              return this.onInput(message, type);
            case 1:
              response = _context.v;
              if (!(type === 'number')) {
                _context.n = 2;
                break;
              }
              parsed = parseInt(response, 10);
              return _context.a(2, isNaN(parsed) ? null : parsed);
            case 2:
              return _context.a(2, response);
          }
        }, _callee, this);
      }));
      function prompt(_x) {
        return _prompt.apply(this, arguments);
      }
      return prompt;
    }()
  }, {
    key: "updateState",
    value: function updateState() {
      this.onStateChange(_objectSpread({}, this.gameVariables));
    }

    // Randomly shoot - returns a score based on how quickly the user responds
  }, {
    key: "shooting",
    value: function () {
      var _shooting = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee2() {
        var startTime, maxTime, userResponse, elapsedTime;
        return _regenerator().w(function (_context2) {
          while (1) switch (_context2.n) {
            case 0:
              this.log("\nYou pull your gun, aim, and pull the trigger");
              startTime = Date.now();
              maxTime = 15000; // 15 seconds in milliseconds
              // Wait for user input (spacebar or similar trigger from UI)
              _context2.n = 1;
              return this.onInput("SHOOT", 'shoot');
            case 1:
              userResponse = _context2.v;
              elapsedTime = Date.now() - startTime;
              if (!(elapsedTime > maxTime)) {
                _context2.n = 2;
                break;
              }
              this.log("Pop");
              return _context2.a(2, 5);
            case 2:
              if (!(elapsedTime < 1000)) {
                _context2.n = 3;
                break;
              }
              this.log("Wham!");
              return _context2.a(2, 1);
            case 3:
              if (!(elapsedTime < 2000)) {
                _context2.n = 4;
                break;
              }
              this.log("POW!");
              return _context2.a(2, 2);
            case 4:
              if (!(elapsedTime < 4000)) {
                _context2.n = 5;
                break;
              }
              this.log("Blam!");
              return _context2.a(2, 3);
            case 5:
              this.log("Bang");
              return _context2.a(2, 4);
            case 6:
              return _context2.a(2);
          }
        }, _callee2, this);
      }));
      function shooting() {
        return _shooting.apply(this, arguments);
      }
      return shooting;
    }()
  }, {
    key: "illness",
    value: function illness() {
      if (Math.random() * 100 < 10 + 35 * (this.gameVariables.eating_choice - 1)) {
        this.log("Wild Illness - Medicine Used.");
        this.gameVariables.mileage -= 5;
        this.gameVariables.supplies -= 2;
      } else if (Math.random() * 100 < 100 - 40 / Math.pow(4, this.gameVariables.eating_choice - 1)) {
        this.log("Bad Illness - Medicine Used.");
        this.gameVariables.mileage -= 5;
        this.gameVariables.supplies -= 5;
      } else {
        this.log("Serious Illness - You must stop for Medical Attention.");
        this.gameVariables.illness = false;
        this.gameVariables.supplies -= 10;
      }
      if (this.gameVariables.supplies < 10) {
        this.dying("no_supplies");
      }
      if (this.gameVariables.blizzard === true) {
        return;
      }
    }
  }, {
    key: "mountains",
    value: function mountains() {
      var mountainCheck = 9 - (Math.pow(this.gameVariables.mileage / 100 - 15, 2) + 72) / (Math.pow(this.gameVariables.mileage / 100 - 15, 2) + 12);
      if (Math.random() * 10 > mountainCheck) {
        if (this.gameVariables.south_pass_flag) {
          this.gameVariables.south_pass_flag = true;
          if (Math.random() * 100 < 81) {
            this.log("You have been caught in a Blizzard in the Mountain Pass - Time and Supplies lost.");
            this.blizzard();
          } else {
            this.log("You made it safely through the South Pass -- No Snow");
            if (this.gameVariables.mileage < 1700) {
              this.gameVariables.South_Pass_Mileage_Flag = true;
            }
          }
        } else {
          this.log("\nYou find yourself in some rugged mountains.");
          this.gameVariables.mileage -= 60;
          if (Math.random() * 100 < 34) {
            this.log("You have been caught in a Blizzard in the Mountain Pass - Time and Supplies lost.");
            this.blizzard();
          } else if (Math.random() * 100 > 10) {
            this.log("\nWagon Damaged! - Lose time and supplies.\nThe going gets slow.");
            this.gameVariables.supplies -= 5;
            this.gameVariables.ammunition -= 200;
            this.gameVariables.clothing -= Math.floor(Math.random() * 40) + 1;
            this.gameVariables.mileage -= 30 + Math.floor(Math.random() * 40) + 1;
          } else if (Math.random() * 100 > 10) {
            this.log("\nYou got lost - lose valuable time trying to find the trail!");
            this.gameVariables.mileage -= 60;
          }
        }
      }
    }
  }, {
    key: "blizzard",
    value: function blizzard() {
      var _this = this;
      var baseChanceOfBlizzardOver = 20;
      var blizzardLoop = setInterval(function () {
        _this.log("\nThe Snow and wind continues to rage.");
        _this.gameVariables.blizzard = true;
        _this.gameVariables.food -= 25;
        _this.gameVariables.supplies -= 10;
        _this.gameVariables.ammunition -= 300;
        _this.gameVariables.mileage -= 30 + Math.floor(Math.random() * 40) + 1;
        if (_this.gameVariables.clothing < 18 + Math.floor(Math.random() * 3) + 1) {
          _this.illness();
        }
        if (Math.random() * 100 < baseChanceOfBlizzardOver) {
          _this.log("\nHurray! The Snow and wind start to break.");
          clearInterval(blizzardLoop);
          return;
        }
        baseChanceOfBlizzardOver += 10;
        if (_this.gameVariables.mileage < 1000) {
          _this.log("\nThrough the wind and snow, you finally make it out of the mountains. But the wrong side.");
          clearInterval(blizzardLoop);
          return;
        }
        if (_this.gameVariables.food < 0) {
          _this.gameVariables.food = 0;
          _this.dying("no_food");
          clearInterval(blizzardLoop);
          return;
        }
        if (_this.gameVariables.supplies < 0) {
          _this.gameVariables.supplies = 0;
          _this.dying("no_supplies");
          clearInterval(blizzardLoop);
          return;
        }
      }, 5000);
    }
  }, {
    key: "dying",
    value: function dying(reason) {
      var message = "";
      if (reason) {
        if (reason === "no_food") {
          message = "You ran out of food and starved to death.\n";
        } else if (reason === "no_doctor") {
          message = "You can't afford a doctor.\n";
        } else if (reason === "no_supplies") {
          message = "You ran out of medical supplies\n";
        } else if (reason === "injury") {
          message = "You died of injuries.\n";
        }
      }
      message += "Due to your unfortunate situation, there are a few formalities we must go through\n\n";
      message += "Would you like a minister?\n";
      message += "Would you like a fancy funeral?\n";
      message += "Would you like us to inform your next of kin?\n\n";
      message += "But your Aunt Sadie in St. Louis is really worried about you.\n";
      message += "That will be $4.50 for the telegraph charge.\n\n";
      message += "We thank you for this information and we are sorry you didn't make it to the great territory of Oregon.\n";
      message += "Better luck next time.\n\n";
      message += "\tSincerely,\n";
      message += "\tThe Oregon City Chamber of Commerce";
      this.log(message);
      this.onGameEnd({
        reason: reason,
        gameVariables: this.gameVariables
      });
    }
  }, {
    key: "buyingRoutine",
    value: function () {
      var _buyingRoutine = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee3(objectName, minAmount, maxAmount, wallet) {
        var input;
        return _regenerator().w(function (_context3) {
          while (1) switch (_context3.n) {
            case 0:
              if (!true) {
                _context3.n = 7;
                break;
              }
              _context3.n = 1;
              return this.prompt("Wallet: ".concat(wallet, ". How much do you want to spend on your ").concat(objectName, ": "), 'number');
            case 1:
              input = _context3.v;
              if (!(input === null)) {
                _context3.n = 2;
                break;
              }
              this.log("Sorry, I didn't understand that.");
              return _context3.a(3, 0);
            case 2:
              if (!(input < minAmount)) {
                _context3.n = 3;
                break;
              }
              this.log("Sorry, that is not enough.");
              return _context3.a(3, 0);
            case 3:
              if (!(input > maxAmount)) {
                _context3.n = 4;
                break;
              }
              this.log("Sorry, that is too much.");
              return _context3.a(3, 0);
            case 4:
              if (!(input > wallet)) {
                _context3.n = 5;
                break;
              }
              this.log("You don't have that much - keep your spending down.");
              _context3.n = 6;
              break;
            case 5:
              return _context3.a(2, input);
            case 6:
              _context3.n = 0;
              break;
            case 7:
              return _context3.a(2);
          }
        }, _callee3, this);
      }));
      function buyingRoutine(_x2, _x3, _x4, _x5) {
        return _buyingRoutine.apply(this, arguments);
      }
      return buyingRoutine;
    }()
  }, {
    key: "initialPurchases",
    value: function () {
      var _initialPurchases = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee4() {
        var oxen, food, ammo, clothing, misc, total;
        return _regenerator().w(function (_context4) {
          while (1) switch (_context4.n) {
            case 0:
              this.log("You have $700 to spend on supplies for your journey.\n");
              _context4.n = 1;
              return this.buyingRoutine("oxen team", 200, 300, this.gameVariables.cash);
            case 1:
              oxen = _context4.v;
              this.gameVariables.cash -= oxen;
              _context4.n = 2;
              return this.buyingRoutine("food", 1, 99999, this.gameVariables.cash);
            case 2:
              food = _context4.v;
              this.gameVariables.cash -= food;
              _context4.n = 3;
              return this.buyingRoutine("ammunition", 1, 99999, this.gameVariables.cash);
            case 3:
              ammo = _context4.v;
              this.gameVariables.cash -= ammo;
              _context4.n = 4;
              return this.buyingRoutine("clothing", 1, 99999, this.gameVariables.cash);
            case 4:
              clothing = _context4.v;
              this.gameVariables.cash -= clothing;
              _context4.n = 5;
              return this.buyingRoutine("miscellaneous supplies", 1, 99999, this.gameVariables.cash);
            case 5:
              misc = _context4.v;
              this.gameVariables.cash -= misc;
              total = 700 - oxen - clothing - ammo - food - misc;
              if (!(total < 0)) {
                _context4.n = 6;
                break;
              }
              this.log("You Overspent -- You only had $700 to spend. Try Again.");
              return _context4.a(2, this.initialPurchases());
            case 6:
              this.log("After all your purchases. You now have ".concat(total, " dollars left."));
              this.gameVariables.cash = total;
              this.gameVariables.animals = oxen;
              this.gameVariables.ammunition = ammo * 50;
              this.gameVariables.clothing = clothing;
              this.gameVariables.food = food;
              this.gameVariables.supplies = misc;
              this.updateState();
            case 7:
              return _context4.a(2);
          }
        }, _callee4, this);
      }));
      function initialPurchases() {
        return _initialPurchases.apply(this, arguments);
      }
      return initialPurchases;
    }()
  }, {
    key: "showInstructions",
    value: function showInstructions() {
      var instructions = "\nThis program simulates a trip over the oregon trail from Independence,\nMissouri to Oregon City, Oregon in 1847 your family of five will cover\nthe 2040 mile Oregon Trail in 5-6 months --- if you make it alive.\n\nYou had saved $900 to spend for the trip, and you've just paid $200 for a wagon.\nYou will need to spend the rest of your money on the following items:\n\n     Oxen - you can spend $200-$300 on your team\n            the more you spend, the faster you'll go\n            because you'll have better animals\n\n     Food - the more you have, the less chance there\n            is of getting sick\n\n     Ammunition - $1 buys a belt of 50 bullets\n            you will need bullets for attacks by animals\n            and bandits, and for hunting food\n\n     Clothing - this is especially important for the cold\n            weather you will encounter when crossing\n            the mountains\n\n     Miscellaneous supplies - this includes medicine and\n            other things you will need for sickness and\n            emergency repairs\n\nYou can spend all your money before you start your trip -\nor you can save some of your cash to spend at forts along\nthe way when you run low. However, items cost more at\nthe forts. You can also go hunting along the way to get\nmore food.\n\nWhenever you have to use your trusty rifle along the way,\nyou will be told to type in a word (one that sounds like a \ngun shot). the faster you type in that word and hit the\n'return' key, the better luck you'll have with your gun.\n\nat each turn, all items are shown in dollar amounts\nexcept bullets. When asked to enter money amounts, don't use a \"$\".\n\nGood luck!!!";
      this.log(instructions);
    }
  }, {
    key: "userStats",
    value: function userStats() {
      if (this.gameVariables.food < 0) this.gameVariables.food = 0;
      if (this.gameVariables.ammunition < 0) this.gameVariables.ammunition = 0;
      if (this.gameVariables.clothing < 0) this.gameVariables.clothing = 0;
      if (this.gameVariables.supplies < 0) this.gameVariables.supplies = 0;
      if (this.gameVariables.cash < 0) this.gameVariables.cash = 0;
      var stats = "\nFood:            ".concat(this.gameVariables.food, "\nBullets:         ").concat(this.gameVariables.ammunition, "\nClothing:        ").concat(this.gameVariables.clothing, "\nMisc. Supplies:  ").concat(this.gameVariables.supplies, "\nCash:            ").concat(this.gameVariables.cash);
      this.log(stats);
      this.updateState();
    }
  }, {
    key: "finalTurn",
    value: function finalTurn() {
      this.log("\nYou finally arrived at Oregon City\nafter 2040 long miles - Hooray!!\nA Real Pioneer!");
      var timeCalculation = (2040 - this.gameVariables.turn_mileage) / (this.gameVariables.mileage - this.gameVariables.turn_mileage);
      this.gameVariables.food += (1 - timeCalculation) * (8 + 5 * this.gameVariables.eating_choice);
      var timeCalcInt = Math.floor(timeCalculation * 14);
      this.gameVariables.game_turn = this.gameVariables.game_turn * 14 + timeCalcInt;
      if (timeCalcInt < 0) timeCalcInt = 0;
      if (timeCalcInt > 7) timeCalcInt = 6;
      var daysList = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
      var theDay = daysList[timeCalcInt];
      var dateString = "";
      if (this.gameVariables.game_turn < 124) {
        this.gameVariables.game_turn -= 93;
        dateString = "".concat(theDay, ", July ").concat(this.gameVariables.game_turn, ", 1847");
      } else if (this.gameVariables.game_turn < 155) {
        this.gameVariables.game_turn -= 124;
        dateString = "".concat(theDay, ", August ").concat(this.gameVariables.game_turn, ", 1847");
      } else if (this.gameVariables.game_turn < 185) {
        this.gameVariables.game_turn -= 155;
        dateString = "".concat(theDay, ", September ").concat(this.gameVariables.game_turn, ", 1847");
      } else if (this.gameVariables.game_turn < 216) {
        this.gameVariables.game_turn -= 185;
        dateString = "".concat(theDay, ", October ").concat(this.gameVariables.game_turn, ", 1847");
      } else if (this.gameVariables.game_turn < 246) {
        this.gameVariables.game_turn -= 216;
        dateString = "".concat(theDay, ", November ").concat(this.gameVariables.game_turn, ", 1847");
      } else {
        this.gameVariables.game_turn -= 246;
        dateString = "".concat(theDay, ", December ").concat(this.gameVariables.game_turn, ", 1847");
      }
      this.log(dateString);
      this.userStats();
      var finalMessage = "\tPresident James K. Polk sends you his\n\theartiest congratulations and wishes you a prosperous life ahead\n\tat your new home.";
      this.log(finalMessage);
      this.onGameEnd({
        reason: 'success',
        gameVariables: this.gameVariables
      });
    }
  }, {
    key: "gameLoop",
    value: function () {
      var _gameLoop = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee5() {
        var choice, eatChoice, foodNeeded;
        return _regenerator().w(function (_context5) {
          while (1) switch (_context5.n) {
            case 0:
              if (this.gameVariables.food < 0) this.gameVariables.food = 0;
              if (this.gameVariables.ammunition < 0) this.gameVariables.ammunition = 0;
              if (this.gameVariables.clothing < 0) this.gameVariables.clothing = 0;
              if (this.gameVariables.supplies < 0) this.gameVariables.supplies = 0;
              if (this.gameVariables.food < 13) {
                this.log("\n\nYou'd better do some hunting or buy food and soon!!!!");
              }
              this.gameVariables.food = Math.floor(this.gameVariables.food);
              this.gameVariables.ammunition = Math.floor(this.gameVariables.ammunition);
              this.gameVariables.clothing = Math.floor(this.gameVariables.clothing);
              this.gameVariables.supplies = Math.floor(this.gameVariables.supplies);
              this.gameVariables.cash = Math.floor(this.gameVariables.cash);
              this.gameVariables.mileage = Math.floor(this.gameVariables.mileage);
              this.gameVariables.turn_mileage = this.gameVariables.mileage;
              if (!(this.gameVariables.illness || this.gameVariables.injury)) {
                _context5.n = 2;
                break;
              }
              this.gameVariables.cash -= 20;
              this.gameVariables.illness = false;
              this.gameVariables.injury = false;
              if (!(this.gameVariables.cash < 0)) {
                _context5.n = 1;
                break;
              }
              this.dying("no_doctor");
              return _context5.a(2, false);
            case 1:
              this.log("Doctor's Bill is $20.");
            case 2:
              if (this.gameVariables.South_Pass_Mileage_Flag) {
                this.log("Total Mileage:   950");
              } else {
                this.log("Total Mileage:   ".concat(this.gameVariables.mileage));
              }
              this.userStats();
              choice = 0;
              if (this.gameVariables.fort_flag) {
                _context5.n = 9;
                break;
              }
            case 3:
              if (!true) {
                _context5.n = 8;
                break;
              }
              _context5.n = 4;
              return this.prompt("\nDo you want to (1) Hunt, or (2) Continue: ", 'number');
            case 4:
              choice = _context5.v;
              if (!(choice === null || choice < 1 || choice > 2)) {
                _context5.n = 5;
                break;
              }
              choice = 2;
              return _context5.a(3, 8);
            case 5:
              if (!(choice === 2 && this.gameVariables.ammunition < 39)) {
                _context5.n = 6;
                break;
              }
              this.log("TOUGH -- You need more bullets to go hunting.");
              _context5.n = 7;
              break;
            case 6:
              this.gameVariables.fort_flag = true;
              choice += 1;
              return _context5.a(3, 8);
            case 7:
              _context5.n = 3;
              break;
            case 8:
              _context5.n = 14;
              break;
            case 9:
              if (!true) {
                _context5.n = 14;
                break;
              }
              _context5.n = 10;
              return this.prompt("\nDo you want to (1) Stop at the next fort, (2) Hunt, or (3) Continue: ", 'number');
            case 10:
              choice = _context5.v;
              if (!(choice === null || choice < 1 || choice > 3)) {
                _context5.n = 11;
                break;
              }
              choice = 3;
              return _context5.a(3, 14);
            case 11:
              if (!(choice === 2 && this.gameVariables.ammunition < 39)) {
                _context5.n = 12;
                break;
              }
              this.log("TOUGH -- You need more bullets to go hunting.");
              _context5.n = 13;
              break;
            case 12:
              return _context5.a(3, 14);
            case 13:
              _context5.n = 9;
              break;
            case 14:
              if (!(choice === 1)) {
                _context5.n = 16;
                break;
              }
              _context5.n = 15;
              return this.fort();
            case 15:
              _context5.n = 17;
              break;
            case 16:
              if (!(choice === 2)) {
                _context5.n = 17;
                break;
              }
              _context5.n = 17;
              return this.hunting();
            case 17:
              if (!(this.gameVariables.food < 14)) {
                _context5.n = 18;
                break;
              }
              this.dying("no_food");
              return _context5.a(2, false);
            case 18:
              if (!true) {
                _context5.n = 23;
                break;
              }
              _context5.n = 19;
              return this.prompt("Do you want to eat (1) Poorly, (2) Moderately, or (3) Well: ", 'number');
            case 19:
              eatChoice = _context5.v;
              if (!(eatChoice === null || eatChoice < 1 || eatChoice > 3)) {
                _context5.n = 20;
                break;
              }
              return _context5.a(3, 18);
            case 20:
              this.gameVariables.eating_choice = eatChoice;
              foodNeeded = 8 + 5 * eatChoice;
              if (!(this.gameVariables.food - foodNeeded < 0)) {
                _context5.n = 21;
                break;
              }
              this.log("You can't eat that well.");
              _context5.n = 22;
              break;
            case 21:
              return _context5.a(3, 23);
            case 22:
              _context5.n = 18;
              break;
            case 23:
              this.gameVariables.food -= 8 + 5 * this.gameVariables.eating_choice;
              this.gameVariables.mileage += 200 + (this.gameVariables.animals - 220) / 5 + Math.random() * 10;
              this.gameVariables.insufficient_clothing = false;
              this.gameVariables.blizzard = false;
              return _context5.a(2, true);
          }
        }, _callee5, this);
      }));
      function gameLoop() {
        return _gameLoop.apply(this, arguments);
      }
      return gameLoop;
    }()
  }, {
    key: "fort",
    value: function () {
      var _fort = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee6() {
        var food, ammo, clothing, misc;
        return _regenerator().w(function (_context6) {
          while (1) switch (_context6.n) {
            case 0:
              this.log("Enter what you wish to spend on the following:");
              _context6.n = 1;
              return this.buyingRoutine("food", 0, 9999, this.gameVariables.cash);
            case 1:
              food = _context6.v;
              this.gameVariables.cash -= food;
              this.gameVariables.food += Math.floor(0.66 * food);
              _context6.n = 2;
              return this.buyingRoutine("ammo", 0, 9999, this.gameVariables.cash);
            case 2:
              ammo = _context6.v;
              this.gameVariables.cash -= ammo;
              this.gameVariables.ammunition += Math.floor(0.66 * ammo * 50);
              _context6.n = 3;
              return this.buyingRoutine("clothing", 0, 9999, this.gameVariables.cash);
            case 3:
              clothing = _context6.v;
              this.gameVariables.cash -= clothing;
              this.gameVariables.clothing += Math.floor(0.66 * clothing);
              _context6.n = 4;
              return this.buyingRoutine("miscellaneous supplies", 0, 9999, this.gameVariables.cash);
            case 4:
              misc = _context6.v;
              this.gameVariables.cash -= misc;
              this.gameVariables.supplies += Math.floor(0.66 * misc);
              this.gameVariables.mileage -= 45;
              this.updateState();
            case 5:
              return _context6.a(2);
          }
        }, _callee6, this);
      }));
      function fort() {
        return _fort.apply(this, arguments);
      }
      return fort;
    }()
  }, {
    key: "hunting",
    value: function () {
      var _hunting = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee7() {
        var myShoot;
        return _regenerator().w(function (_context7) {
          while (1) switch (_context7.n) {
            case 0:
              if (!(this.gameVariables.ammunition > 39)) {
                _context7.n = 2;
                break;
              }
              _context7.n = 1;
              return this.shooting();
            case 1:
              myShoot = _context7.v;
              this.gameVariables.ammunition -= (Math.floor(Math.random() * 10) + 1) * 3;
              if (myShoot > 4) {
                this.log("You Missed -- and your dinner got away..");
              } else if (myShoot < 3) {
                this.log("Right Between the Eyes - You got a big one!! Full bellies tonight!");
                this.gameVariables.food += 52 + myShoot * 6;
              } else {
                this.log("Nice Shot! Right on target - Good Eatin' Tonight");
                this.gameVariables.food += 48 - myShoot * 2;
              }
              _context7.n = 3;
              break;
            case 2:
              this.log("You need more bullets to go hunting.");
            case 3:
              this.gameVariables.mileage -= 45;
              if (this.gameVariables.food < 14) {
                this.dying("no_food");
              }
              this.updateState();
            case 4:
              return _context7.a(2);
          }
        }, _callee7, this);
      }));
      function hunting() {
        return _hunting.apply(this, arguments);
      }
      return hunting;
    }()
  }, {
    key: "doEvents",
    value: function doEvents() {
      if (Math.random() * 100 < 50) {
        this.gameVariables.event_counter += 1;
        var newEvent = this.gameVariables.event_counter;
        if (newEvent === 1) {
          this.log("Wagon breaks down - lose time and supplies fixing it");
          this.gameVariables.supplies -= 8;
          this.gameVariables.mileage -= Math.floor(Math.random() * 5) + 1;
        } else if (newEvent === 2) {
          this.log("Ox injures leg - slows you down for the rest of trip");
          this.gameVariables.animals -= 20;
          this.gameVariables.mileage -= 25;
        } else if (newEvent === 3) {
          this.log("Bad Luck - Your daughter broke her arm\nYou had to stop and use supplies to make a sling.");
          this.gameVariables.supplies -= 5;
          this.gameVariables.mileage -= 5;
        } else if (newEvent === 4) {
          this.log("Ox wanders off - spend time looking for it.");
          this.gameVariables.mileage -= 17;
        } else if (newEvent === 5) {
          this.log("Your son gets lost - spend half the day looking for him");
          this.gameVariables.mileage -= 10;
        } else if (newEvent === 6) {
          this.log("Unsafe water - lose time looking for a clean spring.");
          this.gameVariables.mileage -= Math.floor(Math.random() * 10) + 2;
        } else if (newEvent === 7) {
          this.log("Heavy rains - time and supplies lost");
          this.gameVariables.food -= 10;
          this.gameVariables.ammunition -= 500;
          this.gameVariables.supplies -= 15;
          this.gameVariables.mileage -= Math.floor(Math.random() * 10) + 5;
        } else if (newEvent === 8) {
          this.log("Bandits Attack!");
          // Would call shooting() here but skip for now
          this.gameVariables.ammunition -= Math.floor(Math.random() * 5) * 20;
          if (this.gameVariables.ammunition < 1) {
            this.log("You ran out of bullets - They get lots of cash");
            this.gameVariables.cash = Math.floor(this.gameVariables.cash / 3);
            this.log("You got shot in the leg and they took one of your oxen.");
            this.gameVariables.injury = true;
            this.log("Better have a doc look at your wound.");
            this.gameVariables.supplies -= 5;
            this.gameVariables.animals -= 20;
          } else {
            this.log("Quickest draw outside of Dodge City!!\nYou got 'em!");
          }
        } else if (newEvent === 9) {
          this.log("There was a fire in your wagon - Food and supplies damaged!");
          this.gameVariables.food -= 40;
          this.gameVariables.ammunition -= 400;
          this.gameVariables.mileage -= 15;
          this.gameVariables.supplies -= Math.floor(Math.random() * 8) + 3;
        } else if (newEvent === 10) {
          this.log("Lose your way in heavy fog - Time is lost");
          this.gameVariables.mileage -= 10 + Math.floor(Math.random() * 5);
        } else if (newEvent === 11) {
          this.log("You killed a poisonous snake after it bit you");
          this.gameVariables.ammunition -= 10;
          this.gameVariables.supplies -= 5;
          if (this.gameVariables.supplies < 1) {
            this.log("You die of snakebite since you have no medicine");
            this.dying("no_supplies");
          }
        } else if (newEvent === 12) {
          this.log("Wagon gets swamped fording river - lose food and clothes.");
          this.gameVariables.food -= 30;
          this.gameVariables.clothing -= 20;
          this.gameVariables.mileage -= 20 + Math.floor(Math.random() * 20);
        } else if (newEvent === 13) {
          this.log("Wild animals attack!");
          if (this.gameVariables.ammunition < 40) {
            this.log("You were too low on bullets - The wolves overpowered you");
            this.gameVariables.injury = true;
          } else {
            var myShoot = Math.floor(Math.random() * 5);
            if (myShoot > 2) {
              this.log("Slow on the draw - They got at your food and clothes.");
            } else {
              this.log("Nice Shootin' Partner - They didn't get much.");
            }
            this.gameVariables.food -= myShoot * 8;
            this.gameVariables.clothing -= myShoot * 4;
            this.gameVariables.ammunition -= myShoot * 20;
          }
        } else if (newEvent === 14) {
          this.log("Cold Weather!!");
          if (this.gameVariables.clothing > Math.floor(Math.random() * 4) + 22) {
            this.log("You have enough clothing to keep you warm.");
          } else {
            this.log("You don't have enough clothing to keep you warm.");
            this.illness();
          }
        } else if (newEvent === 15) {
          this.log("Hail Storm - Supplies Damaged");
          this.gameVariables.ammunition -= 200;
          this.gameVariables.supplies -= 4 + Math.floor(Math.random() * 3);
          this.gameVariables.mileage -= 5 + Math.floor(Math.random() * 10);
        } else {
          this.log("Helpful indians show you where to find more food.");
          this.gameVariables.food += 14;
        }
      }
    }
  }, {
    key: "riders",
    value: function () {
      var _riders = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee8() {
        var ridersChance, ridersHostile, myTactic, myShoot, _myShoot;
        return _regenerator().w(function (_context8) {
          while (1) switch (_context8.n) {
            case 0:
              ridersChance = (Math.pow(this.gameVariables.mileage / 100 - 4, 2) + 72) / (Math.pow(this.gameVariables.mileage / 100 - 4, 2) + 12) - 1;
              if (!(Math.random() * 10 <= ridersChance)) {
                _context8.n = 1;
                break;
              }
              return _context8.a(2);
            case 1:
              ridersHostile = false;
              if (Math.random() * 10 < 3) {
                this.log("Riders ahead. They don't look hostile.");
                ridersHostile = false;
              } else {
                this.log("Riders ahead. They look hostile.");
                ridersHostile = true;
              }
              myTactic = 0;
            case 2:
              if (!true) {
                _context8.n = 5;
                break;
              }
              _context8.n = 3;
              return this.prompt("\nTactics\n(1) Run (2) Attack (3) Continue (4) Circle Wagons: ", 'number');
            case 3:
              myTactic = _context8.v;
              if (!(myTactic !== null && myTactic > 0 && myTactic < 5)) {
                _context8.n = 4;
                break;
              }
              return _context8.a(3, 5);
            case 4:
              this.log("Sorry, I didn't understand that.");
              _context8.n = 2;
              break;
            case 5:
              if (!ridersHostile) {
                _context8.n = 12;
                break;
              }
              if (!(myTactic === 1)) {
                _context8.n = 6;
                break;
              }
              this.gameVariables.mileage += 20;
              this.gameVariables.ammunition -= 150;
              this.gameVariables.animals -= 40;
              _context8.n = 11;
              break;
            case 6:
              if (!(myTactic === 2)) {
                _context8.n = 8;
                break;
              }
              _context8.n = 7;
              return this.shooting();
            case 7:
              myShoot = _context8.v;
              this.gameVariables.ammunition -= myShoot * 40 + 80;
              if (myShoot === 1) {
                this.log("Nice Shooting Tex - You drove them off.");
              } else if (myShoot > 4) {
                this.log("Lousy Shot - You got knifed\nYou have to see Ol' Doc Blanchard.");
                this.gameVariables.injury = true;
              } else {
                this.log("Kinda slow with your Colt .45");
              }
              _context8.n = 11;
              break;
            case 8:
              if (!(myTactic === 3)) {
                _context8.n = 9;
                break;
              }
              if (Math.random() * 10 > 7) {
                this.log("They did not attack.");
                ridersHostile = false;
              } else {
                this.gameVariables.ammunition -= 150;
                this.gameVariables.mileage -= 15;
              }
              _context8.n = 11;
              break;
            case 9:
              _context8.n = 10;
              return this.shooting();
            case 10:
              _myShoot = _context8.v;
              this.gameVariables.ammunition -= _myShoot * 30 + 80;
              this.gameVariables.mileage -= 25;
              if (_myShoot === 1) {
                this.log("Nice Shooting Tex - You drove them off.");
              } else if (_myShoot > 4) {
                this.log("Lousy Shot - You got knifed\nYou have to see Ol' Doc Blanchard.");
                this.gameVariables.injury = true;
              } else {
                this.log("Kinda slow with your Colt .45");
              }
            case 11:
              _context8.n = 13;
              break;
            case 12:
              if (myTactic === 1) {
                this.gameVariables.mileage += 15;
                this.gameVariables.animals -= 10;
              } else if (myTactic === 2) {
                this.gameVariables.mileage -= 5;
                this.gameVariables.ammunition -= 100;
              } else if (myTactic === 3) {
                this.gameVariables.mileage -= 5;
                this.log("They did not attack.");
              } else {
                this.gameVariables.mileage -= 5;
                this.log("They did not attack.");
              }
            case 13:
              if (ridersHostile) {
                this.log("The Riders were hostile - Check for loses.");
                if (this.gameVariables.ammunition < 1) {
                  this.log("You ran out of bullets and got massacred by the riders!");
                  this.dying("injury");
                }
              } else {
                this.log("The Riders were friendly, but check for possible losses.");
              }
              this.updateState();
            case 14:
              return _context8.a(2);
          }
        }, _callee8, this);
      }));
      function riders() {
        return _riders.apply(this, arguments);
      }
      return riders;
    }()
  }, {
    key: "runTrail",
    value: function () {
      var _runTrail = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee9() {
        var gameWeekDates, continueGame;
        return _regenerator().w(function (_context9) {
          while (1) switch (_context9.n) {
            case 0:
              gameWeekDates = ["March 29", "April 12", "April 26", "May 10", "May 24", "June 7", "June 21", "July 5", "July 19", "August 2", "August 16", "August 31", "September 13", "September 27", "October 11", "October 25", "November 8", "November 22", "December 6", "December 20"];
            case 1:
              if (!true) {
                _context9.n = 8;
                break;
              }
              this.gameVariables.game_turn += 1;
              if (!(this.gameVariables.game_turn < 19)) {
                _context9.n = 6;
                break;
              }
              if (!(this.gameVariables.mileage > 2040)) {
                _context9.n = 2;
                break;
              }
              this.finalTurn();
              return _context9.a(3, 8);
            case 2:
              this.log("\nMonday, ".concat(gameWeekDates[this.gameVariables.game_turn], ", 1847"));
              _context9.n = 3;
              return this.gameLoop();
            case 3:
              continueGame = _context9.v;
              if (continueGame) {
                _context9.n = 4;
                break;
              }
              return _context9.a(3, 8);
            case 4:
              this.doEvents();
              _context9.n = 5;
              return this.riders();
            case 5:
              if (this.gameVariables.mileage > 950) {
                this.mountains();
              }
              _context9.n = 7;
              break;
            case 6:
              this.log("\nYou have been on the trail too long\nYour family dies in the first blizzard of winter.");
              this.dying("");
              return _context9.a(3, 8);
            case 7:
              _context9.n = 1;
              break;
            case 8:
              return _context9.a(2);
          }
        }, _callee9, this);
      }));
      function runTrail() {
        return _runTrail.apply(this, arguments);
      }
      return runTrail;
    }()
  }, {
    key: "start",
    value: function () {
      var _start = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee0() {
        var needsInstructions, shootingLevel;
        return _regenerator().w(function (_context0) {
          while (1) switch (_context0.n) {
            case 0:
              this.log("This program simulates a trip over the oregon trail from Independence,");
              this.log("Missouri to Oregon City, Oregon in 1847 your family of five will cover");
              this.log("the 2040 mile Oregon Trail in 5-6 months --- if you make it alive.\n");
              _context0.n = 1;
              return this.prompt("Do you need instructions (yes/no): ", 'text');
            case 1:
              needsInstructions = _context0.v;
              if (needsInstructions.toLowerCase() === 'yes') {
                this.showInstructions();
              }
              this.log("\nHow good a shot are you with your rifle?");
              this.log("\t(1) ace marksman,  (2) good shot,  (3) fair to middlin'");
              this.log("\t(4) need more practice,  (5) shaky knees");
              _context0.n = 2;
              return this.prompt("Enter one of the above -- the better you claim you are, the\n" + "faster you'll have to be with your gun to be successful: ", 'number');
            case 2:
              shootingLevel = _context0.v;
              if (shootingLevel === null || shootingLevel > 5 || shootingLevel < 1) {
                shootingLevel = 0;
              }
              this.gameVariables.shooting_expert_level = shootingLevel;
              _context0.n = 3;
              return this.initialPurchases();
            case 3:
              this.gameVariables.game_turn = -1;
              _context0.n = 4;
              return this.runTrail();
            case 4:
              return _context0.a(2);
          }
        }, _callee0, this);
      }));
      function start() {
        return _start.apply(this, arguments);
      }
      return start;
    }()
  }, {
    key: "resume",
    value: function () {
      var _resume = _asyncToGenerator(/*#__PURE__*/_regenerator().m(function _callee1() {
        return _regenerator().w(function (_context1) {
          while (1) switch (_context1.n) {
            case 0:
              this.log("\nResuming your journey...\n");
              this.updateState();
              _context1.n = 1;
              return this.runTrail();
            case 1:
              return _context1.a(2);
          }
        }, _callee1, this);
      }));
      function resume() {
        return _resume.apply(this, arguments);
      }
      return resume;
    }()
  }]);
}(); // Export for Node.js and browsers
if (typeof module !== 'undefined' && module.exports) {
  module.exports = OregonTrailGame;
}
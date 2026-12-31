    // Apply the saved accent before first paint so the logo/theme never flashes.
    (function () {
      try {
        var raw = localStorage.getItem('ogvrp-wrapped-settings');
        if (!raw) return;
        var settings = JSON.parse(raw);
        var validHex = function (v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v); };
        var accent = settings.autoAccent === false
          ? (validHex(settings.accent) ? settings.accent : '#fe4934')
          : (validHex(settings.resolvedAccent) ? settings.resolvedAccent : '#fe4934');
        var toHsl = function (hex) {
          var r = parseInt(hex.slice(1, 3), 16) / 255;
          var g = parseInt(hex.slice(3, 5), 16) / 255;
          var b = parseInt(hex.slice(5, 7), 16) / 255;
          var max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
          var l = (max + min) / 2, h = 0, s = 0;
          if (d) {
            s = d / (1 - Math.abs(2 * l - 1));
            if (max === r) h = ((g - b) / d) % 6;
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h = (h * 60 + 360) % 360;
          }
          return { h: h, s: s };
        };
        var base = toHsl('#f94a36');
        var target = toHsl(accent);
        var hue = ((target.h - base.h) % 360 + 360) % 360;
        var sat = target.s < 0.05 ? 0 : Math.min(3, base.s > 0 ? target.s / base.s : 1);
        var root = document.documentElement.style;
        root.setProperty('--gv-red', accent);
        root.setProperty('--logo-hue', hue + 'deg');
        root.setProperty('--logo-saturate', sat.toFixed(3));
        document.documentElement.dataset.surface =
          settings.surface === 'black' ? 'black' : 'white';
      } catch (e) { /* ignore */ }
    })();

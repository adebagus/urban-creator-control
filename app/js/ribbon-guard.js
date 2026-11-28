// Bench 2.1.0 B9: when the connection state changes the ribbon re-lays itself
// out (Connect bar, Run / Pause / Stop appear or go) - on the bench a click
// meant for "Hentikan Job" landed on "Pindai Jaringan", which had just moved
// under the cursor as the port dropped. For RIBBON_SETTLE_MS after such a
// change a click in the ribbon (#section-jog) is ignored and the ribbon is
// shown dimmed. Stop / E-stop are never ignored: stopping is never the wrong
// thing to land on.

var RIBBON_SETTLE_MS = 1000;
var ribbonLayoutKey = null;
var ribbonSettleUntil = 0;
var ribbonSettleTimer = null;

// setConnectBar(val): val is the connection state the ribbon is laid out for.
function ribbonLayoutChanged(val) {
  var key = String(val);
  if (ribbonLayoutKey !== null && key !== ribbonLayoutKey) {
    ribbonSettleUntil = Date.now() + RIBBON_SETTLE_MS;
    $('#section-jog').addClass('ribbon-settling');
    clearTimeout(ribbonSettleTimer);
    ribbonSettleTimer = setTimeout(function() {
      $('#section-jog').removeClass('ribbon-settling');
    }, RIBBON_SETTLE_MS);
  }
  ribbonLayoutKey = key;
}

function ribbonClickBlocked(target) {
  if (Date.now() >= ribbonSettleUntil || !target || typeof target.closest !== 'function') return false;
  if (target.closest('#stopBtn, .estop')) return false;
  return !!target.closest('#section-jog');
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('click', function(e) {
    if (ribbonClickBlocked(e.target)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);
}

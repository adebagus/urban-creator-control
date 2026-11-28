// C14 (2.1.0): grblHAL tool change (M6) - the "Ganti tool" card.
//
// At an M6 grblHAL stops in state "Tool" and waits for a cycle start; the
// server holds the rest of the job meanwhile (index.js, toolChangeHold). While
// the board is in Tool: the jog controls work (ui.js / jog.js) and Lanjutkan
// Job is enabled (sends ~). This shows a card once each time the board enters
// Tool, and closes it when it leaves.

var toolChangeCardOpen = false;

function toolChangeCardUpdate(status) {
  var inTool = !!(status && status.comms && status.comms.runStatus === 'Tool');
  if (inTool && !toolChangeCardOpen) {
    toolChangeCardOpen = true;
    Metro.dialog.create({
      title: '<i class="fas fa-exchange-alt"></i> ' + t('ui:toolChange.title'),
      content: '<div id="toolChangeCard">' + t('ui:toolChange.body') + '</div>',
      clsDialog: 'tool-change-card',
      removeOnClose: true,
      actions: [{
        caption: '<i class="fas fa-play"></i> ' + t('ui:toolChange.resume'),
        cls: 'js-dialog-close success',
        onclick: function() {
          socket.emit('resume', true);
        }
      }, {
        caption: t('ui:toolChange.close'),
        cls: 'js-dialog-close'
      }]
    });
  } else if (!inTool && toolChangeCardOpen) {
    toolChangeCardOpen = false;
    $('.tool-change-card').each(function() {
      try {
        Metro.dialog.close(this);
      } catch (e) {}
    });
  }
}

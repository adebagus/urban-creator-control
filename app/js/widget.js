function jogWidget() {
  // new QRCode(document.getElementById("qrcode"), "http://jindo.dev.naver.com/collie");

  var jogWidgetPort = laststatus.driver.webPort || 3000; // P3: DEV build listens on a different port than 3000
  $('#jogip').html("http://" + laststatus.driver.ipaddress + ":" + jogWidgetPort + "/jog")
  // Audit 2.1.2 (3): the phone needs the LAN PIN - shown here, and in the QR code
  var pin = (typeof lanPinShown === 'string' && /^\d{4,8}$/.test(lanPinShown)) ? lanPinShown : '';
  $('#jogpin').text(pin || '------');
  $('#qrcode').empty();

  var qrcode = new QRCode("qrcode", {
    text: "http://" + laststatus.driver.ipaddress + ":" + jogWidgetPort + "/jog/" + (pin ? "?pin=" + pin : ""), // "/jog/": no redirect that could drop the ?pin
    width: 128,
    height: 128,
    colorDark: "#000000",
    colorLight: "#ffffff",
    correctLevel: QRCode.CorrectLevel.H
  });

  Metro.dialog.open('#jogWidgetDialog')

}
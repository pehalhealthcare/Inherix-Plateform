const QRCode = require('qrcode');
const fs = require('fs');

QRCode.toFile('public/images/inherix-app-qr.png', 'https://app.inherix.net', {
  color: {
    dark: '#0f172a',  // Dark navy/slate
    light: '#ffffff' // White background
  },
  width: 600,
  margin: 2
}, function (err) {
  if (err) throw err;
  console.log('QR Code generated successfully at public/images/inherix-app-qr.png');
});

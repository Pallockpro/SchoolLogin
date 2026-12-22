"use strict";
// start-up: everything else is loaded by now
if (GAME3D) GUI3.skins();
GUI3.layout(); setupView(true); GUI3.drawLogo();
if (!GAME3D) makeTitle();
enterTitle(); openStore(); applyButtons(); resumeWorld();
if (document.fonts) document.fonts.load('16px ChasePixel');
requestAnimationFrame(frame);
NET.start();

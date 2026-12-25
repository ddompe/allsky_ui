/* Everything specific to this camera. Edit this file to change the site, the lens or the links. */
(typeof window == "object" ? window : globalThis).SITE = {
  place: 'Escazú',
  lat: 9.92, lon: -84.15,          // two decimals is plenty for the sky, and does not point at a roof
  tz: -6,                          // hours from UTC; the page always speaks the camera's clock

  /* Where a direction in the sky lands in the picture: r = k1 * z + k3 * z^3, z = angle from the zenith.
     Fitted to named stars (1.6 px rms) on a frame of this size, taken with this Allsky "flip" setting.
     A different size with the same shape, or another flip setting, is worked out from it.
     A different shape means another sensor: the page hides the overlay until this is fitted again. */
  lens: { w: 1920, h: 1080, cx: 920, cy: 513, rot: 191.4, k1: 764, k3: -1.3, mirror: 1, flip: 'horizontal' },

  data: '/allsky_ui/data/',        // written by bin/update.py
  media: '/allsky/',               // Allsky's own website: videos/, keograms/, startrails/

  /* file in img/, title, AstroBin id, width, height */
  photos: [
    ['rho', 'Rho Ophiuchi mosaic', 'wnw3x2', 1000, 616],
    ['tarantula', 'Tarantula Nebula', 'dhl60b', 620, 387],
    ['atacama', 'A sea of stars over the Atacama Desert', 'og7vvs', 635, 1000],
    ['statue', 'Statue of Liberty Nebula', 'q2zww8', 620, 349],
    ['pillars', 'Pillars of Creation', 'xbiuem', 620, 415],
    ['bluehorse', 'Blue Horse Nebula', 'cw0bjr', 620, 921],
    ['omegacen', 'Omega Centauri and dark clouds', '2zj7tc', 620, 415],
    ['ngc300', 'Southern Pinwheel Galaxy', 'was6bx', 620, 412],
    ['smc', 'Small Magellanic Cloud', '2yv9aw', 620, 407],
    ['prominence', 'Dancing prominences', '02sftd', 620, 775]
  ],
  apps: [
    ['SkyCtl', 'Runs your telescope from a Raspberry Pi and your phone.', 'https://skyctl.app/', 'skyctl'],
    ['SunLapse', 'Turns a day of stacks of the Sun, the Moon or a planet into a timelapse.', 'https://skyctl.space/sunlapse/', 'sunlapse'],
    ['SkyView', 'A map of the sky that runs in the browser.', 'https://skyctl.app/skyview/', 'skyview']
  ]
};

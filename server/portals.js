'use strict';
const fs = require('node:fs');
const path = require('node:path');
const roles = ['parent', 'tutor', 'admin', 'staff', 'accounts'];
const isPortal = value => roles.includes(value);
const cookieName = role => isPortal(role) ? 'tutehop_session_' + role : 'tutehop_session';

function mount(app) {
  const pubDir = path.join(__dirname, '../public');
  if (!fs.existsSync(path.join(pubDir, 'index.html')) || !fs.existsSync(path.join(pubDir, 'manifest.webmanifest'))) {
    app.get('/', (_req, res) => res.json({ name: 'Tutehop API', status: 'ok', clients: ['parent', 'tutor'] }));
    return;
  }
  const read = file => fs.readFileSync(path.join(pubDir, file), 'utf8');
  const template = read('index.html');
  const manifest = JSON.parse(read('manifest.webmanifest'));
  for (const role of roles) {
    const root = '/' + role + '/';
    const name = 'Tutehop ' + role[0].toUpperCase() + role.slice(1);
    const mobile = role === 'parent' || role === 'tutor';
    const icons = mobile ? manifest.icons.map(icon => ({
      ...icon, src: '/' + role + '-' + icon.sizes.split('x')[0] + '.png',
    })) : manifest.icons;
    app.get(root, (req, res) => {
      if (req.path !== root) return res.redirect(root);
      res.send(template.replace(/<title>.*?<\/title>/, '<title>' + name + ' by Eduantum</title>')
        .replace('/manifest.webmanifest', root + 'manifest.webmanifest')
        .replace('<html lang="en">', '<html lang="en" data-app="' + role + '">')
        .replaceAll('/logo-192.png', icons[0].src));
    });
    app.get(root + 'manifest.webmanifest', (_req, res) => {
      res.type('application/manifest+json').send(JSON.stringify({
        ...manifest, icons, id: root, start_url: root, scope: root, name: name + ' by Eduantum', short_name: name,
      }));
    });
  }
}
module.exports = { isPortal, cookieName, mount };

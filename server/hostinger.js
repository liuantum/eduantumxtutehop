'use strict';
const address = 'support@eduantum.online';
let id;
async function request(path, message) {
  const response = await fetch('https://api.mail.hostinger.com/api/v1/' + path, {
    method: message ? 'POST' : 'GET',
    redirect: 'error',
    signal: AbortSignal.timeout(12000),
    headers: {
      Authorization: 'Bearer ' + process.env.HOSTINGER_MAIL_API_TOKEN,
      Accept: 'application/json', 'Content-Type': 'application/json',
    },
    body: message ? JSON.stringify(message) : undefined,
  });
  if (!response.ok) throw Error('Hostinger ' + (message ? 'send' : 'account') + ' HTTP ' + response.status);
  return response;
}
async function send({ to, subject, html, text }) {
  if (!id) {
    const { data } = await (await request('me')).json();
    const boxes = data?.mailboxes;
    if (boxes?.length !== 1 || boxes[0].address !== address || !boxes[0].resourceId) {
      throw Error('Hostinger token must cover only the support mailbox');
    }
    id = encodeURIComponent(boxes[0].resourceId);
  }
  const result = await request('mailboxes/' + id + '/send', {
    to: [to], displayName: 'Tutehop by Eduantum', subject, html, text,
  });
  await result.body?.cancel();
}
module.exports = { address, send };

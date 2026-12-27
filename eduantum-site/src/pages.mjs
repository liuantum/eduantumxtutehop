import { site as co, services, steps, generalFaqs, ideas, learning } from './site.mjs';
import { arrow, phone, person, ordersCard, checksCard, enquiryCard, codeCard, chatCard, briefCard, feeCard, site, dashboard, mini } from './ui.mjs';

const btn = (href, text, cls = '') => `<a class="btn ${cls}" href="${href}">${text}${arrow}</a>`;
const link = (href, text) => `<a class="link" href="${href}">${text}</a>`;
const alt = {
  find: 'Tutehop’s Find Tutors screen, listing tutors within 3 km with ratings and fees',
  booking: 'A Tutehop booking with its class dates and start codes',
  home: 'The Tutehop tutor app, showing a new request and the next seven days',
  earn: 'The Tutehop tutor app’s earnings screen',
  progress: 'A Tutehop progress report with a homework task',
  chat: 'A chat between a parent and a tutor in Tutehop',
};
const dots = (items) => `<ul class="dots">${items.map((t) => `<li>${t}</li>`).join('')}</ul>`;
const faqs = (items) => `<div class="faqs">${items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`;
const points = (items) => `<div class="points">${items.map(([t, d]) => `<div><h3>${t}</h3><p>${d}</p></div>`).join('')}</div>`;
const head = (title, lead, { back = '', art = '', extra = '' } = {}) => `<section class="phead${art ? ' has-art' : ''}"><div class="wrap"><div class="copy">${back}<h1>${title}</h1><p class="lead">${lead}</p>${extra}</div>${art ? `<div class="pstage"><span class="sun"></span>${art}</div>` : '<span class="sun corner"></span>'}</div></section>`;
const back = (href, text) => `<a class="back" href="${href}">${text}</a>`;
const split = (h, body, cls = '') => `<section class="band ${cls}"><div class="wrap two"><h2>${h}</h2><div>${body}</div></div></section>`;

const art = {
  'app-development': `${phone('p-find', alt.find, 'l')}${phone('t-home', alt.home, 'r')}${codeCard('u1')}`,
  'web-design': `${site()}${enquiryCard('u2')}`,
  'data-analysis': `${dashboard()}`,
};
const cta = (title = 'Tell us what you’re working on', text = 'A few lines about the app, website or data question are enough to start.', href = '/contact/', label = 'Start a conversation') =>
  `<section class="cta"><div class="wrap"><div><h2>${title}</h2><p>${text}</p>${btn(href, label, 'light')}</div><div class="cta-art"><span class="sun"></span>${person('man', 760, 728, '')}${href === co.tutehop ? chatCard('u3') : briefCard('u3')}</div></div></section>`;

const tutehopPanel = `<section class="band"><div class="wrap"><div class="tute"><div class="tcopy"><img class="tlogo" src="/assets/tutehop-white.png" width="520" height="127" alt="Tutehop"><h2>Home and online tutors, booked in one app</h2><p>Our own product is live. Parents find tutors within 3 km or online, across 25 subjects and skills. Tutors run their classes and earnings from their own app.</p><div class="acts">${btn(co.tutehop, 'Visit Tutehop', 'hot')}${link('/products/tutehop/', 'See how we designed it')}</div></div><div class="tart">${phone('p-booking', alt.booking)}${person('boy', 721, 1044, 'A smiling schoolboy holding a tablet and a notebook')}${codeCard('u4')}</div></div></div></section>`;

const serviceTile = (s, i) => `<a class="stile s${i}" href="/services/${s.slug}/"><div class="stext"><h3>${s.name}</h3><p>${s.short}</p><span class="link">See what’s included</span></div><div class="sart">${art[s.slug]}</div></a>`;
const ideaCard = (x) => `<a class="idea" href="/ideas/#${x.id}"><div class="iart">${mini(x.ui)}</div><h3>${x.name}</h3><p>${x.title}</p></a>`;
const stepRow = `<ol class="steps">${steps.map((s) => `<li><h3>${s.name}</h3><p>${s.text}</p></li>`).join('')}</ol>`;

const founder = `<section class="band"><div class="wrap founder"><div class="mono" aria-hidden="true">ABM</div><div><h2>${co.founder}</h2><p class="lead">${co.founderRole} of ${co.name}</p><p>Amrutha leads Eduantum’s app and web work, and is currently building Edvitta, a tuition app for students who want extra support with school subjects.</p></div></div></section>`;

export const pages = [
  {
    path: '/', title: 'Eduantum | Apps, websites and data analysis from Bengaluru',
    description: 'Eduantum designs and builds apps, websites and dashboards for startups and businesses, and makes Tutehop, a live tutor booking app. Based in Electronic City, Bengaluru.',
    body: `<section class="hero"><div class="wrap"><div class="copy"><h1>We design and build apps, websites and dashboards.</h1><p class="lead">Eduantum helps startups and businesses turn an idea, an old website or a pile of records into something people can use.</p><div class="acts">${btn('/contact/', 'Start a project')}${link('/products/', 'See what we’ve built')}</div></div>
<div class="stage"><span class="sun"></span>${phone('p-find', alt.find, '', true)}${person('tutor', 622, 1058, 'A woman in a navy blazer holding a notebook and pen', '', true)}${ordersCard('h1')}${checksCard('h2')}${enquiryCard('h3')}</div></div></section>
<section class="band"><div class="wrap"><div class="shead"><h2>Three ways we can help</h2><p class="lead">Take one, or combine them. Many projects need an app or a website first, then a clear view of the data it collects.</p></div><div class="stiles">${services.map(serviceTile).join('')}</div></div></section>
${tutehopPanel}
<section class="band"><div class="wrap"><div class="shead"><h2>What could we build for you?</h2><p class="lead">Six ideas for everyday businesses. Open one to see what a first release could include.</p></div></div><div class="slider" tabindex="0" role="region" aria-label="Project ideas">${ideas.map(ideaCard).join('')}</div></section>
<section class="band grey"><div class="wrap"><div class="shead"><h2>You always know what happens next</h2><p class="lead">Every project moves through the same four stages, and you see the work at each one.</p></div>${stepRow}<div class="acts">${btn('/process/', 'How we work')}</div></div></section>
${split('Questions people ask first', faqs(generalFaqs) + `<div class="acts">${link('/faq/', 'Read all the answers')}</div>`)}
${cta()}`,
  },
  {
    path: '/services/', title: 'Services: apps, web design and data analysis | Eduantum',
    description: 'What Eduantum does: app development, responsive web design and business data analysis, with what each service includes.',
    body: `${head('Services for launching, improving and understanding your business', 'Get help building an app, designing a website, or turning business data into findings you can act on.')}
<section class="band first"><h2 class="sr">What we offer</h2><div class="wrap stiles">${services.map(serviceTile).join('')}</div></section>
<section class="band"><div class="wrap"><div class="shead"><h2>Not sure which one you need?</h2><p class="lead">Start from what is bothering you.</p></div><table class="pick"><thead><tr><th>If you’re saying</th><th>You probably need</th></tr></thead><tbody>${[
      ['“Customers keep calling to ask the same things.”', 'web-design'], ['“We run everything on WhatsApp and paper.”', 'app-development'], ['“We have the numbers, but nobody looks at them.”', 'data-analysis'], ['“Our website looks fine, but nobody gets in touch.”', 'web-design'], ['“I have an idea for a product and no team.”', 'app-development'],
    ].map(([q, s]) => `<tr><td>${q}</td><td><a href="/services/${s}/">${services.find((x) => x.slug === s).name}</a></td></tr>`).join('')}</tbody></table></div></section>
${split('Before you get in touch', faqs(generalFaqs), 'grey')}
${cta()}`,
  },
  ...services.map((s) => ({
    path: `/services/${s.slug}/`, section: '/services/', title: `${s.name} | Eduantum`, description: s.description,
    body: `${head(s.title, s.lead, { back: back('/services/', 'All services'), art: art[s.slug], extra: `<div class="acts">${btn(`/contact/?topic=${s.slug}`, 'Discuss your project')}</div>` })}
<section class="band"><div class="wrap"><div class="shead"><h2>What’s included</h2></div>${points(s.does)}</div></section>
<section class="band grey"><div class="wrap"><div class="shead"><h2>Projects this suits</h2><p class="lead">If yours isn’t here, describe it anyway. We’ll tell you whether we’re a good fit.</p></div><div class="suits">${s.examples.map((e) => `<div><h3>${e}</h3></div>`).join('')}</div>
<div class="ideas-in">${ideas.filter((x) => x.service === s.slug).map(ideaCard).join('')}</div></div></section>
<section class="band"><div class="wrap"><div class="shead"><h2>How it runs</h2><p class="lead">Four stages, with something to review at each one.</p></div>${stepRow}</div></section>
${split('Common questions', faqs(s.faqs), 'grey')}
<section class="band"><div class="wrap"><div class="shead"><h2>Often combined with</h2></div><div class="stiles pair">${services.map((o, i) => (o === s ? '' : serviceTile(o, i))).join('')}</div></div></section>
${cta('Tell us about your project', 'Say what you need, who it’s for and when you’d like it ready.', `/contact/?topic=${s.slug}`)}`,
  })),
  {
    path: '/products/', title: 'Our products: Tutehop and Edvitta | Eduantum',
    description: 'Eduantum’s own products: Tutehop, a live booking app for home and online tutors, and Edvitta, a tuition app in development.',
    body: `${head('We build products of our own', 'Both are about helping students get good support outside school. Working on them shows us what our clients face after launch.')}
${tutehopPanel}
<section class="band"><div class="wrap"><div class="edv"><div><span class="tag">In development</span><h2>Edvitta</h2><p>A tuition app for students who want extra help with school subjects. We’re still shaping it, and we’d like to hear from students, parents and tutors.</p><div class="acts">${btn('/products/edvitta/', 'About Edvitta')}</div></div><div class="eart"><span class="sun"></span>${person('lesson', 1142, 652, 'A tutor and a student smiling over an exercise book')}</div></div></div></section>
${cta('Have a product of your own in mind?', 'We can help you decide what the first release needs, then design and build it.')}`,
  },
  {
    path: '/products/tutehop/', section: '/products/', title: 'Designing Tutehop, our tutor booking app | Eduantum',
    description: 'How Eduantum designed Tutehop: home and online tuition for parents and tutors, with document checks, start codes, held payments and progress notes.',
    body: `<section class="thead"><div class="wrap"><div class="copy">${back('/products/', 'All products')}<img class="tlogo" src="/assets/tutehop-white.png" width="520" height="127" alt=""><h1>Tutehop puts home tuition in order</h1><p class="lead">Finding a tutor often means asking around, calling strangers and settling fees over messages. We put the whole arrangement in one place.</p><div class="acts">${btn(co.tutehop, 'Visit Tutehop', 'hot')}</div></div><div class="tart">${phone('p-find', alt.find, '', true)}${person('boy', 721, 1044, 'A smiling schoolboy holding a tablet and a notebook', '', true)}${codeCard('u4')}</div></div></section>
<section class="facts"><div class="wrap"><div><b>25</b><p>subjects and skills, from maths to Bharatanatyam</p></div><div><b>3 km</b><p>search radius for classes at home</p></div><div><b>2</b><p>separate apps, one for parents and one for tutors</p></div></div></section>
${[
      ['Trust before the first class', 'A parent is letting someone into their home. So a person on the Tutehop team reviews each tutor’s documents, and the tutor cannot appear in search until they are approved.', ['Identity documents and a photo are required', 'Ratings come from real bookings', 'A tutor sees only the area until they accept'], phone('p-find', alt.find), ''],
      ['A code that starts the class', 'Every home class has its own 4-digit code. Only the parent can see it, and the tutor needs it to begin, so a class can’t be started from somewhere else.', ['A new code for each class', 'Dates and times together in one booking', 'An SOS option in both apps'], phone('p-booking', alt.booking) + codeCard('u5'), 'flip'],
      ['Money that follows the teaching', 'Fees are held when a parent books, then released to the tutor one class at a time. If plans change, the fees for the remaining classes go back to the parent’s wallet.', ['The full price is shown before booking', 'Tutors see each week’s earnings', 'Wallet history for every payment'], phone('t-earnings', alt.earn) + feeCard('u5'), ''],
      ['Learning you can follow', 'After a class, tutors write what was covered and set homework. Parents see both next to the booking, and can chat without sharing a phone number.', ['Progress notes with an understanding score', 'Homework with due dates', 'Chat kept inside the app'], phone('p-progress', alt.progress) + chatCard('u5'), 'flip'],
    ].map(([h, p, l, a, c]) => `<section class="band story ${c}"><div class="wrap"><div><h2>${h}</h2><p class="lead">${p}</p>${dots(l)}</div><div class="sframe">${a}</div></div></section>`).join('')}
${split('How it’s built', `<p class="lead">The parent and tutor apps are made with Flutter. They share one Node.js service with separate workspaces for administration, support and accounts. A PostgreSQL database handles the bookings and the nearby search.</p><p class="note">App screens show sample names, codes and prices.</p>`, 'grey')}
${cta('Need something similar?', 'Booking, payments, chat and admin tools come up in many businesses. Tell us about yours.', '/contact/?topic=app-development')}`,
  },
  {
    path: '/products/edvitta/', section: '/products/', title: 'Edvitta, a tuition app in development | Eduantum',
    description: 'Edvitta is Eduantum’s tuition app for students who want extra help with school subjects. It is in development, and feedback is welcome.',
    body: `${head('Edvitta is a clearer starting point for tuition', 'A tuition app for students who want extra help with school subjects. It’s in development at Eduantum.', { back: back('/products/', 'All products'), art: person('lesson', 1142, 652, 'A tutor and a student smiling over an exercise book', 'wide', true), extra: `<div class="acts">${btn('/contact/?topic=edvitta', 'Share your feedback')}</div>` })}
${split('Why we’re making it', `<p class="lead">Finding the right support is hard when a student isn’t sure where to start. Edvitta is our effort to make tuition easier to explore.</p><p>Our founder, ${co.founder}, is leading the project.</p>`)}
<section class="band grey"><div class="wrap"><div class="shead"><h2>Help us get it right</h2><p class="lead">If one of these is you, your answer will shape what we build.</p></div>${points([
      ['Students', 'Which subject do you find hardest to get help with, and what do you do now when you’re stuck?'],
      ['Parents', 'How did you choose your child’s last tuition class, and what do you wish you had known first?'],
      ['Tutors', 'What do new students usually need before regular lessons can begin?'],
    ])}<div class="acts">${btn('/contact/?topic=edvitta', 'Answer by email')}</div></div></section>
${split('Need a tutor today?', `<p class="lead">Tutehop, our tutor booking app, is already live for home and online classes.</p><div class="acts">${btn(co.tutehop, 'Visit Tutehop')}</div>`)}`,
  },
  {
    path: '/ideas/', title: 'Project ideas for everyday businesses | Eduantum',
    description: 'Six ideas for apps, websites and dashboards: a clinic, shop, coaching centre, restaurant, interior studio and service team.',
    body: `${head('What could we build for you?', 'Six ideas for everyday businesses, each small enough for a first release. They’re examples to start a conversation, not client projects.')}
<section class="band first"><div class="wrap ideal">${ideas.map((x) => `<article id="${x.id}"><div class="iart">${mini(x.ui)}</div><div class="itext"><p class="who">${x.name}</p><h2>${x.title}</h2><p>${x.text}</p>${dots(x.parts)}${link(`/contact/?topic=${x.service}`, 'Talk about something like this')}</div></article>`).join('')}</div></section>
${cta('Is your business not here?', 'Tell us what takes up too much of your day. That is often the best place to begin.')}`,
  },
  {
    path: '/process/', title: 'How we work, from scope to launch | Eduantum',
    description: 'The four stages of an Eduantum project: define the scope, design the experience, build and check, and prepare for launch.',
    body: `${head('How we work, from first message to launch', 'Four stages. At each one you know what we need from you, what we’re doing, and what you’ll have at the end.')}
<section class="band first"><div class="wrap"><ol class="stages">${steps.map((s) => `<li><div><h2>${s.name}</h2><p class="lead">${s.text}</p></div><dl><div><dt>Your part</dt><dd>${s.you}</dd></div><div><dt>Our part</dt><dd>${s.we}</dd></div><div class="get"><dt>What you’ll have</dt><dd>${s.get}</dd></div></dl></li>`).join('')}</ol></div></section>
<section class="band grey"><div class="wrap two"><div><h2>What we check before launch</h2><p class="lead" style="margin-top:20px">Small faults cost trust, so we look for them before your customers do.</p></div>${points([
      ['On a phone', 'Every page and main task is tried on small screens, where many visitors will be.'],
      ['Without a mouse', 'Menus, forms and buttons work with a keyboard, and text is easy to read against its background.'],
      ['With real entries', 'Forms and searches are tried with the messy details real people type.'],
      ['Around your email', 'Domain changes are planned so your business email keeps working.'],
    ])}</div></section>
${split('Questions about working together', faqs(generalFaqs))}
${cta()}`,
  },
  {
    path: '/about/', title: 'About Eduantum | Technology startup in Bengaluru',
    description: 'Eduantum Technologies is a startup in Electronic City, Bengaluru, led by CEO and founder Amrutha Bindu M.',
    body: `${head('A small company that builds for clients and for itself', 'Eduantum Technologies is a startup in Electronic City, Bengaluru. We make apps, websites and data tools for businesses, and education products of our own.')}
${split('What we actually do', `<p class="lead">For an app, we map the main tasks, plan a first release, and design how people move through it. For a website, we organise the content around what visitors need to find, understand or do.</p><p>For data analysis, we start with the decision you need to make. We then review the data, look for patterns, and explain what the results support in a report or dashboard.</p><p>We also work on our own ideas. <a href="/products/tutehop/">Tutehop</a>, our tutor booking app, is live, and <a href="/products/edvitta/">Edvitta</a> is in development.</p>`)}
<section class="band grey"><div class="wrap"><div class="shead"><h2>What guides our work</h2></div>${points([
      ['Start with the user', 'Identify who will use the app or website and what they need to do first. That gives the project a clear purpose.'],
      ['Keep the first release focused', 'Decide which features or pages are essential for launch, and which can wait until you have feedback.'],
      ['Make it easy to use', 'Use clear navigation and readable layouts, and check key actions on phones and desktops.'],
      ['Say what the evidence supports', 'When the data or the feedback is thin, say so, rather than presenting a guess as a finding.'],
    ])}</div></section>
${founder}
<section class="band"><div class="wrap"><div class="where"><div><h2>Where to find us</h2><address>${co.address.join('<br>')}</address></div><div class="acts">${btn('https://www.google.com/maps/search/?api=1&query=Pragathi+Nagar+Chikkathogur+Main+Road+Electronic+City+Bengaluru+560100', 'Open in Google Maps')}${link('/contact/', 'Contact us')}</div></div></div></section>
${cta()}`,
  },
  {
    path: '/learning/', title: 'Free learning plans | Eduantum',
    description: 'Sample learning plans in Python with AI, web development, HR, aptitude and digital marketing, with topics and estimated weeks.',
    body: `${head('Plan what to learn next', 'Five sample syllabuses to help you compare subjects and organise your own study time. They’re free, and there’s nothing to sign up for.')}
<section class="band first"><div class="wrap"><table class="plans"><thead><tr><th>Subject</th><th>Topics, in order</th><th>Estimated time</th></tr></thead><tbody>${learning.map(([n, w, t]) => `<tr><th scope="row">${n}</th><td><ul>${t.map((x) => `<li>${x}</li>`).join('')}</ul></td><td>${w} weeks<span class="wk" style="width:${(w / 8) * 100}%"></span></td></tr>`).join('')}</tbody></table></div></section>
<section class="band grey"><div class="wrap"><div class="shead"><h2>How to use a plan</h2></div>${points([
      ['Choose a subject', 'Start with the one that matches the skill you want to learn.'],
      ['Review the topics', 'Pick a starting point based on what you already know and what you want to practise next.'],
      ['Set a pace', 'Use the estimated weeks as a guide, and adapt them to your schedule.'],
    ])}</div></section>
<section class="band"><div class="wrap two"><div><h2>Try a first lesson: Python variables</h2><p class="lead" style="margin-top:20px">The line <code>x = 5</code> gives the number 5 the name x. Change the value to text and check how its type changes.</p></div><pre tabindex="0" aria-label="Python example"><code>x = 5
print(type(x))   # &lt;class 'int'&gt;

x = "hello"
print(type(x))   # &lt;class 'str'&gt;</code></pre></div></section>
${cta('Would a tutor help?', 'Tutehop lists tutors for home and online classes, from school subjects to coding and music.', co.tutehop, 'Visit Tutehop')}`,
  },
  {
    path: '/faq/', title: 'Questions and answers | Eduantum',
    description: 'Answers about starting a project with Eduantum, app development, web design and data analysis.',
    body: `${head('Questions and answers', 'If yours isn’t here, email us and a person will reply.')}
${split('Starting a project', faqs(generalFaqs))}
${services.map((s, i) => split(s.name, faqs(s.faqs), i % 2 ? '' : 'grey')).join('')}
${cta()}`,
  },
  {
    path: '/contact/', title: 'Contact Eduantum | Start a project',
    description: 'Contact Eduantum in Electronic City, Bengaluru, about an app, a website, data analysis, Tutehop or Edvitta.',
    body: `${head('Let’s talk about your project', 'Answer a few questions and we’ll turn them into an email you can check and send.')}
<section class="band first"><div class="wrap contact"><form id="enquiry" data-to="${co.email}" action="mailto:${co.email}" method="post" enctype="text/plain">
<fieldset><legend>What is it about?</legend><div class="chips">${[...services.map((s) => [s.slug, s.name]), ['edvitta', 'Edvitta'], ['other', 'Something else']].map(([v, t], i) => `<label><input type="radio" name="topic" value="${v}" data-label="${t}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div></fieldset>
<fieldset><legend>Where are you now?</legend><div class="chips">${['Just an idea', 'Improving something we have', 'Ready to start'].map((t, i) => `<label><input type="radio" name="stage" value="${t}"${i ? '' : ' checked'}><span>${t}</span></label>`).join('')}</div></fieldset>
<label class="field" for="message">What would you like to do, and who is it for?<textarea id="message" name="message" required></textarea></label>
<div class="pairf"><label class="field" for="fullname">Your name<input id="fullname" name="fullname" autocomplete="name" required></label><label class="field" for="launch">Hoped-for date (optional)<input id="launch" name="launch" placeholder="For example, March 2027"></label></div>
<div><button class="btn" type="submit">Write the email${arrow}</button><p class="note">This opens your own email app with the message filled in. Nothing is sent until you send it.</p></div><div id="status" class="status" role="status"></div></form>
<aside><div><h2>Email</h2><p><a class="mail" href="mailto:${co.email}">${co.email}</a></p></div><div><h2>Office</h2><address>${co.address.join('<br>')}</address></div><div><h2>Using Tutehop?</h2><p>For help with a booking, class or payment, use Help and SOS inside the app so the team can see your account.</p>${link(co.tutehop, 'Go to Tutehop')}</div></aside></div></section>`,
  },
  {
    path: '/privacy/', title: 'Privacy | Eduantum', description: 'How the Eduantum website handles your information.',
    body: `${head('Privacy', `This page covers eduantum.online. Last updated ${co.updated}.`)}
<section class="band first"><div class="wrap prose"><h2>What this website collects</h2><p>You can read every page without an account. The site’s own code sets no cookies and uses no advertising or analytics trackers. Like most websites, the hosting provider may keep technical logs, such as IP addresses and requested pages, to run and protect the service.</p>
<h2>When you contact us</h2><p>The enquiry form opens a message in your own email app. The website does not send or store what you type. If you send the email, we receive your address and whatever you include, and we use it to reply to you and discuss your request.</p>
<h2>Files and business data</h2><p>Please don’t send confidential files or customer records with a first enquiry. If a project needs them, we will agree how they are shared first.</p>
<h2>Tutehop</h2><p>Tutehop is a separate service with its own accounts and its own <a href="${co.tutehop}">website and policies</a>. This page does not cover it.</p>
<h2>Your requests</h2><p>To ask what we hold from your emails, or to have it corrected or deleted, write to <a href="mailto:${co.email}">${co.email}</a>.</p></div></section>`,
  },
  {
    path: '/terms/', title: 'Website terms | Eduantum', description: 'Terms for using the Eduantum website.',
    body: `${head('Website terms', `These terms cover your use of eduantum.online. Last updated ${co.updated}.`)}
<section class="band first"><div class="wrap prose"><h2>Information on this site</h2><p>The pages describe our services and products in general terms. They are not a quotation or an offer. The scope, price and timing of a project are set out in a separate written agreement.</p>
<h2>Pictures and examples</h2><p>The people in our photos are illustrative and are not our staff or clients. Interface examples use sample names and figures. The projects on the Ideas page are examples of what could be built.</p>
<h2>Learning plans</h2><p>The learning plans are samples for self-study. They are not an accredited course and lead to no certificate.</p>
<h2>Our content</h2><p>The Eduantum and Tutehop names, logos, text and designs belong to ${co.name} unless stated otherwise. You are welcome to link to any page.</p>
<h2>Other websites</h2><p>Some links lead to other services, including Tutehop, which has its own terms.</p>
<h2>Questions</h2><p>Write to <a href="mailto:${co.email}">${co.email}</a>.</p></div></section>`,
  },
  {
    path: '/404.html', title: 'Page not found | Eduantum', description: 'This page could not be found.', noindex: true,
    body: head('We can’t find that page', 'It may have moved when we rebuilt the site.', { extra: `<div class="acts">${btn('/', 'Go to the homepage')}${link('/contact/', 'Contact us')}</div>` }),
  },
];

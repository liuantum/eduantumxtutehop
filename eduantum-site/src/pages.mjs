import { site, services, steps, generalFaqs, learning } from './site.mjs';
import { bigE, phone, webArt, dataArt } from './art.mjs';

const tutorsAlt = 'Tutehop’s Find Tutors screen, listing tutors with their subjects and hourly fee';
const bookAlt = 'Tutehop’s booking screen, with child, subject, plan, date and time';
const mail = `<a class="mail" href="mailto:${site.email}">${site.email}</a>`;
const address = site.address.join('<br>');
const link = (href, text) => `<a class="link" href="${href}">${text}</a>`;
const btn = (href, text) => `<a class="btn" href="${href}">${text}</a>`;

const pics = {
  'app-development': `<div class="pic t">${phone('app-find-tutors', tutorsAlt)}</div>`,
  'web-design': `<div class="pic m">${webArt}</div>`,
  'data-analysis': `<div class="pic g">${dataArt}</div>`,
};

const head = (title, lead, extra = '') => `<section class="dark page-head"><div class="wrap">${bigE}${extra}<h1>${title}</h1><p class="lead">${lead}</p></div></section>`;
const rows = (items) => `<div class="rows">${items.map(([t, d]) => `<div><h3>${t}</h3><p class="soft">${d}</p></div>`).join('')}</div>`;
const faqs = (items) => items.map(([q, a]) => `<details><summary>${q}</summary><p>${a}</p></details>`).join('');
const stepList = `<ol class="steps" role="list" style="padding:0;margin:0;list-style:none">${steps.map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>`;
const cta = (title = 'What are you working on?', text = 'Tell us about the app, website or data question you’d like help with.', href = '/contact/', label = 'Start a conversation') =>
  `<section class="mint band"><div class="wrap cta"><div><h2>${title}</h2><p>${text}</p></div>${btn(href, label)}</div></section>`;

const tutehopFacts = [
  'Parents find tutors within 3 km for home classes, or any tutor for online classes.',
  'Tutors submit identity documents, and appear in search only after our team approves them.',
  'Class fees are held in the wallet and released to the tutor as sessions are completed.',
];

const founder = (link2) => `<div class="founder"><div class="mono" aria-hidden="true">ABM</div><div><h2>${site.founder}</h2><p class="lead" style="margin-top:8px">${site.founderRole} of ${site.name}</p><p style="margin-top:16px;max-width:40em">Amrutha leads Eduantum’s app and web work, and is currently building Edvitta, a tuition app for students who want extra support with school subjects.</p>${link2}</div></div>`;

export const pages = [
  {
    path: '/',
    title: 'Eduantum Technologies | Apps, websites and data analysis',
    description: 'Eduantum Technologies is a startup in Electronic City, Bengaluru. We build apps, design websites and analyse business data, and we make Tutehop, a tutor booking app.',
    body: `
<section class="dark hero"><div class="wrap">
  <div class="copy"><h1>Apps, websites and data work, built for people to use.</h1>
  <p class="lead">Eduantum Technologies helps startups and businesses launch useful apps, design clear websites and make better decisions with their data. We build products of our own too.</p>
  <div class="acts">${btn('/contact/', 'Discuss your project')}${link('/services/', 'See our services')}</div><p class="credit soft">Shown here: Tutehop, our own app, with sample tutors.</p></div>
  <div class="stage">${bigE}${phone('app-find-tutors', tutorsAlt, 'a', true)}${phone('app-book-class', bookAlt, 'b', true)}</div>
</div></section>

<section class="band"><div class="wrap">
  <div class="head"><h2>How we can help</h2>${link('/services/', 'Compare all services')}</div>
  <div class="trio">${services.map((s) => `<a href="/services/${s.slug}/">${pics[s.slug]}<h3>${s.name}</h3><p>${s.short}</p><span class="link">More about ${s.name.toLowerCase()}</span></a>`).join('')}</div>
</div></section>

<section class="navy bleed">
  <img src="/assets/tutehop-lesson.webp" width="1400" height="933" alt="A tutor and a student smiling over an exercise book at home" loading="lazy">
  <div class="in"><img src="/assets/tutehop-light.webp" width="640" height="156" alt="Tutehop" loading="lazy">
  <h2>Our tutor booking app is live.</h2><p class="lead">Tutehop helps parents find and book a tutor nearby, for school subjects, music, dance, drawing, coding and more.</p>
  <ul class="facts">${tutehopFacts.map((f) => `<li>${f}</li>`).join('')}</ul>
  <div class="acts">${btn(site.tutehop, 'Visit Tutehop')}${link('/products/tutehop/', 'How we built it')}</div></div>
</section>

<section class="band"><div class="wrap"><div class="head"><h2>How a project runs</h2></div>${stepList}</div></section>

<section class="pale band"><div class="wrap">${founder(link('/about/', 'About Eduantum'))}</div></section>
${cta()}`,
  },
  {
    path: '/services/',
    title: 'App, web and data services | Eduantum Technologies',
    description: 'Explore Eduantum’s app development, responsive web design and data analysis services, and how a project runs.',
    body: `${head('App, web and data services', 'Get help building an app, designing a website, or turning business data into findings you can act on.')}
<section class="band"><div class="wrap">${services.map((s) => `<article class="svc" id="${s.slug}">${pics[s.slug]}<div><h2>${s.name}</h2><p class="lead">${s.short}</p><ul class="facts">${s.examples.map((e) => `<li>${e}</li>`).join('')}</ul><div style="margin-top:16px">${link(`/services/${s.slug}/`, `More about ${s.name.toLowerCase()}`)}</div></div></article>`).join('')}</div></section>
<section class="pale band"><div class="wrap"><div class="head"><h2>How we work</h2></div>${stepList}</div></section>
<section class="band"><div class="wrap split top-al"><div><h2>Before you get in touch</h2><p class="lead">A short description is enough to start. You don’t need a finished brief.</p></div><div>${faqs(generalFaqs)}</div></div></section>
${cta()}`,
  },
  ...services.map((s, i) => ({
    path: `/services/${s.slug}/`,
    section: '/services/',
    title: `${s.name} | Eduantum Technologies`,
    description: s.description,
    body: `${head(s.title, s.lead, `<a class="crumb" href="/services/">All services</a>`)}
<section class="band"><div class="wrap"><div class="head"><h2>What the work includes</h2></div>${rows(s.does)}</div></section>
<section class="pale band"><div class="wrap split">${pics[s.slug]}<div><h2>Projects this suits</h2><ul class="facts">${s.examples.map((e) => `<li>${e}</li>`).join('')}</ul><p class="soft" style="margin-top:26px">If yours isn’t listed, describe it anyway. We’ll tell you whether we’re a good fit.</p></div></div></section>
<section class="band"><div class="wrap split top-al"><h2>Common questions</h2><div>${faqs(s.faqs)}</div></div></section>
<section class="pale band"><div class="wrap split top-al"><h2>Other services</h2><div class="rows">${services.filter((_, j) => j !== i).map((o) => `<div style="grid-template-columns:1fr"><h3><a href="/services/${o.slug}/">${o.name}</a></h3><p class="soft">${o.short}</p></div>`).join('')}</div></div></section>
${cta('Tell us about your project', 'Say what you need, who it’s for and when you’d like it ready.', `/contact/?topic=${s.slug}`)}`,
  })),
  {
    path: '/products/',
    title: 'Our products: Tutehop and Edvitta | Eduantum Technologies',
    description: 'Eduantum’s own products: Tutehop, a live tutor booking app for parents and tutors, and Edvitta, a tuition app in development.',
    body: `${head('We build our own products too', 'Both of them are about making it easier for students to get good support outside school.')}
<section class="navy band"><div class="wrap split"><div><img src="/assets/tutehop-light.webp" width="640" height="156" alt="Tutehop" style="width:210px;margin-bottom:32px"><h2>Book a tutor nearby</h2><p class="lead">Tutehop is live on the web, with separate apps for parents and tutors.</p><ul class="facts">${tutehopFacts.map((f) => `<li>${f}</li>`).join('')}</ul><div class="acts">${btn(site.tutehop, 'Visit Tutehop')}${link('/products/tutehop/', 'Read the product story')}</div></div>
<div><div class="shots">${phone('app-find-tutors', tutorsAlt)}${phone('app-book-class', bookAlt)}</div><p class="note soft">Tutehop screens, shown with sample tutors.</p></div></div></section>
<section class="band" id="edvitta"><div class="wrap split top-al"><div><span class="tag">In development</span><h2>Edvitta</h2><p class="lead">A tuition app for students who want extra help with school subjects.</p></div><div><p>Finding the right support can be difficult when students are unsure where to start. Edvitta is our effort to make tuition easier to explore.</p><p>Eduantum’s founder, ${site.founder}, is leading the project. If you’re a student, parent or tutor with feedback about finding tuition, we’d like to hear from you.</p><div class="acts">${btn('/contact/?topic=edvitta', 'Share your feedback')}</div></div></div></section>
${cta('Have a product of your own in mind?', 'We can help you decide what the first release needs, then design and build it.')}`,
  },
  {
    path: '/products/tutehop/',
    section: '/products/',
    title: 'Tutehop, our tutor booking app | Eduantum Technologies',
    description: 'How Eduantum designed Tutehop: a booking app for home and online tuition, with tools for parents, tutors and the team behind it.',
    body: `<section class="navy band"><div class="wrap split"><div><a class="crumb" href="/products/">All products</a><h1 style="font-size:clamp(2.3rem,4.6vw,3.7rem)">Tutehop brings home and online tuition into one app.</h1><p class="lead" style="margin-top:22px">Parents choose a tutor, pick the days and pay from a wallet. Tutors manage requests, classes and earnings.</p><div class="acts">${btn(site.tutehop, 'Visit Tutehop')}</div></div>
<div><div class="shots">${phone('app-find-tutors', tutorsAlt, '', true)}${phone('app-book-class', bookAlt, '', true)}</div><p class="note soft">Tutehop screens, shown with sample tutors.</p></div></div></section>
<section class="band"><div class="wrap split top-al"><h2>The problem we started with</h2><div><p class="lead">Finding a tutor often means asking around, calling strangers and agreeing fees and timings over messages.</p><p>Parents want to know who is coming to their home and what they have paid for. Tutors want steady classes and to be paid for the ones they teach. Tutehop puts both sides of that arrangement in one place.</p></div></div></section>
<section class="pale band"><div class="wrap"><div class="head"><h2>What we designed for each person</h2></div>${rows([
      ['Parents', 'Search by subject, within 3 km for home classes or anywhere for online ones. Book a single session, daily classes or chosen weekdays, and see the price before paying.'],
      ['Tutors', 'Set subjects, fees and home or online teaching. Accept or decline requests, keep track of upcoming classes, and follow earnings in the wallet.'],
      ['The Tutehop team', 'Separate workspaces for administration, support and accounts, so each person sees only what their work needs.'],
    ])}</div></section>
<section class="band"><div class="wrap"><div class="head"><h2>Decisions behind the product</h2></div>${rows([
      ['Documents before listings', 'Tutors upload identity documents, and our team reviews them. Until they are approved, a tutor cannot appear in search.'],
      ['Money held until the class happens', 'A booking’s fee is held when the parent pays, then released to the tutor session by session.'],
      ['Conversations inside the app', 'Parents and tutors talk through in-app chat, so nobody has to share a personal phone number to arrange a class.'],
      ['More than school subjects', 'Maths and science sit alongside drawing, singing, dance, music, chess, yoga and coding.'],
    ])}</div></section>
<section class="pale band"><div class="wrap split top-al"><h2>How it’s built</h2><div><p>The parent and tutor apps are made with Flutter. They share one Node.js service with the team’s workspaces, backed by a PostgreSQL database that handles the nearby search.</p><p>One set of screens and one source of data means a change reaches everyone at the same time.</p></div></div></section>
${cta('Need something similar?', 'Booking, payments, chat and admin tools come up in many businesses. Tell us about yours.', '/contact/?topic=app-development')}`,
  },
  {
    path: '/about/',
    title: 'About Eduantum Technologies',
    description: 'Eduantum Technologies is a technology startup in Electronic City, Bengaluru, led by CEO and founder Amrutha Bindu M.',
    body: `${head('A small technology company in Electronic City', 'We build apps, design websites and analyse data for startups and businesses, and we develop our own education products.')}
<section class="band"><div class="wrap split top-al"><h2>From a business idea to a usable product</h2><div><p>For an app, that means mapping the main tasks, planning a first release, and designing how people move through it. For a website, it means organising the content around what visitors need to find, understand or do.</p><p>For data analysis, we start with the decision you need to make. We then review the available data, look for patterns, and explain what the results support in a report or dashboard.</p><p>We also work on our own ideas. <a href="/products/tutehop/">Tutehop</a>, our tutor booking app, is live, and <a href="/products/#edvitta">Edvitta</a> is in development. Running a product ourselves keeps us close to the questions our clients face after launch.</p></div></div></section>
<section class="pale band"><div class="wrap"><div class="head"><h2>What guides our work</h2></div>${rows([
      ['Start with the user', 'Identify who will use the app or website and what they need to do first. That gives the project a clear purpose.'],
      ['Keep the first release focused', 'Decide which features or pages are essential for launch, and which can wait until you have feedback.'],
      ['Make it easy to use', 'Use clear navigation and readable layouts, and check key actions on phones and desktops.'],
      ['Say what the evidence supports', 'When the data or the feedback is thin, we tell you, rather than presenting a guess as a finding.'],
    ])}</div></section>
<section class="band"><div class="wrap">${founder(link('/products/#edvitta', 'About Edvitta'))}</div></section>
<section class="dark band"><div class="wrap split top-al"><h2>Where to find us</h2><div><address class="lead">${address}</address><div class="acts">${btn('https://www.google.com/maps/search/?api=1&query=Pragathi+Nagar+Chikkathogur+Main+Road+Electronic+City+Bengaluru+560100', 'Open in Google Maps')}${link('/contact/', 'Contact us')}</div></div></div></section>
${cta()}`,
  },
  {
    path: '/learning/',
    title: 'Free learning plans | Eduantum Technologies',
    description: 'Sample learning plans in Python with AI, web development, HR, aptitude and digital marketing, with topics and estimated weeks.',
    body: `${head('Plan what to learn next', 'Five sample syllabuses to help you compare subjects and organise your own study time. They are free to use, and there is nothing to sign up for.')}
<section class="band"><div class="wrap"><table class="plans"><thead><tr><th>Subject</th><th>Topics, in order</th><th>Estimated time</th></tr></thead><tbody>${learning.map(([n, w, t]) => `<tr><th scope="row">${n}</th><td><ul>${t.map((x) => `<li>${x}</li>`).join('')}</ul></td><td>${w} weeks<span class="wk" style="width:${(w / 8) * 100}%"></span></td></tr>`).join('')}</tbody></table></div></section>
<section class="pale band"><div class="wrap"><div class="head"><h2>How to use a plan</h2></div>${rows([
      ['Choose a subject', 'Start with the one that matches the skill you want to learn.'],
      ['Review the topics', 'Pick a starting point based on what you already know and what you want to practise next.'],
      ['Set a pace', 'Use the estimated weeks as a guide, and adapt them to your schedule.'],
    ])}</div></section>
<section class="band"><div class="wrap split"><div><h2>Try a first lesson: Python variables</h2><p class="lead">The line <code>x = 5</code> gives the number 5 the name x. Change the value to text and check how its type changes.</p></div><pre tabindex="0" aria-label="Python example"><code>x = 5
print(type(x))   # &lt;class 'int'&gt;

x = "hello"
print(type(x))   # &lt;class 'str'&gt;</code></pre></div></section>
${cta('Looking for a tutor instead?', 'Tutehop lists tutors for home and online classes, from school subjects to coding and music.', site.tutehop, 'Visit Tutehop')}`,
  },
  {
    path: '/contact/',
    title: 'Contact Eduantum Technologies',
    description: 'Contact Eduantum Technologies in Electronic City, Bengaluru, about app development, web design, data analysis, Tutehop or Edvitta.',
    body: `${head('Let’s talk about your project', 'Tell us what you’re building, who it’s for, and when you’d like to launch. A few lines are enough.')}
<section class="band"><div class="wrap split top-al"><form id="enquiry" data-to="${site.email}" action="mailto:${site.email}" method="post" enctype="text/plain">
<label for="fullname">Your name<input id="fullname" name="fullname" autocomplete="name" required></label>
<div class="two"><label for="topic">What is it about?<select id="topic" name="topic">${services.map((s) => `<option value="${s.slug}">${s.name}</option>`).join('')}<option value="edvitta">Edvitta feedback</option><option value="other">Something else</option></select></label>
<label for="launch">Hoped-for date (optional)<input id="launch" name="launch" placeholder="For example, March 2027"></label></div>
<label for="message">Your message<textarea id="message" name="message" required></textarea></label>
<div><button class="btn" type="submit">Write the email</button><p class="soft" style="margin-top:14px">This opens your own email app with the message filled in, so you can check it before sending.</p></div>
<div id="status" class="status" role="status"></div></form>
<div class="side"><h2>Email us directly</h2><p>${mail}</p><h2>Visit</h2><address>${address}</address><h2>Using Tutehop?</h2><p>For help with a booking, class or payment, use the help section inside the Tutehop app so the team can see your account.</p>${link(site.tutehop, 'Go to Tutehop')}</div></div></section>`,
  },
  {
    path: '/privacy/',
    title: 'Privacy | Eduantum Technologies',
    description: 'How this website handles your information.',
    body: `${head('Privacy', `This page covers eduantum.online. Last updated ${site.updated}.`)}
<section class="band"><div class="wrap"><div class="prose"><h2 style="margin-top:0">What this website collects</h2><p>You can read every page without an account. The site sets no cookies and uses no advertising or analytics trackers. Like most websites, the hosting provider may keep technical logs, such as IP addresses and requested pages, to run and protect the service.</p>
<h2>When you contact us</h2><p>The enquiry form opens a message in your own email app. The website does not send or store what you type. If you send the email, we receive your address and whatever you include, and we use it to reply to you and discuss your request.</p>
<h2>Files and business data</h2><p>Please don’t send confidential files or customer records with a first enquiry. If a project needs them, we will agree how they are shared first.</p>
<h2>Tutehop</h2><p>Tutehop is a separate service with its own accounts and data. This page does not cover it. See <a href="${site.tutehop}">tutehop.eduantum.online</a>.</p>
<h2>Your requests</h2><p>To ask what we hold from your emails, or to have it corrected or deleted, write to <a href="mailto:${site.email}">${site.email}</a>.</p></div></div></section>`,
  },
  {
    path: '/terms/',
    title: 'Website terms | Eduantum Technologies',
    description: 'Terms for using the Eduantum Technologies website.',
    body: `${head('Website terms', `These terms cover your use of eduantum.online. Last updated ${site.updated}.`)}
<section class="band"><div class="wrap"><div class="prose"><h2 style="margin-top:0">Information on this site</h2><p>The pages describe our services and products in general terms. They are not a quotation or an offer. The scope, price and timing of a project are set out in a separate written agreement.</p>
<h2>Learning plans</h2><p>The learning plans are samples for self-study. They are not an accredited course and lead to no certificate.</p>
<h2>Our content</h2><p>The Eduantum and Tutehop names, logos, text and designs belong to ${site.name} unless stated otherwise. You are welcome to link to any page.</p>
<h2>Other websites</h2><p>Some links lead to other services, including Tutehop, which has its own terms.</p>
<h2>Questions</h2><p>Write to <a href="mailto:${site.email}">${site.email}</a>.</p></div></div></section>`,
  },
  {
    path: '/404.html',
    title: 'Page not found | Eduantum Technologies',
    description: 'This page could not be found.',
    noindex: true,
    body: `<section class="dark page-head"><div class="wrap">${bigE}<h1>We can’t find that page</h1><p class="lead">It may have moved when we rebuilt the site.</p><div class="acts">${btn('/', 'Go to the homepage')}${link('/contact/', 'Contact us')}</div></div></section>`,
  },
];

// Company facts used across the site. Change them here and rebuild.
export const site = {
  origin: 'https://eduantum.online',
  name: 'Eduantum Technologies',
  email: 'support@eduantum.online',
  address: ['6, Pragathi Nagar', 'Chikkathogur Main Road, Hosa Road', 'Electronic City, Bengaluru 560100'],
  founder: 'Amrutha Bindu M',
  founderRole: 'CEO and Founder',
  tutehop: 'https://tutehop.eduantum.online',
  year: 2026,
  updated: '27 December 2026',
};

export const nav = [
  ['/services/', 'Services'],
  ['/products/', 'Products'],
  ['/ideas/', 'Ideas'],
  ['/process/', 'How we work'],
  ['/about/', 'About'],
];

// Addresses from the previous website that must keep working.
export const redirects = {
  '/work/': '/products/',
  '/domains/': '/learning/',
  '/how-it-works/': '/learning/',
};

export const services = [
  {
    slug: 'app-development',
    name: 'App development',
    short: 'Turn an idea into an app people can use. We define the first release with you, design the screens and build the core features.',
    title: 'From an idea to a first release people can use.',
    lead: 'We help founders and businesses decide what an app should do first, design how people move through it, and build it for launch.',
    description: 'App development for startups and businesses: product scoping, app flows, interactive prototypes, development and launch preparation.',
    does: [
      ['Product scoping', 'We list the people who will use the app, the tasks they need to finish, and the smallest set of features that makes the first release useful.'],
      ['App flows and prototypes', 'You review clickable screens before development starts, while changes are still quick to make.'],
      ['Development', 'We build the agreed features, including the accounts, data and admin screens that sit behind them.'],
      ['Launch preparation', 'We test the main tasks on different phones and screen sizes, fix what we find, and prepare the release.'],
    ],
    examples: ['The first version of a startup product', 'A customer-facing mobile app', 'A tool that simplifies a recurring task'],
    faqs: [
      ['Do I need a full specification?', 'No. Describe the problem and the people you want to help. Working out what the first version includes is part of the project.'],
      ['Can you improve an app I already have?', 'Yes. Send us a link or a few screenshots and tell us which part is not working for your users.'],
      ['Can the app grow after launch?', 'That is why we keep the first release focused. Features left for later are written down, so you can choose the next ones once people have used the app.'],
    ],
  },
  {
    slug: 'web-design',
    name: 'Web design',
    short: 'Give your business a clear, credible home online, with a responsive website that helps visitors find information and get in touch.',
    title: 'A website your customers can find their way around.',
    lead: 'We plan the pages, write the structure, design the look and build a site that reads well on a phone and a desktop.',
    description: 'Responsive website design and development: site structure, content planning, visual design, accessibility and launch checks.',
    does: [
      ['Site structure', 'We work out what each visitor is looking for and arrange the pages so they reach it in as few steps as possible.'],
      ['Content planning', 'We help decide what each page needs to say, what to cut, and which photos or details you still need to collect.'],
      ['Visual design and build', 'The design is made for your business and built to adapt to phones, tablets and desktops.'],
      ['Accessibility and launch checks', 'We check contrast, keyboard use, links, forms, page titles and loading before the site goes live.'],
    ],
    examples: ['A multi-page business website', 'A product launch page', 'A redesign that makes an existing site easier to use'],
    faqs: [
      ['I already have a domain and email. Will they be affected?', 'A new website does not need to change your email. We check your domain settings first and leave the mail records as they are.'],
      ['Who provides the text and photos?', 'You know your business best, so we start from what you have. We help shape it into pages and tell you early what is missing.'],
      ['Can you redesign one part of a site?', 'Yes. If one page or form is causing the trouble, that can be the whole project.'],
    ],
  },
  {
    slug: 'data-analysis',
    name: 'Data analysis',
    short: 'Make sense of business data. We organise your records, look for trends and present findings that support a decision.',
    title: 'Answers from the records you already keep.',
    lead: 'We start with the decision you need to make, then clean the data, look for patterns and explain what the results do and do not support.',
    description: 'Business data analysis: data cleaning, trend comparisons, charts, dashboards and summary reports.',
    does: [
      ['Data cleaning and validation', 'We find duplicates, gaps and entries that disagree, and record what was changed so the numbers can be trusted.'],
      ['Exploratory analysis', 'We compare periods, products, places or customer groups to see where the real differences are.'],
      ['Charts and dashboards', 'You get views that answer your regular questions, without rebuilding a spreadsheet each time.'],
      ['Summary reports', 'We write up the findings in plain language, with the limits of the data stated next to them.'],
    ],
    examples: ['A monthly sales dashboard', 'A customer feedback summary', 'An analysis of operating costs over time'],
    faqs: [
      ['My data is spread over several spreadsheets. Is that a problem?', 'No. Bringing records together and checking them is usually the first part of the work.'],
      ['Should I send my data with the first enquiry?', 'Please don’t. Tell us what kind of records you have and the question you want answered. We will agree how to share files before you send any.'],
      ['What if the data cannot answer my question?', 'We will say so, and tell you what you would need to start recording to answer it.'],
    ],
  },
];

export const steps = [
  {
    name: 'Define the scope',
    text: 'We agree who the project is for, the problem it solves, and what a useful first release needs to include.',
    you: 'Tell us about your business and customers, and share anything you already have, such as sketches or an existing site.',
    we: 'Ask questions, separate what is essential from what can wait, and write the scope down.',
    get: 'A written scope with the pages or features for the first release, and the cost and timing that go with it.',
  },
  {
    name: 'Design the experience',
    text: 'You see the page structure or app flows early, while changes are still quick to make.',
    you: 'Click through the screens as a customer would, and tell us where you hesitate.',
    we: 'Plan the structure, write the key labels and headings, and design the screens for phone and desktop.',
    get: 'Designs you have reviewed, so the main decisions are made before development starts.',
  },
  {
    name: 'Build and check',
    text: 'We build the agreed scope, and test it on different screen sizes as we go.',
    you: 'Try working versions, and send us the final text, photos and business details.',
    we: 'Develop the features, connect the data behind them, and fix what testing turns up.',
    get: 'A working version you can use yourself before anyone else sees it.',
  },
  {
    name: 'Prepare for launch',
    text: 'We go through the launch checks with you, then put the work in front of your customers.',
    you: 'Give the final approval, and decide who in your team looks after it.',
    we: 'Check links, forms, phone layouts and readability, and set up the domain without disturbing your email.',
    get: 'A live app, website or report, and a list of what is worth doing next.',
  },
];

export const generalFaqs = [
  ['What should I send in my first enquiry?', 'Tell us what you want to build, who it is for, and when you would like to launch. If you have an existing website, sketches or examples you like, include those too.'],
  ['Can I get in touch if I only have an idea?', 'Yes. Describe the problem you want to solve and the people you want to reach. That is enough to start discussing what a first version could include.'],
  ['How do cost and timing get decided?', 'They depend on the number of features or pages, the content you already have, and the work needed before launch. We discuss those details when defining the scope.'],
  ['Can we start small?', 'Yes, and we usually suggest it. A focused first release gets real feedback sooner, and that feedback is the best guide to what comes next.'],
];

// Examples of what a project could look like. These are ideas, not client work.
export const ideas = [
  { id: 'clinic', name: 'A clinic', title: 'Appointments patients can book themselves', text: 'Patients choose a doctor, see the free times and book from their phone. The front desk works from one list instead of a phone and a diary.', parts: ['Doctor and time selection', 'Reminders before a visit', 'A day view for the front desk'], service: 'app-development', ui: 'slots' },
  { id: 'shop', name: 'A shop', title: 'A sales view you can read in a minute', text: 'Bring billing records and online orders together, then see which products sell, on which days, and what is running low.', parts: ['Records cleaned and combined', 'Sales by product and day', 'A monthly summary in plain language'], service: 'data-analysis', ui: 'sales' },
  { id: 'coaching', name: 'A coaching centre', title: 'Attendance and progress in one place', text: 'Teachers mark attendance on a phone. Parents see it the same day, along with homework and test scores.', parts: ['Batches and timetables', 'Attendance in a few taps', 'Progress shared with parents'], service: 'app-development', ui: 'attendance' },
  { id: 'restaurant', name: 'A restaurant', title: 'A menu that is always up to date', text: 'A fast website with the menu, opening hours and directions. Your staff can change a price or hide a dish without calling anyone.', parts: ['A menu made for phones', 'Table requests', 'Simple editing for your staff'], service: 'web-design', ui: 'menu' },
  { id: 'interiors', name: 'An interior studio', title: 'A portfolio that leads to enquiries', text: 'Show finished rooms by style and budget, and let visitors ask about the one they are looking at.', parts: ['Projects sorted by room', 'Large, quick-loading photos', 'Enquiries that say which project'], service: 'web-design', ui: 'rooms' },
  { id: 'service', name: 'A repair and service team', title: 'Every visit, from request to invoice', text: 'Customers raise a request, the office assigns a technician, and everyone sees the same status until the job is closed.', parts: ['Requests with photos', 'Jobs assigned by area', 'A record of every visit'], service: 'app-development', ui: 'jobs' },
];

export const learning = [
  ['Python with AI', 6, ['Basic syntax and logic', 'Object-oriented programming and libraries', 'AI integration and automation']],
  ['Modern web development', 8, ['Frontend foundations', 'React and state management', 'Full-stack development and API integration']],
  ['Human resource management', 5, ['Talent acquisition', 'Compensation and benefits', 'Strategic HR and leadership']],
  ['Aptitude and reasoning', 4, ['Quantitative analysis', 'Logical deduction', 'Data interpretation']],
  ['Digital marketing', 4, ['SEO and organic search', 'Paid advertising and SEM', 'Analytics and strategy']],
];
